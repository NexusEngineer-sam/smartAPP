import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import CreativeStudio from "@/components/creative-studio";

export const dynamic = "force-dynamic";

export default async function CreativeStudioPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return <CreativeStudio />;
}
