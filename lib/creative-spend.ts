import { Prisma } from "@prisma/client";

type SpendTx = Prisma.TransactionClient;

function positiveIntegerEnv(name: string): bigint | null {
  const raw = process.env[name]?.trim();
  if (!raw || !/^\d+$/.test(raw)) return null;
  const value = BigInt(raw);
  return value > BigInt(0) ? value : null;
}

export function isCreativeSpendConfigured(): boolean {
  return Boolean(
    positiveIntegerEnv("NEXUS_CREATIVE_ESTIMATED_COST_MICROS_PER_MEGAPIXEL_STEP") &&
    positiveIntegerEnv("NEXUS_CREATIVE_USER_DAILY_BUDGET_MICROS") &&
    positiveIntegerEnv("NEXUS_CREATIVE_GLOBAL_DAILY_BUDGET_MICROS")
  );
}

export class CreativeSpendLimitError extends Error {
  constructor(public readonly reason: "CONFIGURATION_MISSING" | "USER_DAILY_LIMIT" | "GLOBAL_DAILY_LIMIT") {
    super(reason);
  }
}

/**
 * Reserve a conservative estimated-cost amount before a GPU job enters the queue.
 * Values are USD micros (1 USD = 1,000,000 micros), not provider-billed actuals.
 * Reservations are deliberately counted for the whole UTC day, including failed
 * jobs, until a provider usage reconciliation system exists.
 */
export async function reserveImageSpend(
  tx: SpendTx,
  userId: string,
  now: Date,
  width: number,
  height: number,
  steps: number,
  options: { skipUserBudget?: boolean } = {},
): Promise<bigint> {
  const rate = positiveIntegerEnv("NEXUS_CREATIVE_ESTIMATED_COST_MICROS_PER_MEGAPIXEL_STEP");
  const userLimit = options.skipUserBudget
    ? null
    : positiveIntegerEnv("NEXUS_CREATIVE_USER_DAILY_BUDGET_MICROS");
  const globalLimit = positiveIntegerEnv("NEXUS_CREATIVE_GLOBAL_DAILY_BUDGET_MICROS");
  if (!rate || (!options.skipUserBudget && !userLimit) || !globalLimit) {
    throw new CreativeSpendLimitError("CONFIGURATION_MISSING");
  }

  const pixels = BigInt(width) * BigInt(height);
  const denominator = BigInt(1_000_000);
  const estimated = (pixels * BigInt(steps) * rate + denominator - BigInt(1)) / denominator;
  const reservation = estimated > BigInt(0) ? estimated : BigInt(1);
  const dayStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));

  const [userUsage, globalUsage] = await Promise.all([
    options.skipUserBudget
      ? Promise.resolve({ _sum: { estimatedCostMicros: null as bigint | null } })
      : tx.aiGenerationJob.aggregate({
          where: { userId, type: "IMAGE", createdAt: { gte: dayStart } },
          _sum: { estimatedCostMicros: true },
        }),
    tx.aiGenerationJob.aggregate({
      where: { type: "IMAGE", createdAt: { gte: dayStart } },
      _sum: { estimatedCostMicros: true },
    }),
  ]);

  const userReserved = userUsage._sum.estimatedCostMicros ?? BigInt(0);
  const globalReserved = globalUsage._sum.estimatedCostMicros ?? BigInt(0);
  if (userLimit !== null && userReserved + reservation > userLimit) {
    throw new CreativeSpendLimitError("USER_DAILY_LIMIT");
  }
  if (globalReserved + reservation > globalLimit) {
    throw new CreativeSpendLimitError("GLOBAL_DAILY_LIMIT");
  }
  return reservation;
}
