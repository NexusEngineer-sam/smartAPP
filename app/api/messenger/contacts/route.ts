import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

export const runtime = "nodejs";

async function ensureContactsTable() {
  await prisma.$executeRawUnsafe('CREATE TABLE IF NOT EXISTS "MessengerContact" ("id" TEXT PRIMARY KEY,"ownerId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,"name" VARCHAR(100) NOT NULL,"phone" VARCHAR(20) NOT NULL,"createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,"updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,CONSTRAINT "MessengerContact_ownerId_phone_key" UNIQUE ("ownerId","phone"))');
  await prisma.$executeRawUnsafe('CREATE INDEX IF NOT EXISTS "MessengerContact_ownerId_name_idx" ON "MessengerContact" ("ownerId","name")');
}

function normalizePhone(value: string) {
  let phone = value.trim().replace(/[\\s().-]/g, "");
  if (/^0[0-9]{9}$/.test(phone)) phone = "+255" + phone.slice(1);
  else if (/^255[0-9]{9}$/.test(phone)) phone = "+" + phone;
  else if (/^[0-9]{8,15}$/.test(phone)) phone = "+" + phone;
  return /^\\+[1-9][0-9]{7,14}$/.test(phone) ? phone : null;
}

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  try {
    await ensureContactsTable();
    const contacts = await prisma.$queryRawUnsafe<Array<Record<string, unknown>>>('SELECT "id","name","phone","createdAt" FROM "MessengerContact" WHERE "ownerId"=$1 ORDER BY "name" ASC LIMIT 500', user.id);
    return NextResponse.json({ contacts });
  } catch {
    return NextResponse.json({ error: "Contacts hazikuweza kupakiwa." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  const body = await request.json().catch(() => null) as { name?: unknown; phone?: unknown } | null;
  const name = typeof body?.name === "string" ? body.name.trim().slice(0, 100) : "";
  const phone = typeof body?.phone === "string" ? normalizePhone(body.phone) : null;
  if (name.length < 2 || !phone) return NextResponse.json({ error: "Weka jina na namba sahihi. Mfano: 0712345678 au +255712345678." }, { status: 400 });
  try {
    await ensureContactsTable();
    const id = randomUUID();
    const rows = await prisma.$queryRawUnsafe<Array<Record<string, unknown>>>('INSERT INTO "MessengerContact" ("id","ownerId","name","phone") VALUES ($1,$2,$3,$4) ON CONFLICT ("ownerId","phone") DO UPDATE SET "name"=EXCLUDED."name","updatedAt"=NOW() RETURNING "id","name","phone","createdAt"', id, user.id, name, phone);
    return NextResponse.json({ contact: rows[0] }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Namba haijahifadhiwa. Jaribu tena." }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  const id = new URL(request.url).searchParams.get("id") || "";
  if (!id || id.length > 100) return NextResponse.json({ error: "Contact haijapatikana." }, { status: 400 });
  try {
    await ensureContactsTable();
    const result = await prisma.$executeRawUnsafe('DELETE FROM "MessengerContact" WHERE "id"=$1 AND "ownerId"=$2', id, user.id);
    if (!result) return NextResponse.json({ error: "Contact haijapatikana." }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Contact haikuweza kufutwa." }, { status: 500 });
  }
}
