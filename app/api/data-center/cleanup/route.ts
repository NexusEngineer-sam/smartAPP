import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { hashToken } from "@/lib/auth";

async function getAdmin(request: Request) {
  const header = request.headers.get("authorization") || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (!token) return null;
  const session = await prisma.session.findUnique({ where: { tokenHash: hashToken(token) }, include: { user: true } });
  if (!session || session.expiresAt.getTime() < Date.now() || !session.user.isActive || session.user.role !== "ADMIN") return null;
  return session.user;
}

export async function GET(request: Request) {
  const admin = await getAdmin(request);
  if (!admin) return NextResponse.json({ error: "Admin session expired." }, { status: 401 });
  const [announcements, ads, videos, classMessages] = await Promise.all([
    prisma.announcement.findMany({ take: 100, orderBy: { createdAt: "desc" }, select: { id: true, title: true, createdAt: true } }),
    prisma.adCampaign.findMany({ take: 100, orderBy: { createdAt: "desc" }, select: { id: true, title: true, businessName: true, status: true, createdAt: true } }),
    prisma.campusVideo.findMany({ take: 100, orderBy: { createdAt: "desc" }, select: { id: true, caption: true, status: true, createdAt: true, user: { select: { name: true } } } }),
    prisma.classMessage.findMany({ take: 100, orderBy: { createdAt: "desc" }, select: { id: true, title: true, createdAt: true, sender: { select: { name: true } }, campusClass: { select: { name: true } } } }),
  ]);
  return NextResponse.json({ announcements, ads, videos, classMessages });
}

const deleteSchema = z.object({ type: z.enum(["ANNOUNCEMENT", "AD", "VIDEO", "CLASS_MESSAGE"]), id: z.string().cuid() });
export async function DELETE(request: Request) {
  const admin = await getAdmin(request);
  if (!admin) return NextResponse.json({ error: "Admin session expired." }, { status: 401 });
  const parsed = deleteSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid item selection." }, { status: 400 });
  const { type, id } = parsed.data;
  try {
    let entityType = "";
    if (type === "ANNOUNCEMENT") {
      const item = await prisma.announcement.findUnique({ where: { id }, select: { id: true } });
      if (!item) return NextResponse.json({ error: "Announcement not found." }, { status: 404 });
      await prisma.$transaction([
        prisma.notification.deleteMany({ where: { dedupeKey: { startsWith: `dc-announcement:${id}:` } } }),
        prisma.announcement.delete({ where: { id } }),
      ]);
      entityType = "Announcement";
    } else if (type === "AD") {
      if (!await prisma.adCampaign.findUnique({ where: { id }, select: { id: true } })) return NextResponse.json({ error: "Advertisement not found." }, { status: 404 });
      await prisma.adCampaign.delete({ where: { id } });
      entityType = "AdCampaign";
    } else if (type === "VIDEO") {
      if (!await prisma.campusVideo.findUnique({ where: { id }, select: { id: true } })) return NextResponse.json({ error: "Video not found." }, { status: 404 });
      await prisma.campusVideo.delete({ where: { id } });
      entityType = "CampusVideo";
    } else {
      if (!await prisma.classMessage.findUnique({ where: { id }, select: { id: true } })) return NextResponse.json({ error: "Class message not found." }, { status: 404 });
      await prisma.classMessage.delete({ where: { id } });
      entityType = "ClassMessage";
    }
    await prisma.auditLog.create({ data: { actorId: admin.id, action: "DATA_CENTER_CONTENT_DELETED", entityType, entityId: id, metadata: { source: "DATA_CENTER", type } } });
    return NextResponse.json({ ok: true, type, id });
  } catch (error) {
    console.error("DATA_CENTER_DELETE_ERROR", error);
    return NextResponse.json({ error: "Imeshindikana kufuta kipengee. Jaribu tena." }, { status: 503 });
  }
}
