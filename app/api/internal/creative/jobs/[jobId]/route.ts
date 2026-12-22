import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireCreativeWorker } from "@/lib/creative-worker-auth";
import { refundFailedGeneration } from "@/lib/creative-credits";

export const runtime = "nodejs";

type Context = { params: Promise<{ jobId: string }> };

const schema = z.object({
  workerId: z.string().trim().min(3).max(120).regex(/^[a-zA-Z0-9._:-]+$/),
  status: z.enum(["RUNNING", "UPLOADING", "SUCCEEDED", "FAILED"]),
  progress: z.number().int().min(0).max(100).optional(),
  errorCode: z.string().trim().max(80).optional(),
  safeErrorMessage: z.string().trim().max(500).optional(),
  asset: z.object({
    objectKey: z.string().trim().min(1).max(512),
    mimeType: z.enum(["image/png", "image/jpeg", "image/webp", "video/mp4", "video/webm"]),
    sizeBytes: z.number().int().positive().max(200 * 1024 * 1024),
    width: z.number().int().positive().max(8192).optional(),
    height: z.number().int().positive().max(8192).optional(),
    durationSeconds: z.number().int().positive().max(60).optional(),
  }).optional(),
}).superRefine((value, ctx) => {
  if (value.status === "SUCCEEDED" && !value.asset) {
    ctx.addIssue({ code: "custom", message: "Successful jobs must include stored asset metadata." });
  }
  if (value.status !== "SUCCEEDED" && value.asset) {
    ctx.addIssue({ code: "custom", message: "Asset metadata is accepted only for successful jobs." });
  }
});

export async function PATCH(request: Request, context: Context) {
  const denied = requireCreativeWorker(request);
  if (denied) return denied;
  let body: unknown;
  try { body = await request.json(); } catch {
    return NextResponse.json({ error: "Invalid worker callback." }, { status: 400 });
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid worker callback payload." }, { status: 400 });

  const { jobId } = await context.params;
  const data = parsed.data;
  try {
    const outcome = await prisma.$transaction(async (tx) => {
      const job = await tx.aiGenerationJob.findFirst({
        where: { id: jobId, workerId: data.workerId },
      });
      if (!job) return "NOT_FOUND";
      const allowed: Record<string, string[]> = {
        CLAIMED: ["RUNNING", "FAILED"],
        RUNNING: ["RUNNING", "UPLOADING", "FAILED"],
        UPLOADING: ["UPLOADING", "SUCCEEDED", "FAILED"],
      };
      if (!allowed[job.status]?.includes(data.status)) return "INVALID_TRANSITION";

      if (data.status === "SUCCEEDED" && data.asset) {
        const prefix = `nexus-ai/${job.userId}/${job.id}/`;
        if (!data.asset.objectKey.startsWith(prefix) || data.asset.objectKey.includes("..")) return "INVALID_ASSET_KEY";
        const imageMime = ["image/png", "image/jpeg", "image/webp"].includes(data.asset.mimeType);
        const videoMime = ["video/mp4", "video/webm"].includes(data.asset.mimeType);
        if ((job.type === "IMAGE" && !imageMime) || (job.type === "VIDEO" && !videoMime)) return "INVALID_ASSET_TYPE";
        await tx.aiGeneratedAsset.create({
          data: {
            userId: job.userId,
            jobId: job.id,
            objectKey: data.asset.objectKey,
            mimeType: data.asset.mimeType,
            sizeBytes: BigInt(data.asset.sizeBytes),
            width: data.asset.width,
            height: data.asset.height,
            durationSeconds: data.asset.durationSeconds,
            modelVersion: job.modelVersion,
          },
        });
      }

      await tx.aiGenerationJob.update({
        where: { id: job.id },
        data: {
          status: data.status,
          claimedAt: new Date(),
          progress: data.progress ?? (data.status === "SUCCEEDED" ? 100 : job.progress),
          startedAt: data.status === "RUNNING" && !job.startedAt ? new Date() : job.startedAt,
          completedAt: ["SUCCEEDED", "FAILED"].includes(data.status) ? new Date() : null,
          errorCode: data.status === "FAILED" ? data.errorCode || "GENERATION_FAILED" : null,
          safeErrorMessage: data.status === "FAILED" ? data.safeErrorMessage || "Generation failed." : null,
        },
      });
      if (data.status === "FAILED") {
        await refundFailedGeneration(tx, { userId: job.userId, jobId: job.id });
      }
      return "UPDATED";
    });

    if (outcome === "NOT_FOUND") return NextResponse.json({ error: "Job not found for this worker." }, { status: 404 });
    if (outcome === "INVALID_TRANSITION") return NextResponse.json({ error: "Invalid job state transition." }, { status: 409 });
    if (outcome === "INVALID_ASSET_KEY" || outcome === "INVALID_ASSET_TYPE") {
      return NextResponse.json({ error: "Invalid output asset metadata." }, { status: 400 });
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("NEXUS_CREATIVE_CALLBACK_ERROR", { code: error instanceof Error ? error.name : "UNKNOWN" });
    return NextResponse.json({ error: "Unable to update generation job." }, { status: 500 });
  }
}
