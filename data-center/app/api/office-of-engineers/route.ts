import { NextResponse } from "next/server";
import { cookies } from "next/headers";

export const runtime = "nodejs";

async function forward(request: Request, method: "GET" | "POST") {
  const base = process.env.CAMPUS_API_URL;
  const token = (await cookies()).get("dc_session")?.value;
  if (!base || !token) return NextResponse.json({ error: "Login required." }, { status: 401 });
  const upstreamUrl = new URL("/api/data-center/office-of-engineers", base);
  if (method === "GET") {
    const taskId = new URL(request.url).searchParams.get("taskId");
    if (taskId) upstreamUrl.searchParams.set("taskId", taskId);
  }
  const response = await fetch(upstreamUrl, {
    method,
    headers: { authorization: `Bearer ${token}`, ...(method === "POST" ? { "content-type": "application/json" } : {}) },
    ...(method === "POST" ? { body: await request.text() } : {}),
    cache: "no-store"
  });
  const data = await response.json().catch(() => ({ error: "Could not load Engineering HQ." }));
  return NextResponse.json(data, { status: response.status });
}

export async function GET(request: Request) { return forward(request, "GET"); }
export async function POST(request: Request) { return forward(request, "POST"); }
