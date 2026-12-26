import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getNepRootOwner } from "@/lib/nep/access";
import { verifyNepEventRecord } from "@/lib/nep/hash";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const admin = await getNepRootOwner(request);
  if (!admin) return NextResponse.json({ error: "ROOT OWNER access required." }, { status: 403 });

  try {
    const events = await prisma.$queryRaw<Array<{
      sequence: bigint; eventId: string; eventType: string; actorId: string | null;
      resourceType: string | null; resourceId: string | null; metadata: unknown; previousHash: string | null;
      eventHash: string; canonicalPayload: string; occurredAt: Date; recordedAt: Date;
    }>>`
      SELECT "sequence", "eventId", "eventType", "actorId", "resourceType", "resourceId",
             "metadata", "previousHash", "eventHash", "canonicalPayload", "occurredAt", "recordedAt"
      FROM "NepEvent" ORDER BY "sequence" DESC LIMIT 100
    `;
    const ascending = [...events].sort((a, b) => a.sequence < b.sequence ? -1 : a.sequence > b.sequence ? 1 : 0);
    let verified = true;
    let checked = 0;
    for (let i = 0; i < ascending.length; i++) {
      const event = ascending[i];
      if (!verifyNepEventRecord(event)) { verified = false; break; }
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
