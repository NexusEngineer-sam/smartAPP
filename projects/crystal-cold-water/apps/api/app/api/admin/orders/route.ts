import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
export async function GET(){const admin=await requireAdmin();if(!admin)return NextResponse.json({error:"Huna ruhusa."},{status:403});const orders=await prisma.order.findMany({include:{customer:{select:{name:true,email:true,phone:true}},items:{include:{product:true}}},orderBy:{createdAt:"desc"},take:100});return NextResponse.json({orders});}