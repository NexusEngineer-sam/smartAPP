import { prisma } from "@/lib/db";

export async function ensureShieldNetworkTables() {
  await prisma.$executeRawUnsafe(`CREATE TABLE IF NOT EXISTS "ShieldHazardReport" ("id" TEXT PRIMARY KEY, "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE, "type" VARCHAR(40) NOT NULL, "details" VARCHAR(1200) NOT NULL, "latitude" DOUBLE PRECISION, "longitude" DOUBLE PRECISION, "status" VARCHAR(20) NOT NULL DEFAULT 'UNVERIFIED', "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP)`);
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "ShieldSafetyCenter" (
      "id" TEXT PRIMARY KEY,
      "name" VARCHAR(140) NOT NULL,
      "countryCode" VARCHAR(2) NOT NULL,
      "adminArea" VARCHAR(120),
      "district" VARCHAR(120),
      "agencyType" VARCHAR(40) NOT NULL,
      "hazardTypes" TEXT[] NOT NULL DEFAULT ARRAY['*']::TEXT[],
      "contactEmail" VARCHAR(180),
      "isActive" BOOLEAN NOT NULL DEFAULT TRUE,
      "createdById" TEXT NOT NULL REFERENCES "User"("id") ON DELETE RESTRICT,
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "ShieldSafetyCenterMember" (
      "id" TEXT PRIMARY KEY,
      "centerId" TEXT NOT NULL REFERENCES "ShieldSafetyCenter"("id") ON DELETE CASCADE,
      "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,
      "role" VARCHAR(20) NOT NULL DEFAULT 'MANAGER',
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE ("centerId", "userId")
    )
  `);
  await prisma.$executeRawUnsafe(`CREATE INDEX IF NOT EXISTS "ShieldSafetyCenter_scope_idx" ON "ShieldSafetyCenter" ("countryCode", "adminArea", "district", "isActive")`);
  await prisma.$executeRawUnsafe(`CREATE INDEX IF NOT EXISTS "ShieldSafetyCenterMember_user_idx" ON "ShieldSafetyCenterMember" ("userId", "centerId")`);
  await prisma.$executeRawUnsafe(`ALTER TABLE "ShieldHazardReport" ADD COLUMN IF NOT EXISTS "countryCode" VARCHAR(2)`);
  await prisma.$executeRawUnsafe(`ALTER TABLE "ShieldHazardReport" ADD COLUMN IF NOT EXISTS "adminArea" VARCHAR(120)`);
  await prisma.$executeRawUnsafe(`ALTER TABLE "ShieldHazardReport" ADD COLUMN IF NOT EXISTS "district" VARCHAR(120)`);
  await prisma.$executeRawUnsafe(`ALTER TABLE "ShieldHazardReport" ADD COLUMN IF NOT EXISTS "assignedCenterId" TEXT REFERENCES "ShieldSafetyCenter"("id") ON DELETE SET NULL`);
  await prisma.$executeRawUnsafe(`ALTER TABLE "ShieldHazardReport" ADD COLUMN IF NOT EXISTS "assignedAt" TIMESTAMP(3)`);
  await prisma.$executeRawUnsafe(`CREATE INDEX IF NOT EXISTS "ShieldHazardReport_routing_idx" ON "ShieldHazardReport" ("assignedCenterId", "status", "createdAt" DESC)`);
}

export async function routeShieldReport(reportId: string, countryCode: string | null, adminArea: string | null, district: string | null, hazardType: string) {
  if (!countryCode) return null;
  const centers = await prisma.$queryRaw<Array<{ id: string }>>`
    SELECT "id" FROM "ShieldSafetyCenter"
    WHERE "isActive" = TRUE
      AND upper("countryCode") = upper(${countryCode})
      AND ("adminArea" IS NULL OR lower("adminArea") = lower(${adminArea ?? ""}))
      AND ("district" IS NULL OR lower("district") = lower(${district ?? ""}))
      AND ("hazardTypes" @> ARRAY[${hazardType}]::TEXT[] OR "hazardTypes" @> ARRAY['*']::TEXT[])
    ORDER BY
      CASE WHEN "district" IS NOT NULL THEN 2 ELSE 0 END +
      CASE WHEN "adminArea" IS NOT NULL THEN 1 ELSE 0 END DESC,
      "createdAt" ASC
    LIMIT 1
  `;
  const centerId = centers[0]?.id ?? null;
  if (centerId) {
    await prisma.$executeRaw`
      UPDATE "ShieldHazardReport"
      SET "assignedCenterId" = ${centerId}, "assignedAt" = CURRENT_TIMESTAMP
      WHERE "id" = ${reportId}
    `;
  }
  return centerId;
}
