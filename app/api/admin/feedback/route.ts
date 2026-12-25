import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

const updateSchema = z.object({
  id: z.string().min(1),
  status: z.enum(["OPEN", "IN_PROGRESS", "RESOLVED", "CLOSED"]),
  adminReply: z.string().trim().max(3000).optional().default(""),
});

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Tafadhali ingia tena." }, { status: 401 });
  if (user.role !== "ADMIN") return NextResponse.json({ error: "Huna ruhusa." }, { status: 403 });
  const items = await prisma.developerFeedback.findMany({
    include: { user: { select: { name: true, email: true, nexusId: true } } },
    orderBy: [{ status: "asc" }, { createdAt: "desc" }],
    take: 200,
  });
  return NextResponse.json({ items });
}

export async function PATCH(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Tafadhali ingia tena." }, { status: 401 });
  if (user.role !== "ADMIN") return NextResponse.json({ error: "Huna ruhusa." }, { status: 403 });
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Taarifa si sahihi." }, { status: 400 }); }
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Taarifa za jibu si sahihi." }, { status: 400 });
  const item = await prisma.developerFeedback.update({
    where: { id: parsed.data.id },
    data: { status: parsed.data.status, adminReply: parsed.data.adminReply || null, repliedAt: parsed.data.adminReply ? new Date() : null },
  });
  return NextResponse.json({ success: true, item });
}
