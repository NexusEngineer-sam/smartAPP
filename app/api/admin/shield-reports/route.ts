import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { ensureShieldNetworkTables } from "@/lib/shield-network";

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
}

export async function GET() {
  const admin = await getCurrentUser();
  if (!admin || admin.role !== "ADMIN") {
    return NextResponse.json({ error: "Administrator access required." }, { status: 403 });
  }
  try {
    await ensureShieldReportsTable();
    await ensureShieldNetworkTables();
    const reports = await prisma.$queryRaw<Array<Record<string, unknown>>> `
      SELECT r."id", r."type", r."details", r."latitude", r."longitude",
        r."status", r."createdAt", u."id" AS "reporterId",
        u."name" AS "reporterName", u."email" AS "reporterEmail"
      FROM "ShieldHazardReport" r
      JOIN "User" u ON u."id" = r."userId"
      WHERE r."assignedCenterId" IS NULL
      ORDER BY r."createdAt" DESC
      LIMIT 200
    `;
    const [total, unverified, verified, rejected] = await Promise.all([
      prisma.$queryRaw<Array<{ count: bigint }>>`SELECT COUNT(*)::bigint AS count FROM "ShieldHazardReport" WHERE "assignedCenterId" IS NULL`,
      prisma.$queryRaw<Array<{ count: bigint }>>`SELECT COUNT(*)::bigint AS count FROM "ShieldHazardReport" WHERE "assignedCenterId" IS NULL AND "status" = 'UNVERIFIED'`,
      prisma.$queryRaw<Array<{ count: bigint }>>`SELECT COUNT(*)::bigint AS count FROM "ShieldHazardReport" WHERE "assignedCenterId" IS NULL AND "status" = 'VERIFIED'`,
      prisma.$queryRaw<Array<{ count: bigint }>>`SELECT COUNT(*)::bigint AS count FROM "ShieldHazardReport" WHERE "assignedCenterId" IS NULL AND "status" = 'REJECTED'`,
    ]);
    return NextResponse.json({
      reports,
      metrics: {
        total: Number(total[0]?.count ?? 0),
        unverified: Number(unverified[0]?.count ?? 0),
        verified: Number(verified[0]?.count ?? 0),
        rejected: Number(rejected[0]?.count ?? 0),
      },
    });
  } catch {
    return NextResponse.json({ error: "Safety Control Center is temporarily unavailable." }, { status: 503 });
  }
}

const updateSchema = z.object({
  reportId: z.string().uuid(),
  status: z.enum(["VERIFIED", "REJECTED"]),
  reviewNote: z.string().trim().max(500).optional(),
});

export async function PATCH(request: Request) {
  const admin = await getCurrentUser();
  if (!admin || admin.role !== "ADMIN") {
    return NextResponse.json({ error: "Administrator access required." }, { status: 403 });
  }
  const parsed = updateSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid report review details." }, { status: 400 });

  try {
    await ensureShieldReportsTable();
    await ensureShieldNetworkTables();
    const existing = await prisma.$queryRaw<Array<{ id: string; status: string; assignedCenterId: string | null }>>`
      SELECT "id", "status", "assignedCenterId" FROM "ShieldHazardReport" WHERE "id" = ${parsed.data.reportId} LIMIT 1
    `;
    if (!existing.length) return NextResponse.json({ error: "Hazard report not found." }, { status: 404 });
    if (existing[0].assignedCenterId) return NextResponse.json({ error: "This report is assigned to its local safety center. The center team must manage it." }, { status: 409 });

    await prisma.$executeRaw`
      UPDATE "ShieldHazardReport"
      SET "status" = ${parsed.data.status}
      WHERE "id" = ${parsed.data.reportId}
    `;
    await prisma.auditLog.create({
      data: {
        actorId: admin.id,
        action: parsed.data.status === "VERIFIED" ? "SHIELD_REPORT_VERIFIED" : "SHIELD_REPORT_REJECTED",
        entityType: "ShieldHazardReport",
        entityId: parsed.data.reportId,
        metadata: {
          previousStatus: existing[0].status,
          newStatus: parsed.data.status,
          reviewNote: parsed.data.reviewNote ?? null,
        },
      },
    });
    return NextResponse.json({ success: true, reportId: parsed.data.reportId, status: parsed.data.status });
  } catch {
    return NextResponse.json({ error: "Could not update the safety report. Please retry." }, { status: 503 });
  }
}
