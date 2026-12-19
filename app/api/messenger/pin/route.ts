import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { z } from "zod";

export const runtime = "nodejs";

async function ensurePinnedChats() {
  await prisma.$executeRawUnsafe(`
    ALTER TABLE "ChatParticipant"
    ADD COLUMN IF NOT EXISTS "pinnedAt" TIMESTAMP(3)
  `);
  await prisma.$executeRawUnsafe(`
    CREATE INDEX IF NOT EXISTS "ChatParticipant_userId_pinnedAt_idx"
    ON "ChatParticipant" ("userId", "pinnedAt")
  `);
}

const schema = z.object({
  conversationId: z.string().min(1).max(100),
  pinned: z.boolean(),
});

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Sign in required." }, { status: 401 });

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid chat pin request." }, { status: 400 });

  try {
    await ensurePinnedChats();
    const result = await prisma.$executeRawUnsafe(
      parsed.data.pinned
        ? 'UPDATE "ChatParticipant" SET "pinnedAt"=NOW() WHERE "conversationId"=$1 AND "userId"=$2'
        : 'UPDATE "ChatParticipant" SET "pinnedAt"=NULL WHERE "conversationId"=$1 AND "userId"=$2',
      parsed.data.conversationId,
      user.id,
    );
    if (!result) return NextResponse.json({ error: "Chat not found." }, { status: 404 });

    const rows = await prisma.$queryRaw<Array<{ pinnedAt: Date | null }>>`
      SELECT "pinnedAt" FROM "ChatParticipant"
      WHERE "conversationId"=${parsed.data.conversationId} AND "userId"=${user.id}
      LIMIT 1
    `;
    return NextResponse.json({ ok: true, pinned: !!rows[0]?.pinnedAt, pinnedAt: rows[0]?.pinnedAt ?? null });
  } catch (error) {
    console.error("[messenger:pin]", error);
    return NextResponse.json({ error: "Chat haikuweza kubandikwa. Jaribu tena." }, { status: 500 });
  }
}
