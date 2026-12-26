import "server-only";
import { prisma } from "@/lib/db";
import { hashToken } from "@/lib/auth";

export async function getNepRootOwner(request: Request) {
  const header = request.headers.get("authorization") || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  const rootEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  if (!token || !rootEmail) return null;

  const session = await prisma.session.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { user: true },
  });
  if (!session || session.expiresAt.getTime() <= Date.now() || !session.user.isActive ||
      session.user.role !== "ADMIN" || session.user.email.toLowerCase() !== rootEmail) return null;
  return session.user;
}
