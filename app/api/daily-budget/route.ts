import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { hasBudgetPremiumAccess } from "@/lib/budget-access";

function todayRange() {
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Dar_es_Salaam" }).format(new Date());
  const start = new Date(day + "T00:00:00+03:00");
  return { start, end: new Date(start.getTime() + 24 * 60 * 60 * 1000) };
}

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Tafadhali ingia tena." }, { status: 401 });
  if (!hasBudgetPremiumAccess(user)) return NextResponse.json({ error: "Smart Budget Manager ni kipengele cha NEXUS Premium." }, { status: 403 });
  const { start, end } = todayRange();
  const weekStart = new Date(start.getTime() - 6 * 24 * 60 * 60 * 1000);
  const [budget, expenses, total, weekExpenses] = await Promise.all([
    prisma.dailyBudget.findUnique({ where: { userId: user.id } }),
    prisma.expense.findMany({ where: { userId: user.id, createdAt: { gte: start, lt: end } }, orderBy: { createdAt: "desc" } }),
    prisma.expense.aggregate({ where: { userId: user.id, createdAt: { gte: start, lt: end } }, _sum: { amount: true } }),
    prisma.expense.findMany({
      where: { userId: user.id, createdAt: { gte: weekStart, lt: end } },
      select: { amount: true, category: true, createdAt: true },
      orderBy: { createdAt: "asc" },
    }),
  ]);

  // Group using Tanzania's local calendar date, not the server's UTC date.
  const localDay = (value: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Dar_es_Salaam" }).format(value);
  const dayTotals = new Map<string, number>();
  const categoryTotals = new Map<string, number>();
  for (let offset = 0; offset < 7; offset++) {
    const day = new Date(weekStart.getTime() + offset * 24 * 60 * 60 * 1000);
    dayTotals.set(localDay(day), 0);
  }
  for (const expense of weekExpenses) {
    const day = localDay(expense.createdAt);
    dayTotals.set(day, (dayTotals.get(day) || 0) + expense.amount);
    categoryTotals.set(expense.category, (categoryTotals.get(expense.category) || 0) + expense.amount);
  }
  const weeklyTotal = weekExpenses.reduce((sum, expense) => sum + expense.amount, 0);
  const weeklySummary = {
    total: weeklyTotal,
    dailyAverage: Math.round(weeklyTotal / 7),
    days: Array.from(dayTotals, ([date, amount]) => ({ date, amount })),
    categories: Array.from(categoryTotals, ([category, amount]) => ({ category, amount })).sort((a, b) => b.amount - a.amount),
  };
  return NextResponse.json({
    budget,
    expenses,
    spentToday: total._sum.amount || 0,
    day: localDay(start),
    weeklySummary,
  });
}

const schema = z.object({
  dailyLimit: z.number().int().positive().max(1000000000),
  alertAtPercent: z.number().int().min(50).max(95).default(80),
});
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Tafadhali ingia tena." }, { status: 401 });
  if (!hasBudgetPremiumAccess(user)) return NextResponse.json({ error: "Smart Budget Manager ni kipengele cha NEXUS Premium." }, { status: 403 });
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
