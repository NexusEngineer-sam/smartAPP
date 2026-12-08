import { PrismaClient } from "@prisma/client";
const globalForPrisma = globalThis as unknown as { crystalPrisma?: PrismaClient };
export const prisma = globalForPrisma.crystalPrisma ?? new PrismaClient();
if (process.env.NODE_ENV !== "production") globalForPrisma.crystalPrisma = prisma;