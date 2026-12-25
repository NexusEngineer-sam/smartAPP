import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { hashToken } from "@/lib/auth";

const schema = z.object({
  command: z.enum(["HEALTH_CHECK", "SCAN_LINK", "HELP"]),
  url: z.string().trim().max(2048).optional(),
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

export async function POST(request: Request) {
  const actor = await rootOwnerFromRequest(request);
  if (!actor) return NextResponse.json({ error: "ROOT OWNER access required." }, { status: 403 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Command haijakubalika." }, { status: 400 });
  try {
    let result: Record<string, unknown>;
    if (parsed.data.command === "HELP") {
      result = { title: "ADMIN BOT commands", summary: "Chagua ukaguzi unaoungwa mkono sasa.", items: ["HEALTH_CHECK — kagua database na takwimu za msingi.", "SCAN_LINK — kagua URL kwa viashiria vya kawaida vya phishing/spam."] };
    } else if (parsed.data.command === "SCAN_LINK") {
      if (!parsed.data.url) return NextResponse.json({ error: "Weka URL unayotaka kukagua." }, { status: 400 });
      result = { title: "Link security inspection", ...inspectLink(parsed.data.url) };
    } else {
      const started = Date.now();
      await prisma.$queryRawUnsafe("SELECT 1");
      const [users, activeUsers, classes, auditEvents] = await Promise.all([
        prisma.user.count(), prisma.user.count({ where: { isActive: true } }),
        prisma.campusClass.count(), prisma.auditLog.count(),
      ]);
      result = { title: "NEXUS system health", status: "HEALTHY", checks: [
        { name: "Supabase PostgreSQL", status: "PASS", detail: "Database query succeeded." },
        { name: "User records", status: "PASS", detail: users + " accounts; " + activeUsers + " active." },
        { name: "Campus classes", status: "PASS", detail: classes + " records available." },
        { name: "Audit records", status: "PASS", detail: auditEvents + " records available." },
      ], latencyMs: Date.now() - started, checkedAt: new Date().toISOString() };
    }
    await prisma.auditLog.create({ data: {
      actorId: actor.id, action: "ADMIN_BOT_COMMAND", entityType: "AdminBot", entityId: "command:" + Date.now(),
      metadata: { command: parsed.data.command, outcome: "COMPLETED", ...(typeof result.host === "string" ? { host: result.host } : {}) },
    } });
    return NextResponse.json({ ok: true, result });
  } catch (error) {
    console.error("ADMIN_BOT_COMMAND_ERROR", error);
    return NextResponse.json({ error: "Ukaguzi haukukamilika. Angalia server logs kwa request ID." }, { status: 503 });
  }
}
