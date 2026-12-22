import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { isCreativeOwner } from "@/lib/creative-owner";
import { CREATIVE_PLANS } from "@/lib/creative-pricing";

export const runtime = "nodejs";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Tafadhali ingia kwanza." }, { status: 401 });

  const [wallet, subscription] = await Promise.all([
    prisma.creditWallet.upsert({
      where: { userId: user.id },
      create: { userId: user.id },
      update: {},
      select: { subscriptionCredits: true, purchasedCredits: true, updatedAt: true },
    }),
    prisma.billingSubscription.findFirst({
      where: { userId: user.id, status: "ACTIVE", currentPeriodEnd: { gt: new Date() } },
      orderBy: { currentPeriodEnd: "desc" },
      select: { planKey: true, planVersion: true, currentPeriodStart: true, currentPeriodEnd: true, cancelAtPeriodEnd: true },
    }),
  ]);

  const owner = isCreativeOwner(user.id);
  const planKey = subscription?.planKey ?? "FREE";
  const plan = CREATIVE_PLANS.find((item) => item.key === planKey) ?? CREATIVE_PLANS[0];

  return NextResponse.json({
    plan: { key: plan.key, name: plan.name, version: subscription?.planVersion ?? plan.version, status: subscription ? "ACTIVE" : "FREE", currentPeriodStart: subscription?.currentPeriodStart ?? null, currentPeriodEnd: subscription?.currentPeriodEnd ?? null, cancelAtPeriodEnd: subscription?.cancelAtPeriodEnd ?? false },
    credits: { subscription: wallet.subscriptionCredits, purchased: wallet.purchasedCredits, total: wallet.subscriptionCredits + wallet.purchasedCredits },
    owner: { verified: owner, personalCreditLimitBypassed: owner },
    billing: { checkoutEnabled: false, topUpsEnabled: false, reason: "PAYMENT_PROVIDER_NOT_CONFIGURED" },
    updatedAt: wallet.updatedAt,
  });
}
