import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { getCurrentUser } from "@/lib/auth";
import CreativeStudio from "@/components/creative-studio";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "NEXUS-1 Creative Studio" };

export default async function CreativeStudioPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return <CreativeStudio />;
}
