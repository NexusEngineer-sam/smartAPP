import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { hashToken } from "@/lib/auth";

export const dynamic = "force-dynamic";
const rootEmail = () => process.env.ADMIN_EMAIL?.trim().toLowerCase() ?? "";
async function rootFromRequest(request:Request){
 const auth=request.headers.get("authorization")||"";
 const token=auth.startsWith("Bearer ")?auth.slice(7):"";
 if(!token)return null;
 const session=await prisma.session.findUnique({where:{tokenHash:hashToken(token)},include:{user:true}});
 const root=rootEmail();
 if(!session||session.expiresAt.getTime()<Date.now()||!session.user.isActive||session.user.role!=="ADMIN"||!root||session.user.email.toLowerCase()!==root)return null;
 return session.user;
}
const startOfMonth=(d:Date)=>new Date(d.getFullYear(),d.getMonth(),1);
const startOfYear=(d:Date)=>new Date(d.getFullYear(),0,1);
export async function GET(request:Request){
 const admin=await rootFromRequest(request);
 if(!admin)return NextResponse.json({error:"ROOT OWNER access required."},{status:403});
 const now=new Date();const last30=new Date(now);last30.setDate(now.getDate()-30);
 const [allRevenue,monthRevenue,yearRevenue,pending,reversed,allExpenses,monthExpenses,yearExpenses,sourceRows,recentRevenue,recentExpenses]=await Promise.all([
  prisma.revenueLedgerEntry.aggregate({where:{status:"CONFIRMED"},_sum:{amountTzs:true},_count:{_all:true}}),
  prisma.revenueLedgerEntry.aggregate({where:{status:"CONFIRMED",confirmedAt:{gte:startOfMonth(now)}},_sum:{amountTzs:true},_count:{_all:true}}),
  prisma.revenueLedgerEntry.aggregate({where:{status:"CONFIRMED",confirmedAt:{gte:startOfYear(now)}},_sum:{amountTzs:true},_count:{_all:true}}),
  prisma.revenueLedgerEntry.aggregate({where:{status:"PENDING"},_sum:{amountTzs:true},_count:{_all:true}}),
  prisma.revenueLedgerEntry.aggregate({where:{status:"REVERSED"},_sum:{amountTzs:true}}),
  prisma.operatingExpense.aggregate({_sum:{amountTzs:true},_count:{_all:true}}),
  prisma.operatingExpense.aggregate({where:{incurredAt:{gte:startOfMonth(now)}},_sum:{amountTzs:true},_count:{_all:true}}),
  prisma.operatingExpense.aggregate({where:{incurredAt:{gte:startOfYear(now)}},_sum:{amountTzs:true},_count:{_all:true}}),
  prisma.revenueLedgerEntry.groupBy({by:["source"],where:{status:"CONFIRMED"},_sum:{amountTzs:true},_count:{_all:true}}),
  prisma.revenueLedgerEntry.findMany({orderBy:{createdAt:"desc"},take:12,select:{id:true,source:true,description:true,amountTzs:true,status:true,createdAt:true,confirmedAt:true}}),
  prisma.operatingExpense.findMany({orderBy:{incurredAt:"desc"},take:12,select:{id:true,title:true,category:true,amountTzs:true,incurredAt:true,createdByEmail:true}})
 ]);
 const revenue=allRevenue._sum.amountTzs??0;const expenses=allExpenses._sum.amountTzs??0;
 const monthIn=monthRevenue._sum.amountTzs??0;const monthOut=monthExpenses._sum.amountTzs??0;
 const yearIn=yearRevenue._sum.amountTzs??0;const yearOut=yearExpenses._sum.amountTzs??0;
 const net=revenue-expenses;const monthNet=monthIn-monthOut;const yearNet=yearIn-yearOut;
 return NextResponse.json({ok:true,currency:"TZS",summary:{revenue,expenses,netProfit:net,profitRate:revenue>0?Number((net/revenue*100).toFixed(2)):null,confirmedPayments:allRevenue._count._all,expenseEntries:allExpenses._count._all,month:{revenue:monthIn,expenses:monthOut,netProfit:monthNet,profitRate:monthIn>0?Number((monthNet/monthIn*100).toFixed(2)):null},year:{revenue:yearIn,expenses:yearOut,netProfit:yearNet,profitRate:yearIn>0?Number((yearNet/yearIn*100).toFixed(2)):null}},pending:{amount:pending._sum.amountTzs??0,count:pending._count._all},reversedTzs:reversed._sum.amountTzs??0,sources:sourceRows.map(x=>({source:x.source,amountTzs:x._sum.amountTzs??0,count:x._count._all})),recentRevenue,recentExpenses,checkedAt:now.toISOString()});
}
export async function POST(request:Request){
 const admin=await rootFromRequest(request);
 if(!admin)return NextResponse.json({error:"ROOT OWNER access required."},{status:403});
 const body=await request.json().catch(()=>null);
 const title=typeof body?.title==="string"?body.title.trim():"";
 const category=typeof body?.category==="string"?body.category.trim():"";
 const amountTzs=Number(body?.amountTzs);
 const incurredAt=body?.incurredAt?new Date(body.incurredAt):new Date();
 if(title.length<2||title.length>140||category.length<2||category.length>60||!Number.isSafeInteger(amountTzs)||amountTzs<=0||Number.isNaN(incurredAt.getTime())||incurredAt>new Date())return NextResponse.json({error:"Enter a valid expense title, category, positive amount and date."},{status:400});
 const expense=await prisma.operatingExpense.create({data:{title,category,amountTzs,incurredAt,createdByEmail:admin.email}});
 await prisma.auditLog.create({data:{actorId:admin.id,action:"OPERATING_EXPENSE_RECORDED",entityType:"OperatingExpense",entityId:expense.id,metadata:{amountTzs,category}}});
 return NextResponse.json({ok:true,expense});
}
