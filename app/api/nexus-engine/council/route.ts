import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { runCouncil } from "@/lib/nexus-council";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const requestSchema = z.object({
  prompt: z.string().trim().min(8).max(6000),
});

const requestTimes = new Map<string, number[]>();
const WINDOW_MS = 60_000;
const MAX_REQUESTS = 5;

function isRateLimited(userId: string): boolean {
  const now = Date.now();
  const recent = (requestTimes.get(userId) ?? []).filter((time) => now - time < WINDOW_MS);
  if (recent.length >= MAX_REQUESTS) {
    requestTimes.set(userId, recent);
    return true;
  }
  recent.push(now);
  requestTimes.set(userId, recent);
  return false;
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Tafadhali ingia kwanza." }, { status: 401 });
  if (isRateLimited(user.id)) {
    return NextResponse.json({ error: "Umefikia kikomo cha maombi 5 kwa dakika. Subiri kidogo." }, { status: 429 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Ombi halijasomeka." }, { status: 400 });
  }

  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Andika kazi yenye angalau herufi 8 (kiwango cha juu ni herufi 6,000)." }, { status: 400 });
  }

  if (!process.env.GEMINI_API_KEY && !process.env.GROQ_API_KEY) {
    return NextResponse.json({
      error: "Hakuna AI provider iliyounganishwa bado.",
      code: "COUNCIL_NOT_CONFIGURED",
      requiredEnvironment: ["GEMINI_API_KEY"],
      setupUrl: "https://aistudio.google.com/api-keys",
    }, { status: 503 });
  }

  try {
    const agents = await runCouncil(parsed.data.prompt);
    const completed = agents.filter((agent) => agent.status === "completed").length;
    return NextResponse.json({
      coordinator: "NEXUS / ChatGPT orchestration contract",
      mode: "free-tier",
      policy: "proposal-only",
      agents,
      summary: completed > 0
        ? `${completed} kati ya ${agents.length} AI agents wamejibu. Majibu ni mapendekezo yanayohitaji ukaguzi.`
        : "Hakuna agent aliyefanikiwa kujibu. Jaribu tena baadaye.",
      github: { enabled: false, note: "Hakuna code iliyobadilishwa au kuhifadhiwa GitHub na ombi hili." },
    }, { status: completed > 0 ? 200 : 502 });
  } catch {
    return NextResponse.json({ error: "NEXUS Council imeshindwa kuchakata ombi." }, { status: 500 });
  }
}
