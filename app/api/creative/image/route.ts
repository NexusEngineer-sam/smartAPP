import { submitCreativeJob } from "@/lib/creative-jobs";

export const runtime = "nodejs";

export async function POST(request: Request) {
  return submitCreativeJob(request, "IMAGE");
}
