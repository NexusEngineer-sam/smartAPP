import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import NexusEngineConsole from "@/components/nexus-engine-console";

export const dynamic = "force-dynamic";

export default async function NexusEnginePage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return <NexusEngineConsole userName={user.name} />;
}
