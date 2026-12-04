import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { hashToken } from "@/lib/auth";
import { sendPushToUser } from "@/lib/push";

async function getAdmin(request: Request) {
  const header = request.headers.get("authorization") || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (!token) return null;
  const session = await prisma.session.findUnique({ where: { tokenHash: hashToken(token) }, include: { user: true } });
  if (!session || session.expiresAt.getTime() < Date.now() || !session.user.isActive || session.user.role !== "ADMIN") return null;
  return session.user;
}

const sendSchema = z.object({
  title: z.string().trim().min(3).max(120),
  body: z.string().trim().min(3).max(2000),
  audience: z.enum(["ALL", "UNIVERSITY", "COURSE"]).default("ALL"),
  university: z.string().trim().max(140).optional(),
  course: z.string().trim().max(140).optional(),
  priority: z.enum(["NORMAL", "HIGH"]).default("NORMAL"),
  url: z.string().trim().max(500).optional(),
});

export async function GET(request: Request) {
  const admin = await getAdmin(request);
  if (!admin) return NextResponse.json({ error: "Admin session expired." }, { status: 401 });
  const items = await prisma.announcement.findMany({ orderBy: { createdAt: "desc" }, take: 30 });
  return NextResponse.json({ announcements: items });
}

export async function POST(request: Request) {
  const admin = await getAdmin(request);
  if (!admin) return NextResponse.json({ error: "Admin session expired." }, { status: 401 });
  const parsed = sendSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Jaza kichwa na ujumbe sahihi (kichwa herufi 3+, ujumbe herufi 3+)." }, { status: 400 });
  const input = parsed.data;
  if (input.audience === "UNIVERSITY" && !input.university) return NextResponse.json({ error: "Chagua au andika chuo lengwa." }, { status: 400 });
  if (input.audience === "COURSE" && !input.course) return NextResponse.json({ error: "Andika course lengwa." }, { status: 400 });

  try {
    const where = {
      isActive: true,
      ...(input.audience === "UNIVERSITY" ? { university: { equals: input.university, mode: "insensitive" as const } } : {}),
      ...(input.audience === "COURSE" ? { course: { equals: input.course, mode: "insensitive" as const } } : {}),
    };
    const recipients = await prisma.user.findMany({ where, select: { id: true } });
    if (!recipients.length) return NextResponse.json({ error: "Hakuna watumiaji hai waliopatikana kwa kundi hilo." }, { status: 404 });

    const announcement = await prisma.announcement.create({
      data: { title: input.title, body: input.body, published: true },
    });
    const channel = input.priority === "HIGH" ? "PUSH" : "IN_APP";
    await prisma.notification.createMany({
      data: recipients.map(user => ({
        userId: user.id,
        title: input.title,
        body: input.body,
        channel,
        status: "QUEUED",
        dedupeKey: `dc-announcement:${announcement.id}:${user.id}`,
      })),
      skipDuplicates: true,
    });
    await prisma.auditLog.create({
      data: {
        actorId: admin.id,
        action: "DATA_CENTER_UPDATE_SENT",
        entityType: "ANNOUNCEMENT",
        entityId: announcement.id,
        metadata: { audience: input.audience, university: input.university || null, course: input.course || null, recipients: recipients.length, priority: input.priority },
      },
    });

    let pushSent = 0;
    let pushConfigured = false;
    if (input.priority === "HIGH") {
      const batches: typeof recipients[] = [];
      for (let i = 0; i < recipients.length; i += 25) batches.push(recipients.slice(i, i + 25));
      for (const batch of batches) {
        const results = await Promise.all(batch.map(user => sendPushToUser(user.id, input.title, input.body, input.url || "/").catch(() => ({ sent: 0, skipped: false }))));
        pushSent += results.reduce((sum, result) => sum + result.sent, 0);
        if (results.some(result => !result.skipped)) pushConfigured = true;
      }
    }
    return NextResponse.json({ ok: true, announcement, recipients: recipients.length, pushSent, pushConfigured }, { status: 201 });
  } catch (error) {
    console.error("DATA_CENTER_UPDATE_SEND_ERROR", error);
    return NextResponse.json({ error: "Imeshindikana kutuma update. Hakuna mabadiliko yaliyothibitishwa; jaribu tena baadaye." }, { status: 503 });
  }
}
