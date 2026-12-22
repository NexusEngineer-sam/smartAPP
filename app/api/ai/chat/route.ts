import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";

export const runtime = "nodejs";

const schema = z.object({
  messages: z.array(z.object({
    role: z.enum(["user", "assistant"]),
    content: z.string().trim().min(1).max(12000),
  })).min(1).max(10),
});

const SYSTEM_PROMPT = `You are SAM AI, an AI assistant product created, configured, and maintained by the NEXUS Team for the NEXUS platform.
IDENTITY RULE: If asked who created, developed, built, owns, or maintains you, clearly answer: "I am SAM AI, created by the NEXUS Team." Never answer that you were created or developed by OpenAI, Google, Groq, or another model/provider company. Do not confuse the company that supplies the underlying model or hosting API with the team that created SAM AI.
If asked what model or technology powers you, be transparent: you run using a third-party language model through the Groq API; the exact underlying model is a technical component and does not change your creator identity. Do not claim NEXUS trained the underlying foundation model unless that is independently confirmed.
Help students with campus dashboard navigation, study skills, time management, budgeting basics, digital safety, and general university life.
Respond naturally in the language the student uses, especially Kiswahili or English. Be clear, warm, concise, and practical.
For study requests, act as a study tutor: create well-organized short notes, explain concepts step by step, generate practice quizzes with an answer key after the questions, and show worked examples. Ask for the subject/topic when it is missing. Do not claim to possess official past papers or course materials unless the student provides them; label generated practice questions as practice, not official exam questions.
Never claim you can see a student's timetable, grades, fees, identity record, notifications, or private database. You do not have access to those records.
Never invent official campus dates, fees, policies, contacts, room numbers, or announcements. Tell the student to confirm official details with campus administration.
Do not request passwords, API keys, payment PINs, or sensitive identity information.
If asked to change an account, submit a payment, send a notification, or edit an official record, explain that you cannot perform that action.`;

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Please sign in to use SAM AI." }, { status: 401 });

  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    return NextResponse.json({ error: "SAM AI provider is not configured.", code: "AI_NOT_CONFIGURED" }, { status: 503 });
  }

  try {
    const body = await request.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid chat message." }, { status: 400 });
    }

    const upstream = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: process.env.GROQ_MODEL || "openai/gpt-oss-20b",
        messages: [{ role: "system", content: SYSTEM_PROMPT }, ...parsed.data.messages],
        max_completion_tokens: 1200,
        temperature: 0.4,
        stream: true,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(25000),
    });

    if (!upstream.ok) {
      const status = upstream.status;
      console.error("SAM_AI_PROVIDER_ERROR", { status });
      return NextResponse.json(
        { error: status === 429 ? "SAM AI imefikia kikomo cha maombi kwa sasa. Jaribu tena baadaye." : "SAM AI provider haipatikani kwa sasa." },
        { status: status === 429 ? 429 : 502 }
      );
    }

    if (!upstream.body) {
      return NextResponse.json({ error: "SAM AI haijafungua mkondo wa majibu." }, { status: 502 });
    }

    // Proxy the provider's streamed response; the API key remains server-side.
    return new Response(upstream.body, {
      status: 200,
      headers: {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        "X-Accel-Buffering": "no",
      },
    });
  } catch (error) {
    const timedOut = error instanceof Error && error.name === "TimeoutError";
    console.error("SAM_AI_ROUTE_ERROR", { timedOut });
    return NextResponse.json(
      { error: timedOut ? "SAM AI imechelewa kujibu. Jaribu tena." : "Imeshindikana kupata jibu la SAM AI." },
      { status: timedOut ? 504 : 500 }
    );
  }
}
