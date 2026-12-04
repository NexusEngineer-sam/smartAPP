import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

async function getAssignedClass(userId: string) {
  return prisma.campusClass.findUnique({
    where: { representativeId: userId },
    select: { id: true, name: true, members: { where: { role: "STUDENT", isActive: true }, select: { id: true, name: true, email: true }, orderBy: { name: "asc" } } }
  });
}

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user || user.role !== "CLASS_REP") return NextResponse.json({ error: "Class representative access required." }, { status: 403 });
  const campusClass = await getAssignedClass(user.id);
  if (!campusClass) return NextResponse.json({ error: "You have not been assigned to a class. Contact the administrator." }, { status: 403 });
  const q = new URL(request.url).searchParams.get("q")?.trim() ?? "";
  const candidates = q.length < 2 ? [] : await prisma.user.findMany({
    where: { isActive: true, role: "STUDENT", classGroupId: null, id: { not: user.id }, OR: [{ name: { contains: q, mode: "insensitive" } }, { email: { contains: q, mode: "insensitive" } }] },
    select: { id: true, name: true, email: true }, orderBy: { name: "asc" }, take: 20
  });
  return NextResponse.json({ className: campusClass.name, members: campusClass.members, candidates });
}

const schema = z.object({ studentId: z.string().cuid() });

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user || user.role !== "CLASS_REP") return NextResponse.json({ error: "Class representative access required." }, { status: 403 });
  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: "Choose a valid student account." }, { status: 400 });
  const campusClass = await prisma.campusClass.findUnique({ where: { representativeId: user.id }, select: { id: true, name: true } });
  if (!campusClass) return NextResponse.json({ error: "You have not been assigned to a class. Contact the administrator." }, { status: 403 });
  const student = await prisma.user.findUnique({ where: { id: parsed.data.studentId }, select: { id: true, name: true, role: true, isActive: true, classGroupId: true } });
  if (!student || student.role !== "STUDENT" || !student.isActive) return NextResponse.json({ error: "Only active student accounts can be added." }, { status: 400 });
  if (student.classGroupId === campusClass.id) return NextResponse.json({ error: "This student is already in your class." }, { status: 409 });
  if (student.classGroupId) return NextResponse.json({ error: "This student is already assigned to another class. Ask the administrator to move them." }, { status: 409 });
  try {
    await prisma.$transaction(async tx => {
      const changed = await tx.user.updateMany({ where: { id: student.id, role: "STUDENT", isActive: true, classGroupId: null }, data: { classGroupId: campusClass.id } });
      if (changed.count !== 1) throw new Error("STUDENT_ASSIGNMENT_CONFLICT");
      await tx.auditLog.create({ data: { actorId: user.id, action: "CLASS_REP_ADDED_STUDENT", entityType: "CampusClass", entityId: campusClass.id, metadata: { studentId: student.id, className: campusClass.name } } });
    });
  } catch {
    return NextResponse.json({ error: "Student was assigned elsewhere or could not be added. Refresh and try again." }, { status: 409 });
  }
  const updated = await prisma.user.findUnique({ where: { id: student.id }, select: { id: true, name: true, email: true, classGroupId: true } });
  if (updated?.classGroupId !== campusClass.id) return NextResponse.json({ error: "Student could not be added. Refresh and try again." }, { status: 409 });
  return NextResponse.json({ student: updated, className: campusClass.name }, { status: 201 });
}
