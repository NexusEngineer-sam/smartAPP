import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { sendPushToUser } from "@/lib/push";

async function getMessenger(request:Request) {
 const user=await getCurrentUser(); if(!user)return NextResponse.json({error:"Sign in required."},{status:401});
 const q=(new URL(request.url).searchParams.get("q")||"").trim().slice(0,80);
 const normalizedId=q.toUpperCase().replace(/[^A-Z0-9-]/g,"");
 await prisma.$executeRawUnsafe('ALTER TABLE "ChatParticipant" ADD COLUMN IF NOT EXISTS "pinnedAt" TIMESTAMP(3)');
 await prisma.$executeRawUnsafe('ALTER TABLE "ChatParticipant" ADD COLUMN IF NOT EXISTS "archivedAt" TIMESTAMP(3)');
 await prisma.$executeRawUnsafe('ALTER TABLE "ChatParticipant" ADD COLUMN IF NOT EXISTS "notificationsMuted" BOOLEAN NOT NULL DEFAULT false');
 const preferenceRows=await prisma.$queryRaw<Array<{conversationId:string;pinnedAt:Date|null;archivedAt:Date|null;notificationsMuted:boolean}>>`
  SELECT "conversationId","pinnedAt","archivedAt","notificationsMuted" FROM "ChatParticipant"
  WHERE "userId"=${user.id}
 `;
 const preferences=new Map(preferenceRows.map(row=>[row.conversationId,{pinnedAt:row.pinnedAt?.toISOString()||null,archivedAt:row.archivedAt?.toISOString()||null,notificationsMuted:row.notificationsMuted}]));
 // Direct messaging replaces the old approval queue; activate legacy pending private chats.
 await prisma.chatConversation.updateMany({where:{isGroup:false,requestStatus:"PENDING"},data:{requestStatus:"ACCEPTED"}});
 const conversations=await prisma.chatConversation.findMany({
  where:{participants:{some:{userId:user.id}}},
  include:{participants:{include:{user:{select:{id:true,name:true,avatarUrl:true,university:true}}}},messages:{orderBy:{createdAt:"desc"},take:1}},
  orderBy:{updatedAt:"desc"},take:60
 });
 const unreadRows=await prisma.$queryRaw<Array<{conversationId:string;unreadCount:bigint}>>`
  SELECT cp."conversationId", COUNT(cm."id")::bigint AS "unreadCount"
  FROM "ChatParticipant" cp
  JOIN "ChatMessage" cm ON cm."conversationId"=cp."conversationId"
  WHERE cp."userId"=${user.id}
    AND cm."senderId"<>${user.id}
    AND (cp."lastReadAt" IS NULL OR cm."createdAt">cp."lastReadAt")
  GROUP BY cp."conversationId"
 `;
 const unreadCounts=new Map(unreadRows.map(row=>[row.conversationId,Number(row.unreadCount)]));
 const directConversations=conversations.filter(c=>!c.isGroup&&c.participants.length===2);
 const groupConversations=conversations.filter(c=>c.isGroup&&c.participants.some(p=>p.userId===user.id));
 const users=q.length>=2?await prisma.user.findMany({
  where:{id:{not:user.id},isActive:true,OR:[{nexusId:{equals:normalizedId}},{name:{contains:q,mode:"insensitive"}},{university:{contains:q,mode:"insensitive"}},{course:{contains:q,mode:"insensitive"}}]},
  select:{id:true,name:true,nexusId:true,avatarUrl:true,university:true,course:true},take:15
 }):[];
 const people=[...new Set([...conversations.flatMap(c=>c.participants.filter(p=>p.userId!==user.id).map(p=>p.userId)),...users.map(p=>p.id)])];
 const cutoff=new Date(Date.now()-75_000);
 const activity=people.length?await prisma.engagementSession.findMany({
  where:{userId:{in:people}},
  select:{userId:true,lastSeenAt:true,endedAt:true},orderBy:{lastSeenAt:"desc"},take:500
 }):[];
 const presence=new Map<string,{lastSeenAt:string;online:boolean}>();
 for(const item of activity)if(!presence.has(item.userId))presence.set(item.userId,{
  lastSeenAt:item.lastSeenAt.toISOString(),
  online:!item.endedAt&&item.lastSeenAt.getTime()>=cutoff.getTime()
 });
 const withPresence=(person:{id:string;name:string;avatarUrl:string|null;university?:string|null;course?:string|null})=>{
  const state=presence.get(person.id);
  return {...person,online:state?.online||false,lastSeenAt:state?.lastSeenAt||null};
 };
 return NextResponse.json({
  myNexusId:user.nexusId,
  conversations:[...directConversations.filter(c=>c.requestStatus==="ACCEPTED"),...groupConversations.filter(c=>c.requestStatus==="ACCEPTED")].filter(c=>!preferences.get(c.id)?.archivedAt).sort((a,b)=>{const ap=!!preferences.get(a.id)?.pinnedAt,bp=!!preferences.get(b.id)?.pinnedAt;return ap===bp?b.updatedAt.getTime()-a.updatedAt.getTime():ap?-1:1}).map(c=>({...c,...preferences.get(c.id),unreadCount:unreadCounts.get(c.id)||0,otherUsers:c.participants.filter(p=>p.userId!==user.id).map(p=>withPresence(p.user)),lastMessage:c.messages[0]||null})),
  archivedConversations:[...directConversations.filter(c=>c.requestStatus==="ACCEPTED"),...groupConversations.filter(c=>c.requestStatus==="ACCEPTED")].filter(c=>!!preferences.get(c.id)?.archivedAt).sort((a,b)=>b.updatedAt.getTime()-a.updatedAt.getTime()).map(c=>({...c,...preferences.get(c.id),otherUsers:c.participants.filter(p=>p.userId!==user.id).map(p=>withPresence(p.user)),lastMessage:c.messages[0]||null})),
  incomingRequests:directConversations.filter(c=>c.requestStatus==="PENDING"&&c.createdById!==user.id).map(c=>({...c,otherUsers:c.participants.filter(p=>p.userId!==user.id).map(p=>withPresence(p.user)),lastMessage:c.messages[0]||null})),
  outgoingRequests:directConversations.filter(c=>c.requestStatus==="PENDING"&&c.createdById===user.id).map(c=>({...c,otherUsers:c.participants.filter(p=>p.userId!==user.id).map(p=>withPresence(p.user)),lastMessage:c.messages[0]||null})),
  users:users.map(withPresence)
 });
}
const createSchema=z.object({recipientId:z.string().min(1)});
async function createMessengerRequest(request:Request) {
 const user=await getCurrentUser(); if(!user)return NextResponse.json({error:"Sign in required."},{status:401});
 let body:unknown;try{body=await request.json()}catch{return NextResponse.json({error:"Invalid request."},{status:400})}
 const parsed=createSchema.safeParse(body);if(!parsed.success||parsed.data.recipientId===user.id)return NextResponse.json({error:"Choose another student."},{status:400});
 const recipient=await prisma.user.findFirst({where:{id:parsed.data.recipientId,isActive:true},select:{id:true}});
 if(!recipient)return NextResponse.json({error:"Student not found."},{status:404});
 const existing=await prisma.chatConversation.findFirst({where:{isGroup:false,AND:[{participants:{some:{userId:user.id}}},{participants:{some:{userId:recipient.id}}}],participants:{every:{userId:{in:[user.id,recipient.id]}}}},select:{id:true}});
 if(existing){
  const conversation=await prisma.chatConversation.findUnique({where:{id:existing.id},select:{id:true,requestStatus:true,createdById:true}});
  if(conversation?.requestStatus!=="ACCEPTED"){
   await prisma.chatConversation.update({where:{id:existing.id},data:{requestStatus:"ACCEPTED",updatedAt:new Date()}});
  }
  return NextResponse.json({conversationId:existing.id,requestStatus:"ACCEPTED",pending:false});
 }
 const conversation=await prisma.chatConversation.create({data:{createdById:user.id,requestStatus:"ACCEPTED",participants:{create:[{userId:user.id},{userId:recipient.id}]}},select:{id:true}});
 const title=`Ujumbe mpya kutoka ${user.name}`;
 const body=`${user.name} ameanzisha mazungumzo nawe kwenye NEXUS.`;
 await prisma.notification.create({data:{userId:recipient.id,title,body,channel:"IN_APP",status:"SENT",dedupeKey:`messenger:new-chat:${conversation.id}:${recipient.id}`,sentAt:new Date()}}).catch(error=>console.error("[messenger:new-chat-notification]",error));
 void sendPushToUser(recipient.id,title,body,"/messenger").catch(error=>console.error("[messenger:new-chat-push]",error));
 return NextResponse.json({conversationId:conversation.id,requestStatus:"ACCEPTED",pending:false},{status:201});
}
export async function GET(request:Request){try{return await getMessenger(request)}catch(error){console.error("[messenger:GET]",error);return NextResponse.json({error:"Messenger imeshindwa kupakia mazungumzo. Jaribu tena."},{status:500})}}
export async function POST(request:Request){try{return await createMessengerRequest(request)}catch(error){console.error("[messenger:POST]",error);return NextResponse.json({error:"Ombi la ujumbe halijafanikiwa. Jaribu tena."},{status:500})}}
