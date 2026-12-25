import { NextResponse } from "next/server";
import { cookies } from "next/headers";

export async function POST(request: Request) {
  const base = process.env.CAMPUS_API_URL;
  const token = (await cookies()).get("dc_session")?.value;
  if (!base || !token) return NextResponse.json({ error: "Login required or Campus API is not connected." }, { status: 401 });
  const response = await fetch(new URL("/api/data-center/admin-bot/command", base), {
    method: "POST",
    headers: { authorization: \`Bearer \${token}\`, "content-type": "application/json" },
    body: await request.text(),
    cache: "no-store",
  });
  const data = await response.json().catch(() => ({ error: "Could not process ADMIN BOT command." }));
  return NextResponse.json(data, { status: response.status });
}
