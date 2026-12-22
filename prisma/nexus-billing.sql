-- NEXUS-1 billing foundation. Idempotent DDL; review before production application.
DO $$ BEGIN
  CREATE TYPE "CreditLedgerKind" AS ENUM ('SUBSCRIPTION_GRANT','TOPUP_GRANT','GENERATION_DEBIT','GENERATION_REFUND','EXPIRY','ADMIN_ADJUSTMENT');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS "CreditWallet" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "subscriptionCredits" INTEGER NOT NULL DEFAULT 0,
  "purchasedCredits" INTEGER NOT NULL DEFAULT 0,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "CreditWallet_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "CreditWallet_userId_key" UNIQUE ("userId"),
  CONSTRAINT "CreditWallet_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "CreditWallet_nonnegative_check" CHECK ("subscriptionCredits" >= 0 AND "purchasedCredits" >= 0)
);

CREATE TABLE IF NOT EXISTS "CreditLedgerEntry" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "kind" "CreditLedgerKind" NOT NULL,
  "bucket" VARCHAR(20) NOT NULL,
  "amount" INTEGER NOT NULL,
  "balanceAfter" INTEGER NOT NULL,
  "sourceReference" VARCHAR(160),
  "idempotencyKey" VARCHAR(180) NOT NULL,
  "description" VARCHAR(240) NOT NULL,
  "expiresAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "CreditLedgerEntry_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "CreditLedgerEntry_idempotencyKey_key" UNIQUE ("idempotencyKey"),
  CONSTRAINT "CreditLedgerEntry_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "CreditLedgerEntry_amount_check" CHECK ("amount" <> 0)
);
CREATE INDEX IF NOT EXISTS "CreditLedgerEntry_userId_createdAt_idx" ON "CreditLedgerEntry"("userId","createdAt");
CREATE INDEX IF NOT EXISTS "CreditLedgerEntry_expiresAt_idx" ON "CreditLedgerEntry"("expiresAt");

CREATE TABLE IF NOT EXISTS "BillingSubscription" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "provider" VARCHAR(40) NOT NULL,
  "providerSubscriptionId" VARCHAR(180),
  "planKey" VARCHAR(40) NOT NULL,
  "planVersion" INTEGER NOT NULL DEFAULT 1,
  "status" VARCHAR(24) NOT NULL DEFAULT 'PENDING',
  "currency" VARCHAR(3) NOT NULL DEFAULT 'USD',
  "amountMinor" INTEGER NOT NULL,
  "currentPeriodStart" TIMESTAMP(3),
  "currentPeriodEnd" TIMESTAMP(3),
  "cancelAtPeriodEnd" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "BillingSubscription_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "BillingSubscription_providerSubscriptionId_key" UNIQUE ("providerSubscriptionId"),
  CONSTRAINT "BillingSubscription_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "BillingSubscription_userId_status_idx" ON "BillingSubscription"("userId","status");
CREATE INDEX IF NOT EXISTS "BillingSubscription_currentPeriodEnd_idx" ON "BillingSubscription"("currentPeriodEnd");

CREATE TABLE IF NOT EXISTS "BillingPayment" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "provider" VARCHAR(40) NOT NULL,
  "providerReference" VARCHAR(180),
  "orderReference" VARCHAR(100) NOT NULL,
  "purpose" VARCHAR(24) NOT NULL,
  "amountMinor" INTEGER NOT NULL,
  "currency" VARCHAR(3) NOT NULL,
  "status" VARCHAR(24) NOT NULL DEFAULT 'PENDING',
  "verifiedAt" TIMESTAMP(3),
  "payloadHash" VARCHAR(64),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "BillingPayment_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "BillingPayment_providerReference_key" UNIQUE ("providerReference"),
  CONSTRAINT "BillingPayment_orderReference_key" UNIQUE ("orderReference"),
  CONSTRAINT "BillingPayment_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "BillingPayment_amount_check" CHECK ("amountMinor" > 0)
);
CREATE INDEX IF NOT EXISTS "BillingPayment_userId_createdAt_idx" ON "BillingPayment"("userId","createdAt");
CREATE INDEX IF NOT EXISTS "BillingPayment_status_createdAt_idx" ON "BillingPayment"("status","createdAt");
