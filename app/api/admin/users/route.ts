import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

const ownerEmail = () => process.env.ADMIN_EMAIL?.trim().toLowerCase() ?? "";

export async function GET() {
  const admin = await getCurrentUser();
  if (!admin || admin.role !== "ADMIN") return NextResponse.json({ error: "Administrator access required." }, { status: 403 });
  const rootEmail = ownerEmail();
  const [users, totalStudents, totalLecturers, totalReps, totalAdmins] = await Promise.all([
    prisma.user.findMany({ orderBy: { createdAt: "desc" }, take: 200, select: { id: true, name: true, email: true, role: true, isActive: true, createdAt: true } }),
    prisma.user.count({ where: { role: "STUDENT" } }),
    prisma.user.count({ where: { role: "LECTURER" } }),
    prisma.user.count({ where: { role: "CLASS_REP" } }),
    prisma.user.count({ where: { role: "ADMIN" } }),
  ]);
  return NextResponse.json({
    users: users.map(user => ({ ...user, isRootOwner: Boolean(rootEmail) && user.email.toLowerCase() === rootEmail })),
    metrics: { totalUsers: totalStudents + totalLecturers + totalReps + totalAdmins, totalStudents, totalLecturers, totalReps, totalAdmins },
    currentAdminIsRootOwner: Boolean(rootEmail) && admin.email.toLowerCase() === rootEmail,
  });
}

const schema = z.object({
  userId: z.string().cuid(),
  isActive: z.boolean().optional(),
  role: z.enum(["STUDENT", "LECTURER", "CLASS_REP", "ADMIN"]).optional(),
  reason: z.string().trim().max(500).optional(),
}).refine(data => data.isActive !== undefined || data.role !== undefined, { message: "Provide an account status or role change." })
  .refine(data => data.isActive !== false || Boolean(data.reason?.trim()), { message: "A suspension reason is required." });

export async function PATCH(request: Request) {
  const admin = await getCurrentUser();
  if (!admin || admin.role !== "ADMIN") return NextResponse.json({ error: "Administrator access required." }, { status: 403 });
  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid user update." }, { status: 400 });

  const root = ownerEmail();
  const actorIsRoot = Boolean(root) && admin.email.toLowerCase() === root;
  const target = await prisma.user.findUnique({ where: { id: parsed.data.userId }, select: { id: true, email: true, role: true } });
  if (!target) return NextResponse.json({ error: "User not found." }, { status: 404 });
  const targetIsRoot = Boolean(root) && target.email.toLowerCase() === root;

  if (targetIsRoot && !actorIsRoot) {
    return NextResponse.json({ error: "ROOT OWNER account is protected. Only the configured owner can manage this account." }, { status: 403 });
  }
  if (!actorIsRoot && parsed.data.role === "ADMIN") {
    return NextResponse.json({ error: "Only the ROOT OWNER can grant administrator access." }, { status: 403 });
  }
  if (targetIsRoot && (parsed.data.isActive === false || (parsed.data.role && parsed.data.role !== "ADMIN"))) {
    return NextResponse.json({ error: "ROOT OWNER cannot be suspended or demoted through user management." }, { status: 400 });
  }
  if (parsed.data.userId === admin.id && (parsed.data.isActive === false || (parsed.data.role && parsed.data.role !== "ADMIN"))) {
    return NextResponse.json({ error: "You cannot suspend or demote your own administrator account." }, { status: 400 });
  }

  const { userId, reason, ...changes } = parsed.data;
  const user = await prisma.user.update({ where: { id: userId }, data: changes, select: { id: true, name: true, email: true, role: true, isActive: true } });
  if (changes.isActive === false) {
    // Revoke existing sessions immediately; the account will receive the suspension notice on its next sign-in.
    await prisma.session.deleteMany({ where: { userId } });
  }
  const action = changes.role ? "USER_ROLE_CHANGED" : changes.isActive ? "USER_ACTIVATED" : "USER_DEACTIVATED";
  await prisma.auditLog.create({ data: { actorId: admin.id, action, entityType: "User", entityId: user.id, metadata: { role: changes.role ?? null, isActive: changes.isActive ?? null, reason: reason ?? null, targetIsRootOwner: targetIsRoot } } });
  return NextResponse.json({ user: { ...user, isRootOwner: targetIsRoot } });
}
