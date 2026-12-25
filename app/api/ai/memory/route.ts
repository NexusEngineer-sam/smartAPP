import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { ensureSamBotMemoryTables } from "@/lib/ai/memory";

export const runtime = "nodejs";

const categorySchema = z.enum(["PREFERENCE", "PROJECT", "GOAL", "OTHER"]);
const createSchema = z.object({
  action: z.literal("CREATE"),
  content: z.string().trim().min(2).max(500),
  category: categorySchema.default("OTHER"),
});
const enableSchema = z.object({ action: z.literal("SET_ENABLED"), enabled: z.boolean() });
const updateSchema = z.object({
  id: z.string().uuid(),
  content: z.string().trim().min(2).max(500),
  category: categorySchema,
});
const deleteSchema = z.object({ id: z.string().uuid().optional(), clearAll: z.boolean().optional() });

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  try {
    await ensureSamBotMemoryTables();
    const settings = await prisma.$queryRawUnsafe<Array<{enabled:boolean}>>(
      `SELECT "enabled" FROM "SamBotMemorySettings" WHERE "userId"=$1 LIMIT 1`, user.id
    );
    const memories = await prisma.$queryRawUnsafe<Array<{id:string;category:string;content:string;createdAt:Date;updatedAt:Date}>>(
      `SELECT "id","category","content","createdAt","updatedAt" FROM "SamBotMemory" WHERE "userId"=$1 ORDER BY "updatedAt" DESC LIMIT 100`,
      user.id
    );
    return NextResponse.json({ enabled: settings[0]?.enabled ?? false, memories });
  } catch (error) {
    console.error("SAM_BOT_MEMORY_LIST_FAILED", error);
    return NextResponse.json({ error: "Memory is temporarily unavailable." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  if (Number(request.headers.get("content-length") || 0) > 4_000) {
    return NextResponse.json({ error: "Request is too large." }, { status: 413 });
  }
  let body: unknown;
  try { body = await request.json(); } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }
  const enable = enableSchema.safeParse(body);
  const create = createSchema.safeParse(body);
  if (!enable.success && !create.success) {
    return NextResponse.json({ error: "Invalid memory request." }, { status: 400 });
  }

  try {
    await ensureSamBotMemoryTables();
    if (enable.success) {
      await prisma.$executeRawUnsafe(
        `INSERT INTO "SamBotMemorySettings" ("userId","enabled","updatedAt") VALUES ($1,$2,NOW()) ON CONFLICT ("userId") DO UPDATE SET "enabled"=EXCLUDED."enabled","updatedAt"=NOW()`,
        user.id, enable.data.enabled
      );
      return NextResponse.json({ enabled: enable.data.enabled });
    }
    if (!create.success) {
      return NextResponse.json({ error: "Invalid memory request." }, { status: 400 });
    }

    const settings = await prisma.$queryRawUnsafe<Array<{enabled:boolean}>>(
      `SELECT "enabled" FROM "SamBotMemorySettings" WHERE "userId"=$1 LIMIT 1`, user.id
    );
    if (!settings[0]?.enabled) {
      return NextResponse.json({ error: "Enable SAM BOT Memory before adding saved information." }, { status: 409 });
    }
    const countRows = await prisma.$queryRawUnsafe<Array<{count:bigint}>>(
      `SELECT COUNT(*)::bigint AS "count" FROM "SamBotMemory" WHERE "userId"=$1`, user.id
    );
    if (Number(countRows[0]?.count || 0) >= 100) {
      return NextResponse.json({ error: "Memory limit reached. Edit or delete saved items before adding more." }, { status: 409 });
    }

    const id = randomUUID();
    const rows = await prisma.$queryRawUnsafe<Array<{id:string;category:string;content:string;createdAt:Date;updatedAt:Date}>>(
      `INSERT INTO "SamBotMemory" ("id","userId","category","content") VALUES ($1,$2,$3,$4) RETURNING "id","category","content","createdAt","updatedAt"`,
      id, user.id, create.data.category, create.data.content
    );
    return NextResponse.json({ memory: rows[0] }, { status: 201 });
  } catch (error) {
    console.error("SAM_BOT_MEMORY_SAVE_FAILED", error);
    return NextResponse.json({ error: "Could not save memory." }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  if (Number(request.headers.get("content-length") || 0) > 4_000) {
    return NextResponse.json({ error: "Request is too large." }, { status: 413 });
  }
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  let body: unknown;
  try { body = await request.json(); } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid memory update." }, { status: 400 });

  try {
    await ensureSamBotMemoryTables();
    const count = await prisma.$executeRawUnsafe(
      `UPDATE "SamBotMemory" SET "content"=$1,"category"=$2,"updatedAt"=NOW() WHERE "id"=$3 AND "userId"=$4`,
      parsed.data.content, parsed.data.category, parsed.data.id, user.id
    );
    if (!count) return NextResponse.json({ error: "Memory not found." }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("SAM_BOT_MEMORY_UPDATE_FAILED", error);
    return NextResponse.json({ error: "Could not update memory." }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  if (Number(request.headers.get("content-length") || 0) > 4_000) {
    return NextResponse.json({ error: "Request is too large." }, { status: 413 });
  }
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  let body: unknown;
  try { body = await request.json(); } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }
  const parsed = deleteSchema.safeParse(body);
  if (!parsed.success || (!parsed.data.id && !parsed.data.clearAll)) {
    return NextResponse.json({ error: "Specify a memory id or clearAll." }, { status: 400 });
  }

  try {
    await ensureSamBotMemoryTables();
    if (parsed.data.clearAll) {
      await prisma.$executeRawUnsafe(`DELETE FROM "SamBotMemory" WHERE "userId"=$1`, user.id);
    } else {
      const count = await prisma.$executeRawUnsafe(
        `DELETE FROM "SamBotMemory" WHERE "id"=$1 AND "userId"=$2`, parsed.data.id, user.id
      );
      if (!count) return NextResponse.json({ error: "Memory not found." }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("SAM_BOT_MEMORY_DELETE_FAILED", error);
    return NextResponse.json({ error: "Could not delete memory." }, { status: 500 });
  }
}
