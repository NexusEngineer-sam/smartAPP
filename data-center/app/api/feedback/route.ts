import { NextResponse } from "next/server";
import { cookies } from "next/headers";

async function forward(request: Request) {
  const base = process.env.CAMPUS_API_URL;
  const token = (await cookies()).get("dc_session")?.value;
  if (!base || !token) return NextResponse.json({ error: "Login required." }, { status: 401 });
  const response = await fetch(new URL("/api/data-center/feedback", base), {
    method: request.method,
    headers: { authorization: `Bearer ${token}`, ...(request.method === "PATCH" ? { "content-type": "application/json" } : {}) },
    ...(request.method === "PATCH" ? { body: await request.text() } : {}),
    cache: "no-store",
  });
  const data = await response.json().catch(() => ({ error: "Could not process feedback request." }));
  return NextResponse.json(data, { status: response.status });
}
export async function GET(request: Request) { return forward(request); }
export async function PATCH(request: Request) { return forward(request); }
