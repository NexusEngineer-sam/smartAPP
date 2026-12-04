import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { hashToken } from "@/lib/auth";

const rootEmail = () => process.env.ADMIN_EMAIL?.trim().toLowerCase() ?? "";
async function adminFromRequest(request: Request) {
  const header=request.headers.get("authorization")||"";
  const token=header.startsWith("Bearer ")?header.slice(7):"";
  if(!token)return null;
  const session=await prisma.session.findUnique({where:{tokenHash:hashToken(token)},include:{user:true}});
  if(!session||session.expiresAt.getTime()<Date.now()||!session.user.isActive||session.user.role!=="ADMIN")return null;
  return session.user;
}
export async function GET(request:Request){
  const admin=await adminFromRequest(request);
  const root=rootEmail();
  if(!admin||!root||admin.email.toLowerCase()!==root)return NextResponse.json({error:"ROOT OWNER access required."},{status:403});
  const [users,totalStudents,totalLecturers,totalReps,totalAdmins]=await Promise.all([
    prisma.user.findMany({orderBy:{createdAt:"desc"},take:200,select:{id:true,name:true,email:true,role:true,isActive:true,createdAt:true}}),
    prisma.user.count({where:{role:"STUDENT"}}),prisma.user.count({where:{role:"LECTURER"}}),
    prisma.user.count({where:{role:"CLASS_REP"}}),prisma.user.count({where:{role:"ADMIN"}})
  ]);
  return NextResponse.json({users:users.map(u=>({...u,isRootOwner:u.email.toLowerCase()===root})),metrics:{totalUsers:totalStudents+totalLecturers+totalReps+totalAdmins,totalStudents,totalLecturers,totalReps,totalAdmins}});
}
const schema=z.object({userId:z.string().cuid(),isActive:z.boolean().optional(),role:z.enum(["STUDENT","LECTURER","CLASS_REP","ADMIN"]).optional(),reason:z.string().trim().max(500).optional()}).refine(x=>x.isActive!==undefined||x.role!==undefined);
export async function PATCH(request:Request){
  const admin=await adminFromRequest(request);const root=rootEmail();
  if(!admin||!root||admin.email.toLowerCase()!==root)return NextResponse.json({error:"ROOT OWNER access required."},{status:403});
  const parsed=schema.safeParse(await request.json().catch(()=>null));
  if(!parsed.success)return NextResponse.json({error:"Invalid account update."},{status:400});
  const target=await prisma.user.findUnique({where:{id:parsed.data.userId},select:{id:true,email:true}});
  if(!target)return NextResponse.json({error:"Account not found."},{status:404});
  const isRoot=target.email.toLowerCase()===root;
  if(isRoot&&(parsed.data.isActive===false||(parsed.data.role&&parsed.data.role!=="ADMIN")))return NextResponse.json({error:"ROOT OWNER cannot be suspended or demoted."},{status:400});
  const {userId,reason,...changes}=parsed.data;
  const user=await prisma.user.update({where:{id:userId},data:changes,select:{id:true,name:true,email:true,role:true,isActive:true}});
  if(changes.isActive===false)await prisma.session.deleteMany({where:{userId}});
  const action=changes.role?"USER_ROLE_CHANGED":changes.isActive?"USER_ACTIVATED":"USER_DEACTIVATED";
  await prisma.auditLog.create({data:{actorId:admin.id,action,entityType:"User",entityId:user.id,metadata:{...changes,reason:reason?.trim()||"Suspended by NEXUS administration.",targetIsRootOwner:isRoot,source:"DATA_CENTER"}}});
  return NextResponse.json({user:{...user,isRootOwner:isRoot}});
}
