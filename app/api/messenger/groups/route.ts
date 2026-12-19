import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

const schema=z.object({
 title:z.string().trim().min(2).max(100),
 participantNexusIds:z.array(z.string().trim().min(3).max(40)).min(1).max(49)
});

export async function POST(request:Request){
 const user=await getCurrentUser();
 if(!user)return NextResponse.json({error:"Sign in required."},{status:401});
 const parsed=schema.safeParse(await request.json().catch(()=>null));
 if(!parsed.success)return NextResponse.json({error:"Weka jina la group na angalau NEXUS ID moja sahihi."},{status:400});
 const ids=[...new Set(parsed.data.participantNexusIds.map(x=>x.toUpperCase()))];
 if(ids.length!==parsed.data.participantNexusIds.length)return NextResponse.json({error:"NEXUS ID imerudiwa. Ondoa duplicate."},{status:400});
 try{
  const people=await prisma.user.findMany({where:{nexusId:{in:ids},isActive:true},select:{id:true,name:true,nexusId:true,avatarUrl:true,university:true,course:true}});
  if(people.length!==ids.length)return NextResponse.json({error:"Baadhi ya NEXUS ID hazijapatikana au akaunti hazitumiki."},{status:404});
  if(people.some(p=>p.id===user.id))return NextResponse.json({error:"Usiweke NEXUS ID yako mwenyewe kwenye orodha ya washiriki."},{status:400});
  const conversation=await prisma.chatConversation.create({
   data:{isGroup:true,title:parsed.data.title,createdById:user.id,requestStatus:"ACCEPTED",participants:{create:[{userId:user.id},...people.map(p=>({userId:p.id}))]}},
   include:{participants:{include:{user:{select:{id:true,name:true,nexusId:true,avatarUrl:true,university:true,course:true}}}}}
  });
  return NextResponse.json({conversation:{id:conversation.id,isGroup:true,title:conversation.title,updatedAt:conversation.updatedAt,otherUsers:conversation.participants.filter(p=>p.userId!==user.id).map(p=>p.user),lastMessage:null}},{status:201});
 }catch(error){
  console.error("[messenger:groups:POST]",error);
  return NextResponse.json({error:"Group haikuundwa. Jaribu tena."},{status:500});
 }
}
