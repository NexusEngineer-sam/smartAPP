import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

export const runtime = "nodejs";

async function ensureStoriesTable() {
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "CampusStory" (
      "id" TEXT PRIMARY KEY,
      "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,
      "content" VARCHAR(500) NOT NULL DEFAULT '',
      "mediaUrl" TEXT,
      "mediaType" VARCHAR(10),
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      "expiresAt" TIMESTAMP(3) NOT NULL,
      "privacy" VARCHAR(24) NOT NULL DEFAULT 'CONTACTS',
      "excludedIds" JSONB NOT NULL DEFAULT '[]'::jsonb,
      "includedIds" JSONB NOT NULL DEFAULT '[]'::jsonb
    )
  `);
  await prisma.$executeRawUnsafe(`ALTER TABLE "CampusStory" ADD COLUMN IF NOT EXISTS "privacy" VARCHAR(24) NOT NULL DEFAULT 'CONTACTS'`);
  await prisma.$executeRawUnsafe(`ALTER TABLE "CampusStory" ADD COLUMN IF NOT EXISTS "excludedIds" JSONB NOT NULL DEFAULT '[]'::jsonb`);
  await prisma.$executeRawUnsafe(`ALTER TABLE "CampusStory" ADD COLUMN IF NOT EXISTS "includedIds" JSONB NOT NULL DEFAULT '[]'::jsonb`);
  await prisma.$executeRawUnsafe(`CREATE INDEX IF NOT EXISTS "CampusStory_expiresAt_createdAt_idx" ON "CampusStory" ("expiresAt","createdAt")`);
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "CampusStoryMute" (
      "id" TEXT PRIMARY KEY,
      "ownerId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,
      "mutedUserId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT "CampusStoryMute_owner_muted_key" UNIQUE ("ownerId","mutedUserId"),
      CONSTRAINT "CampusStoryMute_no_self" CHECK ("ownerId"<>"mutedUserId")
    )
  `);
}

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  try {
    await ensureStoriesTable();
    const stories = await prisma.$queryRaw<Array<Record<string, unknown>>> `
      SELECT s."id",s."content",s."mediaUrl",s."mediaType",s."createdAt",s."expiresAt",
        u."id" AS "authorId",u."name" AS "authorName",u."avatarUrl" AS "authorAvatar"
      FROM "CampusStory" s JOIN "User" u ON u."id"=s."userId"
      WHERE s."expiresAt">NOW() AND u."isActive"=true
        AND (s."userId"=${user.id} OR NOT EXISTS (SELECT 1 FROM "CampusStoryMute" m WHERE m."ownerId"=${user.id} AND m."mutedUserId"=s."userId"))
        AND (
          s."userId"=${user.id}
          OR s."privacy"='ALL'
          OR (s."privacy"='CONTACTS' AND EXISTS (
            SELECT 1 FROM "ChatConversation" c
            JOIN "ChatParticipant" mine ON mine."conversationId"=c."id" AND mine."userId"=${user.id}
            JOIN "ChatParticipant" owner ON owner."conversationId"=c."id" AND owner."userId"=s."userId"
            WHERE c."isGroup"=false AND c."requestStatus"='ACCEPTED'
          ))
          OR (s."privacy"='EXCEPT' AND EXISTS (
            SELECT 1 FROM "ChatConversation" c
            JOIN "ChatParticipant" mine ON mine."conversationId"=c."id" AND mine."userId"=${user.id}
            JOIN "ChatParticipant" owner ON owner."conversationId"=c."id" AND owner."userId"=s."userId"
            WHERE c."isGroup"=false AND c."requestStatus"='ACCEPTED'
          ) AND NOT (s."excludedIds" ? ${user.id}))
          OR (s."privacy"='ONLY' AND s."includedIds" ? ${user.id})
        )
      ORDER BY s."createdAt" DESC LIMIT 100
    `;
    return NextResponse.json({ stories });
  } catch {
    return NextResponse.json({ error: "Stories are temporarily unavailable." }, { status: 500 });
  }
}

const schema = z.object({
  content: z.string().trim().max(500).default(""),
  mediaUrl: z.string().url().max(2000).nullable().optional(),
  mediaType: z.enum(["image","video"]).nullable().optional(),
  privacy: z.enum(["ALL","CONTACTS","EXCEPT","ONLY"]).default("CONTACTS"),
  excludedIds: z.array(z.string().min(1).max(100)).max(500).default([]),
  includedIds: z.array(z.string().min(1).max(100)).max(500).default([])
}).refine(v => v.content.length > 0 || !!v.mediaUrl, { message: "Write a status or attach a photo/video." });

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Write a status or attach a photo/video." }, { status: 400 });
  if (parsed.data.mediaUrl && !parsed.data.mediaUrl.startsWith("https://res.cloudinary.com/")) return NextResponse.json({ error: "Unsupported media URL." }, { status: 400 });
  if (!!parsed.data.mediaUrl !== !!parsed.data.mediaType) return NextResponse.json({ error: "Media type is missing." }, { status: 400 });
  try {
    await ensureStoriesTable();
    const id = randomUUID();
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
    await prisma.$executeRaw`INSERT INTO "CampusStory" ("id","userId","content","mediaUrl","mediaType","expiresAt","privacy","excludedIds","includedIds") VALUES (${id},${user.id},${parsed.data.content},${parsed.data.mediaUrl || null},${parsed.data.mediaType || null},${expiresAt},${parsed.data.privacy},${JSON.stringify(parsed.data.excludedIds)}::jsonb,${JSON.stringify(parsed.data.includedIds)}::jsonb)`;
    return NextResponse.json({ story: { id, content: parsed.data.content, mediaUrl: parsed.data.mediaUrl || null, mediaType: parsed.data.mediaType || null, authorId: user.id, authorName: user.name, authorAvatar: user.avatarUrl, createdAt: new Date().toISOString(), expiresAt } }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Could not publish your status. Try again." }, { status: 500 });
  }
}
