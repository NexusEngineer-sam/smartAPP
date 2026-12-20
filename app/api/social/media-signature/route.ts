import { NextResponse } from "next/server";
import { createHash } from "node:crypto";
import { getCurrentUser } from "@/lib/auth";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const body = await request.json().catch(() => null);
  const requestedType = body?.resourceType === "audio" ? "audio" : body?.resourceType === "video" ? "video" : body?.resourceType === "image" ? "image" : null;
  // Cloudinary stores audio under its video resource type; it remains an audio message in NEXUS.
  const resourceType = requestedType === "audio" ? "video" : requestedType;
  const folder = body?.folder === "campus-stories" ? "campus-stories" : body?.folder === "campus-audio" ? "campus-audio" : "campus-posts";
  if (!resourceType) return NextResponse.json({ error: "Choose an image, video or audio file." }, { status: 400 });
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;
  if (!cloudName || !apiKey || !apiSecret) return NextResponse.json({ error: "Media upload is not configured. Admin must add Cloudinary environment variables." }, { status: 503 });
  const timestamp = Math.floor(Date.now() / 1000);
  
  const signature = createHash("sha1").update(`folder=${folder}&timestamp=${timestamp}${apiSecret}`).digest("hex");
  return NextResponse.json({ cloudName, apiKey, timestamp, folder, signature, resourceType, mediaType: requestedType });
}
