import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";

export function requireCreativeWorker(request: Request) {
  const expected = process.env.NEXUS_WORKER_API_TOKEN || "";
  const supplied = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") || "";
  if (!expected) {
    return NextResponse.json({ error: "Worker authentication is not configured." }, { status: 503 });
  }
  const expectedBuffer = Buffer.from(expected);
  const suppliedBuffer = Buffer.from(supplied);
  if (expectedBuffer.length !== suppliedBuffer.length || !timingSafeEqual(expectedBuffer, suppliedBuffer)) {
    return NextResponse.json({ error: "Unauthorized worker request." }, { status: 401 });
  }
  return null;
}
