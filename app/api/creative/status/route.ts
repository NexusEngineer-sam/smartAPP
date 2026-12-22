import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { isCreativeSpendConfigured } from "@/lib/creative-spend";

export const runtime = "nodejs";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Tafadhali ingia kwanza." }, { status: 401 });
  const storageConfigured = Boolean(
    process.env.R2_BUCKET_NAME && process.env.R2_ACCESS_KEY_ID &&
    process.env.R2_SECRET_ACCESS_KEY && (process.env.R2_ENDPOINT_URL || process.env.R2_ACCOUNT_ID)
  );
  const workerAuthConfigured = Boolean(process.env.NEXUS_WORKER_API_TOKEN);
  // A manual environment flag is not proof of a moderation runtime.
  const moderationRuntimeAvailable = false;
  const moderationApproved = moderationRuntimeAvailable && process.env.NEXUS_CREATIVE_MODERATION_READY === "true";
  const spendGuardConfigured = isCreativeSpendConfigured();
  const spendGuardApproved = process.env.NEXUS_CREATIVE_SPEND_GUARD_READY === "true" && spendGuardConfigured;
  return NextResponse.json({
    imageEnabled: process.env.NEXUS_CREATIVE_IMAGE_ENABLED === "true" && storageConfigured && workerAuthConfigured && moderationApproved && spendGuardApproved,
    videoEnabled: false,
    storageConfigured,
    workerAuthConfigured,
    moderationApproved,
    moderationRuntimeAvailable,
    spendGuardConfigured,
    spendGuardApproved,
    limits: {
      imagesPerDay: Number.parseInt(process.env.NEXUS_CREATIVE_DAILY_IMAGE_LIMIT || "3", 10) || 3,
      videosPerDay: Number.parseInt(process.env.NEXUS_CREATIVE_DAILY_VIDEO_LIMIT || "1", 10) || 1,
    },
  });
}
