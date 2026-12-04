CREATE TABLE IF NOT EXISTS "OperatingExpense" (
  "id" TEXT NOT NULL,
  "title" VARCHAR(140) NOT NULL,
  "category" VARCHAR(60) NOT NULL,
  "amountTzs" INTEGER NOT NULL,
  "incurredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdByEmail" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "OperatingExpense_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "OperatingExpense_incurredAt_idx" ON "OperatingExpense"("incurredAt");
CREATE INDEX IF NOT EXISTS "OperatingExpense_category_incurredAt_idx" ON "OperatingExpense"("category", "incurredAt");
