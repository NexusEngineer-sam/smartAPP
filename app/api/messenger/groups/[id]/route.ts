import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

type Context = { params: Promise<{ id: string }> };

const updateSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("rename"), title: z.string().trim().min(2).max(100) }),
  z.object({ action: z.literal("add"), participantNexusIds: z.array(z.string().trim().min(3).max(40)).min(1).max(49) }),
]);
const removeSchema = z.object({
  action: z.enum(["remove", "leave"]),
  participantId: z.string().cuid().optional(),
});

async function loadGroup(id: string) {
  return prisma.chatConversation.findFirst({
    where: { id, isGroup: true },
    include: { participants: { include: { user: { select: { id: true, name: true, nexusId: true, avatarUrl: true } } } } },
  });
}

export async function PATCH(request: Request, { params }: Context) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  const { id } = await params;
  const group = await loadGroup(id);
  if (!group || !group.participants.some((p) => p.userId === user.id))
    return NextResponse.json({ error: "Group not found." }, { status: 404 });
  if (group.createdById !== user.id)
    return NextResponse.json({ error: "Ni admin wa group pekee anayeweza kubadilisha mipangilio." }, { status: 403 });

  let raw: unknown;
  try { raw = await request.json(); } catch { return NextResponse.json({ error: "Invalid request." }, { status: 400 }); }
  const parsed = updateSchema.safeParse(raw);
  if (!parsed.success) return NextResponse.json({ error: "Taarifa za group si sahihi." }, { status: 400 });

  try {
    if (parsed.data.action === "rename") {
      const updated = await prisma.chatConversation.update({ where: { id }, data: { title: parsed.data.title, updatedAt: new Date() } });
      return NextResponse.json({ ok: true, title: updated.title });
    }

    const ids = [...new Set(parsed.data.participantNexusIds.map((value) => value.toUpperCase()))];
    if (ids.length !== parsed.data.participantNexusIds.length)
      return NextResponse.json({ error: "NEXUS ID imerudiwa." }, { status: 400 });
    const existingIds = new Set(group.participants.map((p) => p.userId));
    const people = await prisma.user.findMany({
      where: { nexusId: { in: ids }, isActive: true },
      select: { id: true, name: true, nexusId: true, avatarUrl: true },
    });
    if (people.length !== ids.length)
      return NextResponse.json({ error: "Baadhi ya NEXUS ID hazijapatikana au akaunti hazitumiki." }, { status: 404 });
    if (people.some((person) => existingIds.has(person.id)))
      return NextResponse.json({ error: "Mmoja au zaidi tayari ni washiriki wa group." }, { status: 409 });
    if (group.participants.length + people.length > 50)
      return NextResponse.json({ error: "Group lina kikomo cha washiriki 50." }, { status: 400 });

    await prisma.$transaction([
      prisma.chatParticipant.createMany({ data: people.map((person) => ({ conversationId: id, userId: person.id })) }),
      prisma.chatConversation.update({ where: { id }, data: { updatedAt: new Date() } }),
    ]);
    return NextResponse.json({ ok: true, added: people });
  } catch (error) {
    console.error("[messenger:groups:PATCH]", error);
    return NextResponse.json({ error: "Group halikuweza kubadilishwa. Jaribu tena." }, { status: 500 });
  }
}

export async function DELETE(request: Request, { params }: Context) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  const { id } = await params;
  const group = await loadGroup(id);
  if (!group || !group.participants.some((p) => p.userId === user.id))
    return NextResponse.json({ error: "Group not found." }, { status: 404 });

  let raw: unknown;
  try { raw = await request.json(); } catch { return NextResponse.json({ error: "Invalid request." }, { status: 400 }); }
  const parsed = removeSchema.safeParse(raw);
  if (!parsed.success) return NextResponse.json({ error: "Invalid group action." }, { status: 400 });

  const targetId = parsed.data.action === "leave" ? user.id : parsed.data.participantId;
  if (!targetId) return NextResponse.json({ error: "Chagua mshiriki wa kumtoa." }, { status: 400 });
  if (parsed.data.action === "remove" && group.createdById !== user.id)
    return NextResponse.json({ error: "Ni admin wa group pekee anayeweza kutoa washiriki." }, { status: 403 });
  if (parsed.data.action === "remove" && targetId === group.createdById)
    return NextResponse.json({ error: "Admin hawezi kujiondoa kwa kutumia remove. Tumia leave." }, { status: 400 });
  if (!group.participants.some((p) => p.userId === targetId))
    return NextResponse.json({ error: "Mshiriki hayupo kwenye group." }, { status: 404 });

  try {
    const remaining = group.participants.filter((p) => p.userId !== targetId).sort((a, b) => a.joinedAt.getTime() - b.joinedAt.getTime());
    await prisma.$transaction(async (tx) => {
      await tx.chatParticipant.delete({ where: { conversationId_userId: { conversationId: id, userId: targetId } } });
      if (group.createdById === targetId && remaining.length > 0) {
        await tx.chatConversation.update({ where: { id }, data: { createdById: remaining[0].userId, updatedAt: new Date() } });
      } else {
        await tx.chatConversation.update({ where: { id }, data: { updatedAt: new Date() } });
      }
      if (remaining.length === 0) await tx.chatConversation.delete({ where: { id } });
    });
    return NextResponse.json({ ok: true, left: parsed.data.action === "leave" });
  } catch (error) {
    console.error("[messenger:groups:DELETE]", error);
    return NextResponse.json({ error: "Hatua ya group haikufanikiwa. Jaribu tena." }, { status: 500 });
  }
}
