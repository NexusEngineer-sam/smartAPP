import { NextRequest,NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";

const schema=z.object({
 sku:z.string().trim().min(2).max(40).nullable().optional(),
 name:z.string().trim().min(2).max(100).optional(),
 volumeMl:z.number().int().positive().optional(),
 packDescription:z.string().max(250).nullable().optional(),
 retailPriceTzs:z.number().int().nonnegative().nullable().optional(),
 wholesalePriceTzs:z.number().int().nonnegative().nullable().optional(),
 published:z.boolean().optional(),
 active:z.boolean().optional()
}).refine(v=>Object.keys(v).length>0);

export async function PATCH(req:NextRequest,{params}:{params:Promise<{id:string}>}){
 const admin=await requireAdmin();
 if(!admin)return NextResponse.json({error:"Huna ruhusa."},{status:403});
 const {id}=await params;
 const parsed=schema.safeParse(await req.json().catch(()=>null));
 if(!parsed.success)return NextResponse.json({error:"Taarifa za bidhaa si sahihi."},{status:400});
 try{
  const product=await prisma.product.update({where:{id},data:parsed.data});
  await prisma.auditEvent.create({data:{actorId:admin.id,action:"PRODUCT_UPDATED",entityType:"Product",entityId:id,metadata:parsed.data}});
  return NextResponse.json({product});
 }catch{return NextResponse.json({error:"Bidhaa haijapatikana au SKU inatumika."},{status:404});}
}
