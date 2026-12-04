import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { getCurrentUser, hashToken, SESSION_COOKIE } from "@/lib/auth";
import { prisma } from "@/lib/db";
import Dashboard from "@/components/dashboard";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function HomePage() {
  // Show a suspension notice to an existing session before the normal login redirect.
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) {
    const session = await prisma.session.findUnique({
      where: { tokenHash: hashToken(token) },
      include: { user: true },
    });
    if (session && session.expiresAt.getTime() > Date.now() && !session.user.isActive) {
      const suspension = await prisma.auditLog.findFirst({
        where: { entityType: "User", entityId: session.userId, action: "USER_DEACTIVATED" },
        orderBy: { createdAt: "desc" },
        select: { metadata: true },
      });
      const metadata = suspension?.metadata && typeof suspension.metadata === "object"
        ? suspension.metadata as Record<string, unknown>
        : {};
      const reason = typeof metadata.reason === "string" && metadata.reason.trim()
        ? metadata.reason.trim()
        : "Your account has been suspended by NEXUS administration.";
      return <main className="auth-shell"><section className="auth-form-wrap"><div className="auth-card" role="alert">
        <span className="eyebrow">NEXUS ACCOUNT ACCESS</span>
        <h1>Account suspended</h1>
        <p>Your account has been suspended. You cannot use NEXUS services until an administrator restores access.</p>
        <h3>Reason</h3><p>{reason}</p>
        <small className="fine-print">If you believe this is a mistake, contact NEXUS COMPANY support.</small>
      </div></section></main>;
    }
  }
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!user.profileCompleted) redirect("/onboarding");
  return <Dashboard user={{ id: user.id, name: user.name, email: user.email, role: user.role, avatarUrl: user.avatarUrl }} />;
}
