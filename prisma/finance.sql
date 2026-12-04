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


CREATE TABLE IF NOT EXISTS "StudentIncome" (
  "id" TEXT NOT NULL,
  "title" VARCHAR(120) NOT NULL,
  "source" VARCHAR(40) NOT NULL,
  "amount" INTEGER NOT NULL,
  "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "userId" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "StudentIncome_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "StudentIncome_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "StudentIncome_userId_receivedAt_idx" ON "StudentIncome"("userId", "receivedAt");

CREATE TABLE IF NOT EXISTS "StudentSavingsGoal" (
  "id" TEXT NOT NULL,
  "title" VARCHAR(120) NOT NULL,
  "targetAmount" INTEGER NOT NULL,
  "savedAmount" INTEGER NOT NULL DEFAULT 0,
  "targetDate" TIMESTAMP(3),
  "userId" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "StudentSavingsGoal_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "StudentSavingsGoal_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "StudentSavingsGoal_userId_key" ON "StudentSavingsGoal"("userId");
