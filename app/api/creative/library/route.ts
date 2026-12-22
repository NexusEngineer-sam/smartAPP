import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { createPrivateAssetUrl } from "@/lib/r2-storage";

export const runtime = "nodejs";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Tafadhali ingia kwanza." }, { status: 401 });
  try {
    const assets = await prisma.aiGeneratedAsset.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 100,
      select: {
        id: true,
        objectKey: true,
        mimeType: true,
        sizeBytes: true,
        width: true,
        height: true,
        durationSeconds: true,
        modelVersion: true,
        createdAt: true,
      },
    });
    const items = await Promise.all(assets.map(async (asset) => ({
      id: asset.id,
      mimeType: asset.mimeType,
      sizeBytes: asset.sizeBytes.toString(),
      width: asset.width,
      height: asset.height,
      durationSeconds: asset.durationSeconds,
      modelVersion: asset.modelVersion,
      createdAt: asset.createdAt,
      url: await createPrivateAssetUrl(asset.objectKey),
    })));
    return NextResponse.json({ items });
  } catch (error) {
    console.error("NEXUS_CREATIVE_LIBRARY_ERROR", { code: error instanceof Error ? error.name : "UNKNOWN" });
    return NextResponse.json({ error: "Creative Library haipatikani kwa sasa." }, { status: 503 });
  }
}
