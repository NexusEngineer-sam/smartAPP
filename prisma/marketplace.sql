DO $$ BEGIN
  CREATE TYPE "MarketplaceListingStatus" AS ENUM ('ACTIVE', 'SOLD', 'REMOVED');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS "MarketplaceListing" (
  "id" TEXT NOT NULL,
  "sellerId" TEXT NOT NULL,
  "title" VARCHAR(120) NOT NULL,
  "description" VARCHAR(1500) NOT NULL,
  "category" VARCHAR(40) NOT NULL,
  "priceTzs" INTEGER NOT NULL,
  "condition" VARCHAR(20) NOT NULL DEFAULT 'USED',
  "imageUrl" TEXT,
  "contact" VARCHAR(120) NOT NULL,
  "status" "MarketplaceListingStatus" NOT NULL DEFAULT 'ACTIVE',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "MarketplaceListing_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "MarketplaceListing_status_category_createdAt_idx"
  ON "MarketplaceListing"("status", "category", "createdAt");
CREATE INDEX IF NOT EXISTS "MarketplaceListing_sellerId_createdAt_idx"
  ON "MarketplaceListing"("sellerId", "createdAt");

DO $$ BEGIN
  ALTER TABLE "MarketplaceListing"
    ADD CONSTRAINT "MarketplaceListing_sellerId_fkey"
    FOREIGN KEY ("sellerId") REFERENCES "User"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
