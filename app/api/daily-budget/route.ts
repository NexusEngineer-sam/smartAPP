import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

function todayRange() {
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Dar_es_Salaam" }).format(new Date());
  const start = new Date(day + "T00:00:00+03:00");
  return { start, end: new Date(start.getTime() + 24 * 60 * 60 * 1000) };
}

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Tafadhali ingia tena." }, { status: 401 });
  const { start, end } = todayRange();
  const [budget, expenses, total] = await Promise.all([
    prisma.dailyBudget.findUnique({ where: { userId: user.id } }),
    prisma.expense.findMany({ where: { userId: user.id, createdAt: { gte: start, lt: end } }, orderBy: { createdAt: "desc" } }),
    prisma.expense.aggregate({ where: { userId: user.id, createdAt: { gte: start, lt: end } }, _sum: { amount: true } }),
  ]);
  return NextResponse.json({ budget, expenses, spentToday: total._sum.amount || 0, day: start.toISOString().slice(0, 10) });
}

const schema = z.object({
  dailyLimit: z.number().int().positive().max(1000000000),
  alertAtPercent: z.number().int().min(50).max(95).default(80),
});
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Tafadhali ingia tena." }, { status: 401 });
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Taarifa si sahihi." }, { status: 400 }); }
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Weka bajeti sahihi ya siku." }, { status: 400 });
  const budget = await prisma.dailyBudget.upsert({
    where: { userId: user.id },
    create: { userId: user.id, ...parsed.data, timeZone: "Africa/Dar_es_Salaam" },
    update: parsed.data,
  });
  return NextResponse.json({ budget });
}
