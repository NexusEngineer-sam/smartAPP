import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { notifySocialUser } from "@/lib/social-notifications";

export const runtime = "nodejs";

async function ensureSocialPostViewsTable() {
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "SocialPostView" (
      "id" TEXT PRIMARY KEY,
      "postId" TEXT NOT NULL REFERENCES "SocialPost"("id") ON DELETE CASCADE,
      "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,
      "viewedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT "SocialPostView_postId_userId_key" UNIQUE ("postId","userId")
    )
  `);
  await prisma.$executeRawUnsafe(`CREATE INDEX IF NOT EXISTS "SocialPostView_postId_viewedAt_idx" ON "SocialPostView" ("postId","viewedAt" DESC)`);
}

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const savedOnly = new URL(request.url).searchParams.get("saved") === "1";
  let posts: Array<Record<string, unknown>>;
  if (savedOnly) {
    try {
      await ensureSocialPostViewsTable();
      posts = await prisma.$queryRaw<Array<Record<string, unknown>>> `
        SELECT p."id", p."content", p."createdAt", p."mediaUrl", p."mediaType",
          u."id" AS "authorId", u."name" AS "authorName", u."avatarUrl" AS "authorAvatar",
          (SELECT COUNT(*)::int FROM "SocialPostLike" l WHERE l."postId"=p."id") AS "likes",
          EXISTS(SELECT 1 FROM "SocialPostLike" mine WHERE mine."postId"=p."id" AND mine."userId"=${user.id}) AS "likedByMe",
          (SELECT COUNT(*)::int FROM "SocialPostComment" c WHERE c."postId"=p."id") AS "comments",
          (SELECT COUNT(*)::int FROM "SocialPostView" v WHERE v."postId"=p."id") AS "views",
          true AS "savedByMe"
        FROM "SocialPostSave" s
        JOIN "SocialPost" p ON p."id"=s."postId"
        JOIN "User" u ON u."id"=p."userId"
        WHERE s."userId"=${user.id} AND u."isActive"=true
        ORDER BY s."createdAt" DESC
        LIMIT 500
      `;
    } catch {
      return NextResponse.json({ error: "Saved posts are temporarily unavailable. Please try again later." }, { status: 503 });
    }
    return NextResponse.json({ posts });
  }
  let posts: Array<Record<string, unknown>>;
  try {
    await ensureSocialPostViewsTable();
    posts = await prisma.$queryRaw<Array<Record<string, unknown>>> `
      SELECT p."id", p."content", p."createdAt", p."mediaUrl", p."mediaType",
        u."id" AS "authorId", u."name" AS "authorName", u."avatarUrl" AS "authorAvatar",
        (SELECT COUNT(*)::int FROM "SocialPostLike" l WHERE l."postId"=p."id") AS "likes",
        EXISTS(SELECT 1 FROM "SocialPostLike" mine WHERE mine."postId"=p."id" AND mine."userId"=${user.id}) AS "likedByMe",
        (SELECT COUNT(*)::int FROM "SocialPostComment" c WHERE c."postId"=p."id") AS "comments",
        (SELECT COUNT(*)::int FROM "SocialPostView" v WHERE v."postId"=p."id") AS "views",
        EXISTS(SELECT 1 FROM "SocialPostSave" s WHERE s."postId"=p."id" AND s."userId"=${user.id}) AS "savedByMe"
      FROM "SocialPost" p JOIN "User" u ON u."id"=p."userId"
      WHERE u."isActive"=true
      ORDER BY p."createdAt" DESC LIMIT 50
    `;
  } catch {
    // Keep the core feed available while older deployments apply the saved-posts SQL migration.
    posts = await prisma.$queryRaw<Array<Record<string, unknown>>> `
      SELECT p."id", p."content", p."createdAt", p."mediaUrl", p."mediaType",
        u."id" AS "authorId", u."name" AS "authorName", u."avatarUrl" AS "authorAvatar",
        (SELECT COUNT(*)::int FROM "SocialPostLike" l WHERE l."postId"=p."id") AS "likes",
        EXISTS(SELECT 1 FROM "SocialPostLike" mine WHERE mine."postId"=p."id" AND mine."userId"=${user.id}) AS "likedByMe",
        (SELECT COUNT(*)::int FROM "SocialPostComment" c WHERE c."postId"=p."id") AS "comments",
        false AS "savedByMe"
      FROM "SocialPost" p JOIN "User" u ON u."id"=p."userId"
      WHERE u."isActive"=true
      ORDER BY p."createdAt" DESC LIMIT 50
    `;
  }
  return NextResponse.json({ posts });
}

const postSchema = z.object({ content: z.string().trim().max(1200).default(""), mediaUrl: z.string().url().max(2000).nullable().optional(), mediaType: z.enum(["image", "video"]).nullable().optional() }).refine(v => v.content.length > 0 || !!v.mediaUrl, { message: "Write something or attach media." });
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const parsed = postSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Write up to 1200 characters or attach media." }, { status: 400 });
  if (parsed.data.mediaUrl && !parsed.data.mediaUrl.startsWith("https://res.cloudinary.com/")) return NextResponse.json({ error: "Unsupported media URL." }, { status: 400 });
  if (!!parsed.data.mediaUrl !== !!parsed.data.mediaType) return NextResponse.json({ error: "Media type is missing." }, { status: 400 });
  const id = randomUUID();
  await prisma.$executeRaw `INSERT INTO "SocialPost" ("id","userId","content","mediaUrl","mediaType") VALUES (${id},${user.id},${parsed.data.content},${parsed.data.mediaUrl || null},${parsed.data.mediaType || null})`;
  return NextResponse.json({ post: { id, content: parsed.data.content, mediaUrl: parsed.data.mediaUrl || null, mediaType: parsed.data.mediaType || null, authorName: user.name, authorAvatar: user.avatarUrl, likes: 0, comments: 0, views: 0, likedByMe: false, createdAt: new Date().toISOString() } }, { status: 201 });
}

const likeSchema = z.object({ postId: z.string().uuid() });
export async function PATCH(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const parsed = likeSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid post." }, { status: 400 });
  const target = await prisma.$queryRaw<Array<{ id: string; userId: string }>> `SELECT "id","userId" FROM "SocialPost" WHERE "id"=${parsed.data.postId} LIMIT 1`;
  if (!target.length) return NextResponse.json({ error: "Post not found." }, { status: 404 });
  const exists = await prisma.$queryRaw<Array<{ id: string }>> `SELECT "id" FROM "SocialPostLike" WHERE "postId"=${parsed.data.postId} AND "userId"=${user.id} LIMIT 1`;
  if (exists.length) {
    await prisma.$executeRaw `DELETE FROM "SocialPostLike" WHERE "postId"=${parsed.data.postId} AND "userId"=${user.id}`;
  } else {
    const inserted = await prisma.$executeRaw `INSERT INTO "SocialPostLike" ("id","postId","userId") VALUES (${randomUUID()},${parsed.data.postId},${user.id}) ON CONFLICT ("postId","userId") DO NOTHING`;
    if (inserted > 0) {
      await notifySocialUser({ recipientId: target[0].userId, actorId: user.id, actorName: user.name, kind: "like", postId: parsed.data.postId });
    }
  }
  const count = await prisma.$queryRaw<Array<{ count: number }>> `SELECT COUNT(*)::int AS count FROM "SocialPostLike" WHERE "postId"=${parsed.data.postId}`;
  return NextResponse.json({ liked: !exists.length, likes: count[0]?.count ?? 0 });
}
