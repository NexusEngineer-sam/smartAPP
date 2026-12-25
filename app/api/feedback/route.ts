import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

const feedbackSchema = z.object({
  category: z.enum(["IDEA", "BUG", "UI_UX", "OTHER"]),
  title: z.string().trim().min(4).max(120),
  message: z.string().trim().min(10).max(3000),
});

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Tafadhali ingia tena." }, { status: 401 });
  const items = await prisma.developerFeedback.findMany({
    where: { userId: user.id },
    select: { id: true, category: true, title: true, message: true, status: true, adminReply: true, repliedAt: true, createdAt: true },
    orderBy: { createdAt: "desc" },
    take: 30,
  });
  return NextResponse.json({ items });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Tafadhali ingia tena." }, { status: 401 });
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Taarifa si sahihi." }, { status: 400 }); }
  const parsed = feedbackSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Jaza kichwa na maelezo kwa usahihi." }, { status: 400 });
  const recent = await prisma.developerFeedback.count({ where: { userId: user.id, createdAt: { gte: new Date(Date.now() - 60 * 60 * 1000) } } });
  if (recent >= 5) return NextResponse.json({ error: "Umetuma maoni mengi ndani ya saa moja. Jaribu baadaye." }, { status: 429 });
  const item = await prisma.developerFeedback.create({ data: { userId: user.id, ...parsed.data } });
  return NextResponse.json({ success: true, item }, { status: 201 });
}
