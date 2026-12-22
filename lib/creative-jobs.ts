import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { CreativeSpendLimitError, reserveImageSpend } from "@/lib/creative-spend";
import { isCreativeOwner } from "@/lib/creative-owner";
import { CreativeInsufficientCreditsError, debitGenerationCredits, refundFailedGeneration } from "@/lib/creative-credits";

const imageSchema = z.object({
  prompt: z.string().trim().min(3).max(2000),
  negativePrompt: z.string().trim().max(1000).optional(),
  width: z.number().int().min(256).max(1024).multipleOf(8).default(1024),
  height: z.number().int().min(256).max(1024).multipleOf(8).default(1024),
  steps: z.number().int().min(1).max(50).default(4),
  seed: z.number().int().min(0).max(4294967295).optional(),
});

const videoSchema = z.object({
  prompt: z.string().trim().min(3).max(2000),
  negativePrompt: z.string().trim().max(1000).optional(),
  durationSeconds: z.number().int().min(3).max(5).default(3),
  resolution: z.enum(["480p"]).default("480p"),
});

function limitFromEnv(name: string, fallback: number) {
  const parsed = Number.parseInt(process.env[name] || "", 10);
  return Number.isFinite(parsed) && parsed > 0 ? Math.min(parsed, 100) : fallback;
}

export async function submitCreativeJob(request: Request, type: "IMAGE" | "VIDEO") {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Tafadhali ingia kwanza." }, { status: 401 });
  // Owner identity is matched against the authenticated database user ID; never trust client role flags.
  const isVerifiedOwner = isCreativeOwner(user.id);

  if (type === "VIDEO") {
    return NextResponse.json({ error: "Video generation bado haina GPU runtime iliyothibitishwa.", code: "VIDEO_RUNTIME_NOT_READY" }, { status: 503 });
  }
  const enabledName = "NEXUS_CREATIVE_IMAGE_ENABLED";
  const storageConfigured = Boolean(process.env.R2_BUCKET_NAME && process.env.R2_ACCESS_KEY_ID && process.env.R2_SECRET_ACCESS_KEY && (process.env.R2_ENDPOINT_URL || process.env.R2_ACCOUNT_ID));
  const workerConfigured = Boolean(process.env.NEXUS_WORKER_API_TOKEN);
  // Hard fail closed until real prompt + output moderation is implemented and tested.
  const moderationRuntimeAvailable = false;
  const moderationApproved = moderationRuntimeAvailable && process.env.NEXUS_CREATIVE_MODERATION_READY === "true";
  const spendGuardApproved = process.env.NEXUS_CREATIVE_SPEND_GUARD_READY === "true";
  if (process.env[enabledName] !== "true" || !storageConfigured || !workerConfigured || !moderationApproved || !spendGuardApproved) {
    return NextResponse.json(
      { error: type === "IMAGE" ? "NEXUS Image Studio bado haijafunguliwa. GPU worker haijawezeshwa." : "NEXUS Video Studio bado haijafunguliwa." , code: "CREATIVE_NOT_ENABLED" },
      { status: 503 }
    );
  }

  const idempotencyHeader = request.headers.get("idempotency-key")?.trim();
  if (!idempotencyHeader || idempotencyHeader.length < 8 || idempotencyHeader.length > 120) {
    return NextResponse.json({ error: "Ombi linahitaji Idempotency-Key halali." }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Taarifa za ombi hazisomeki." }, { status: 400 });
  }

  const parsed = (type === "IMAGE" ? imageSchema : videoSchema).safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Prompt au mipangilio haijakidhi vigezo." }, { status: 400 });
  }

  const idempotencyKey = createHash("sha256")
    .update(user.id)
    .update(":")
    .update(idempotencyHeader)
    .digest("hex");

  try {
    const result = await prisma.$transaction(async (tx) => {
      const existing = await tx.aiGenerationJob.findUnique({ where: { idempotencyKey } });
      if (existing) {
        if (existing.userId !== user.id) throw new Error("IDEMPOTENCY_SCOPE_CONFLICT");
        return { job: existing, reused: true };
      }

      const now = new Date();
      const expiredJobs = await tx.aiGenerationJob.findMany({
        where: { userId: user.id, status: "QUEUED", expiresAt: { lte: now } },
        select: { id: true },
      });
      await tx.aiGenerationJob.updateMany({
        where: { userId: user.id, status: "QUEUED", expiresAt: { lte: now } },
        data: { status: "EXPIRED", completedAt: now },
      });
      for (const expiredJob of expiredJobs) {
        await refundFailedGeneration(tx, { userId: user.id, jobId: expiredJob.id });
      }
      const dayStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
      const activeWhere: Prisma.AiGenerationJobWhereInput = { status: { in: ["QUEUED", "CLAIMED", "RUNNING", "UPLOADING"] }, OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] };
      const [activeCount, dailyCount, globalActiveCount, globalDailyCount] = await Promise.all([
        tx.aiGenerationJob.count({ where: { ...activeWhere, userId: user.id } }),
        tx.aiGenerationJob.count({ where: { userId: user.id, type, createdAt: { gte: dayStart } } }),
        tx.aiGenerationJob.count({ where: activeWhere }),
        tx.aiGenerationJob.count({ where: { type, createdAt: { gte: dayStart } } }),
      ]);

      const dailyLimit = type === "IMAGE"
        ? limitFromEnv("NEXUS_CREATIVE_DAILY_IMAGE_LIMIT", 3)
        : limitFromEnv("NEXUS_CREATIVE_DAILY_VIDEO_LIMIT", 1);
      const activeLimit = limitFromEnv("NEXUS_CREATIVE_ACTIVE_JOB_LIMIT", 1);
      const globalActiveLimit = limitFromEnv("NEXUS_CREATIVE_GLOBAL_ACTIVE_LIMIT", 10);
      const globalDailyLimit = limitFromEnv("NEXUS_CREATIVE_GLOBAL_DAILY_IMAGE_LIMIT", 30);
      // Verified owner bypasses personal concurrency and daily-count quotas only.
      // Global capacity, spend protection, safety moderation and feature gates remain enforced.
      if (!isVerifiedOwner && activeCount >= activeLimit) throw new Error("ACTIVE_JOB_LIMIT");
      if (!isVerifiedOwner && dailyCount >= dailyLimit) throw new Error("DAILY_JOB_LIMIT");
      if (globalActiveCount >= globalActiveLimit || globalDailyCount >= globalDailyLimit) throw new Error("GLOBAL_CAPACITY_LIMIT");

      const data = parsed.data;
      const prompt = data.prompt;
      const negativePrompt = data.negativePrompt || null;
      const settings = type === "IMAGE"
        ? { width: "width" in data ? data.width : 1024, height: "height" in data ? data.height : 1024, steps: "steps" in data ? data.steps : 4, seed: "seed" in data ? data.seed ?? null : null }
        : { durationSeconds: "durationSeconds" in data ? data.durationSeconds : 3, resolution: "resolution" in data ? data.resolution : "480p" };

      const estimatedCostMicros = await reserveImageSpend(
        tx,
        user.id,
        now,
        "width" in data ? data.width : 1024,
        "height" in data ? data.height : 1024,
        "steps" in data ? data.steps : 4,
        { skipUserBudget: isVerifiedOwner },
      );

      const job = await tx.aiGenerationJob.create({
        data: {
          userId: user.id,
          type,
          prompt,
          negativePrompt,
          settings,
          modelVersion: type === "IMAGE"
            ? process.env.NEXUS_IMAGE_MODEL_VERSION || "nexus-image-pending"
            : process.env.NEXUS_VIDEO_MODEL_VERSION || "nexus-video-pending",
          idempotencyKey,
          estimatedCostMicros,
          expiresAt: new Date(now.getTime() + 24 * 60 * 60 * 1000),
        },
      });
      await debitGenerationCredits(tx, {
        userId: user.id,
        jobId: job.id,
        type,
        ownerBypass: isVerifiedOwner,
        now,
      });
      return { job, reused: false };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

    return NextResponse.json({
      job: {
        id: result.job.id,
        type: result.job.type,
        status: result.job.status,
        progress: result.job.progress,
        createdAt: result.job.createdAt,
        reused: result.reused,
      },
      notice: "Ombi limehifadhiwa kwenye foleni salama. Generation itaanza tu worker ikiwashwa.",
    }, { status: result.reused ? 200 : 202 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (error instanceof CreativeInsufficientCreditsError) {
      return NextResponse.json({ error: "Salio zako za NEXUS-1 hazitoshi. Ongeza credits au subiri mgao wako wa mwezi uanze.", code: "INSUFFICIENT_CREDITS" }, { status: 402 });
    }
    if (error instanceof CreativeSpendLimitError) {
      if (error.reason === "CONFIGURATION_MISSING") {
        return NextResponse.json({ error: "Spend reservation haijasanidiwa kikamilifu. Huduma imefungwa kwa usalama." }, { status: 503 });
      }
      if (error.reason === "USER_DAILY_LIMIT") {
        return NextResponse.json({ error: "Umefikia bajeti ya matumizi ya AI ya leo." }, { status: 429 });
      }
      return NextResponse.json({ error: "NEXUS-1 imefikia kikomo cha bajeti ya siku. Jaribu baadaye." }, { status: 429 });
    }
    if (message === "ACTIVE_JOB_LIMIT") {
      return NextResponse.json({ error: "Una kazi nyingine ya AI inayoendelea. Subiri ikamilike." }, { status: 429 });
    }
    if (message === "DAILY_JOB_LIMIT") {
      return NextResponse.json({ error: "Umefikia kikomo cha maombi ya leo." }, { status: 429 });
    }
    if (message === "GLOBAL_CAPACITY_LIMIT") {
      return NextResponse.json({ error: "NEXUS-1 imefikia uwezo wake wa sasa. Jaribu tena baadaye." }, { status: 429 });
    }
    if (message === "IDEMPOTENCY_SCOPE_CONFLICT") {
      return NextResponse.json({ error: "Ombi hili haliwezi kutumika kwa akaunti hii." }, { status: 409 });
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") {
      return NextResponse.json({ error: "Maombi mengi yametumwa kwa wakati mmoja. Jaribu tena." }, { status: 409 });
    }
    console.error("NEXUS_CREATIVE_SUBMIT_ERROR", { type, code: error instanceof Prisma.PrismaClientKnownRequestError ? error.code : "UNKNOWN" });
    return NextResponse.json({ error: "Imeshindikana kuhifadhi ombi la AI." }, { status: 500 });
  }
}
