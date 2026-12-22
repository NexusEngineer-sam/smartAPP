import { Prisma } from "@prisma/client";
import { CREATIVE_PLANS, CREATIVE_CREDIT_WEIGHTS } from "@/lib/creative-pricing";

type Tx = Prisma.TransactionClient;

export class CreativeInsufficientCreditsError extends Error {
  constructor() {
    super("INSUFFICIENT_CREDITS");
    this.name = "CreativeInsufficientCreditsError";
  }
}

function utcMonthKey(date: Date) {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

/** Creates the wallet and grants the Free monthly allowance exactly once when no paid plan is active. */
export async function ensureCreativeWallet(tx: Tx, userId: string, now = new Date()) {
  let wallet = await tx.creditWallet.upsert({
    where: { userId },
    create: { userId },
    update: {},
  });
  const activeSubscription = await tx.billingSubscription.findFirst({
    where: { userId, status: "ACTIVE", currentPeriodEnd: { gt: now } },
    select: { id: true },
  });

  if (!activeSubscription) {
    const idempotencyKey = `free-monthly:${userId}:${utcMonthKey(now)}`;
    const existingGrant = await tx.creditLedgerEntry.findUnique({ where: { idempotencyKey } });
    if (!existingGrant) {
      const grant = CREATIVE_PLANS[0].monthlyCredits;
      wallet = await tx.creditWallet.update({
        where: { userId },
        data: { subscriptionCredits: { increment: grant } },
      });
      await tx.creditLedgerEntry.create({
        data: {
          userId,
          kind: "SUBSCRIPTION_GRANT",
          bucket: "SUBSCRIPTION",
          amount: grant,
          balanceAfter: wallet.subscriptionCredits,
          idempotencyKey,
          description: "Free monthly NEXUS-1 credits",
        },
      });
    }
  }
  return wallet;
}

/** Debits credits atomically with the generation job. Subscription credits are consumed first. */
export async function debitGenerationCredits(tx: Tx, input: {
  userId: string;
  jobId: string;
  type: "IMAGE" | "VIDEO";
  ownerBypass: boolean;
  now?: Date;
}) {
  if (input.ownerBypass) return { charged: 0, ownerBypass: true };
  const now = input.now ?? new Date();
  const wallet = await ensureCreativeWallet(tx, input.userId, now);
  const required = input.type === "IMAGE"
    ? CREATIVE_CREDIT_WEIGHTS.IMAGE_STANDARD
    : CREATIVE_CREDIT_WEIGHTS.VIDEO_3S_480P;
  const available = wallet.subscriptionCredits + wallet.purchasedCredits;
  if (available < required) throw new CreativeInsufficientCreditsError();

  const fromSubscription = Math.min(wallet.subscriptionCredits, required);
  const fromPurchased = required - fromSubscription;
  const nextSubscription = wallet.subscriptionCredits - fromSubscription;
  const nextPurchased = wallet.purchasedCredits - fromPurchased;

  await tx.creditWallet.update({
    where: { userId: input.userId },
    data: { subscriptionCredits: nextSubscription, purchasedCredits: nextPurchased },
  });

  if (fromSubscription > 0) {
    await tx.creditLedgerEntry.create({
      data: {
        userId: input.userId,
        kind: "GENERATION_DEBIT",
        bucket: "SUBSCRIPTION",
        amount: -fromSubscription,
        balanceAfter: nextSubscription,
        sourceReference: input.jobId,
        idempotencyKey: `generation-debit:${input.jobId}:SUBSCRIPTION`,
        description: "NEXUS-1 generation credit debit",
      },
    });
  }
  if (fromPurchased > 0) {
    await tx.creditLedgerEntry.create({
      data: {
        userId: input.userId,
        kind: "GENERATION_DEBIT",
        bucket: "PURCHASED",
        amount: -fromPurchased,
        balanceAfter: nextPurchased,
        sourceReference: input.jobId,
        idempotencyKey: `generation-debit:${input.jobId}:PURCHASED`,
        description: "NEXUS-1 generation credit debit",
      },
    });
  }
  return { charged: required, ownerBypass: false };
}

/** Refunds a failed job once, restoring each bucket to the exact amount previously debited. */
export async function refundFailedGeneration(tx: Tx, input: { userId: string; jobId: string }) {
  const debits = await tx.creditLedgerEntry.findMany({
    where: { userId: input.userId, sourceReference: input.jobId, kind: "GENERATION_DEBIT" },
  });
  if (debits.length === 0) return 0;

  let refunded = 0;
  for (const debit of debits) {
    const refundKey = `generation-refund:${input.jobId}:${debit.bucket}`;
    const existingRefund = await tx.creditLedgerEntry.findUnique({ where: { idempotencyKey: refundKey } });
    if (existingRefund) continue;
    const amount = Math.abs(debit.amount);
    if (amount <= 0) continue;

    const wallet = await tx.creditWallet.findUnique({ where: { userId: input.userId } });
    if (!wallet) throw new Error("CREDIT_WALLET_MISSING");
    const subscription = debit.bucket === "SUBSCRIPTION";
    const updated = await tx.creditWallet.update({
      where: { userId: input.userId },
      data: subscription
        ? { subscriptionCredits: { increment: amount } }
        : { purchasedCredits: { increment: amount } },
    });
    await tx.creditLedgerEntry.create({
      data: {
        userId: input.userId,
        kind: "GENERATION_REFUND",
        bucket: debit.bucket,
        amount,
        balanceAfter: subscription ? updated.subscriptionCredits : updated.purchasedCredits,
        sourceReference: input.jobId,
        idempotencyKey: refundKey,
        description: "Refund for failed NEXUS-1 generation",
      },
    });
    refunded += amount;
  }
  return refunded;
}
