import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { hash } from "@/lib/auth";
import { prisma } from "@/lib/db";
export async function POST(){const jar=await cookies();const token=jar.get("crystal_session")?.value;if(token)await prisma.session.deleteMany({where:{tokenHash:hash(token)}});jar.delete("crystal_session");return NextResponse.json({ok:true});}