import { NextResponse } from "next/server";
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
}

type Context = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: Context) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  try {
    await ensureTable();
    const { id } = await context.params;
    const rows = await prisma.$queryRawUnsafe<Array<{id:string;title:string;messages:unknown;updatedAt:Date;createdAt:Date}>>(
      `SELECT "id","title","messages","updatedAt","createdAt" FROM "SamAiConversation" WHERE "id"=$1 AND "userId"=$2 LIMIT 1`,
      id, user.id
    );
    if (!rows[0]) return NextResponse.json({ error: "Conversation not found." }, { status: 404 });
    return NextResponse.json({ conversation: rows[0] });
  } catch (error) {
    console.error("SAM_AI_HISTORY_READ_FAILED", error);
    return NextResponse.json({ error: "Could not load this conversation." }, { status: 500 });
  }
}

export async function PATCH(request: Request, context: Context) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  try {
    await ensureTable();
    const { id } = await context.params;
    const body = await request.json();
    const messages = Array.isArray(body.messages) ? body.messages : null;
    const title = typeof body.title === "string" ? body.title.trim().slice(0, 120) : null;
    if (messages && (messages.length > 100 || messages.some((m:any) => !m || !["user","assistant"].includes(m.role) || typeof m.content !== "string" || m.content.length > 12000))) {
      return NextResponse.json({ error: "Invalid conversation messages." }, { status: 400 });
    }
    const current = await prisma.$queryRawUnsafe<Array<{id:string;title:string}>>(
      `SELECT "id","title" FROM "SamAiConversation" WHERE "id"=$1 AND "userId"=$2 LIMIT 1`, id, user.id
    );
    if (!current[0]) return NextResponse.json({ error: "Conversation not found." }, { status: 404 });
    if (messages) {
      await prisma.$executeRawUnsafe(
        `UPDATE "SamAiConversation" SET "messages"=$1::jsonb,"title"=$2,"updatedAt"=NOW() WHERE "id"=$3 AND "userId"=$4`,
        JSON.stringify(messages), title || current[0].title, id, user.id
      );
    } else if (title) {
      await prisma.$executeRawUnsafe(
        `UPDATE "SamAiConversation" SET "title"=$1,"updatedAt"=NOW() WHERE "id"=$2 AND "userId"=$3`,
        title, id, user.id
      );
    } else {
      return NextResponse.json({ error: "Nothing to update." }, { status: 400 });
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("SAM_AI_HISTORY_UPDATE_FAILED", error);
    return NextResponse.json({ error: "Could not save this conversation." }, { status: 500 });
  }
}

export async function DELETE(_request: Request, context: Context) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  try {
    await ensureTable();
    const { id } = await context.params;
    const count = await prisma.$executeRawUnsafe(
      `DELETE FROM "SamAiConversation" WHERE "id"=$1 AND "userId"=$2`, id, user.id
    );
    if (!count) return NextResponse.json({ error: "Conversation not found." }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("SAM_AI_HISTORY_DELETE_FAILED", error);
    return NextResponse.json({ error: "Could not delete this conversation." }, { status: 500 });
  }
}
