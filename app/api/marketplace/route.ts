import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

const categories = ["Electronics", "Books", "Clothing", "Accommodation", "Services", "Other"] as const;
const listingSchema = z.object({
  title: z.string().trim().min(3).max(120),
  description: z.string().trim().min(8).max(1500),
  category: z.enum(categories),
  priceTzs: z.number().int().min(0).max(1_000_000_000),
  condition: z.enum(["NEW", "LIKE_NEW", "USED"]).default("USED"),
  imageUrl: z.string().trim().max(2000).optional().refine(value => !value || /^https:\/\//i.test(value), "Image URL must use HTTPS"),
  contact: z.string().trim().min(5).max(120),
});

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Ingia kwanza kuendelea." }, { status: 401 });
  const url = new URL(request.url);
  const category = url.searchParams.get("category");
  const q = (url.searchParams.get("q") || "").trim().slice(0, 80);
  const where = {
    status: "ACTIVE" as const,
    ...(category && categories.includes(category as typeof categories[number]) ? { category } : {}),
    ...(q ? { OR: [{ title: { contains: q, mode: "insensitive" as const } }, { description: { contains: q, mode: "insensitive" as const } }] } : {}),
  };
  const [listings, mine] = await Promise.all([
    prisma.marketplaceListing.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: 60,
      select: { id: true, title: true, description: true, category: true, priceTzs: true, condition: true, imageUrl: true, contact: true, status: true, createdAt: true, sellerId: true, seller: { select: { id: true, name: true, avatarUrl: true, university: true } } },
    }),
    prisma.marketplaceListing.count({ where: { sellerId: user.id } }),
  ]);
  return NextResponse.json({ listings, mine });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Ingia kwanza kuweka bidhaa." }, { status: 401 });
  const parsed = listingSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Tafadhali hakiki taarifa za bidhaa." }, { status: 400 });
  const listing = await prisma.marketplaceListing.create({
    data: { ...parsed.data, imageUrl: parsed.data.imageUrl || null, sellerId: user.id },
    select: { id: true, title: true, description: true, category: true, priceTzs: true, condition: true, imageUrl: true, contact: true, status: true, createdAt: true, sellerId: true, seller: { select: { id: true, name: true, avatarUrl: true, university: true } } },
  });
  await prisma.auditLog.create({ data: { actorId: user.id, action: "MARKETPLACE_LISTING_CREATED", entityType: "MarketplaceListing", entityId: listing.id } });
  return NextResponse.json({ listing }, { status: 201 });
}

export async function PATCH(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Ingia kwanza kuendelea." }, { status: 401 });
  const parsed = z.object({ id: z.string().cuid(), status: z.enum(["ACTIVE", "SOLD", "REMOVED"]) }).safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Taarifa si sahihi." }, { status: 400 });
  const existing = await prisma.marketplaceListing.findUnique({ where: { id: parsed.data.id }, select: { id: true, sellerId: true } });
  if (!existing) return NextResponse.json({ error: "Bidhaa haijapatikana." }, { status: 404 });
  if (existing.sellerId !== user.id && user.role !== "ADMIN") return NextResponse.json({ error: "Huna ruhusa ya kubadili bidhaa hii." }, { status: 403 });
  const listing = await prisma.marketplaceListing.update({ where: { id: existing.id }, data: { status: parsed.data.status } });
  await prisma.auditLog.create({ data: { actorId: user.id, action: "MARKETPLACE_LISTING_STATUS_CHANGED", entityType: "MarketplaceListing", entityId: listing.id, metadata: { status: listing.status } } });
  return NextResponse.json({ listing });
}
