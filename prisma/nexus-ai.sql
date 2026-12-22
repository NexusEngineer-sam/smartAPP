-- NEXUS-1 durable generation queue and private asset metadata.
-- Idempotent DDL; run explicitly after reviewing the matching Prisma schema.

DO $$ BEGIN
  CREATE TYPE "AiGenerationType" AS ENUM ('IMAGE', 'VIDEO');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "AiGenerationStatus" AS ENUM (
    'QUEUED', 'CLAIMED', 'RUNNING', 'UPLOADING',
    'SUCCEEDED', 'FAILED', 'CANCELLED', 'EXPIRED'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS "AiGenerationJob" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "type" "AiGenerationType" NOT NULL,
  "status" "AiGenerationStatus" NOT NULL DEFAULT 'QUEUED',
  "prompt" VARCHAR(2000) NOT NULL,
  "negativePrompt" VARCHAR(1000),
  "settings" JSONB NOT NULL,
  "modelVersion" VARCHAR(120) NOT NULL,
  "idempotencyKey" VARCHAR(160) NOT NULL,
  "workerId" VARCHAR(120),
  "attempts" INTEGER NOT NULL DEFAULT 0,
  "progress" INTEGER NOT NULL DEFAULT 0,
  "scheduledAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "claimedAt" TIMESTAMP(3),
  "startedAt" TIMESTAMP(3),
  "completedAt" TIMESTAMP(3),
  "expiresAt" TIMESTAMP(3),
  "estimatedCostMicros" BIGINT,
  "errorCode" VARCHAR(80),
  "safeErrorMessage" VARCHAR(500),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "AiGenerationJob_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "AiGenerationJob_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS "AiGenerationJob_idempotencyKey_key" ON "AiGenerationJob"("idempotencyKey");
CREATE INDEX IF NOT EXISTS "AiGenerationJob_status_scheduledAt_createdAt_idx" ON "AiGenerationJob"("status", "scheduledAt", "createdAt");
CREATE INDEX IF NOT EXISTS "AiGenerationJob_userId_createdAt_idx" ON "AiGenerationJob"("userId", "createdAt");
CREATE INDEX IF NOT EXISTS "AiGenerationJob_workerId_status_idx" ON "AiGenerationJob"("workerId", "status");
CREATE INDEX IF NOT EXISTS "AiGenerationJob_expiresAt_status_idx" ON "AiGenerationJob"("expiresAt", "status");

CREATE TABLE IF NOT EXISTS "AiGeneratedAsset" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "jobId" TEXT NOT NULL,
  "objectKey" VARCHAR(512) NOT NULL,
  "mimeType" VARCHAR(100) NOT NULL,
  "sizeBytes" BIGINT NOT NULL,
  "width" INTEGER,
  "height" INTEGER,
  "durationSeconds" INTEGER,
  "modelVersion" VARCHAR(120) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AiGeneratedAsset_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "AiGeneratedAsset_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "AiGeneratedAsset_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "AiGenerationJob"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS "AiGeneratedAsset_jobId_key" ON "AiGeneratedAsset"("jobId");
CREATE UNIQUE INDEX IF NOT EXISTS "AiGeneratedAsset_objectKey_key" ON "AiGeneratedAsset"("objectKey");
CREATE INDEX IF NOT EXISTS "AiGeneratedAsset_userId_createdAt_idx" ON "AiGeneratedAsset"("userId", "createdAt");
