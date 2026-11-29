import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { sendPushToUser } from "@/lib/push";

export async function GET(){
 const user=await getCurrentUser();if(!user)return NextResponse.json({error:"Authentication required."},{status:401});
 const expenses=await prisma.expense.findMany({where:{userId:user.id},orderBy:{createdAt:"desc"},take:100});
 return NextResponse.json({expenses});
}
const schema=z.object({title:z.string().trim().min(2).max(100),amount:z.number().int().positive().max(100000000),category:z.enum(["Food","Transport","Study","Shopping","Accommodation","Other"])});
export async function POST(request:Request){
 const user=await getCurrentUser();if(!user)return NextResponse.json({error:"Authentication required."},{status:401});
 const parsed=schema.safeParse(await request.json());if(!parsed.success)return NextResponse.json({error:"Enter a valid description, amount and category."},{status:400});
 const expense=await prisma.expense.create({data:{...parsed.data,userId:user.id}});

 // Check the student's budget immediately after every recorded expense.
 // This works on the existing web service; no paid cron service is needed.
 const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Dar_es_Salaam" }).format(new Date());
 const dayStart = new Date(day + "T00:00:00+03:00");
 const dayEnd = new Date(dayStart.getTime() + 24 * 60 * 60 * 1000);
 const [budget, total] = await Promise.all([
   prisma.dailyBudget.findUnique({ where: { userId: user.id } }),
   prisma.expense.aggregate({ where: { userId: user.id, createdAt: { gte: dayStart, lt: dayEnd } }, _sum: { amount: true } }),
 ]);
 const spent = total._sum.amount || 0;
 if (budget && budget.dailyLimit > 0) {
   const percent = Math.floor((spent / budget.dailyLimit) * 100);
   const alerts = [
     { key: "warning", reached: percent >= budget.alertAtPercent, title: "NEXUS · Bajeti inakaribia kuisha", body: `Umetumia ${percent}% ya bajeti yako ya leo. Matumizi: TSh ${spent.toLocaleString("en-TZ")} kati ya TSh ${budget.dailyLimit.toLocaleString("en-TZ")}.` },
     { key: "limit", reached: spent >= budget.dailyLimit, title: "NEXUS · Umefikia bajeti ya leo", body: `Umefikia kikomo chako cha TSh ${budget.dailyLimit.toLocaleString("en-TZ")}.` },
     { key: "over", reached: spent > budget.dailyLimit, title: "NEXUS · Umezidisha bajeti!", body: `Umezidisha bajeti kwa TSh ${(spent - budget.dailyLimit).toLocaleString("en-TZ")} leo. Punguza matumizi yaliyobaki.` },
   ];
   for (const alert of alerts) {
     if (!alert.reached) continue;
     try {
       await prisma.notification.create({ data: {
         userId: user.id,
         dedupeKey: `expense-budget:${user.id}:${day}:${alert.key}`,
         title: alert.title,
         body: alert.body,
       } });
       await sendPushToUser(user.id, alert.title, alert.body, "/?section=finance");
     } catch (error) {
       if (!(error && typeof error === "object" && "code" in error && (error as { code?: string }).code === "P2002")) {
         console.error("Budget alert could not be delivered:", error);
       }
     }
   }
 }
 return NextResponse.json({expense, spentToday: spent, budgetExceeded: Boolean(budget && spent > budget.dailyLimit)},{status:201});
}
