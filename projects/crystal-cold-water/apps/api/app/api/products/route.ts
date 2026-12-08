import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
export const dynamic="force-dynamic";
export async function GET(){const products=await prisma.product.findMany({where:{active:true,published:true},orderBy:{volumeMl:"asc"},select:{id:true,name:true,volumeMl:true,packDescription:true,retailPriceTzs:true,wholesalePriceTzs:true}});return NextResponse.json({products});}