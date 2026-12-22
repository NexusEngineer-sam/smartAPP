import { redirect } from "next/navigation";
import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import ShieldCenterManagement from "@/components/shield-center-management";

export default async function ShieldManagementPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return <main className="admin-page">
    <header className="admin-header"><Link href="/">← NEXUS Shield</Link><span className="eyebrow">REGIONAL SAFETY OPERATIONS</span></header>
    <div className="admin-intro"><span className="eyebrow">AUTHORIZED CENTER WORKSPACE</span><h1>Safety center management</h1><p>Review and manage only the safety reports assigned to your center.</p></div>
    <ShieldCenterManagement />
  </main>;
}
