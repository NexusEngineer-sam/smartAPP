import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function GET() {
  const company = await prisma.companyProfile.findUnique({ where: { id: "main" } });
  return NextResponse.json({ company });
}
