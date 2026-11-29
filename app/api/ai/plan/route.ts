import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";

export const runtime = "nodejs";

const requestSchema = z.object({
  intent: z.string().trim().min(2).max(1500),
});

const proposalSchema = z.object({
  summary: z.string().trim().min(1).max(240),
  rationale: z.string().trim().min(1).max(600),
  action: z.enum([
    "NONE",
    "CREATE_STUDY_BLOCK",
    "CREATE_REMINDER",
    "LOG_EXPENSE",
    "SEND_MESSAGE",
    "PUBLISH_POST",
  ]),
  parameters: z.record(z.string(), z.unknown()).default({}),
  risk: z.enum(["READ_ONLY", "LOW", "MEDIUM", "HIGH"]),
  missingInformation: z.array(z.string().trim().min(1).max(160)).max(8).default([]),
});

const SYSTEM_PROMPT = `You are NEXUS AI Planner, the planning layer of a student personal campus operating system.
Your only job is to turn the student's request into a safe, structured proposal. You cannot execute actions, access private account data, send messages, publish content, spend money, edit records, or claim that anything has been completed.

Return one JSON object with exactly these fields:
{
  "summary": "short description of the proposed next step",
  "rationale": "why this helps",
  "action": "NONE | CREATE_STUDY_BLOCK | CREATE_REMINDER | LOG_EXPENSE | SEND_MESSAGE | PUBLISH_POST",
  "parameters": {},
  "risk": "READ_ONLY | LOW | MEDIUM | HIGH",
  "missingInformation": []
}

Rules:
- Use NONE and READ_ONLY for questions, explanations, brainstorming, or requests that do not clearly ask for an action.
- CREATE_STUDY_BLOCK and CREATE_REMINDER are LOW risk proposals only.
- LOG_EXPENSE is MEDIUM risk because it changes financial records.
- SEND_MESSAGE and PUBLISH_POST are HIGH risk because they are externally visible.
- Never invent dates, times, amounts, recipients, course codes or other missing facts. Put required missing details in missingInformation.
- Never put secrets, passwords, API keys, payment PINs or sensitive identity numbers in parameters.
- Keep parameters minimal and structured. Do not include executable code, SQL, URLs to arbitrary endpoints, or tool names.
- If intent is ambiguous, choose NONE and ask for the missing information.
- Respond in the language used by the student, especially Kiswahili or English.`;

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Tafadhali ingia kwanza kutumia NEXUS AI." }, { status: 401 });
  }

  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "NEXUS AI provider haijasetiwa bado.", code: "AI_NOT_CONFIGURED" },
      { status: 503 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Ombi halijasomeka." }, { status: 400 });
  }

  const parsedRequest = requestSchema.safeParse(body);
  if (!parsedRequest.success) {
    return NextResponse.json({ error: "Andika ombi lenye angalau herufi mbili." }, { status: 400 });
  }

  try {
    const upstream = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: process.env.GROQ_MODEL || "openai/gpt-oss-20b",
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: parsedRequest.data.intent },
        ],
        response_format: { type: "json_object" },
        max_completion_tokens: 500,
        temperature: 0.2,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(20000),
    });

    if (!upstream.ok) {
      console.error("NEXUS_AI_PLAN_PROVIDER_ERROR", { status: upstream.status });
      return NextResponse.json(
        { error: upstream.status === 429 ? "NEXUS AI imefikia kikomo cha maombi. Jaribu tena." : "NEXUS AI haipatikani kwa sasa." },
        { status: upstream.status === 429 ? 429 : 502 }
      );
    }

    const result = await upstream.json();
    const raw = result?.choices?.[0]?.message?.content;
    if (typeof raw !== "string") {
      return NextResponse.json({ error: "NEXUS AI haikurudisha mpango unaosomeka." }, { status: 502 });
    }

    let candidate: unknown;
    try {
      candidate = JSON.parse(raw);
    } catch {
      return NextResponse.json({ error: "NEXUS AI imerudisha muundo usio sahihi. Jaribu tena." }, { status: 502 });
    }

    const proposal = proposalSchema.safeParse(candidate);
    if (!proposal.success) {
      console.error("NEXUS_AI_PLAN_INVALID_OUTPUT", { issues: proposal.error.issues.length });
      return NextResponse.json({ error: "Mpango wa AI haujapita ukaguzi wa usalama." }, { status: 502 });
    }

    // This endpoint is deliberately proposal-only. No database mutation or external action occurs here.
    // Every action proposal requires a separate, explicit approval and a server-side executor.
    return NextResponse.json({
      proposal: {
        ...proposal.data,
        requiresConfirmation: proposal.data.action !== "NONE",
        executionStatus: "PROPOSAL_ONLY",
      },
      notice: "Huu ni mpango wa pendekezo tu. Hakuna taarifa iliyobadilishwa wala ujumbe uliotumwa.",
    });
  } catch (error) {
    const timedOut = error instanceof Error && error.name === "TimeoutError";
    console.error("NEXUS_AI_PLAN_ROUTE_ERROR", { timedOut });
    return NextResponse.json(
      { error: timedOut ? "NEXUS AI imechelewa kujibu. Jaribu tena." : "Imeshindikana kutengeneza mpango." },
      { status: timedOut ? 504 : 500 }
    );
  }
}
