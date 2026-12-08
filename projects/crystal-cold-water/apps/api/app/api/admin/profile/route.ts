import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";

const imageField = z.string().max(1_000_000).refine((v) => v === "" || v.startsWith("https://") || v.startsWith("http://") || /^data:image\/(png|jpeg|jpg|webp);base64,/i.test(v), "Picha si sahihi.");

const schema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  phone: z.string().trim().max(30).optional().nullable(),
  jobTitle: z.string().trim().max(80).optional().nullable(),
  avatarUrl: imageField.optional().nullable(),
  companyName: z.string().trim().min(2).max(150).optional(),
  tagline: z.string().max(200).optional().nullable(),
  description: z.string().max(3000).optional().nullable(),
  logoUrl: imageField.optional().nullable(),
  coverImageUrl: imageField.optional().nullable(),
  contactEmail: z.string().email().max(190).optional().or(z.literal("")).nullable(),
  companyPhone: z.string().max(30).optional().nullable(),
  whatsapp: z.string().max(30).optional().nullable(),
  address: z.string().max(250).optional(),
  openingHours: z.string().max(300).optional().nullable(),
  deliveryAreas: z.string().max(1000).optional().nullable(),
  facebookUrl: z.string().url().max(1000).optional().or(z.literal("")).nullable(),
  instagramUrl: z.string().url().max(1000).optional().or(z.literal("")).nullable(),
  websiteUrl: z.string().url().max(1000).optional().or(z.literal("")).nullable()
});

export async function GET() {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Huna ruhusa." }, { status: 403 });
  const [user, company] = await Promise.all([
    prisma.user.findUnique({ where: { id: admin.id }, select: { id: true, name: true, email: true, phone: true, jobTitle: true, avatarUrl: true, role: true } }),
    prisma.companyProfile.findUnique({ where: { id: "main" } })
  ]);
  return NextResponse.json({ user, company });
}

export async function PUT(req: NextRequest) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Huna ruhusa." }, { status: 403 });
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Baadhi ya taarifa si sahihi." }, { status: 400 });
  const p = parsed.data;
  const userData = { name: p.name, phone: p.phone, jobTitle: p.jobTitle, avatarUrl: p.avatarUrl || null };
  await prisma.user.update({ where: { id: admin.id }, data: userData });
  const company = await prisma.companyProfile.upsert({
    where: { id: "main" },
    create: { id: "main", companyName: p.companyName || "CRYSTAL COLD WATER COMPANY", tagline: p.tagline, description: p.description, logoUrl: p.logoUrl || null, coverImageUrl: p.coverImageUrl || null, contactEmail: p.contactEmail || null, phone: p.companyPhone, whatsapp: p.whatsapp, address: p.address || "Moshono, Arusha, Tanzania", openingHours: p.openingHours, deliveryAreas: p.deliveryAreas, facebookUrl: p.facebookUrl || null, instagramUrl: p.instagramUrl || null, websiteUrl: p.websiteUrl || null },
    update: { companyName: p.companyName, tagline: p.tagline, description: p.description, logoUrl: p.logoUrl || null, coverImageUrl: p.coverImageUrl || null, contactEmail: p.contactEmail || null, phone: p.companyPhone, whatsapp: p.whatsapp, address: p.address, openingHours: p.openingHours, deliveryAreas: p.deliveryAreas, facebookUrl: p.facebookUrl || null, instagramUrl: p.instagramUrl || null, websiteUrl: p.websiteUrl || null }
  });
  return NextResponse.json({ saved: true, company });
}
