import { NextResponse } from "next/server";
import { randomBytes, timingSafeEqual } from "node:crypto";
import { hash } from "bcryptjs";
import { cookies } from "next/headers";
import { prisma } from "@/lib/db";
import { createSession } from "@/lib/auth";
import { notifyDataCenterAdmins } from "@/lib/data-center-alerts";

export const runtime = "nodejs";

type GoogleProfile = { sub?: string; email?: string; email_verified?: boolean; name?: string; picture?: string };

function loginError(request: Request, code: string) {
  return NextResponse.redirect(new URL("/login?error=" + encodeURIComponent(code), request.url));
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const returnedState = url.searchParams.get("state");
  const cookieStore = await cookies();
  const savedState = cookieStore.get("nexus_google_oauth_state")?.value;
  cookieStore.delete("nexus_google_oauth_state");

  if (!code || !returnedState || !savedState) return loginError(request, "google_cancelled");
  const a = Buffer.from(returnedState);
  const b = Buffer.from(savedState);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return loginError(request, "google_state_invalid");

  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (!clientId || !clientSecret) return loginError(request, "google_not_configured");

  const redirectUri = process.env.GOOGLE_REDIRECT_URI ||
    new URL("/api/auth/google/callback", request.url).toString();

  try {
    const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
      }),
      cache: "no-store",
    });
    if (!tokenResponse.ok) {
      console.error("GOOGLE_OAUTH_TOKEN_ERROR", { status: tokenResponse.status });
      return loginError(request, "google_auth_failed");
    }
    const tokens = await tokenResponse.json() as { access_token?: string };
    if (!tokens.access_token) return loginError(request, "google_auth_failed");

    const profileResponse = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
      headers: { Authorization: `Bearer ${tokens.access_token}` },
      cache: "no-store",
    });
    if (!profileResponse.ok) return loginError(request, "google_profile_failed");
    const profile = await profileResponse.json() as GoogleProfile;
    const email = profile.email?.trim().toLowerCase();
    if (!profile.sub || !email || profile.email_verified !== true) {
      return loginError(request, "google_email_unverified");
    }

    const matches = await prisma.user.findMany({
      where: { email: { equals: email, mode: "insensitive" } },
      take: 2,
    });
    if (matches.length > 1) return loginError(request, "google_account_ambiguous");

    let user = matches[0];
    let isNewUser = false;
    if (!user) {
      let nexusId = "";
      for (let attempt = 0; attempt < 5; attempt++) {
        const candidate = "NX-" + randomBytes(4).toString("hex").toUpperCase();
        const exists = await prisma.user.findUnique({ where: { nexusId: candidate }, select: { id: true } });
        if (!exists) { nexusId = candidate; break; }
      }
      if (!nexusId) return loginError(request, "google_account_create_failed");
      const randomPasswordHash = await hash(randomBytes(48).toString("base64url"), 12);
      try {
        user = await prisma.user.create({
          data: {
            name: profile.name?.trim().slice(0, 80) || email.split("@")[0],
            email,
            nexusId,
            passwordHash: randomPasswordHash,
            avatarUrl: profile.picture || null,
            role: "STUDENT",
          },
        });
        isNewUser = true;
        await notifyDataCenterAdmins("New campus account", `${user.name} registered with Google on Campus OS.`, "/");
      } catch (error) {
        const code = error && typeof error === "object" && "code" in error
          ? String((error as { code?: unknown }).code) : "";
        if (code !== "P2002") throw error;
        const existingUser = await prisma.user.findUnique({ where: { email } });
        if (!existingUser) throw error;
        user = existingUser;
      }
    }

    if (!user.isActive) return loginError(request, "account_suspended");
    await createSession(user.id);
    return NextResponse.redirect(new URL(isNewUser ? "/onboarding" : "/", request.url));
  } catch (error) {
    console.error("GOOGLE_OAUTH_CALLBACK_ERROR", error);
    return loginError(request, "google_auth_failed");
  }
}
