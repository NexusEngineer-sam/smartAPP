import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { evaluateSamBotCapability } from "@/lib/ai/capabilities";

export const runtime = "nodejs";

const requestSchema = z.object({
  capability: z.enum(["READ_MY_PROFILE", "READ_MY_SCHEDULE", "READ_MY_EXPENSE_SUMMARY"]),
}).strict();

/** Read-only SAM BOT tools. Identity is derived exclusively from the server session. */
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });

  let body: unknown;
  try { body = await request.json(); }
  catch { return NextResponse.json({ error: "Invalid request body." }, { status: 400 }); }

  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Unsupported SAM BOT capability." }, { status: 400 });

  const decision = evaluateSamBotCapability({ capability: parsed.data.capability, authenticatedUserId: user.id });
  if (!decision.allowed) return NextResponse.json({ error: decision.reason, code: decision.code }, { status: 403 });

  try {
    switch (decision.capability) {
      case "READ_MY_PROFILE": {
        const profile = await prisma.user.findUnique({
          where: { id: user.id },
          select: { name: true, university: true, faculty: true, course: true, role: true },
        });
        return NextResponse.json({ capability: decision.capability, data: profile });
      }
      case "READ_MY_SCHEDULE": {
        const events = await prisma.timetableEvent.findMany({
          where: { isActive: true, recipients: { some: { userId: user.id } }, endsAt: { gte: new Date() } },
          orderBy: { startsAt: "asc" },
          take: 20,
          select: { title: true, courseCode: true, location: true, startsAt: true, endsAt: true },
        });
        return NextResponse.json({ capability: decision.capability, data: { events } });
      }
      case "READ_MY_EXPENSE_SUMMARY": {
        const [aggregate, recent] = await Promise.all([
          prisma.expense.aggregate({ where: { userId: user.id }, _sum: { amount: true }, _count: { _all: true } }),
          prisma.expense.findMany({
            where: { userId: user.id },
            orderBy: { createdAt: "desc" },
            take: 5,
            select: { title: true, category: true, amount: true, createdAt: true },
          }),
        ]);
        return NextResponse.json({
          capability: decision.capability,
          data: { totalRecordedTzs: aggregate._sum.amount ?? 0, recordCount: aggregate._count._all, recent },
        });
      }
    }
    return NextResponse.json({ error: "Unsupported SAM BOT capability." }, { status: 400 });
  } catch {
    console.error("SAM_BOT_READ_TOOL_ERROR", { capability: decision.capability });
    return NextResponse.json({ error: "SAM BOT could not retrieve this information." }, { status: 500 });
  }
}
