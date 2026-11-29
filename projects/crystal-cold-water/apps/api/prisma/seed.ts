import { PrismaClient } from "@prisma/client";
import { hash } from "bcryptjs";
const prisma=new PrismaClient();
async function main(){
 const variants=[["Crystal Water 500ml",500],["Crystal Water 1L",1000],["Crystal Water 1.5L",1500],["Crystal Water 5L",5000],["Crystal Water 10L",10000],["Crystal Water 20L",20000]] as const;
 for(const [name,volumeMl] of variants){await prisma.product.upsert({where:{sku:`CRY-${volumeMl}`},update:{},create:{sku:`CRY-${volumeMl}`,name,volumeMl,published:false,active:true}});}
 const email=process.env.CRYSTAL_ADMIN_EMAIL?.toLowerCase();const password=process.env.CRYSTAL_ADMIN_PASSWORD;
 if(email&&password&&password.length>=12){await prisma.user.upsert({where:{email},update:{},create:{email,name:"Crystal Administrator",passwordHash:await hash(password,12),role:"SUPER_ADMIN"}});}
 console.log("Crystal products seeded. Product publishing and prices must be configured by the company.");
}
main().finally(async()=>prisma.$disconnect());