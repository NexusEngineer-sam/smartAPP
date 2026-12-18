import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { z } from "zod";

function getPriority(title: string, body: string, channel: string) {
  const text = `${title} ${body} ${channel}`.toLowerCase();
  if (/exam|examination|deadline|urgent|emergency|security|password|account|fee|payment|registration|timetable change|cancelled|canceled/.test(text)) return "HIGH";
  if (/class|lecture|course|assignment|test|quiz|event|announcement|campus|timetable|reminder/.test(text)) return "NORMAL";
  return "LOW";
}

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });

  const notifications = await prisma.notification.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    take: 50,
    include: { readState: { select: { readAt: true } } },
  });

  const enriched = notifications.map((item) => ({
    ...item,
    priority: getPriority(item.title, item.body, item.channel),
    readAt: item.readState?.readAt ?? null,
  }));

  return NextResponse.json({ notifications: enriched });
}

const markReadSchema = z.object({ ids: z.array(z.string().min(1).max(128)).min(1).max(50) });

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid request." }, { status: 400 }); }
  const parsed = markReadSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid notification selection." }, { status: 400 });
  const owned = await prisma.notification.findMany({
    where: { id: { in: [...new Set(parsed.data.ids)] }, userId: user.id },
    select: { id: true },
  });
  if (owned.length) {
    await prisma.notificationRead.createMany({
      data: owned.map(item => ({ notificationId: item.id, userId: user.id })),
      skipDuplicates: true,
    });
  }
  return NextResponse.json({ ok: true, markedRead: owned.length });
}
