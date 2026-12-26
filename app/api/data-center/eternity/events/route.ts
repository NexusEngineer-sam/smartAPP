import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { hashToken } from "@/lib/auth";
import { verifyNepEventHash } from "@/lib/nep/event";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function rootOwnerFromRequest(request: Request) {
  const header = request.headers.get("authorization") || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  const rootEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  if (!token || !rootEmail) return null;
  const session = await prisma.session.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { user: true },
  });
  if (!session || session.expiresAt.getTime() <= Date.now() || !session.user.isActive ||
      session.user.role !== "ADMIN" || session.user.email.toLowerCase() !== rootEmail) return null;
  return session.user;
}

export async function GET(request: Request) {
  const admin = await rootOwnerFromRequest(request);
  if (!admin) return NextResponse.json({ error: "ROOT OWNER access required." }, { status: 403 });

  try {
    const events = await prisma.$queryRaw<Array<{
      sequence: bigint; eventId: string; eventType: string; actorId: string | null;
      resourceType: string | null; resourceId: string | null; previousHash: string | null;
      eventHash: string; canonicalPayload: string; recordedAt: Date;
    }>>\`
      SELECT "sequence", "eventId", "eventType", "actorId", "resourceType", "resourceId",
             "previousHash", "eventHash", "canonicalPayload", "recordedAt"
      FROM "NepEvent" ORDER BY "sequence" DESC LIMIT 100
    \`;
    const ascending = [...events].sort((a, b) => a.sequence < b.sequence ? -1 : a.sequence > b.sequence ? 1 : 0);
    let verified = true;
    let checked = 0;
    for (let i = 0; i < ascending.length; i++) {
      const event = ascending[i];
      if (!verifyNepEventHash(event.canonicalPayload, event.eventHash)) { verified = false; break; }
      if (i > 0 && event.previousHash !== ascending[i - 1].eventHash) { verified = false; break; }
      checked++;
    }
    const head = events[0] ?? null;
    return NextResponse.json({
      ledger: {
        status: verified ? "VERIFIED_WINDOW" : "INTEGRITY_FAILURE",
        checkedEvents: checked,
        windowSize: events.length,
        latestSequence: head?.sequence.toString() ?? null,
        latestHash: head?.eventHash ?? null,
        note: "Latest 100-event window only; not an externally signed checkpoint or proof against full-chain rewriting.",
      },
      events: events.map(({ canonicalPayload: _payload, ...event }) => ({
        ...event,
        sequence: event.sequence.toString(),
      })),
    });
  } catch {
    return NextResponse.json({ error: "NEP ledger is not provisioned or could not be verified." }, { status: 503 });
  }
}
