import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { sendPushToUser, getVapidConfig } from "@/lib/push";

function reminderOffsets(selected: number) {
  return [...new Set([selected, 30, 15, 5])]
    .filter((minutes) => minutes > 0 && minutes <= selected)
    .sort((a, b) => b - a);
}

function reminderLabel(minutes: number) {
  if (minutes === 1440) return "Siku 1 kabla";
  if (minutes % 60 === 0) return `Saa ${minutes / 60} kabla`;
  return `Dakika ${minutes} kabla`;
}

export async function POST(request: Request) {
  const secret = process.env.NEXUS_REMINDER_CRON_SECRET || process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const now = new Date();
  const horizon = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  const events = await prisma.timetableEvent.findMany({
    where: { isActive: true, startsAt: { gt: now, lte: horizon }, reminderMins: { gt: 0 } },
    include: { recipients: { where: { user: { isActive: true } }, select: { userId: true } } },
    take: 500,
  });

  let created = 0;
  for (const event of events) {
    const remaining = event.startsAt.getTime() - now.getTime();
    const time = event.startsAt.toLocaleTimeString("sw-TZ", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Dar_es_Salaam" });
    const offsets = reminderOffsets(event.reminderMins);
    for (const recipient of event.recipients) {
      for (const minutes of offsets) {
        if (remaining > minutes * 60_000 || remaining <= (minutes - 5) * 60_000) continue;
        const dedupeKey = `class-reminder:${event.id}:${recipient.userId}:${minutes}`;
        const title = `NEXUS · ${reminderLabel(minutes)}`;
        const body = `${event.title} · ${time}${event.location ? " · " + event.location : ""}`;
        try {
          await prisma.notification.create({ data: { userId: recipient.userId, eventId: event.id, dedupeKey, title, body } });
          created++;
          await sendPushToUser(recipient.userId, title, body, "/?section=study");
        } catch (error) {
          if (!(error && typeof error === "object" && "code" in error && (error as { code?: string }).code === "P2002")) throw error;
        }
      }
    }
  }

  // Exact class-start notification, delivered once even if the cron runs again.
  const startedEvents = await prisma.timetableEvent.findMany({
    where: { isActive: true, startsAt: { gte: new Date(now.getTime() - 5 * 60_000), lte: now }, endsAt: { gt: now } },
    include: { recipients: { where: { user: { isActive: true } }, select: { userId: true } } },
    take: 500,
  });
  for (const event of startedEvents) {
    const time = event.startsAt.toLocaleTimeString("sw-TZ", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Dar_es_Salaam" });
    for (const recipient of event.recipients) {
      const dedupeKey = `class-start:${event.id}:${recipient.userId}`;
      const title = "NEXUS · Kipindi kimeanza";
      const body = `${event.title} · ${time}${event.location ? " · " + event.location : ""}`;
      try {
        await prisma.notification.create({ data: { userId: recipient.userId, eventId: event.id, dedupeKey, title, body } });
        created++;
        await sendPushToUser(recipient.userId, title, body, "/?section=study");
      } catch (error) {
        if (!(error && typeof error === "object" && "code" in error && (error as { code?: string }).code === "P2002")) throw error;
      }
    }
  }

  // Personal schedules created by students (lectures, study sessions, deadlines and exams).
  const personal = await prisma.personalSchedule.findMany({
    where: { done: false, OR: [{ startsAt: { gte: new Date(now.getTime() - 5 * 60_000), lte: horizon } }, { repeatWeekly: true }] },
    include: { user: { select: { isActive: true } } },
    take: 1000,
  });
  for (const item of personal) {
    if (!item.user.isActive) continue;
    let occurrence = item.startsAt;
    if (item.repeatWeekly) {
      const weekday = item.startsAt.getUTCDay();
      occurrence = new Date(now);
      occurrence.setUTCHours(item.startsAt.getUTCHours(), item.startsAt.getUTCMinutes(), 0, 0);
      const delta = (weekday - occurrence.getUTCDay() + 7) % 7;
      occurrence.setUTCDate(occurrence.getUTCDate() + delta);
      if (occurrence.getTime() < now.getTime() - 5 * 60_000) occurrence.setUTCDate(occurrence.getUTCDate() + 7);
    }
    const remaining = occurrence.getTime() - now.getTime();
    if (remaining < -5 * 60_000 || remaining > 24 * 60 * 60_000) continue;
    const dayKey = occurrence.toISOString().slice(0, 10);
    const kindLabel: Record<string,string> = { CLASS: "Kipindi kinakaribia", STUDY: "Muda wa kusoma unakaribia", ASSIGNMENT: "Assignment deadline", EXAM: "Mtihani unakaribia" };
    const time = occurrence.toLocaleTimeString("sw-TZ", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Dar_es_Salaam" });
    const baseBody = `${item.title} · ${time}${item.location ? " · " + item.location : ""}`;
    const offsets = reminderOffsets(item.reminderMins);
    for (const minutes of offsets) {
      const inWindow = remaining <= minutes * 60_000 && remaining > (minutes - 5) * 60_000;
      if (!inWindow) continue;
      const dedupeKey = `personal-reminder:${item.id}:${dayKey}:${minutes}`;
      const title = `NEXUS · ${reminderLabel(minutes)}`;
      const body = `${kindLabel[item.kind] || "Ukumbusho"}: ${baseBody}`;
      try {
        await prisma.notification.create({ data: { userId: item.userId, dedupeKey, title, body } });
        created++;
        await sendPushToUser(item.userId, title, body, "/?section=study");
      } catch (error) {
        if (!(error && typeof error === "object" && "code" in error && (error as { code?: string }).code === "P2002")) throw error;
      }
    }
    if (remaining <= 0 && remaining >= -5 * 60_000 && (item.kind === "CLASS" || item.kind === "STUDY")) {
      const dedupeKey = `personal-start:${item.id}:${dayKey}`;
      const title = item.kind === "STUDY" ? "NEXUS · Muda wa kusoma umefika" : "NEXUS · Kipindi kimeanza";
      try {
        await prisma.notification.create({ data: { userId: item.userId, dedupeKey, title, body: baseBody } });
        created++;
        await sendPushToUser(item.userId, title, baseBody, "/?section=study");
      } catch (error) {
        if (!(error && typeof error === "object" && "code" in error && (error as { code?: string }).code === "P2002")) throw error;
      }
    }
  }

  // Daily budget guard: calculate spending in Tanzania local time and send each threshold once per day.
  const localDay = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Dar_es_Salaam" }).format(now);
  const dayStart = new Date(localDay + "T00:00:00+03:00");
  const dayEnd = new Date(dayStart.getTime() + 24 * 60 * 60 * 1000);
  const budgets = await prisma.dailyBudget.findMany({ include: { user: { select: { isActive: true } } }, take: 2000 });
  for (const budget of budgets) {
    if (!budget.user.isActive) continue;
    const total = await prisma.expense.aggregate({ where: { userId: budget.userId, createdAt: { gte: dayStart, lt: dayEnd } }, _sum: { amount: true } });
    const spent = total._sum.amount || 0;
    const percent = Math.floor((spent / budget.dailyLimit) * 100);
    const alerts = [
      { threshold: "warning", reached: percent >= budget.alertAtPercent, title: "NEXUS Budget Warning", body: `Umetumia ${percent}% ya bajeti yako ya leo. Umetumia TSh ${spent.toLocaleString("en-TZ")} kati ya TSh ${budget.dailyLimit.toLocaleString("en-TZ")}.` },
      { threshold: "limit", reached: spent >= budget.dailyLimit, title: "NEXUS Daily Limit Reached", body: `Umefikia bajeti yako ya leo ya TSh ${budget.dailyLimit.toLocaleString("en-TZ")}.` },
      { threshold: "over", reached: spent > budget.dailyLimit, title: "NEXUS Overspending Alert", body: `Umezidisha bajeti kwa TSh ${(spent - budget.dailyLimit).toLocaleString("en-TZ")}. Punguza matumizi yaliyobaki leo.` },
    ];
    for (const alert of alerts) {
      if (!alert.reached) continue;
      const dedupeKey = `daily-budget:${budget.userId}:${localDay}:${alert.threshold}`;
      try {
        await prisma.notification.create({ data: { userId: budget.userId, dedupeKey, title: alert.title, body: alert.body } });
        created++;
        await sendPushToUser(budget.userId, alert.title, alert.body, "/?section=finance");
      } catch (error) {
        if (!(error && typeof error === "object" && "code" in error && (error as { code?: string }).code === "P2002")) throw error;
      }
    }
  }

  // Send one evening spending prompt per active user and local calendar day.
  const localHour = Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Dar_es_Salaam", hour: "2-digit", hourCycle: "h23" }).format(now));
  if (localHour === 19) {
    const activeUsers = await prisma.user.findMany({ where: { isActive: true }, select: { id: true }, take: 5000 });
    for (const user of activeUsers) {
      const dedupeKey = `daily-checkin:${user.id}:${localDay}`;
      try {
        await prisma.notification.create({ data: { userId: user.id, dedupeKey, title: "NEXUS Daily Check-in", body: "Umesoma leo? Rekodi muda wa kusoma, matumizi yako ya TSh, kazi ulizokamilisha na mpango wa kesho." } });
        created++;
        await sendPushToUser(user.id, "NEXUS Daily Check-in", "Umesoma leo? Rekodi muda wa kusoma, matumizi yako ya TSh, kazi ulizokamilisha na mpango wa kesho.", "/?section=finance");
      } catch (error) {
        if (!(error && typeof error === "object" && "code" in error && (error as { code?: string }).code === "P2002")) throw error;
      }
    }
  }

  return NextResponse.json({ ok: true, eventsChecked: events.length, personalSchedulesChecked: personal.length, notificationsCreated: created, pushConfigured: Boolean(getVapidConfig()) });
}
