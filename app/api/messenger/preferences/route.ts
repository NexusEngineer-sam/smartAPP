import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

export const runtime = "nodejs";

async function ensureChatPreferences() {
  await prisma.$executeRawUnsafe('ALTER TABLE "ChatParticipant" ADD COLUMN IF NOT EXISTS "archivedAt" TIMESTAMP(3)');
  await prisma.$executeRawUnsafe('ALTER TABLE "ChatParticipant" ADD COLUMN IF NOT EXISTS "notificationsMuted" BOOLEAN NOT NULL DEFAULT false');
  await prisma.$executeRawUnsafe('ALTER TABLE "ChatConversation" ADD COLUMN IF NOT EXISTS "messageTtlSeconds" INTEGER NOT NULL DEFAULT 0');
  await prisma.$executeRawUnsafe('CREATE INDEX IF NOT EXISTS "ChatParticipant_userId_archivedAt_idx" ON "ChatParticipant" ("userId","archivedAt")');
}

const schema=z.object({
  conversationId:z.string().min(1).max(100),
  action:z.enum(["archive","unarchive","mute","unmute","disappearing"]),
  ttlSeconds:z.number().int().refine(value=>[0,86400,604800,7776000].includes(value)).optional(),
});

export async function POST(request:Request) {
  const user=await getCurrentUser();
  if(!user)return NextResponse.json({error:"Sign in required."},{status:401});
  const parsed=schema.safeParse(await request.json().catch(()=>null));
  if(!parsed.success)return NextResponse.json({error:"Invalid chat preference."},{status:400});
  try {
    await ensureChatPreferences();
    const {conversationId,action}=parsed.data;
    if(action==="disappearing"){
      if(parsed.data.ttlSeconds===undefined)return NextResponse.json({error:"Choose a disappearing-message duration."},{status:400});
      const changed=await prisma.$executeRaw`UPDATE "ChatConversation" SET "messageTtlSeconds"=${parsed.data.ttlSeconds} WHERE "id"=${conversationId} AND EXISTS (SELECT 1 FROM "ChatParticipant" WHERE "conversationId"=${conversationId} AND "userId"=${user.id})`;
      if(!changed)return NextResponse.json({error:"Chat not found."},{status:404});
      return NextResponse.json({ok:true,messageTtlSeconds:parsed.data.ttlSeconds});
    }
    const sql=action==="archive"
      ? 'UPDATE "ChatParticipant" SET "archivedAt"=NOW() WHERE "conversationId"=$1 AND "userId"=$2'
      : action==="unarchive"
      ? 'UPDATE "ChatParticipant" SET "archivedAt"=NULL WHERE "conversationId"=$1 AND "userId"=$2'
      : action==="mute"
      ? 'UPDATE "ChatParticipant" SET "notificationsMuted"=true WHERE "conversationId"=$1 AND "userId"=$2'
      : 'UPDATE "ChatParticipant" SET "notificationsMuted"=false WHERE "conversationId"=$1 AND "userId"=$2';
    const count=await prisma.$executeRawUnsafe(sql,conversationId,user.id);
    if(!count)return NextResponse.json({error:"Chat not found."},{status:404});
    const rows=await prisma.$queryRaw<Array<{archivedAt:Date|null;notificationsMuted:boolean}>>`
      SELECT "archivedAt","notificationsMuted" FROM "ChatParticipant"
      WHERE "conversationId"=${conversationId} AND "userId"=${user.id} LIMIT 1
    `;
    return NextResponse.json({ok:true,archivedAt:rows[0]?.archivedAt??null,notificationsMuted:!!rows[0]?.notificationsMuted});
  } catch(error) {
    console.error("[messenger:preferences]",error);
    return NextResponse.json({error:"Imeshindwa kuhifadhi mipangilio ya chat."},{status:500});
  }
}
