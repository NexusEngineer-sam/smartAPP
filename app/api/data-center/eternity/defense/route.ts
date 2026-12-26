import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getNepRootOwner } from "@/lib/nep/access";
import { evaluateNepDefense } from "@/lib/nep/defense";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const owner = await getNepRootOwner(request);
  if (!owner) return NextResponse.json({ error: "ROOT OWNER access required." }, { status: 403 });

  try {
    const now = Date.now();
    const since = new Date(now - 24 * 60 * 60 * 1000);
    const logs = await prisma.auditLog.findMany({
      where: {
        createdAt: { gte: since },
        action: { in: ["USER_ROLE_CHANGED", "USER_DEACTIVATED", "USER_ACTIVATED", "ADMIN_BOT_COMMAND"] },
      },
      take: 500,
      orderBy: { createdAt: "desc" },
      select: {
        id: true, actorId: true, action: true, entityType: true, entityId: true, createdAt: true,
        actor: { select: { name: true } },
      },
    });

    return NextResponse.json({
      engine: "NEP_DETERMINISTIC_RULES_V1",
      mode: "READ_ONLY_DETECTION",
      generatedAt: new Date().toISOString(),
      lookbackHours: 24,
      recordsAnalyzed: logs.length,
      analysisTruncated: logs.length === 500,
      findings: evaluateNepDefense(logs, now),
      note: logs.length === 500
        ? "Analysis is limited to the newest 500 matching records in the 24-hour window. Findings are review candidates, not proof of compromise; no account is automatically suspended or modified."
        : "These explainable threshold rules identify review candidates, not proof of compromise. No account is automatically suspended or modified.",
    });
  } catch {
    return NextResponse.json({ error: "NEP defense analysis is unavailable." }, { status: 503 });
  }
}
