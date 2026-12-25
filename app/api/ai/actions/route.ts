import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { evaluateSamBotCapability } from "@/lib/ai/capabilities";

export const runtime = "nodejs";

const actionSchema = z.object({
  action: z.enum(["CREATE_REMINDER", "CREATE_STUDY_BLOCK"]),
  confirmed: z.literal(true),
  title: z.string().trim().min(2).max(140),
  startsAt: z.string().datetime(),
  endsAt: z.string().datetime().optional().nullable(),
  courseCode: z.string().trim().max(40).optional().nullable(),
  location: z.string().trim().max(140).optional().nullable(),
  reminderMins: z.number().int().min(0).max(1440).default(15),
}).strict();

/** Executes only the two low-risk schedule actions, after an explicit confirmation click. */
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Tafadhali ingia kwanza kutumia SAM BOT." }, { status: 401 });

  let body: unknown;
  try { body = await request.json(); }
  catch { return NextResponse.json({ error: "Taarifa za ombi si sahihi." }, { status: 400 }); }

  const parsed = actionSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Thibitisha kitendo na hakikisha taarifa za ratiba ziko sahihi." }, { status: 400 });

  const decision = evaluateSamBotCapability({
    capability: parsed.data.action,
    authenticatedUserId: user.id,
    resourceOwnerId: user.id,
  });
  if (!decision.allowed || !decision.requiresConfirmation) {
    return NextResponse.json({ error: "Kitendo hiki hakijaidhinishwa." }, { status: 403 });
  }

  const startsAt = new Date(parsed.data.startsAt);
  const endsAt = parsed.data.endsAt ? new Date(parsed.data.endsAt) : null;
  const now = Date.now();
  if (!Number.isFinite(startsAt.getTime()) || startsAt.getTime() <= now || startsAt.getTime() > now + 366 * 86400000) {
    return NextResponse.json({ error: "Weka tarehe ya baadaye iliyo ndani ya mwaka mmoja." }, { status: 400 });
  }
  if (endsAt && (!Number.isFinite(endsAt.getTime()) || endsAt <= startsAt)) {
    return NextResponse.json({ error: "Muda wa kumaliza lazima uwe baada ya muda wa kuanza." }, { status: 400 });
  }

  try {
    const item = await prisma.personalSchedule.create({
      data: {
        userId: user.id,
        kind: parsed.data.action === "CREATE_STUDY_BLOCK" ? "STUDY" : "ASSIGNMENT",
        title: parsed.data.title,
        courseCode: parsed.data.courseCode || null,
        location: parsed.data.location || null,
        startsAt,
        endsAt,
        reminderMins: parsed.data.reminderMins,
        repeatWeekly: false,
      },
      select: { id: true, kind: true, title: true, startsAt: true, endsAt: true, reminderMins: true },
    });
    return NextResponse.json({ ok: true, item }, { status: 201 });
  } catch {
    console.error("SAM_BOT_SCHEDULE_ACTION_ERROR", { action: parsed.data.action });
    return NextResponse.json({ error: "Imeshindikana kuhifadhi ratiba kwa sasa." }, { status: 500 });
  }
}
