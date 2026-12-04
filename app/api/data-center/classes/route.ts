import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { hashToken } from "@/lib/auth";

const rootEmail=()=>process.env.ADMIN_EMAIL?.trim().toLowerCase()??"";
async function ownerFromRequest(request:Request){
 const header=request.headers.get("authorization")||"";
 const token=header.startsWith("Bearer ")?header.slice(7):"";
 if(!token)return null;
 const session=await prisma.session.findUnique({where:{tokenHash:hashToken(token)},include:{user:true}});
 const root=rootEmail();
 if(!session||session.expiresAt.getTime()<Date.now()||!session.user.isActive||session.user.role!=="ADMIN"||!root||session.user.email.toLowerCase()!==root)return null;
 return session.user;
}
export async function GET(request:Request){
 const owner=await ownerFromRequest(request);
 if(!owner)return NextResponse.json({error:"ROOT OWNER access required."},{status:403});
 const [classes,students,reps]=await Promise.all([
  prisma.campusClass.findMany({orderBy:{name:"asc"},include:{representative:{select:{id:true,name:true,email:true}},members:{where:{role:"STUDENT"},select:{id:true,name:true,email:true}}}}),
  prisma.user.findMany({where:{isActive:true,role:"STUDENT"},select:{id:true,name:true,email:true,classGroupId:true},orderBy:{name:"asc"},take:500}),
  prisma.user.findMany({where:{isActive:true,role:{in:["STUDENT","CLASS_REP"]}},select:{id:true,name:true,email:true,role:true},orderBy:{name:"asc"},take:500})
 ]);
 return NextResponse.json({classes,students,reps});
}
const schema=z.object({name:z.string().trim().min(3).max(120),representativeId:z.string().cuid(),memberIds:z.array(z.string().cuid()).max(500)});
export async function POST(request:Request){
 const owner=await ownerFromRequest(request);
 if(!owner)return NextResponse.json({error:"ROOT OWNER access required."},{status:403});
 const parsed=schema.safeParse(await request.json().catch(()=>null));
 if(!parsed.success)return NextResponse.json({error:"Enter a class name, choose a CR and select students."},{status:400});
 const {name,representativeId,memberIds}=parsed.data;
 const uniqueMembers=[...new Set(memberIds)];
 if(uniqueMembers.includes(representativeId))return NextResponse.json({error:"The CR cannot also be a class member."},{status:400});
 const [rep,validMembers,existing,assigned]=await Promise.all([
  prisma.user.findFirst({where:{id:representativeId,isActive:true,role:{in:["STUDENT","CLASS_REP"]}},select:{id:true}}),
  prisma.user.findMany({where:{id:{in:uniqueMembers},role:"STUDENT",isActive:true},select:{id:true,classGroupId:true}}),
  prisma.campusClass.findUnique({where:{name}}),
  prisma.campusClass.findUnique({where:{representativeId},select:{name:true}})
 ]);
 if(!rep)return NextResponse.json({error:"Choose an active student or current CR."},{status:400});
 if(assigned)return NextResponse.json({error:"This CR already represents "+assigned.name+"."},{status:409});
 if(existing)return NextResponse.json({error:"A class with this name already exists."},{status:409});
 if(validMembers.length!==uniqueMembers.length)return NextResponse.json({error:"One or more selected students are invalid or inactive."},{status:400});
 if(validMembers.some(x=>x.classGroupId))return NextResponse.json({error:"A selected student already belongs to another class. Remove them and ask the administrator to move them."},{status:409});
 try{
  const created=await prisma.$transaction(async tx=>{
   await tx.user.update({where:{id:representativeId},data:{role:"CLASS_REP",classGroupId:null}});
   const group=await tx.campusClass.create({data:{name,representativeId}});
   if(uniqueMembers.length)await tx.user.updateMany({where:{id:{in:uniqueMembers},role:"STUDENT",isActive:true,classGroupId:null},data:{classGroupId:group.id}});
   const count=await tx.user.count({where:{id:{in:uniqueMembers},classGroupId:group.id}});
   if(count!==uniqueMembers.length)throw new Error("CLASS_MEMBER_ASSIGNMENT_CONFLICT");
   await tx.auditLog.create({data:{actorId:owner.id,action:"CLASS_CREATED_AND_CR_ASSIGNED",entityType:"CampusClass",entityId:group.id,metadata:{representativeId,memberCount:uniqueMembers.length,source:"DATA_CENTER"}}});
   return tx.campusClass.findUnique({where:{id:group.id},include:{representative:{select:{id:true,name:true,email:true}},members:{where:{role:"STUDENT"},select:{id:true,name:true,email:true}}}});
  });
  return NextResponse.json({campusClass:created},{status:201});
 }catch(e){return NextResponse.json({error:"Could not create class. Refresh and check that the CR and students are not already assigned."},{status:409});}
}
