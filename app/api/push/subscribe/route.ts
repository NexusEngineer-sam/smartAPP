import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { getVapidConfig, sendPushToUser } from "@/lib/push";

const schema = z.object({
  endpoint: z.string().url().max(3000).refine((value) => new URL(value).protocol === "https:", "Push endpoint must use HTTPS."),
  keys: z.object({ p256dh: z.string().min(20).max(500), auth: z.string().min(10).max(200) }),
});

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid device subscription." }, { status: 400 });
  const { endpoint, keys } = parsed.data;

  // A browser push endpoint belongs to the account that registered it.
  // Never let a different signed-in account silently take over an existing device endpoint.
  const existing = await prisma.pushSubscription.findUnique({ where: { endpoint }, select: { id: true, userId: true } });
  if (existing && existing.userId !== user.id) {
    return NextResponse.json({ error: "This device subscription is already linked to another account. Disable alerts there before linking it here." }, { status: 409 });
  }

  if (existing) {
    await prisma.pushSubscription.update({
      where: { endpoint },
      data: { p256dh: keys.p256dh, auth: keys.auth },
    });
  } else {
    await prisma.pushSubscription.create({
      data: { userId: user.id, endpoint, p256dh: keys.p256dh, auth: keys.auth },
    });
  }

  const pushConfigured = getVapidConfig() !== null;
  let pushSent = 0;
  if (pushConfigured) {
    try {
      const result = await sendPushToUser(
        user.id,
        "NEXUS alerts zimewashwa",
        "Simu hii imeunganishwa kupokea taarifa za NEXUS.",
        "/"
      );
      pushSent = result.sent;
    } catch (error) {
      console.error("Push test delivery failed:", error);
    }
  }

  return NextResponse.json({ ok: true, pushConfigured, pushSent });
}

export async function DELETE(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  const parsed = z.object({ endpoint: z.string().url() }).safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid endpoint." }, { status: 400 });
  await prisma.pushSubscription.deleteMany({ where: { userId: user.id, endpoint: parsed.data.endpoint } });
  return NextResponse.json({ ok: true });
}
