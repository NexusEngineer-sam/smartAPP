import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireCreativeWorker } from "@/lib/creative-worker-auth";

export const runtime = "nodejs";

const schema = z.object({
  workerId: z.string().trim().min(3).max(120).regex(/^[a-zA-Z0-9._:-]+$/),
  capabilities: z.array(z.enum(["IMAGE", "VIDEO"])).min(1).max(2).default(["IMAGE"]),
});

export async function POST(request: Request) {
  const denied = requireCreativeWorker(request);
  if (denied) return denied;
  let body: unknown;
  try { body = await request.json(); } catch {
    return NextResponse.json({ error: "Invalid worker request." }, { status: 400 });
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid worker identity." }, { status: 400 });

  try {
    const job = await prisma.$transaction(async (tx) => {
      const now = new Date();
      const leaseCutoff = new Date(now.getTime() - 2 * 60 * 1000);
      await tx.aiGenerationJob.updateMany({
        where: { status: { in: ["CLAIMED", "RUNNING", "UPLOADING"] }, claimedAt: { lt: leaseCutoff }, attempts: { lt: 3 } },
        data: { status: "QUEUED", workerId: null, claimedAt: null, progress: 0 },
      });
      await tx.aiGenerationJob.updateMany({
        where: { status: { in: ["CLAIMED", "RUNNING", "UPLOADING"] }, claimedAt: { lt: leaseCutoff }, attempts: { gte: 3 } },
        data: { status: "FAILED", completedAt: now, errorCode: "WORKER_LEASE_EXPIRED", safeErrorMessage: "Generation worker stopped responding. Please retry." },
      });
      const candidate = await tx.aiGenerationJob.findFirst({
        where: {
          status: "QUEUED",
          scheduledAt: { lte: now },
          OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
          type: { in: parsed.data.capabilities },
        },
        orderBy: [{ scheduledAt: "asc" }, { createdAt: "asc" }],
      });
      if (!candidate) return null;
      const claimed = await tx.aiGenerationJob.updateMany({
        where: { id: candidate.id, status: "QUEUED" },
        data: {
          status: "CLAIMED",
          workerId: parsed.data.workerId,
          claimedAt: now,
          attempts: { increment: 1 },
        },
      });
      if (!claimed.count) return null;
      return tx.aiGenerationJob.findUnique({ where: { id: candidate.id } });
    });
    if (!job) return NextResponse.json({ job: null });
    return NextResponse.json({
      job: {
        id: job.id,
        userId: job.userId,
        type: job.type,
        prompt: job.prompt,
        negativePrompt: job.negativePrompt,
        settings: job.settings,
        modelVersion: job.modelVersion,
        attempts: job.attempts,
        expiresAt: job.expiresAt,
      },
    });
  } catch (error) {
    console.error("NEXUS_CREATIVE_CLAIM_ERROR", { code: error instanceof Error ? error.name : "UNKNOWN" });
    return NextResponse.json({ error: "Unable to claim a generation job." }, { status: 500 });
  }
}
