import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { hasBudgetPremiumAccess } from "@/lib/budget-access";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Tafadhali ingia tena." }, { status: 401 });
  return NextResponse.json({ hasAccess: hasBudgetPremiumAccess(user), isAdmin: user.role === "ADMIN", premiumUntil: user.budgetPremiumUntil });
}

const grantSchema = z.object({ email: z.string().email(), days: z.number().int().min(1).max(3650) });
export async function POST(request: Request) {
  const admin = await getCurrentUser();
  if (!admin) return NextResponse.json({ error: "Tafadhali ingia tena." }, { status: 401 });
  if (admin.role !== "ADMIN") return NextResponse.json({ error: "Huruhusiwi kufanya kitendo hiki." }, { status: 403 });
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Taarifa si sahihi." }, { status: 400 }); }
  const parsed = grantSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Weka email na idadi sahihi ya siku." }, { status: 400 });
  const premiumUntil = new Date(Date.now() + parsed.data.days * 24 * 60 * 60 * 1000);
  try {
    const user = await prisma.user.update({ where: { email: parsed.data.email.toLowerCase() }, data: { budgetPremiumUntil: premiumUntil }, select: { id: true, email: true, budgetPremiumUntil: true } });
    return NextResponse.json({ success: true, user });
  } catch {
    return NextResponse.json({ error: "Akaunti haijapatikana." }, { status: 404 });
  }
}
