import { prisma } from "@/lib/db";

export type SamBotMemoryCategory = "PREFERENCE" | "PROJECT" | "GOAL" | "OTHER";

export async function ensureSamBotMemoryTables() {
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "SamBotMemorySettings" (
      "userId" TEXT PRIMARY KEY REFERENCES "User"("id") ON DELETE CASCADE,
      "enabled" BOOLEAN NOT NULL DEFAULT FALSE,
      "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "SamBotMemory" (
      "id" TEXT PRIMARY KEY,
      "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,
      "category" VARCHAR(20) NOT NULL DEFAULT 'OTHER',
      "content" VARCHAR(500) NOT NULL,
      "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  await prisma.$executeRawUnsafe(`CREATE INDEX IF NOT EXISTS "SamBotMemory_user_updated_idx" ON "SamBotMemory" ("userId", "updatedAt" DESC)`);
}

export async function getSamBotMemoryContext(userId: string): Promise<string[]> {
  await ensureSamBotMemoryTables();
  const settings = await prisma.$queryRawUnsafe<Array<{enabled:boolean}>>(
    `SELECT "enabled" FROM "SamBotMemorySettings" WHERE "userId"=$1 LIMIT 1`,
    userId
  );
  if (!settings[0]?.enabled) return [];

  const memories = await prisma.$queryRawUnsafe<Array<{category:string;content:string}>>(
    `SELECT "category","content" FROM "SamBotMemory" WHERE "userId"=$1 ORDER BY "updatedAt" DESC LIMIT 12`,
    userId
  );
  return memories.map((item) => `[${item.category}] ${item.content}`);
}
