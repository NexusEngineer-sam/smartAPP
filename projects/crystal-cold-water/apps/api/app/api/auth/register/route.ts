import { NextRequest,NextResponse } from "next/server";
import { z } from "zod";
import { hash as hashToken,startSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { hash } from "bcryptjs";
const schema=z.object({name:z.string().trim().min(2).max(100),email:z.string().email().max(190),phone:z.string().trim().min(7).max(30).optional(),password:z.string().min(10).max(72)});
export async function POST(req:NextRequest){
 const parsed=schema.safeParse(await req.json().catch(()=>null)); if(!parsed.success)return NextResponse.json({error:"Taarifa hazijakamilika au si sahihi."},{status:400});
 const email=parsed.data.email.toLowerCase();
 if(await prisma.user.findUnique({where:{email}}))return NextResponse.json({error:"Barua pepe tayari imesajiliwa."},{status:409});
 const user=await prisma.user.create({data:{name:parsed.data.name,email,phone:parsed.data.phone,passwordHash:await hash(parsed.data.password,12),role:"CUSTOMER"}});
 await startSession(user.id); return NextResponse.json({user:{id:user.id,name:user.name,email:user.email,role:user.role}},{status:201});
}