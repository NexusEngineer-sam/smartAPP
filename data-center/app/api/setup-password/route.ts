import { NextResponse } from "next/server";

export async function POST(request: Request) {
  const base = process.env.CAMPUS_API_URL;
  if (!base) return NextResponse.json({ error: "Campus API haijaunganishwa." }, { status: 503 });
  try {
    const body = await request.json();
    const response = await fetch(new URL("/api/auth/admin-recovery", base), {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        email: body.email,
        recoveryKey: body.key,
        password: body.password,
      }),
      cache: "no-store",
    });
    const data = await response.json().catch(() => ({ error: "Password recovery failed." }));
    return NextResponse.json(data, { status: response.status });
  } catch {
    return NextResponse.json({ error: "Campus API haipatikani kwa sasa." }, { status: 503 });
  }
}
