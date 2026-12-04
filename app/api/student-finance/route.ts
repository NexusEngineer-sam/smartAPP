import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Tafadhali ingia tena." }, { status: 401 });
  const [income, expenses, goal, incomeTotal, expenseTotal] = await Promise.all([
    prisma.studentIncome.findMany({ where: { userId: user.id }, orderBy: { receivedAt: "desc" }, take: 100 }),
    prisma.expense.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 100 }),
    prisma.studentSavingsGoal.findUnique({ where: { userId: user.id } }),
    prisma.studentIncome.aggregate({ where: { userId: user.id }, _sum: { amount: true } }),
    prisma.expense.aggregate({ where: { userId: user.id }, _sum: { amount: true } }),
  ]);
  const totalIncome = incomeTotal._sum.amount || 0;
  const totalExpenses = expenseTotal._sum.amount || 0;
  return NextResponse.json({ income, expenses, goal, totalIncome, totalExpenses, balance: totalIncome - totalExpenses });
}

const incomeSchema = z.object({
  action: z.literal("income"),
  title: z.string().trim().min(2).max(120),
  source: z.enum(["HESLB", "Family", "Business", "Work", "Other"]),
  amount: z.number().int().positive().max(1000000000),
});
const goalSchema = z.object({
  action: z.literal("goal"),
  title: z.string().trim().min(2).max(120),
  targetAmount: z.number().int().positive().max(1000000000),
  savedAmount: z.number().int().min(0).max(1000000000),
  targetDate: z.string().datetime().optional(),
});
const schema = z.discriminatedUnion("action", [incomeSchema, goalSchema]);

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Tafadhali ingia tena." }, { status: 401 });
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Taarifa si sahihi." }, { status: 400 }); }
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Jaza taarifa sahihi za fedha." }, { status: 400 });
  if (parsed.data.action === "income") {
    const entry = await prisma.studentIncome.create({ data: {
      userId: user.id, title: parsed.data.title, source: parsed.data.source, amount: parsed.data.amount,
    } });
    return NextResponse.json({ success: true, entry }, { status: 201 });
  }
  const goal = await prisma.studentSavingsGoal.upsert({
    where: { userId: user.id },
    create: { userId: user.id, title: parsed.data.title, targetAmount: parsed.data.targetAmount, savedAmount: parsed.data.savedAmount, targetDate: parsed.data.targetDate ? new Date(parsed.data.targetDate) : null },
    update: { title: parsed.data.title, targetAmount: parsed.data.targetAmount, savedAmount: parsed.data.savedAmount, targetDate: parsed.data.targetDate ? new Date(parsed.data.targetDate) : null },
  });
  return NextResponse.json({ success: true, goal });
}
