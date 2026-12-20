import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

export const runtime = "nodejs";

async function ensureMutedTable(){
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "CampusStoryMute" (
      "id" TEXT PRIMARY KEY,
      "ownerId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,
      "mutedUserId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT "CampusStoryMute_owner_muted_key" UNIQUE ("ownerId","mutedUserId"),
      CONSTRAINT "CampusStoryMute_no_self" CHECK ("ownerId"<>"mutedUserId")
    )
  `);
  await prisma.$executeRawUnsafe(`CREATE INDEX IF NOT EXISTS "CampusStoryMute_owner_idx" ON "CampusStoryMute" ("ownerId","mutedUserId")`);
}

export async function GET(){
  const user=await getCurrentUser();
  if(!user)return NextResponse.json({error:"Authentication required."},{status:401});
  try{
    await ensureMutedTable();
    const muted=await prisma.$queryRaw<Array<{mutedUserId:string}>>`
      SELECT "mutedUserId" FROM "CampusStoryMute" WHERE "ownerId"=${user.id}
    `;
    return NextResponse.json({mutedIds:muted.map(x=>x.mutedUserId)});
  }catch{return NextResponse.json({error:"Muted updates hazipatikani."},{status:500});}
}

export async function POST(request:Request){
  const user=await getCurrentUser();
  if(!user)return NextResponse.json({error:"Authentication required."},{status:401});
  const body=await request.json().catch(()=>null) as {userId?:unknown;muted?:unknown}|null;
  if(!body||typeof body.userId!=="string"||body.userId.length<1||body.userId.length>100||body.userId===user.id||typeof body.muted!=="boolean")
    return NextResponse.json({error:"Ombi si sahihi."},{status:400});
  try{
    await ensureMutedTable();
    const target=await prisma.user.findFirst({where:{id:body.userId,isActive:true},select:{id:true}});
    if(!target)return NextResponse.json({error:"Mtumiaji hajapatikana."},{status:404});
    if(body.muted){
      await prisma.$executeRaw`INSERT INTO "CampusStoryMute" ("id","ownerId","mutedUserId") VALUES (${randomUUID()},${user.id},${body.userId}) ON CONFLICT ("ownerId","mutedUserId") DO NOTHING`;
    }else{
      await prisma.$executeRaw`DELETE FROM "CampusStoryMute" WHERE "ownerId"=${user.id} AND "mutedUserId"=${body.userId}`;
    }
    return NextResponse.json({ok:true,muted:body.muted});
  }catch{return NextResponse.json({error:"Mipangilio ya mute haijahifadhiwa."},{status:500});}
}
