import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { isCreativeOwner } from "@/lib/creative-owner";
import { CREATIVE_PLANS } from "@/lib/creative-pricing";

export const runtime = "nodejs";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Tafadhali ingia kwanza." }, { status: 401 });

  const now = new Date();
  const subscription = await prisma.billingSubscription.findFirst({
    where: { userId: user.id, status: "ACTIVE", currentPeriodEnd: { gt: now } },
    orderBy: { currentPeriodEnd: "desc" },
    select: { planKey: true, planVersion: true, currentPeriodStart: true, currentPeriodEnd: true, cancelAtPeriodEnd: true },
  });

  const monthKey = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
  try {
    const wallet = await prisma.$transaction(async (tx) => {
      const current = await tx.creditWallet.upsert({
        where: { userId: user.id },
        create: { userId: user.id },
        update: {},
      });

      if (!subscription) {
        const idempotencyKey = `free-monthly:${user.id}:${monthKey}`;
        const grant = await tx.creditLedgerEntry.findUnique({ where: { idempotencyKey } });
        if (!grant) {
          const freeCredits = CREATIVE_PLANS[0].monthlyCredits;
          await tx.creditLedgerEntry.create({
            data: {
              userId: user.id,
              kind: "SUBSCRIPTION_GRANT",
              bucket: "SUBSCRIPTION",
              amount: freeCredits,
              balanceAfter: current.subscriptionCredits + freeCredits,
              idempotencyKey,
              description: "Free monthly NEXUS-1 credits",
            },
          });
          await tx.creditWallet.update({
            where: { userId: user.id },
            data: { subscriptionCredits: { increment: freeCredits } },
          });
        }
      }
      return tx.creditWallet.findUniqueOrThrow({
        where: { userId: user.id },
        select: { subscriptionCredits: true, purchasedCredits: true, updatedAt: true },
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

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
  } catch (error) {
    // A simultaneous first request may race on the unique monthly grant key.
    if (error instanceof Prisma.PrismaClientKnownRequestError && (error.code === "P2002" || error.code === "P2034")) {
      const wallet = await prisma.creditWallet.findUnique({
        where: { userId: user.id },
        select: { subscriptionCredits: true, purchasedCredits: true, updatedAt: true },
      });
      if (wallet) {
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
    }
    console.error("NEXUS_CREATIVE_WALLET_READ_ERROR");
    return NextResponse.json({ error: "Imeshindikana kusoma wallet ya NEXUS-1." }, { status: 500 });
  }
}
