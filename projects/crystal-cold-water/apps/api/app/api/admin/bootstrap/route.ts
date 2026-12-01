import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { hash, startSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { hash as hashPassword } from "bcryptjs";

const imageField = z.string().max(1_000_000).refine((v) => v === "" || v.startsWith("https://") || v.startsWith("http://") || /^data:image\/(png|jpeg|jpg|webp);base64,/i.test(v), "Picha si sahihi.");

const schema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().email().max(190),
  phone: z.string().trim().min(7).max(30),
  jobTitle: z.string().trim().min(2).max(80).optional(),
  avatarUrl: imageField.optional(),
  password: z.string().min(12).max(72)
});

export async function GET() {
  const count = await prisma.user.count({ where: { role: { in: ["SUPER_ADMIN","MANAGER","ACCOUNTANT","SALES","PRODUCTION","INVENTORY","DELIVERY"] } } });
  return NextResponse.json({ setupRequired: count === 0 });
}

export async function POST(req: NextRequest) {
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Jaza taarifa zote kwa usahihi. Nenosiri liwe na herufi angalau 12." }, { status: 400 });
  const adminCount = await prisma.user.count({ where: { role: { in: ["SUPER_ADMIN","MANAGER","ACCOUNTANT","SALES","PRODUCTION","INVENTORY","DELIVERY"] } } });
  if (adminCount > 0) return NextResponse.json({ error: "Usajili wa awali umefungwa. Muombe SUPER_ADMIN akutengenezee akaunti." }, { status: 403 });
  const email = parsed.data.email.toLowerCase();
  if (await prisma.user.findUnique({ where: { email } })) return NextResponse.json({ error: "Email hii tayari imesajiliwa." }, { status: 409 });
  const user = await prisma.user.create({ data: { name: parsed.data.name, email, phone: parsed.data.phone, jobTitle: parsed.data.jobTitle, avatarUrl: parsed.data.avatarUrl || null, passwordHash: await hashPassword(parsed.data.password, 12), role: "SUPER_ADMIN" } });
  await startSession(user.id);
  await prisma.companyProfile.upsert({ where: { id: "main" }, create: { id: "main" }, update: {} });
  return NextResponse.json({ user: { id: user.id, name: user.name, email: user.email, role: user.role } }, { status: 201 });
}
