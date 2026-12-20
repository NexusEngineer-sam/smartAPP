import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { sendPushToUser } from "@/lib/push";
type Context={params:Promise<{id:string}>};
async function getMessages(_request:Request,{params}:Context){
 const user=await getCurrentUser();if(!user)return NextResponse.json({error:"Sign in required."},{status:401});
 const {id}=await params;
 const member=await prisma.chatParticipant.findUnique({where:{conversationId_userId:{conversationId:id,userId:user.id}}});
 if(!member)return NextResponse.json({error:"Conversation not found."},{status:404});
 const conversation=await prisma.chatConversation.findUnique({where:{id},include:{participants:{select:{userId:true}}}});
 if(!conversation||!conversation.participants.some(p=>p.userId===user.id))return NextResponse.json({error:"This is not a valid private conversation."},{status:404});
 if(!conversation.isGroup&&conversation.requestStatus==="PENDING") return NextResponse.json({error:"Message request is waiting for approval."},{status:403});
 await prisma.$executeRawUnsafe('ALTER TABLE "ChatConversation" ADD COLUMN IF NOT EXISTS "messageTtlSeconds" INTEGER NOT NULL DEFAULT 0');
 const ttlRows=await prisma.$queryRaw<Array<{messageTtlSeconds:number}>>`SELECT "messageTtlSeconds" FROM "ChatConversation" WHERE "id"=${id} LIMIT 1`;
 const messageTtlSeconds=ttlRows[0]?.messageTtlSeconds||0;
 if(messageTtlSeconds>0)await prisma.chatMessage.deleteMany({where:{conversationId:id,createdAt:{lt:new Date(Date.now()-messageTtlSeconds*1000)}}});
 await prisma.chatMessage.updateMany({where:{conversationId:id,senderId:{not:user.id},deliveredAt:null},data:{deliveredAt:new Date()}});
 await prisma.$executeRawUnsafe(`ALTER TABLE "ChatMessage" ADD COLUMN IF NOT EXISTS "mediaUrl" TEXT, ADD COLUMN IF NOT EXISTS "mediaType" VARCHAR(16), ADD COLUMN IF NOT EXISTS "mediaName" VARCHAR(255), ADD COLUMN IF NOT EXISTS "mediaSize" INTEGER`);
  const messages=await prisma.chatMessage.findMany({where:{conversationId:id},include:{sender:{select:{id:true,name:true,avatarUrl:true}},replyTo:{select:{id:true,body:true,sender:{select:{id:true,name:true}}}},reactions:{select:{emoji:true,userId:true}}},orderBy:{createdAt:"asc"},take:100});
 await prisma.$executeRawUnsafe(`CREATE TABLE IF NOT EXISTS "ChatMessageStar" ("id" TEXT PRIMARY KEY,"messageId" TEXT NOT NULL REFERENCES "ChatMessage"("id") ON DELETE CASCADE,"userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,"createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,CONSTRAINT "ChatMessageStar_messageId_userId_key" UNIQUE ("messageId","userId"))`);
 const starredRows=await prisma.$queryRaw<Array<{messageId:string}>>`SELECT "messageId" FROM "ChatMessageStar" WHERE "userId"=${user.id} AND "messageId" IN (SELECT "id" FROM "ChatMessage" WHERE "conversationId"=${id})`;

 await prisma.chatParticipant.update({where:{id:member.id},data:{lastReadAt:new Date()}});
 const peer=await prisma.chatParticipant.findFirst({where:{conversationId:id,userId:{not:user.id}},select:{lastReadAt:true}});
 return NextResponse.json({messages,starredMessageIds:starredRows.map(row=>row.messageId),messageTtlSeconds,peerReadAt:peer?.lastReadAt?.toISOString()||null});
}
const schema=z.object({body:z.string().trim().max(4000),replyToId:z.string().cuid().optional().nullable(),mediaUrl:z.string().url().max(2000).optional().nullable(),mediaType:z.enum(["image","video","audio","raw"]).optional().nullable(),mediaName:z.string().max(255).optional().nullable(),mediaSize:z.number().int().positive().max(104857600).optional().nullable()}).refine(v=>!!v.body||!!v.mediaUrl,{message:"Message or attachment required."});
async function createMessage(request:Request,{params}:Context){
 const user=await getCurrentUser();if(!user)return NextResponse.json({error:"Sign in required."},{status:401});
 const {id}=await params;
 const member=await prisma.chatParticipant.findUnique({where:{conversationId_userId:{conversationId:id,userId:user.id}}});
 if(!member)return NextResponse.json({error:"Conversation not found."},{status:404});
 const conversation=await prisma.chatConversation.findUnique({where:{id},include:{participants:{select:{userId:true}}}});
 if(!conversation||!conversation.participants.some(p=>p.userId===user.id))return NextResponse.json({error:"This is not a valid private conversation."},{status:404});
 if(!conversation.isGroup&&conversation.requestStatus==="PENDING") return NextResponse.json({error:"Message request must be accepted before sending messages."},{status:403});
 let body:unknown;try{body=await request.json()}catch{return NextResponse.json({error:"Invalid request."},{status:400})}
 const parsed=schema.safeParse(body);if(!parsed.success)return NextResponse.json({error:"Add a message or a valid attachment."},{status:400});
 if(parsed.data.mediaUrl){const cloudName=process.env.CLOUDINARY_CLOUD_NAME;if(!cloudName||!parsed.data.mediaUrl.startsWith("https://res.cloudinary.com/"+cloudName+"/")||!parsed.data.mediaType)return NextResponse.json({error:"Attachment URL is not trusted."},{status:400});}
 if(parsed.data.replyToId){const target=await prisma.chatMessage.findFirst({where:{id:parsed.data.replyToId,conversationId:id},select:{id:true}});if(!target)return NextResponse.json({error:"The message you are replying to was not found in this conversation."},{status:404});}
 await prisma.$executeRawUnsafe(`ALTER TABLE "ChatMessage" ADD COLUMN IF NOT EXISTS "mediaUrl" TEXT, ADD COLUMN IF NOT EXISTS "mediaType" VARCHAR(16), ADD COLUMN IF NOT EXISTS "mediaName" VARCHAR(255), ADD COLUMN IF NOT EXISTS "mediaSize" INTEGER`);
  const message=await prisma.chatMessage.create({data:{conversationId:id,senderId:user.id,body:parsed.data.body||"",replyToId:parsed.data.replyToId||null,mediaUrl:parsed.data.mediaUrl||null,mediaType:parsed.data.mediaType||null,mediaName:parsed.data.mediaName||null,mediaSize:parsed.data.mediaSize||null},include:{sender:{select:{id:true,name:true,avatarUrl:true}},replyTo:{select:{id:true,body:true,sender:{select:{id:true,name:true}}}}}});
 await prisma.chatConversation.update({where:{id},data:{updatedAt:new Date()}});
 const recipients=conversation.participants.filter(p=>p.userId!==user.id);
 const preview=parsed.data.body?(parsed.data.body.length>120?parsed.data.body.slice(0,117)+"…":parsed.data.body):(parsed.data.mediaType==="image"?"📷 Photo":parsed.data.mediaType==="video"?"🎥 Video":parsed.data.mediaType==="audio"?"🎤 Voice note":"📎 Document");
 await prisma.$executeRawUnsafe('ALTER TABLE "ChatParticipant" ADD COLUMN IF NOT EXISTS "notificationsMuted" BOOLEAN NOT NULL DEFAULT false');
 for(const recipient of recipients){
  const preference=await prisma.$queryRaw<Array<{notificationsMuted:boolean}>>`
   SELECT "notificationsMuted" FROM "ChatParticipant"
   WHERE "conversationId"=${id} AND "userId"=${recipient.userId} LIMIT 1
  `;
  if(preference[0]?.notificationsMuted)continue;
  const notificationTitle=conversation.isGroup?`${conversation.title||"NEXUS group"} · ${user.name}`:`Ujumbe mpya kutoka ${user.name}`;
  await prisma.notification.create({data:{userId:recipient.userId,title:notificationTitle,body:preview,channel:"IN_APP",status:"SENT",dedupeKey:`messenger:message:${message.id}:${recipient.userId}`,sentAt:new Date()}}).catch(error=>console.error("[messenger:notification]",error));
  void sendPushToUser(recipient.userId,notificationTitle,preview,`/messenger?conversation=${encodeURIComponent(id)}`).catch(error=>console.error("[messenger:push]",error));
 }
 return NextResponse.json({message},{status:201});
}

const updateSchema=z.discriminatedUnion("action",[
 z.object({action:z.literal("edit"),messageId:z.string().cuid(),body:z.string().trim().min(1).max(4000)}),
 z.object({action:z.literal("delete"),messageId:z.string().cuid()})
]);
async function updateMessage(request:Request,{params}:Context){
 const user=await getCurrentUser();if(!user)return NextResponse.json({error:"Sign in required."},{status:401});
 const {id}=await params;
 const member=await prisma.chatParticipant.findUnique({where:{conversationId_userId:{conversationId:id,userId:user.id}}});
 if(!member)return NextResponse.json({error:"Conversation not found."},{status:404});
 const conversation=await prisma.chatConversation.findUnique({where:{id},include:{participants:{select:{userId:true}}}});
 if(!conversation||!conversation.participants.some(p=>p.userId===user.id))return NextResponse.json({error:"This is not a valid private conversation."},{status:404});
 if(!conversation.isGroup&&conversation.requestStatus==="PENDING")return NextResponse.json({error:"Message request must be accepted first."},{status:403});
 let raw:unknown;try{raw=await request.json()}catch{return NextResponse.json({error:"Invalid request."},{status:400});}
 const parsed=updateSchema.safeParse(raw);if(!parsed.success)return NextResponse.json({error:"Invalid message update."},{status:400});
 const message=await prisma.chatMessage.findFirst({where:{id:parsed.data.messageId,conversationId:id,senderId:user.id}});
 if(!message)return NextResponse.json({error:"Message not found or you are not its sender."},{status:404});
 if(message.isDeleted)return NextResponse.json({error:"Deleted messages cannot be changed."},{status:409});
 const updated=parsed.data.action==="edit"
  ?await prisma.chatMessage.update({where:{id:message.id},data:{body:parsed.data.body,editedAt:new Date()},include:{sender:{select:{id:true,name:true,avatarUrl:true}},replyTo:{select:{id:true,body:true,sender:{select:{id:true,name:true}}}},reactions:{select:{emoji:true,userId:true}}}})
  :await prisma.chatMessage.update({where:{id:message.id},data:{body:"This message was deleted",isDeleted:true,editedAt:null},include:{sender:{select:{id:true,name:true,avatarUrl:true}},replyTo:{select:{id:true,body:true,sender:{select:{id:true,name:true}}}},reactions:{select:{emoji:true,userId:true}}}});
 return NextResponse.json({message:updated});
}

export async function PATCH(request:Request,context:Context){try{return await updateMessage(request,context)}catch(error){console.error("[messenger:messages:PATCH]",error);return NextResponse.json({error:"Ujumbe haukuweza kubadilishwa."},{status:500})}}
export async function GET(request:Request,context:Context){try{return await getMessages(request,context)}catch(error){console.error("[messenger:messages:GET]",error);return NextResponse.json({error:"Ujumbe haukuweza kupakiwa. Jaribu tena."},{status:500})}}
export async function POST(request:Request,context:Context){try{return await createMessage(request,context)}catch(error){console.error("[messenger:messages:POST]",error);return NextResponse.json({error:"Ujumbe haukutumwa. Jaribu tena."},{status:500})}}
