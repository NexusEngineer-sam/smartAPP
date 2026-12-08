import { NextRequest,NextResponse } from "next/server";
import { z } from "zod";
import { currentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
const schema=z.object({items:z.array(z.object({productId:z.string().min(1),quantity:z.number().int().min(1).max(10000)})).min(1).max(30),deliveryAddress:z.string().trim().min(5).max(500),phone:z.string().trim().min(7).max(30),note:z.string().max(500).optional(),paymentMethod:z.enum(["MPESA","MIXX_BY_YAS","AIRTEL_MONEY","HALOPESA","BANK_TRANSFER","CASH_ON_DELIVERY","CASH_ON_PICKUP","CASH"])});
export async function POST(req:NextRequest){
 const user=await currentUser();if(!user)return NextResponse.json({error:"Ingia kwanza kuendelea."},{status:401});
 const parsed=schema.safeParse(await req.json().catch(()=>null));if(!parsed.success)return NextResponse.json({error:"Taarifa za oda si sahihi."},{status:400});
 const ids=[...new Set(parsed.data.items.map(x=>x.productId))];
 const products=await prisma.product.findMany({where:{id:{in:ids},active:true,published:true}});
 if(products.length!==ids.length)return NextResponse.json({error:"Baadhi ya bidhaa hazipatikani."},{status:400});
 const byId=new Map(products.map(p=>[p.id,p]));
 const lines=parsed.data.items.map(i=>{const p=byId.get(i.productId)!;const unit=p.retailPriceTzs;if(unit===null)return null;return {productId:p.id,quantity:i.quantity,unitPriceTzs:unit,lineTotalTzs:unit*i.quantity};});
 if(lines.some(x=>x===null))return NextResponse.json({error:"Bei ya bidhaa haijawekwa. Wasiliana na kampuni."},{status:409});
 const subtotal=lines.reduce((s,x)=>s+x!.lineTotalTzs,0);
 const order=await prisma.order.create({data:{customerId:user.id,deliveryAddress:parsed.data.deliveryAddress,phone:parsed.data.phone,note:parsed.data.note,paymentMethod:parsed.data.paymentMethod,subtotalTzs:subtotal,totalTzs:subtotal,items:{create:lines.map(x=>x!)},payments:{create:{method:parsed.data.paymentMethod,amountTzs:subtotal,status:"PENDING"}}}});
 return NextResponse.json({order:{id:order.id,orderNumber:order.orderNumber,status:order.status,totalTzs:order.totalTzs}},{status:201});
}
export async function GET(){const user=await currentUser();if(!user)return NextResponse.json({error:"Unauthorized"},{status:401});const orders=await prisma.order.findMany({where:{customerId:user.id},include:{items:{include:{product:{select:{name:true,volumeMl:true}}}}},orderBy:{createdAt:"desc"},take:50});return NextResponse.json({orders});}