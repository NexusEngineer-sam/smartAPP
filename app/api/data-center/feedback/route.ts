import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { hashToken } from "@/lib/auth";
import { sendPushToUser } from "@/lib/push";

async function rootOwner(request: Request) {
  const header = request.headers.get("authorization") || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (!token) return null;
  const session = await prisma.session.findUnique({ where: { tokenHash: hashToken(token) }, include: { user: true } });
  const ownerEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  if (!session || session.expiresAt.getTime() < Date.now() || !session.user.isActive ||
      session.user.role !== "ADMIN" || !ownerEmail || session.user.email.toLowerCase() !== ownerEmail) return null;
  return session.user;
}

export async function GET(request: Request) {
  const owner = await rootOwner(request);
  if (!owner) return NextResponse.json({ error: "ROOT OWNER access required." }, { status: 403 });
  const items = await prisma.developerFeedback.findMany({
    include: { user: { select: { id: true, name: true, email: true, nexusId: true } } },
    orderBy: { createdAt: "desc" }, take: 200,
  });
  return NextResponse.json({ items, openCount: items.filter(x => x.status === "OPEN").length, total: items.length });
}

const schema = z.object({
  id: z.string().min(1),
  status: z.enum(["OPEN", "IN_PROGRESS", "RESOLVED", "CLOSED"]),
  adminReply: z.string().trim().max(3000).optional().default(""),
});

export async function PATCH(request: Request) {
  const owner = await rootOwner(request);
  if (!owner) return NextResponse.json({ error: "ROOT OWNER access required." }, { status: 403 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Taarifa za feedback si sahihi." }, { status: 400 });
  const existing = await prisma.developerFeedback.findUnique({ where: { id: parsed.data.id }, select: { id: true, userId: true, title: true, status: true, adminReply: true } });
  if (!existing) return NextResponse.json({ error: "Feedback haijapatikana." }, { status: 404 });
  const nextReply = parsed.data.adminReply || "";
  const replyChanged = nextReply !== (existing.adminReply || "");
  const statusChanged = parsed.data.status !== existing.status;
  const replied = Boolean(nextReply);
  const item = await prisma.developerFeedback.update({
    where: { id: existing.id },
    data: { status: parsed.data.status, adminReply: nextReply || null, repliedAt: replied ? (replyChanged ? new Date() : undefined) : null },
    include: { user: { select: { id: true, name: true, email: true, nexusId: true } } },
  });
  // Notify only for a real reply/status change; repeat saves do not spam users.
  if ((replyChanged && replied) || statusChanged) {
    const title = replyChanged && replied ? "Developer amejibu maoni yako" : "Hali ya maoni yako imebadilika";
    const body = replyChanged && replied ? `Jibu limepatikana kwa: ${existing.title}` : `${existing.title}: ${parsed.data.status}`;
    const dedupeKey = `developer-feedback-update:${item.id}:${item.updatedAt.getTime()}`;
    await prisma.notification.upsert({
      where: { dedupeKey },
      update: {},
      create: { userId: existing.userId, title, body, channel: "IN_APP", status: "SENT", dedupeKey, sentAt: new Date() },
    });
    try { await sendPushToUser(existing.userId, title, body, "/feedback"); } catch { /* In-app alert remains available. */ }
  }
  return NextResponse.json({ success: true, item });
}
