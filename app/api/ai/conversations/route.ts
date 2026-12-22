import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

export const runtime = "nodejs";

async function ensureTable() {
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "SamAiConversation" (
      "id" TEXT PRIMARY KEY,
      "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,
      "title" VARCHAR(120) NOT NULL DEFAULT 'New chat',
      "messages" JSONB NOT NULL DEFAULT '[]'::jsonb,
      "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  await prisma.$executeRawUnsafe(`CREATE INDEX IF NOT EXISTS "SamAiConversation_user_updated_idx" ON "SamAiConversation" ("userId", "updatedAt" DESC)`);
}

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  try {
    await ensureTable();
    const conversations = await prisma.$queryRawUnsafe<Array<{id:string;title:string;updatedAt:Date;createdAt:Date}>>(
      `SELECT "id","title","updatedAt","createdAt" FROM "SamAiConversation" WHERE "userId" = $1 ORDER BY "updatedAt" DESC LIMIT 100`,
      user.id
    );
    return NextResponse.json({ conversations });
  } catch (error) {
    console.error("SAM_AI_HISTORY_LIST_FAILED", error);
    return NextResponse.json({ error: "Conversation history is temporarily unavailable." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  try {
    await ensureTable();
    const body = await request.json().catch(() => ({}));
    const title = typeof body.title === "string" ? body.title.trim().slice(0, 120) : "New chat";
    const id = randomUUID();
    const rows = await prisma.$queryRawUnsafe<Array<{id:string;title:string;updatedAt:Date;createdAt:Date}>>(
      `INSERT INTO "SamAiConversation" ("id","userId","title","messages") VALUES ($1,$2,$3,'[]'::jsonb) RETURNING "id","title","updatedAt","createdAt"`,
      id, user.id, title || "New chat"
    );
    return NextResponse.json({ conversation: rows[0] }, { status: 201 });
  } catch (error) {
    console.error("SAM_AI_HISTORY_CREATE_FAILED", error);
    return NextResponse.json({ error: "Could not create a conversation." }, { status: 500 });
  }
}
