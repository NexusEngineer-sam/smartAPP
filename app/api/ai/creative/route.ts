import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";

export const runtime = "nodejs";

const schema = z.object({
  type: z.enum(["image", "video"]),
  prompt: z.string().trim().min(3).max(4000),
  options: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])).optional(),
});

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const configured = Boolean(process.env.NEXUS_CREATIVE_API_URL && process.env.NEXUS_CREATIVE_API_TOKEN);
  return NextResponse.json({
    image: configured && process.env.NEXUS_IMAGE_GENERATION_ENABLED === "true",
    video: configured && process.env.NEXUS_VIDEO_GENERATION_ENABLED === "true",
    status: configured ? "gateway_configured" : "gpu_backend_not_configured",
  });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Enter a valid generation prompt." }, { status: 400 });

  const { type, prompt, options = {} } = parsed.data;
  const enabled = type === "image" ? process.env.NEXUS_IMAGE_GENERATION_ENABLED === "true" : process.env.NEXUS_VIDEO_GENERATION_ENABLED === "true";
  const base = process.env.NEXUS_CREATIVE_API_URL?.replace(/\/$/, "");
  const token = process.env.NEXUS_CREATIVE_API_TOKEN;
  if (!base || !token || !enabled) {
    return NextResponse.json({
      error: type === "image"
        ? "Image generation bado haijaunganishwa na GPU service. Chat inafanya kazi, lakini image worker haijawa live."
        : "Video generation bado haijaunganishwa na GPU service. Video worker haijawa live.",
      code: "GENERATION_BACKEND_NOT_READY",
    }, { status: 503 });
  }

  try {
    const upstream = await fetch(`${base}/v1/generations/${type === "image" ? "images" : "videos"}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ prompt, options, user_id: user.id }),
      cache: "no-store",
      signal: AbortSignal.timeout(20000),
    });
    const data = await upstream.json().catch(() => ({}));
    if (!upstream.ok) return NextResponse.json({ error: data.error || "Generation service rejected the request." }, { status: upstream.status === 429 ? 429 : 502 });
    return NextResponse.json(data, { status: 202 });
  } catch (error) {
    console.error("SAM_AI_CREATIVE_GATEWAY_ERROR", { type, message: error instanceof Error ? error.message : "unknown" });
    return NextResponse.json({ error: "Generation service haipatikani kwa sasa." }, { status: 502 });
  }
}
