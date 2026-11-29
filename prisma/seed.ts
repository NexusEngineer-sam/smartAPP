import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { hash } from "bcryptjs";
import { createHash } from "node:crypto";
const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error("DATABASE_URL is required to seed the administrator.");
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: databaseUrl, max: 2 }) });
async function main(){
 const email=process.env.ADMIN_EMAIL?.toLowerCase();
 const password=process.env.ADMIN_PASSWORD;
 const name=process.env.ADMIN_NAME||"System Administrator";
 if(!email||!password||password.length<12)throw new Error("Set ADMIN_EMAIL and ADMIN_PASSWORD (minimum 12 characters) before seeding.");
 const nexusId="NEXUS-"+createHash("sha256").update(email).digest("hex").slice(0,10).toUpperCase();
 await prisma.user.upsert({where:{email},update:{role:"ADMIN"},create:{name,email,nexusId,passwordHash:await hash(password,12),role:"ADMIN"}});
 console.log("Initial administrator is ready:",email);
}
main().catch(e=>{console.error(e);process.exit(1)}).finally(()=>prisma.$disconnect());
