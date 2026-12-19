import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { randomUUID } from "node:crypto";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

export const runtime = "nodejs";

async function ensurePrivacyTable() {
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "CampusStoryPrivacy" (
      "userId" TEXT PRIMARY KEY REFERENCES "User"("id") ON DELETE CASCADE,
      "mode" VARCHAR(24) NOT NULL DEFAULT 'CONTACTS',
      "excludedIds" JSONB NOT NULL DEFAULT '[]'::jsonb,
      "includedIds" JSONB NOT NULL DEFAULT '[]'::jsonb,
      "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);
}

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  try {
    await ensurePrivacyTable();
    const [settings, contacts] = await Promise.all([
      prisma.$queryRaw<Array<{mode:string;excludedIds:string[];includedIds:string[]}>>`
        SELECT "mode","excludedIds","includedIds" FROM "CampusStoryPrivacy" WHERE "userId"=${user.id} LIMIT 1
      `,
      prisma.$queryRaw<Array<{id:string;name:string;avatarUrl:string|null;nexusId:string}>>`
        SELECT DISTINCT u."id",u."name",u."avatarUrl",u."nexusId"
        FROM "ChatParticipant" mine
        JOIN "ChatConversation" c ON c."id"=mine."conversationId"
        JOIN "ChatParticipant" other ON other."conversationId"=c."id" AND other."userId"<>${user.id}
        JOIN "User" u ON u."id"=other."userId"
        WHERE mine."userId"=${user.id} AND c."isGroup"=false AND c."requestStatus"='ACCEPTED'
          AND u."isActive"=true
        ORDER BY u."name" ASC LIMIT 500
      `
    ]);
    return NextResponse.json({ settings: settings[0] || { mode:"CONTACTS", excludedIds:[], includedIds:[] }, contacts });
  } catch {
    return NextResponse.json({ error: "Mipangilio ya faragha haipatikani." }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const body = await request.json().catch(() => null) as {mode?:unknown;excludedIds?:unknown;includedIds?:unknown}|null;
  const modes = ["CONTACTS","EXCEPT","ONLY"];
  if (!body || typeof body.mode!=="string" || !modes.includes(body.mode) ||
      !Array.isArray(body.excludedIds) || !Array.isArray(body.includedIds) ||
      body.excludedIds.length>500 || body.includedIds.length>500 ||
      ![...body.excludedIds,...body.includedIds].every(x=>typeof x==="string" && x.length>0 && x.length<=100)) {
    return NextResponse.json({ error: "Mipangilio si sahihi." }, { status: 400 });
  }
  try {
    await ensurePrivacyTable();
    const ids = [...new Set([...body.excludedIds,...body.includedIds])] as string[];
    if (ids.length) {
      const valid = await prisma.$queryRaw<Array<{id:string}>>`
        SELECT "id" FROM "User" WHERE "id" IN (${Prisma.join(ids)}) AND "isActive"=true
      `;
      if (valid.length !== ids.length) return NextResponse.json({ error: "Baadhi ya contacts hawapatikani." }, { status: 400 });
    }
    await prisma.$executeRaw`
      INSERT INTO "CampusStoryPrivacy" ("userId","mode","excludedIds","includedIds","updatedAt")
      VALUES (${user.id},${body.mode},${JSON.stringify([...new Set(body.excludedIds as string[])])}::jsonb,${JSON.stringify([...new Set(body.includedIds as string[])])}::jsonb,NOW())
      ON CONFLICT ("userId") DO UPDATE SET "mode"=EXCLUDED."mode","excludedIds"=EXCLUDED."excludedIds","includedIds"=EXCLUDED."includedIds","updatedAt"=NOW()
    `;
    return NextResponse.json({ ok:true });
  } catch {
    return NextResponse.json({ error: "Hatukuweza kuhifadhi mipangilio." }, { status: 500 });
  }
}
