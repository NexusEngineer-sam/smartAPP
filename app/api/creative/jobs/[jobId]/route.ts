import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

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
  const result = await prisma.aiGenerationJob.updateMany({
    where: { id: jobId, userId: user.id, status: "QUEUED" },
    data: { status: "CANCELLED", completedAt: new Date() },
  });
  if (!result.count) {
    const exists = await prisma.aiGenerationJob.findFirst({
      where: { id: jobId, userId: user.id },
      select: { status: true },
    });
    if (!exists) return NextResponse.json({ error: "Kazi haijapatikana." }, { status: 404 });
    return NextResponse.json({ error: "Kazi haiwezi kughairiwa katika hatua yake ya sasa.", status: exists.status }, { status: 409 });
  }
  return NextResponse.json({ ok: true, status: "CANCELLED" });
}
