import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

export const runtime = "nodejs";

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });

  const { id } = await params;
  if (!id || id.length > 100) return NextResponse.json({ error: "Status haijapatikana." }, { status: 400 });

  try {
    const deleted = await prisma.$executeRaw`
      DELETE FROM "CampusStory"
      WHERE "id" = ${id} AND "userId" = ${user.id}
    `;
    if (!deleted) return NextResponse.json({ error: "Status haipo au huna ruhusa ya kuifuta." }, { status: 404 });
    return NextResponse.json({ ok: true, deletedId: id });
  } catch {
    return NextResponse.json({ error: "Status haikuweza kufutwa kwa sasa." }, { status: 500 });
  }
}
