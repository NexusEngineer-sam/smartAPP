import { NextRequest,NextResponse } from "next/server";
import { z } from "zod";
import { compare } from "bcryptjs";
import { prisma } from "@/lib/db";
import { startSession } from "@/lib/auth";
const schema=z.object({email:z.string().email(),password:z.string().min(1).max(72)});
export async function POST(req:NextRequest){
 const parsed=schema.safeParse(await req.json().catch(()=>null)); if(!parsed.success)return NextResponse.json({error:"Email au password si sahihi."},{status:400});
 const user=await prisma.user.findUnique({where:{email:parsed.data.email.toLowerCase()}});
 if(!user || !user.active || !(await compare(parsed.data.password,user.passwordHash)))return NextResponse.json({error:"Email au password si sahihi."},{status:401});
 await startSession(user.id); return NextResponse.json({user:{id:user.id,name:user.name,email:user.email,role:user.role}});
}