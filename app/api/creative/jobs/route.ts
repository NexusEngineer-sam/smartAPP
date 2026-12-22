import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

export const runtime = "nodejs";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Tafadhali ingia kwanza." }, { status: 401 });
  const jobs = await prisma.aiGenerationJob.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    take: 25,
    select: {
      id: true,
      type: true,
      status: true,
      progress: true,
      modelVersion: true,
      safeErrorMessage: true,
      createdAt: true,
      completedAt: true,
    },
  });
  return NextResponse.json({ jobs });
}
