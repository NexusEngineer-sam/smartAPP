import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { verifyNepEventHash } from "@/lib/nep/event";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const admin = await getCurrentUser();
  if (!admin || admin.role !== "ADMIN") return NextResponse.json({ error: "Administrator access required." }, { status: 403 });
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
    let verified = true, checked = 0;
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
        checkedEvents: checked, windowSize: events.length,
        latestSequence: head?.sequence.toString() ?? null, latestHash: head?.eventHash ?? null,
        note: "Latest 100-event window only; not an externally signed checkpoint or proof against full-chain rewriting.",
      },
      events: events.map(({ canonicalPayload: _payload, ...event }) => ({ ...event, sequence: event.sequence.toString() })),
    });
  } catch {
    return NextResponse.json({ error: "NEP ledger is not provisioned or could not be verified." }, { status: 503 });
  }
}
