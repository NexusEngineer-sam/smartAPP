import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { sendPushToUser } from "@/lib/push";
type Context={params:Promise<{id:string}>};
async function getMessages(request:Request,{params}:Context){
 const user=await getCurrentUser();if(!user)return NextResponse.json({error:"Sign in required."},{status:401});
 const {id}=await params;
 const member=await prisma.chatParticipant.findUnique({where:{conversationId_userId:{conversationId:id,userId:user.id}}});
 if(!member)return NextResponse.json({error:"Conversation not found."},{status:404});
 const conversation=await prisma.chatConversation.findUnique({where:{id},include:{participants:{select:{userId:true}}}});
 if(!conversation||conversation.isGroup||conversation.participants.length!==2||!conversation.participants.some(p=>p.userId===user.id))return NextResponse.json({error:"This is not a valid private conversation."},{status:404});
 if(conversation.requestStatus==="PENDING") return NextResponse.json({error:"Message request is waiting for approval."},{status:403});
 await prisma.chatMessage.updateMany({where:{conversationId:id,senderId:{not:user.id},deliveredAt:null},data:{deliveredAt:new Date()}});
 const afterId=new URL(request.url).searchParams.get("after");
 const cursor=afterId?await prisma.chatMessage.findFirst({where:{id:afterId,conversationId:id},select:{id:true,createdAt:true}}):null;
 const messageWhere=cursor?{conversationId:id,OR:[{createdAt:{gt:cursor.createdAt}},{createdAt:cursor.createdAt,id:{gt:cursor.id}}]}:{conversationId:id};
 const messages=await prisma.chatMessage.findMany({
  where:messageWhere,
  include:{sender:{select:{id:true,name:true,avatarUrl:true}},replyTo:{select:{id:true,body:true,sender:{select:{id:true,name:true}}}},reactions:{select:{emoji:true,userId:true}}},
  orderBy:cursor?[{createdAt:"asc"},{id:"asc"}]:[{createdAt:"desc"},{id:"desc"}],
  take:100
 });
 if(!cursor)messages.reverse();
 await prisma.chatParticipant.update({where:{id:member.id},data:{lastReadAt:new Date()}});
 const peer=await prisma.chatParticipant.findFirst({where:{conversationId:id,userId:{not:user.id}},select:{lastReadAt:true}});
 return NextResponse.json({messages,peerReadAt:peer?.lastReadAt?.toISOString()||null});
}
const schema=z.object({body:z.string().trim().max(4000).default(""),replyToId:z.string().cuid().optional().nullable(),mediaUrl:z.string().url().max(2000).optional().nullable(),messageType:z.enum(["text","audio"]).default("text"),clientMessageId:z.string().min(8).max(64).optional()}).refine(v=>v.messageType==="audio"?!!v.mediaUrl:v.body.length>0,{message:"A message must contain text or a voice note."});
async function createMessage(request:Request,{params}:Context){
 const user=await getCurrentUser();if(!user)return NextResponse.json({error:"Sign in required."},{status:401});
 const {id}=await params;
 const member=await prisma.chatParticipant.findUnique({where:{conversationId_userId:{conversationId:id,userId:user.id}}});
 if(!member)return NextResponse.json({error:"Conversation not found."},{status:404});
 const conversation=await prisma.chatConversation.findUnique({where:{id},include:{participants:{select:{userId:true}}}});
 if(!conversation||conversation.isGroup||conversation.participants.length!==2||!conversation.participants.some(p=>p.userId===user.id))return NextResponse.json({error:"This is not a valid private conversation."},{status:404});
 if(conversation.requestStatus==="PENDING") return NextResponse.json({error:"Message request must be accepted before sending messages."},{status:403});
 let body:unknown;try{body=await request.json()}catch{return NextResponse.json({error:"Invalid request."},{status:400})}
 const parsed=schema.safeParse(body);if(!parsed.success)return NextResponse.json({error:"Message must contain text or a valid voice note."},{status:400});
 if(parsed.data.replyToId){const target=await prisma.chatMessage.findFirst({where:{id:parsed.data.replyToId,conversationId:id},select:{id:true}});if(!target)return NextResponse.json({error:"The message you are replying to was not found in this conversation."},{status:404});}
 if(parsed.data.messageType==="audio"&&(!parsed.data.mediaUrl||!parsed.data.mediaUrl.startsWith("https://res.cloudinary.com/")))return NextResponse.json({error:"Unsupported voice-note media URL."},{status:400});
 const includeMessage={sender:{select:{id:true,name:true,avatarUrl:true}},replyTo:{select:{id:true,body:true,sender:{select:{id:true,name:true}}}},reactions:{select:{emoji:true,userId:true}}} as const;
 if(parsed.data.clientMessageId){
  const existing=await prisma.chatMessage.findFirst({where:{senderId:user.id,clientMessageId:parsed.data.clientMessageId},include:includeMessage});
  if(existing){
   if(existing.conversationId!==id||existing.body!==parsed.data.body||existing.replyToId!==(parsed.data.replyToId||null)||existing.mediaUrl!==(parsed.data.mediaUrl||null)||existing.messageType!==parsed.data.messageType)return NextResponse.json({error:"This message key was already used for a different message."},{status:409});
   return NextResponse.json({message:existing},{status:200});
  }
 }
 let message;
 try{
  message=await prisma.chatMessage.create({data:{conversationId:id,senderId:user.id,body:parsed.data.body,replyToId:parsed.data.replyToId||null,mediaUrl:parsed.data.mediaUrl||null,messageType:parsed.data.messageType,clientMessageId:parsed.data.clientMessageId||null},include:includeMessage});
 }catch(error){
  const isUniqueConflict=!!error&&typeof error==="object"&&"code" in error&&error.code==="P2002";
  if(!isUniqueConflict||!parsed.data.clientMessageId)throw error;
  const existing=await prisma.chatMessage.findFirst({where:{senderId:user.id,clientMessageId:parsed.data.clientMessageId},include:includeMessage});
  if(!existing||existing.conversationId!==id||existing.body!==parsed.data.body||existing.replyToId!==(parsed.data.replyToId||null)||existing.mediaUrl!==(parsed.data.mediaUrl||null)||existing.messageType!==parsed.data.messageType)throw error;
  return NextResponse.json({message:existing},{status:200});
 }
 await prisma.chatConversation.update({where:{id},data:{updatedAt:new Date()}});
 const recipient=conversation.participants.find(p=>p.userId!==user.id);
 if(recipient){
  const preview=parsed.data.messageType==="audio"?"🎤 Voice note":parsed.data.body.length>120?parsed.data.body.slice(0,117)+"…":parsed.data.body;
  const notificationTitle=`Ujumbe mpya kutoka ${user.name}`;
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
 if(!conversation||conversation.isGroup||conversation.participants.length!==2||!conversation.participants.some(p=>p.userId===user.id))return NextResponse.json({error:"This is not a valid private conversation."},{status:404});
 if(conversation.requestStatus==="PENDING")return NextResponse.json({error:"Message request must be accepted first."},{status:403});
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
