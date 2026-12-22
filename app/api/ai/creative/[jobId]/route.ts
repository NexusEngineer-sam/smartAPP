import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";

export const runtime = "nodejs";
type Context = { params: Promise<{ jobId: string }> };

async function gateway(jobId: string, method: "GET" | "POST") {
  const base = process.env.NEXUS_CREATIVE_API_URL?.replace(/\/$/, "");
  const token = process.env.NEXUS_CREATIVE_API_TOKEN;
  if (!base || !token) return { ok: false, status: 503, data: { error: "NEXUS GPU backend is not configured." } };
  const response = await fetch(`${base}/v1/jobs/${encodeURIComponent(jobId)}${method === "POST" ? "/cancel" : ""}`, {
    method,
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    ...(method === "POST" ? { body: "{}" } : {}),
    cache: "no-store",
    signal: AbortSignal.timeout(12000),
  });
  const data = await response.json().catch(() => ({}));
  return { ok: response.ok, status: response.status, data };
}

export async function GET(_request: Request, context: Context) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  try {
    const { jobId } = await context.params;
    const result = await gateway(jobId, "GET");
    return NextResponse.json(result.data, { status: result.ok ? 200 : result.status });
  } catch {
    return NextResponse.json({ error: "Could not check generation progress." }, { status: 502 });
  }
}

export async function DELETE(_request: Request, context: Context) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  try {
    const { jobId } = await context.params;
    const result = await gateway(jobId, "POST");
    return NextResponse.json(result.data, { status: result.ok ? 200 : result.status });
  } catch {
    return NextResponse.json({ error: "Could not cancel generation." }, { status: 502 });
  }
}
