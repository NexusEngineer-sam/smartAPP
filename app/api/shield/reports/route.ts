import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

export const runtime = "nodejs";

async function ensureShieldReportsTable() {
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "ShieldHazardReport" (
      "id" TEXT PRIMARY KEY,
      "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,
      "type" VARCHAR(40) NOT NULL,
      "details" VARCHAR(1200) NOT NULL,
      "latitude" DOUBLE PRECISION,
      "longitude" DOUBLE PRECISION,
      "status" VARCHAR(20) NOT NULL DEFAULT 'UNVERIFIED',
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);
  await prisma.$executeRawUnsafe(`CREATE INDEX IF NOT EXISTS "ShieldHazardReport_createdAt_idx" ON "ShieldHazardReport" ("createdAt" DESC)`);
  await prisma.$executeRawUnsafe(`CREATE INDEX IF NOT EXISTS "ShieldHazardReport_userId_createdAt_idx" ON "ShieldHazardReport" ("userId","createdAt" DESC)`);
}

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  try {
    await ensureShieldReportsTable();
    const reports = await prisma.$queryRaw<Array<Record<string, unknown>>> `
      SELECT r."id", r."type", r."details", r."latitude", r."longitude",
        r."status", r."createdAt", u."name" AS "reporterName"
      FROM "ShieldHazardReport" r
      JOIN "User" u ON u."id" = r."userId"
      WHERE u."isActive" = true
      ORDER BY r."createdAt" DESC
      LIMIT 40
    `;
    return NextResponse.json({ reports });
  } catch {
    return NextResponse.json({ error: "Safety reports are temporarily unavailable." }, { status: 503 });
  }
}

const reportSchema = z.object({
  type: z.enum(["Flooding", "Fire", "Road accident", "Severe weather", "Unsafe area", "Infrastructure danger", "Other"]),
  details: z.string().trim().min(8).max(1200),
  latitude: z.number().min(-90).max(90).nullable().optional(),
  longitude: z.number().min(-180).max(180).nullable().optional(),
}).refine(value => (value.latitude == null) === (value.longitude == null), {
  message: "Location coordinates must be supplied together.",
});

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const parsed = reportSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Choose a hazard and enter at least 8 characters of useful detail." }, { status: 400 });
  try {
    await ensureShieldReportsTable();
    const id = randomUUID();
    await prisma.$executeRaw`
      INSERT INTO "ShieldHazardReport"
        ("id", "userId", "type", "details", "latitude", "longitude", "status")
      VALUES
        (${id}, ${user.id}, ${parsed.data.type}, ${parsed.data.details},
         ${parsed.data.latitude ?? null}, ${parsed.data.longitude ?? null}, 'UNVERIFIED')
    `;
    return NextResponse.json({
      report: {
        id, type: parsed.data.type, details: parsed.data.details,
        latitude: parsed.data.latitude ?? null, longitude: parsed.data.longitude ?? null,
        status: "UNVERIFIED", createdAt: new Date().toISOString(),
      },
      message: "Report saved. It remains unverified until campus safety staff review it.",
    }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Could not save the report. Please try again." }, { status: 503 });
  }
}
