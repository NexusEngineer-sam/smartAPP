import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { hashToken } from "@/lib/auth";
import { appendNepEventTransaction } from "@/lib/nep/event";

const schema = z.object({
  command: z.enum(["HEALTH_CHECK", "SYSTEM_DIAGNOSTICS", "DATABASE_AUDIT", "SECURITY_AUDIT", "SCAN_LINK", "SUSPEND_USER", "UNSUSPEND_USER", "HELP"]),
  url: z.string().trim().max(2048).optional(),
  identifier: z.string().trim().max(190).optional(),
  reason: z.string().trim().max(500).optional(),
  confirmed: z.boolean().optional(),
});

async function rootOwnerFromRequest(request: Request) {
  const header = request.headers.get("authorization") || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  const rootEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  if (!token || !rootEmail) return null;
  const session = await prisma.session.findUnique({ where: { tokenHash: hashToken(token) }, include: { user: true } });
  if (!session || session.expiresAt.getTime() <= Date.now() || !session.user.isActive ||
      session.user.role !== "ADMIN" || session.user.email.toLowerCase() !== rootEmail) return null;
  return session.user;
}

function inspectLink(raw: string) {
  let parsed: URL;
  try { parsed = new URL(raw); }
  catch { return { verdict: "HIGH_RISK", score: 100, host: "", reasons: ["URL si sahihi au haijakamilika."] }; }
  const host = parsed.hostname.toLowerCase().replace(/^www\./, "");
  const reasons: string[] = [];
  if (!["https:", "http:"].includes(parsed.protocol)) return { verdict: "HIGH_RISK", score: 100, host, reasons: ["Protocol isiyo salama; link haipaswi kufunguliwa."] };
  if (parsed.username || parsed.password) reasons.push("URL ina credentials zilizofichwa.");
  if (/^(\d{1,3}\.){3}\d{1,3}$/.test(host) || host.includes(":")) reasons.push("Anwani ya IP badala ya domain ya kawaida.");
  if (host.startsWith("xn--") || host.split(".").some(x => x.startsWith("xn--"))) reasons.push("Domain ina punycode; kagua uwezekano wa kufanana na brand nyingine.");
  if (host.split(".").length > 5) reasons.push("Subdomain nyingi zisizo za kawaida.");
  if (/(login|verify|secure|account|wallet|password|bank)/i.test(parsed.pathname + parsed.search)) reasons.push("Njia ya URL ina maneno yanayotumika mara nyingi kwenye phishing; si uthibitisho peke yake.");
  const shorteners = new Set(["bit.ly","tinyurl.com","t.co","cutt.ly","is.gd","rb.gy","shorturl.at"]);
  if (shorteners.has(host)) reasons.push("URL shortener huficha destination halisi.");
  if (/\.(zip|mov|click|top|work|support)$/i.test(host)) reasons.push("TLD hii inahitaji ukaguzi wa ziada.");
  const score = Math.min(100, reasons.reduce((n, reason) => n + (reason.includes("si uthibitisho") ? 12 : 22), 0));
  return { verdict: score >= 60 ? "HIGH_RISK" : score >= 22 ? "REVIEW" : "LOW_RISK", score, host, reasons: reasons.length ? reasons : ["Hakuna alama za hatari zilizogunduliwa na ukaguzi wa ndani. Hii si uthibitisho kwamba link ni salama."] };
}

async function recordCommand(actorId: string, command: string, result: Record<string, unknown>) {
  const resourceId = "command:" + Date.now();
  const metadata = { command, outcome: "COMPLETED", ...(typeof result.host === "string" ? { host: result.host } : {}) };
  await prisma.auditLog.create({ data: {
    actorId, action: "ADMIN_BOT_COMMAND", entityType: "AdminBot", entityId: resourceId,
    metadata,
  } });
  // NEP is an additional integrity layer. If its additive ledger has not yet
  // been provisioned, preserve the existing Admin Bot command/audit workflow.
  try {
    await appendNepEventTransaction(prisma, {
      actorId,
      eventType: "ADMIN_BOT_COMMAND",
      resourceType: "AdminBot",
      resourceId,
      metadata,
    });
  } catch {
    console.warn("NEP_EVENT_APPEND_SKIPPED: ledger unavailable; legacy AuditLog remains authoritative.");
  }
}

export async function POST(request: Request) {
  const actor = await rootOwnerFromRequest(request);
  if (!actor) return NextResponse.json({ error: "ROOT OWNER access required." }, { status: 403 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Command haijakubalika." }, { status: 400 });

  try {
    const command = parsed.data.command;
    let result: Record<string, unknown>;

    if (command === "SUSPEND_USER" || command === "UNSUSPEND_USER") {
      const identifier = parsed.data.identifier?.trim();
      const reason = parsed.data.reason?.trim();
      const shouldSuspend = command === "SUSPEND_USER";
      if (!identifier || identifier.length < 3) {
        return NextResponse.json({ error: "Weka email au NEXUS ID ya akaunti unayotaka kusimamia." }, { status: 400 });
      }
      if (!reason || reason.length < 5) {
        return NextResponse.json({ error: "Sababu ya hatua hii inahitajika (angalau herufi 5)." }, { status: 400 });
      }
      const matches = await prisma.user.findMany({
        where: { OR: [{ email: { equals: identifier, mode: "insensitive" } }, { nexusId: identifier }] },
        take: 2,
        select: { id: true, name: true, email: true, nexusId: true, role: true, isActive: true },
      });
      if (matches.length === 0) return NextResponse.json({ error: "Akaunti haijapatikana. Hakiki email au NEXUS ID." }, { status: 404 });
      if (matches.length > 1) return NextResponse.json({ error: "Utambulisho huu unalingana na akaunti zaidi ya moja. Tumia NEXUS ID." }, { status: 409 });
      const target = matches[0];
      const rootEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
      if (target.email.toLowerCase() === rootEmail) {
        return NextResponse.json({ error: "Akaunti ya ROOT OWNER inalindwa na haiwezi kusimamishwa." }, { status: 400 });
      }
      if (target.id === actor.id) {
        return NextResponse.json({ error: "Huwezi kusimamisha au kurejesha akaunti yako mwenyewe kupitia ADMIN BOT." }, { status: 400 });
      }
      if (shouldSuspend && !target.isActive) return NextResponse.json({ error: "Akaunti hii tayari imesimamishwa." }, { status: 409 });
      if (!shouldSuspend && target.isActive) return NextResponse.json({ error: "Akaunti hii tayari iko active." }, { status: 409 });

      if (parsed.data.confirmed !== true) {
        return NextResponse.json({
          ok: true,
          confirmationRequired: true,
          result: {
            title: shouldSuspend ? "Thibitisha kusimamisha akaunti" : "Thibitisha kurejesha akaunti",
            summary: shouldSuspend
              ? "Akaunti hii itazuiwa kutumia huduma za NEXUS. Sessions zilizopo zitaendelea kuonyesha ukurasa wa taarifa ya suspension; routes zilizolindwa zitakataa ufikiaji."
              : "Ufikiaji wa akaunti hii utarejeshwa. Mtumiaji ataweza kuingia tena kwa credentials zake.",
            target: { id: target.id, name: target.name, email: target.email, nexusId: target.nexusId, role: target.role },
            reason,
            action: command,
          },
        });
      }

      const action = shouldSuspend ? "USER_DEACTIVATED" : "USER_ACTIVATED";
      const user = await prisma.$transaction(async (tx) => {
        const updated = await tx.user.update({
          where: { id: target.id },
          data: { isActive: !shouldSuspend },
          select: { id: true, name: true, email: true, nexusId: true, role: true, isActive: true },
        });
        await tx.auditLog.create({
          data: {
            actorId: actor.id,
            action,
            entityType: "User",
            entityId: target.id,
            metadata: {
              reason,
              source: "ADMIN_BOT",
              targetRole: target.role,
              targetIsRootOwner: false,
            },
          },
        });
        return updated;
      });
      await recordCommand(actor.id, command, { targetUserId: user.id, outcome: shouldSuspend ? "SUSPENDED" : "RESTORED" });
      return NextResponse.json({
        ok: true,
        result: {
          title: shouldSuspend ? "Akaunti imesimamishwa" : "Akaunti imerejeshwa",
          summary: shouldSuspend
            ? "Ufikiaji wa NEXUS umezuiwa. Sababu na kitendo vimehifadhiwa kwenye audit log."
            : "Ufikiaji wa NEXUS umerejeshwa. Kitendo kimehifadhiwa kwenye audit log.",
          target: { name: user.name, email: user.email, nexusId: user.nexusId, role: user.role },
          status: user.isActive ? "ACTIVE" : "SUSPENDED",
          reason,
          action,
        },
      });
    }

    if (command === "HELP") {
      result = { title: "ADMIN BOT command library", summary: "Amri zinazopatikana kwenye toleo hili.", items: [
        "HEALTH_CHECK — database connectivity na takwimu za msingi.",
        "SYSTEM_DIAGNOSTICS — runtime, database response na huduma za msingi zinazopimika.",
        "DATABASE_AUDIT — rekodi, sessions na shughuli za audit zilizopo.",
        "SECURITY_AUDIT — ukaguzi wa roles, akaunti zisizotumika na sessions zilizokwisha muda.",
        "SCAN_LINK — ukaguzi wa ndani wa viashiria vya URL hatarishi; si live threat intelligence.",
        "SUSPEND_USER — simamisha akaunti moja baada ya uthibitisho na sababu.",
        "UNSUSPEND_USER — rejesha akaunti moja baada ya uthibitisho na sababu.",
      ] };
    } else if (command === "SCAN_LINK") {
      if (!parsed.data.url) return NextResponse.json({ error: "Weka URL unayotaka kukagua." }, { status: 400 });
      result = { title: "Link security inspection", ...inspectLink(parsed.data.url) };
    } else {
      const started = Date.now();
      await prisma.$queryRaw`SELECT 1`;
      const now = new Date();
      const dayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);

      if (command === "SECURITY_AUDIT") {
        const [activeUsers, inactiveUsers, adminAccounts, expiredSessions, recentAuditEvents] = await Promise.all([
          prisma.user.count({ where: { isActive: true } }),
          prisma.user.count({ where: { isActive: false } }),
          prisma.user.count({ where: { role: "ADMIN", isActive: true } }),
          prisma.session.count({ where: { expiresAt: { lte: now } } }),
          prisma.auditLog.count({ where: { createdAt: { gte: dayAgo } } }),
        ]);
        const checks = [
          { name: "Root Owner identity", status: "PASS", detail: "Request imethibitishwa kwa ADMIN_EMAIL na session hai." },
          { name: "Active administrator accounts", status: adminAccounts > 1 ? "REVIEW" : "PASS", detail: adminAccounts + " active ADMIN account(s); hakiki kama zote zimeidhinishwa." },
          { name: "Inactive accounts", status: "INFO", detail: inactiveUsers + " inactive account(s); hakuna akaunti iliyobadilishwa." },
          { name: "Expired sessions", status: expiredSessions > 0 ? "REVIEW" : "PASS", detail: expiredSessions + " expired session record(s); hakuna session iliyofutwa." },
          { name: "Audit activity (24h)", status: "PASS", detail: recentAuditEvents + " audit event(s) recorded in the last 24 hours." },
          { name: "Owner configuration", status: process.env.ADMIN_EMAIL ? "PASS" : "FAIL", detail: process.env.ADMIN_EMAIL ? "ADMIN_EMAIL configured; value imefichwa." : "ADMIN_EMAIL haijasanidiwa." },
        ];
        result = { title: "NEXUS security audit", summary: "Ukaguzi wa metadata za akaunti na sessions. Hakuna akaunti au session iliyobadilishwa.", checks, checkedAt: now.toISOString(), latencyMs: Date.now() - started };
      } else if (command === "DATABASE_AUDIT") {
        const [users, activeUsers, classes, sessions, expiredSessions, auditEvents, auditLast24h] = await Promise.all([
          prisma.user.count(), prisma.user.count({ where: { isActive: true } }), prisma.campusClass.count(),
          prisma.session.count(), prisma.session.count({ where: { expiresAt: { lte: now } } }),
          prisma.auditLog.count(), prisma.auditLog.count({ where: { createdAt: { gte: dayAgo } } }),
        ]);
        result = { title: "Database intelligence audit", summary: "Read-only PostgreSQL/Prisma checks zimekamilika; hakuna data iliyobadilishwa.", checks: [
          { name: "PostgreSQL query", status: "PASS", detail: "SELECT 1 succeeded." },
          { name: "User records", status: "PASS", detail: users + " total; " + activeUsers + " active." },
          { name: "Campus classes", status: "PASS", detail: classes + " records." },
          { name: "Session records", status: expiredSessions > 0 ? "REVIEW" : "PASS", detail: sessions + " total; " + expiredSessions + " expired." },
          { name: "Audit log", status: "PASS", detail: auditEvents + " total; " + auditLast24h + " in the last 24 hours." },
        ], checkedAt: now.toISOString(), latencyMs: Date.now() - started };
      } else {
        const [users, activeUsers, classes, auditEvents, sessions] = await Promise.all([
          prisma.user.count(), prisma.user.count({ where: { isActive: true } }),
          prisma.campusClass.count(), prisma.auditLog.count(), prisma.session.count({ where: { expiresAt: { gt: now } } }),
        ]);
        result = { title: command === "HEALTH_CHECK" ? "NEXUS system health" : "NEXUS system diagnostics", status: command === "HEALTH_CHECK" || process.env.DATABASE_URL ? "HEALTHY" : "REVIEW", checks: [
          { name: "Supabase PostgreSQL", status: "PASS", detail: "Database query succeeded." },
          { name: "User records", status: "PASS", detail: users + " accounts; " + activeUsers + " active." },
          { name: "Campus classes", status: "PASS", detail: classes + " records available." },
          { name: "Active sessions", status: "PASS", detail: sessions + " unexpired sessions." },
          { name: "Audit records", status: "PASS", detail: auditEvents + " records available." },
          { name: "Runtime", status: "PASS", detail: "Node.js " + process.version + "; " + process.env.NODE_ENV + " environment." },
          { name: "Configured integrations", status: process.env.DATABASE_URL ? "PASS" : "REVIEW", detail: "DATABASE_URL presence checked only; secret values are never displayed." },
        ], latencyMs: Date.now() - started, checkedAt: now.toISOString() };
      }
    }

    await recordCommand(actor.id, command, result);
    return NextResponse.json({ ok: true, result });
  } catch (error) {
    console.error("ADMIN_BOT_COMMAND_ERROR", error);
    return NextResponse.json({ error: "Ukaguzi haukukamilika. Angalia server logs kwa request ID." }, { status: 503 });
  }
}
