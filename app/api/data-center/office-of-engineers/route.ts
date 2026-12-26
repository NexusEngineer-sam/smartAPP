import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/db";
import { hashToken } from "@/lib/auth";
import { getAIProviderConfig } from "@/lib/ai/provider";

export const runtime = "nodejs";

async function rootOwnerFromRequest(request: Request) {
  const authorization = request.headers.get("authorization") || "";
  const token = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
  const ownerEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  if (!token || !ownerEmail) return null;
  const session = await prisma.session.findUnique({ where: { tokenHash: hashToken(token) }, include: { user: true } });
  if (!session || session.expiresAt.getTime() < Date.now() || !session.user.isActive ||
      session.user.role !== "ADMIN" || session.user.email.toLowerCase() !== ownerEmail) return null;
  return session.user;
}

async function ensureTables() {
  await prisma.$executeRawUnsafe(`CREATE TABLE IF NOT EXISTS "NexusEngineeringAgent" (
    "id" TEXT PRIMARY KEY, "name" VARCHAR(100) NOT NULL, "title" VARCHAR(120) NOT NULL,
    "department" VARCHAR(80) NOT NULL, "specialty" VARCHAR(500) NOT NULL,
    "status" VARCHAR(24) NOT NULL DEFAULT 'IDLE', "model" VARCHAR(120) NOT NULL DEFAULT 'SAM AI',
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(), "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`);
  await prisma.$executeRawUnsafe(`CREATE TABLE IF NOT EXISTS "NexusEngineeringTask" (
    "id" TEXT PRIMARY KEY, "title" VARCHAR(180) NOT NULL, "description" TEXT NOT NULL,
    "status" VARCHAR(24) NOT NULL DEFAULT 'QUEUED', "priority" VARCHAR(16) NOT NULL DEFAULT 'NORMAL',
    "assignedAgentId" TEXT REFERENCES "NexusEngineeringAgent"("id") ON DELETE SET NULL,
    "createdBy" TEXT NOT NULL, "result" TEXT, "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`);
  await prisma.$executeRawUnsafe(`CREATE TABLE IF NOT EXISTS "NexusEngineeringMessage" (
    "id" TEXT PRIMARY KEY, "taskId" TEXT REFERENCES "NexusEngineeringTask"("id") ON DELETE CASCADE,
    "agentId" TEXT REFERENCES "NexusEngineeringAgent"("id") ON DELETE SET NULL,
    "role" VARCHAR(24) NOT NULL, "content" TEXT NOT NULL, "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`);
  await prisma.$executeRawUnsafe(`CREATE INDEX IF NOT EXISTS "NexusEngineeringTask_status_createdAt_idx" ON "NexusEngineeringTask" ("status","createdAt" DESC)`);
  await prisma.$executeRawUnsafe(`CREATE INDEX IF NOT EXISTS "NexusEngineeringMessage_task_createdAt_idx" ON "NexusEngineeringMessage" ("taskId","createdAt")`);
}

const starterAgents = [
  ["eng-ceo","NEXUS Executive","AI Chief Executive Officer","Executive Office","Strategy, prioritization, coordination and Founder reporting"],
  ["eng-cto","Astra Core","Chief Technology Officer","Executive Office","System architecture, technical standards and engineering decisions"],
  ["eng-swe","Codewright","Senior Software Engineer","Software Engineering","Full-stack engineering, APIs, integrations and maintainable code"],
  ["eng-ai","Neura","AI Research Engineer","AI Research Lab","SAM AI integration, model evaluation and agent orchestration"],
  ["eng-sec","Cipher","Application Security Engineer","Cybersecurity","Threat modelling, secure design and application security reviews"],
  ["eng-devops","Atlas","Infrastructure Engineer","Infrastructure","Deployment planning, reliability, observability and infrastructure"],
  ["eng-qa","Sentinel","Quality Assurance Engineer","Quality Engineering","Test strategy, regression, integration and release verification"],
  ["eng-product","Pixel","Product and UX Engineer","Product Studio","Product discovery, interface systems and usability"]
] as const;

async function seedAgents() {
  for (const [id,name,title,department,specialty] of starterAgents) {
    await prisma.$executeRawUnsafe(
      `INSERT INTO "NexusEngineeringAgent" ("id","name","title","department","specialty") VALUES ($1,$2,$3,$4,$5) ON CONFLICT ("id") DO NOTHING`,
      id,name,title,department,specialty
    );
  }
}

export async function GET(request: Request) {
  const owner = await rootOwnerFromRequest(request);
  if (!owner) return NextResponse.json({ error: "Founder access required." }, { status: 403 });
  try {
    await ensureTables();
    await seedAgents();
    const [agents,tasks,messages] = await Promise.all([
      prisma.$queryRawUnsafe('SELECT * FROM "NexusEngineeringAgent" ORDER BY "department","name"'),
      prisma.$queryRawUnsafe('SELECT * FROM "NexusEngineeringTask" ORDER BY "createdAt" DESC LIMIT 40'),
      prisma.$queryRawUnsafe('SELECT * FROM "NexusEngineeringMessage" ORDER BY "createdAt" DESC LIMIT 30')
    ]);
    return NextResponse.json({ ok: true, agents, tasks, messages, engine: "SAM AI", executionMode: "PLANNING_ONLY" });
  } catch (error) {
    console.error("OFFICE_OF_ENGINEERS_READ_ERROR", error);
    return NextResponse.json({ error: "Office of Engineers data is temporarily unavailable." }, { status: 503 });
  }
}

export async function POST(request: Request) {
  const owner = await rootOwnerFromRequest(request);
  if (!owner) return NextResponse.json({ error: "Founder access required." }, { status: 403 });
  try {
    const body = await request.json();
    if (!body || typeof body !== "object" || Array.isArray(body)) return NextResponse.json({ error: "Invalid request." }, { status: 400 });
    await ensureTables();
    await seedAgents();

    if (body.action === "create_task") {
      const title = typeof body.title === "string" ? body.title.trim().slice(0,180) : "";
      const description = typeof body.description === "string" ? body.description.trim().slice(0,8000) : "";
      const priority = ["LOW","NORMAL","HIGH","CRITICAL"].includes(body.priority) ? body.priority : "NORMAL";
      const agentId = typeof body.agentId === "string" ? body.agentId : null;
      if (!title || !description) return NextResponse.json({ error: "Task title and description are required." }, { status: 400 });
      if (agentId) {
        const found = await prisma.$queryRawUnsafe('SELECT "id" FROM "NexusEngineeringAgent" WHERE "id"=$1 LIMIT 1',agentId) as Array<{id:string}>;
        if (!found.length) return NextResponse.json({ error: "Selected engineer does not exist." }, { status: 400 });
      }
      const id = randomUUID();
      await prisma.$executeRawUnsafe(
        `INSERT INTO "NexusEngineeringTask" ("id","title","description","priority","assignedAgentId","createdBy") VALUES ($1,$2,$3,$4,$5,$6)`,
        id,title,description,priority,agentId,owner.id
      );
      await prisma.$executeRawUnsafe(
        `INSERT INTO "NexusEngineeringMessage" ("id","taskId","agentId","role","content") VALUES ($1,$2,$3,'FOUNDER',$4)`,
        randomUUID(),id,agentId,description
      );
      return NextResponse.json({ ok:true, taskId:id },{status:201});
    }

    if (body.action === "plan_task") {
      const taskId = typeof body.taskId === "string" ? body.taskId : "";
      const tasks = await prisma.$queryRawUnsafe(
        `SELECT t.*, a."name" AS "agentName", a."title" AS "agentTitle", a."specialty" AS "agentSpecialty" FROM "NexusEngineeringTask" t LEFT JOIN "NexusEngineeringAgent" a ON a."id"=t."assignedAgentId" WHERE t."id"=$1 LIMIT 1`,
        taskId
      ) as Array<Record<string,unknown>>;
      const task = tasks[0];
      if (!task) return NextResponse.json({ error:"Task not found." },{status:404});
      const provider = getAIProviderConfig();
      if (!provider) return NextResponse.json({ error:"SAM AI provider is not configured." },{status:503});
      await prisma.$executeRawUnsafe(`UPDATE "NexusEngineeringTask" SET "status"='PLANNING',"updatedAt"=NOW() WHERE "id"=$1`,taskId);
      const prompt = [
        "You are SAM AI operating as the NEXUS OFFICE OF ENGINEERS planning coordinator.",
        "Produce a rigorous engineering execution plan for the task below.",
        "Be explicit about discovery, architecture, implementation steps, tests, security checks, risks, dependencies and Founder approvals.",
        "Do not claim to have edited files, run commands, tested code or deployed anything. You are planning only.",
        "If the task requires paid services, production deployment, secrets, destructive changes or sensitive security actions, mark these as requiring Founder approval.",
        `Assigned specialist: ${task.agentName || "NEXUS Executive"} — ${task.agentTitle || "Engineering Coordinator"}.`,
        `Specialty: ${task.agentSpecialty || "Cross-functional engineering"}.`,
        `Task: ${task.title}`,
        `Description: ${task.description}`
      ].join("\n\n");
      const response = await fetch(provider.chatCompletionsUrl,{
        method:"POST",
        headers:{Authorization:`Bearer ${provider.apiKey}`,"Content-Type":"application/json"},
        body:JSON.stringify({model:provider.model,messages:[{role:"system",content:"You are SAM AI. Return clear, concise Markdown. Never claim tool execution."},{role:"user",content:prompt}],temperature:0.25,max_completion_tokens:1600}),
        cache:"no-store",
        signal:AbortSignal.timeout(25000)
      });
      if (!response.ok) {
        await prisma.$executeRawUnsafe(`UPDATE "NexusEngineeringTask" SET "status"='QUEUED',"updatedAt"=NOW() WHERE "id"=$1`,taskId);
        return NextResponse.json({error:response.status===429?"SAM AI is rate-limited. Try again later.":"SAM AI provider request failed."},{status:502});
      }
      const result = await response.json();
      const plan = result?.choices?.[0]?.message?.content;
      if (typeof plan !== "string" || !plan.trim()) {
        await prisma.$executeRawUnsafe(`UPDATE "NexusEngineeringTask" SET "status"='QUEUED',"updatedAt"=NOW() WHERE "id"=$1`,taskId);
        return NextResponse.json({error:"SAM AI returned an empty plan."},{status:502});
      }
      await prisma.$executeRawUnsafe(
        `UPDATE "NexusEngineeringTask" SET "status"='PLANNED',"result"=$1,"updatedAt"=NOW() WHERE "id"=$2`,plan,taskId
      );
      await prisma.$executeRawUnsafe(
        `INSERT INTO "NexusEngineeringMessage" ("id","taskId","agentId","role","content") VALUES ($1,$2,$3,'SAM_AI',$4)`,
        randomUUID(),taskId,task.assignedAgentId || null,plan
      );
      return NextResponse.json({ok:true,plan});
    }
    return NextResponse.json({error:"Unsupported action."},{status:400});
  } catch (error) {
    console.error("OFFICE_OF_ENGINEERS_ACTION_ERROR", error);
    return NextResponse.json({ error:"The engineering request could not be completed." },{status:503});
  }
}
