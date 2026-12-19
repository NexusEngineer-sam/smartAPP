import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

type Context = { params: Promise<{ id: string }> };
const schema = z.object({
  messageId: z.string().min(1).max(100),
  emoji: z.enum(["👍", "❤️", "😂", "😮", "😢", "🙏"]),
});

export async function POST(request: Request, { params }: Context) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Sign in required." }, { status: 401 });

    const { id: conversationId } = await params;
    const membership = await prisma.chatParticipant.findUnique({
      where: { conversationId_userId: { conversationId, userId: user.id } },
      select: { id: true },
    });
    if (!membership) return NextResponse.json({ error: "Conversation not found." }, { status: 404 });

    const conversation = await prisma.chatConversation.findUnique({
      where: { id: conversationId },
      select: { isGroup: true, requestStatus: true, participants: { select: { userId: true } } },
    });
    if (!conversation || conversation.isGroup || conversation.participants.length !== 2) {
      return NextResponse.json({ error: "Invalid private conversation." }, { status: 404 });
    }
    if (conversation.requestStatus !== "ACCEPTED") {
      return NextResponse.json({ error: "Accept the message request first." }, { status: 403 });
    }

    let body: unknown;
    try { body = await request.json(); } catch {
      return NextResponse.json({ error: "Invalid request." }, { status: 400 });
    }
    const parsed = schema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ error: "Choose a valid reaction." }, { status: 400 });

    const message = await prisma.chatMessage.findFirst({
      where: { id: parsed.data.messageId, conversationId, isDeleted: false },
      select: { id: true },
    });
    if (!message) return NextResponse.json({ error: "Message not found." }, { status: 404 });

    const key = { messageId_userId_emoji: {
      messageId: message.id, userId: user.id, emoji: parsed.data.emoji,
    } };
    const existing = await prisma.chatMessageReaction.findUnique({ where: key });
    if (existing) {
      await prisma.chatMessageReaction.delete({ where: { id: existing.id } });
    } else {
      try {
        await prisma.chatMessageReaction.create({
          data: { messageId: message.id, userId: user.id, emoji: parsed.data.emoji },
        });
      } catch (error) {
        // A concurrent duplicate tap is harmless; the unique constraint is authoritative.
        const raced = await prisma.chatMessageReaction.findUnique({ where: key });
        if (!raced) throw error;
      }
    }

    const reactions = await prisma.chatMessageReaction.groupBy({
      by: ["emoji"],
      where: { messageId: message.id },
      _count: { _all: true },
    });
    const mine = await prisma.chatMessageReaction.findMany({
      where: { messageId: message.id, userId: user.id },
      select: { emoji: true },
    });
    return NextResponse.json({
      messageId: message.id,
      reactions: reactions.map(item => ({ emoji: item.emoji, count: item._count._all })),
      mine: mine.map(item => item.emoji),
    });
  } catch (error) {
    console.error("[messenger:reaction]", error);
    return NextResponse.json({ error: "Reaction haikuhifadhiwa. Jaribu tena." }, { status: 500 });
  }
}
