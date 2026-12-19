import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import CampusMessenger from "@/components/campus-messenger";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function MessengerPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!user.profileCompleted) redirect("/onboarding");
  return (
    <main className="messenger-app-page">
      <CampusMessenger currentUser={{ id: user.id, name: user.name }} />
    </main>
  );
}
