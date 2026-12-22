import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { refundFailedGeneration } from "@/lib/creative-credits";

export const runtime = "nodejs";

type Context = { params: Promise<{ jobId: string }> };

export async function GET(_request: Request, context: Context) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Tafadhali ingia kwanza." }, { status: 401 });
  const { jobId } = await context.params;
  const job = await prisma.aiGenerationJob.findFirst({
    where: { id: jobId, userId: user.id },
    include: { asset: { select: { id: true, mimeType: true, sizeBytes: true, width: true, height: true, durationSeconds: true, modelVersion: true, createdAt: true } } },
  });
  if (!job) return NextResponse.json({ error: "Kazi haijapatikana." }, { status: 404 });
  return NextResponse.json({
    job: {
      id: job.id,
      type: job.type,
      status: job.status,
      progress: job.progress,
      modelVersion: job.modelVersion,
      safeErrorMessage: job.safeErrorMessage,
      createdAt: job.createdAt,
      startedAt: job.startedAt,
      completedAt: job.completedAt,
      asset: job.asset ? { ...job.asset, sizeBytes: job.asset.sizeBytes.toString() } : null,
    },
  });
}

export async function DELETE(_request: Request, context: Context) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Tafadhali ingia kwanza." }, { status: 401 });
  const { jobId } = await context.params;
  const outcome = await prisma.$transaction(async (tx) => {
    const job = await tx.aiGenerationJob.findFirst({
      where: { id: jobId, userId: user.id },
      select: { id: true, status: true },
    });
    if (!job) return "NOT_FOUND";
    if (job.status !== "QUEUED") return "NOT_CANCELLABLE";
    const updated = await tx.aiGenerationJob.updateMany({
      where: { id: jobId, userId: user.id, status: "QUEUED" },
      data: { status: "CANCELLED", completedAt: new Date() },
    });
    if (!updated.count) return "NOT_CANCELLABLE";
    await refundFailedGeneration(tx, { userId: user.id, jobId });
    return "CANCELLED";
  });
  if (outcome === "NOT_FOUND") return NextResponse.json({ error: "Kazi haijapatikana." }, { status: 404 });
  if (outcome === "NOT_CANCELLABLE") return NextResponse.json({ error: "Kazi haiwezi kughairiwa katika hatua yake ya sasa." }, { status: 409 });
  return NextResponse.json({ ok: true, status: "CANCELLED", creditsRefunded: true });
}
