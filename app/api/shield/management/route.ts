import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { ensureShieldNetworkTables } from "@/lib/shield-network";

export const runtime = "nodejs";

async function allowedCenter(userId: string, centerId: string) {
  const rows = await prisma.$queryRaw<Array<{ id: string; name: string; countryCode: string; adminArea: string | null; district: string | null; agencyType: string }>>`
    SELECT c."id",c."name",c."countryCode",c."adminArea",c."district",c."agencyType"
    FROM "ShieldSafetyCenter" c
    JOIN "ShieldSafetyCenterMember" m ON m."centerId" = c."id"
    WHERE m."userId" = ${userId} AND c."id" = ${centerId} AND c."isActive" = TRUE
    LIMIT 1
  `;
  return rows[0] ?? null;
}

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  try {
    await ensureShieldNetworkTables();
    const memberships = await prisma.$queryRaw<Array<Record<string, unknown>>>`
      SELECT c."id",c."name",c."countryCode",c."adminArea",c."district",c."agencyType",m."role"
      FROM "ShieldSafetyCenter" c
      JOIN "ShieldSafetyCenterMember" m ON m."centerId" = c."id"
      WHERE m."userId" = ${user.id} AND c."isActive" = TRUE
      ORDER BY c."name"
    `;
    const url = new URL(request.url);
    const centerId = url.searchParams.get("centerId") || (memberships[0]?.id as string | undefined);
    if (!centerId) return NextResponse.json({ centers: memberships, reports: [], metrics: { total: 0, unverified: 0, verified: 0, rejected: 0 } });
    const center = await allowedCenter(user.id, centerId);
    if (!center) return NextResponse.json({ error: "You do not have access to this safety center." }, { status: 403 });
    const reports = await prisma.$queryRaw<Array<Record<string, unknown>>>`
      SELECT r."id",r."type",r."details",r."latitude",r."longitude",r."status",r."createdAt",
        r."countryCode",r."adminArea",r."district",u."name" AS "reporterName"
      FROM "ShieldHazardReport" r
      JOIN "User" u ON u."id" = r."userId"
      WHERE r."assignedCenterId" = ${centerId}
      ORDER BY r."createdAt" DESC LIMIT 250
    `;
    const counts = await prisma.$queryRaw<Array<{ status: string; count: bigint }>>`
      SELECT "status",COUNT(*)::bigint AS count FROM "ShieldHazardReport"
      WHERE "assignedCenterId" = ${centerId} GROUP BY "status"
    `;
    const metrics = { total: 0, unverified: 0, verified: 0, rejected: 0 };
    for (const row of counts) {
      const count = Number(row.count);
      metrics.total += count;
      if (row.status === "UNVERIFIED") metrics.unverified = count;
      if (row.status === "VERIFIED") metrics.verified = count;
      if (row.status === "REJECTED") metrics.rejected = count;
    }
    return NextResponse.json({ centers: memberships, center, reports, metrics });
  } catch {
    return NextResponse.json({ error: "Safety center workspace is temporarily unavailable." }, { status: 503 });
  }
}

const reviewSchema = z.object({
  reportId: z.string().uuid(),
  centerId: z.string().uuid(),
  status: z.enum(["VERIFIED", "REJECTED"]),
  reviewNote: z.string().trim().max(500).optional(),
});

export async function PATCH(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const parsed = reviewSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid review details." }, { status: 400 });
  try {
    await ensureShieldNetworkTables();
    const center = await allowedCenter(user.id, parsed.data.centerId);
    if (!center) return NextResponse.json({ error: "You do not manage this safety center." }, { status: 403 });
    const report = await prisma.$queryRaw<Array<{ id: string; status: string }>>`
      SELECT "id","status" FROM "ShieldHazardReport"
      WHERE "id" = ${parsed.data.reportId} AND "assignedCenterId" = ${parsed.data.centerId} LIMIT 1
    `;
    if (!report.length) return NextResponse.json({ error: "Report not found in this center." }, { status: 404 });
    await prisma.$executeRaw`
      UPDATE "ShieldHazardReport" SET "status" = ${parsed.data.status}
      WHERE "id" = ${parsed.data.reportId} AND "assignedCenterId" = ${parsed.data.centerId}
    `;
    await prisma.auditLog.create({ data: {
      actorId: user.id,
      action: parsed.data.status === "VERIFIED" ? "SHIELD_CENTER_REPORT_VERIFIED" : "SHIELD_CENTER_REPORT_REJECTED",
      entityType: "ShieldHazardReport", entityId: parsed.data.reportId,
      metadata: { centerId: parsed.data.centerId, previousStatus: report[0].status, newStatus: parsed.data.status, reviewNote: parsed.data.reviewNote ?? null }
    }});
    return NextResponse.json({ success: true, reportId: parsed.data.reportId, status: parsed.data.status });
  } catch {
    return NextResponse.json({ error: "Could not update this report." }, { status: 503 });
  }
}
