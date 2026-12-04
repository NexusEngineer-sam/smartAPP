import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

export const runtime = "nodejs";

async function ensureViewsTable() {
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

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const body = await request.json().catch(() => null) as { postId?: string } | null;
  if (!body?.postId || !/^[0-9a-f-]{36}$/i.test(body.postId)) {
    return NextResponse.json({ error: "Post haijapatikana." }, { status: 400 });
  }
  try {
    await ensureViewsTable();
    const inserted = await prisma.$executeRaw`
      INSERT INTO "SocialPostView" ("id","postId","userId")
      SELECT ${randomUUID()},p."id",${user.id}
      FROM "SocialPost" p
      WHERE p."id"=${body.postId} AND p."userId" <> ${user.id}
      ON CONFLICT ("postId","userId") DO NOTHING
    `;
    const counts = await prisma.$queryRaw<Array<{ views: number }>>`
      SELECT COUNT(*)::int AS views FROM "SocialPostView" WHERE "postId"=${body.postId}
    `;
    if (!counts.length) return NextResponse.json({ error: "Post haijapatikana." }, { status: 404 });
    return NextResponse.json({ ok: true, recorded: inserted > 0, views: counts[0].views });
  } catch {
    return NextResponse.json({ error: "Views hazijahifadhiwa kwa sasa." }, { status: 500 });
  }
}
