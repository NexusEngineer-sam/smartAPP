import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { deletePrivateAsset } from "@/lib/r2-storage";

export const runtime = "nodejs";

type Context = { params: Promise<{ assetId: string }> };

export async function DELETE(_request: Request, context: Context) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Tafadhali ingia kwanza." }, { status: 401 });
  const { assetId } = await context.params;
  const asset = await prisma.aiGeneratedAsset.findFirst({
    where: { id: assetId, userId: user.id },
    select: { id: true, objectKey: true },
  });
  if (!asset) return NextResponse.json({ error: "Media haijapatikana." }, { status: 404 });
  try {
    await deletePrivateAsset(asset.objectKey);
    await prisma.aiGeneratedAsset.deleteMany({ where: { id: asset.id, userId: user.id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("NEXUS_CREATIVE_DELETE_ERROR", { code: error instanceof Error ? error.name : "UNKNOWN" });
    return NextResponse.json({ error: "Imeshindikana kufuta media kwa sasa." }, { status: 503 });
  }
}
