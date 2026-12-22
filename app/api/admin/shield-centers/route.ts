import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { ensureShieldNetworkTables } from "@/lib/shield-network";

export const runtime = "nodejs";

const schema = z.object({
  name: z.string().trim().min(3).max(140),
  countryCode: z.string().trim().length(2).regex(/^[A-Za-z]{2}$/),
  adminArea: z.string().trim().max(120).nullable().optional(),
  district: z.string().trim().max(120).nullable().optional(),
  agencyType: z.enum(["POLICE", "FIRE", "MEDICAL", "DISASTER", "CAMPUS", "GENERAL"]),
  hazardTypes: z.array(z.string().trim().min(2).max(40)).min(1).max(12).default(["*"]),
  contactEmail: z.string().trim().email().max(180).nullable().optional(),
  managerEmail: z.string().trim().email().max(180),
});

export async function GET() {
  const admin = await getCurrentUser();
  if (!admin || admin.role !== "ADMIN") return NextResponse.json({ error: "Administrator access required." }, { status: 403 });
  try {
    await ensureShieldNetworkTables();
    const centers = await prisma.$queryRaw<Array<Record<string, unknown>>>`
      SELECT c."id", c."name", c."countryCode", c."adminArea", c."district", c."agencyType",
        c."hazardTypes", c."contactEmail", c."isActive", c."createdAt",
        u."name" AS "managerName", u."email" AS "managerEmail",
        (SELECT COUNT(*)::int FROM "ShieldHazardReport" r WHERE r."assignedCenterId" = c."id") AS "assignedReports"
      FROM "ShieldSafetyCenter" c
      LEFT JOIN "ShieldSafetyCenterMember" m ON m."centerId" = c."id" AND m."role" = 'MANAGER'
      LEFT JOIN "User" u ON u."id" = m."userId"
      ORDER BY c."countryCode", c."adminArea", c."name"
    `;
    return NextResponse.json({ centers });
  } catch {
    return NextResponse.json({ error: "Safety center registry is temporarily unavailable." }, { status: 503 });
  }
}

export async function POST(request: Request) {
  const admin = await getCurrentUser();
  if (!admin || admin.role !== "ADMIN") return NextResponse.json({ error: "Administrator access required." }, { status: 403 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Check center details and manager email." }, { status: 400 });
  try {
    await ensureShieldNetworkTables();
    const manager = await prisma.user.findUnique({ where: { email: parsed.data.managerEmail.toLowerCase() }, select: { id: true, isActive: true } });
    if (!manager || !manager.isActive) return NextResponse.json({ error: "Manager must have an active NEXUS account before being assigned." }, { status: 404 });
    const id = randomUUID();
    await prisma.$executeRaw`
      INSERT INTO "ShieldSafetyCenter"
        ("id","name","countryCode","adminArea","district","agencyType","hazardTypes","contactEmail","createdById")
      VALUES (${id},${parsed.data.name},upper(${parsed.data.countryCode}),${parsed.data.adminArea ?? null},
        ${parsed.data.district ?? null},${parsed.data.agencyType},${parsed.data.hazardTypes},
        ${parsed.data.contactEmail ?? null},${admin.id})
    `;
    await prisma.$executeRaw`
      INSERT INTO "ShieldSafetyCenterMember" ("id","centerId","userId","role")
      VALUES (${randomUUID()},${id},${manager.id},'MANAGER')
    `;
    await prisma.auditLog.create({ data: {
      actorId: admin.id, action: "SHIELD_CENTER_CREATED", entityType: "ShieldSafetyCenter", entityId: id,
      metadata: { name: parsed.data.name, countryCode: parsed.data.countryCode.toUpperCase(), managerEmail: parsed.data.managerEmail.toLowerCase() }
    }});
    return NextResponse.json({ success: true, centerId: id }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Could not create safety center. Please retry." }, { status: 503 });
  }
}
