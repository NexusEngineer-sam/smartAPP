import { NextResponse } from "next/server";
export const dynamic="force-dynamic";
export async function GET(){return NextResponse.json({service:"crystal-cold-water-api",status:"ok",timestamp:new Date().toISOString()});}