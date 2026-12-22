import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { ensureShieldNetworkTables, routeShieldReport } from "@/lib/shield-network";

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
    await ensureShieldNetworkTables();
    const reports = await prisma.$queryRaw<Array<Record<string, unknown>>> `
      SELECT r."id", r."type", r."details", r."latitude", r."longitude",
        r."status", r."createdAt", u."name" AS "reporterName"
      FROM "ShieldHazardReport" r
      JOIN "User" u ON u."id" = r."userId"
      WHERE r."userId" = ${user.id}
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
    await ensureShieldNetworkTables();
    const id = randomUUID();
    let countryCode: string | null = null;
    let adminArea: string | null = null;
    let district: string | null = null;
    if (parsed.data.latitude != null && parsed.data.longitude != null) {
      try {
        const reverseUrl = new URL("https://nominatim.openstreetmap.org/reverse");
        reverseUrl.search = new URLSearchParams({ format: "jsonv2", lat: String(parsed.data.latitude), lon: String(parsed.data.longitude), zoom: "10", addressdetails: "1" }).toString();
        const reverseResponse = await fetch(reverseUrl, { headers: { "User-Agent": "NEXUS-Shield/1.0 (safety-report-routing)" }, signal: AbortSignal.timeout(4500), cache: "no-store" });
        if (reverseResponse.ok) {
          const address = (await reverseResponse.json())?.address ?? {};
          countryCode = typeof address.country_code === "string" ? address.country_code.toUpperCase().slice(0, 2) : null;
          adminArea = [address.state, address.region, address.province].find((v: unknown) => typeof v === "string")?.slice(0, 120) ?? null;
          district = [address.county, address.city_district, address.city, address.town, address.municipality].find((v: unknown) => typeof v === "string")?.slice(0, 120) ?? null;
        }
      } catch { /* Save report even if reverse geocoding is unavailable. */ }
    }
    await prisma.$executeRawUnsafe('INSERT INTO "ShieldHazardReport" ("id","userId","type","details","latitude","longitude","countryCode","adminArea","district","status") VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,\'UNVERIFIED\')', id, user.id, parsed.data.type, parsed.data.details, parsed.data.latitude ?? null, parsed.data.longitude ?? null, countryCode, adminArea, district);
    const assignedCenterId = await routeShieldReport(id, countryCode, adminArea, district, parsed.data.type);
    if (assignedCenterId) {
      try {
        const managers = await prisma.$queryRaw<Array<{ userId: string }>>`SELECT "userId" FROM "ShieldSafetyCenterMember" WHERE "centerId" = ${assignedCenterId}`;
        if (managers.length) await prisma.notification.createMany({
          data: managers.map(manager => ({
            userId: manager.userId,
            title: "New NEXUS Shield safety report",
            body: `${parsed.data.type} report received for your assigned safety area. Open Safety Center Management to review it.`,
            channel: "IN_APP",
            status: "QUEUED",
            dedupeKey: `shield-report:${id}:${manager.userId}`,
          })),
          skipDuplicates: true,
        });
      } catch { /* The report remains safely routed even if notification delivery is unavailable. */ }
    }
    return NextResponse.json({
      report: {
        id, type: parsed.data.type, details: parsed.data.details,
        latitude: parsed.data.latitude ?? null, longitude: parsed.data.longitude ?? null,
        countryCode, adminArea, district, assignedCenterId,
        status: "UNVERIFIED", createdAt: new Date().toISOString(),
      },
      routing: assignedCenterId ? "ASSIGNED" : "NO_MATCHING_CENTER",
      message: assignedCenterId ? "Report saved and routed to the matching NEXUS safety center." : "Report saved, but no registered safety center covers this location yet.",
    }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Could not save the report. Please try again." }, { status: 503 });
  }
}
