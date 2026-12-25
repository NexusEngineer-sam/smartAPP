import { redirect } from "next/navigation";
import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import AdminUsers from "@/components/admin-users";
import AdminConsole from "@/components/admin-console";
import AdminClasses from "@/components/admin-classes";
import AdminShieldReports from "@/components/admin-shield-reports";
import AdminShieldCenters from "@/components/admin-shield-centers";
import AdminFeedback from "@/components/admin-feedback";

export default async function AdminPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== "ADMIN") redirect("/");
  return <main className="admin-page">
    <header className="admin-header"><Link href="/">← Campus OS</Link><span className="eyebrow">SUPER ADMIN CONTROL CENTER</span></header>
    <div className="admin-intro"><span className="eyebrow">SYSTEM GOVERNANCE</span><h1>Control center</h1><p>One command centre for platform access, campus communication, academic schedules and accountability.</p></div>
    <AdminUsers />
    <AdminClasses />
    <AdminConsole />
    <AdminShieldCenters />
    <AdminShieldReports />
    <AdminFeedback />
  </main>;
}