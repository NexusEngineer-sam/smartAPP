import { cookies } from "next/headers";
import { randomBytes, createHash } from "node:crypto";
import { prisma } from "./db";
export const hash = (v:string) => createHash("sha256").update(v).digest("hex");
export async function currentUser(){
 const jar=await cookies(); const token=jar.get("crystal_session")?.value; if(!token)return null;
 const session=await prisma.session.findUnique({where:{tokenHash:hash(token)},include:{user:true}});
 if(!session || session.expiresAt < new Date() || !session.user.active){ if(session) await prisma.session.delete({where:{id:session.id}}); return null; }
 return session.user;
}
export async function startSession(userId:string){
 const token=randomBytes(32).toString("base64url"); const expiresAt=new Date(Date.now()+14*86400000);
 await prisma.session.create({data:{userId,tokenHash:hash(token),expiresAt}});
 const jar=await cookies(); jar.set("crystal_session",token,{httpOnly:true,secure:process.env.NODE_ENV==="production",sameSite:"lax",path:"/",expires:expiresAt});
}
export async function requireAdmin(){
 const user=await currentUser(); if(!user || !["SUPER_ADMIN","MANAGER","SALES","ACCOUNTANT","PRODUCTION","INVENTORY","DELIVERY"].includes(user.role)) return null; return user;
}