import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
type Context={params:Promise<{id:string}>};
const schema=z.object({messageId:z.string().cuid()});
export async function POST(request:Request,{params}:Context){
 const user=await getCurrentUser();if(!user)return NextResponse.json({error:"Sign in required."},{status:401});
 const {id}=await params;
 let raw:unknown;try{raw=await request.json()}catch{return NextResponse.json({error:"Invalid request."},{status:400})}
 const parsed=schema.safeParse(raw);if(!parsed.success)return NextResponse.json({error:"Invalid message."},{status:400});
 try{
  const member=await prisma.chatParticipant.findUnique({where:{conversationId_userId:{conversationId:id,userId:user.id}},select:{id:true}});
  if(!member)return NextResponse.json({error:"Conversation not found."},{status:404});
  await prisma.$executeRawUnsafe(`CREATE TABLE IF NOT EXISTS "ChatMessageStar" ("id" TEXT PRIMARY KEY,"messageId" TEXT NOT NULL REFERENCES "ChatMessage"("id") ON DELETE CASCADE,"userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,"createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,CONSTRAINT "ChatMessageStar_messageId_userId_key" UNIQUE ("messageId","userId"))`);
  const message=await prisma.chatMessage.findFirst({where:{id:parsed.data.messageId,conversationId:id},select:{id:true}});
  if(!message)return NextResponse.json({error:"Message not found."},{status:404});
  const existing=await prisma.$queryRaw<Array<{id:string}>>`SELECT "id" FROM "ChatMessageStar" WHERE "messageId"=${message.id} AND "userId"=${user.id} LIMIT 1`;
  if(existing.length)await prisma.$executeRaw`DELETE FROM "ChatMessageStar" WHERE "messageId"=${message.id} AND "userId"=${user.id}`;
  else await prisma.$executeRaw`INSERT INTO "ChatMessageStar" ("id","messageId","userId") VALUES (${crypto.randomUUID()},${message.id},${user.id}) ON CONFLICT ("messageId","userId") DO NOTHING`;
  return NextResponse.json({starred:!existing.length});
 }catch(error){console.error("[messenger:star]",error);return NextResponse.json({error:"Star haikuweza kuhifadhiwa."},{status:500});}
}
