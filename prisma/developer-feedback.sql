CREATE TABLE IF NOT EXISTS "DeveloperFeedback" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "category" VARCHAR(32) NOT NULL,
  "title" VARCHAR(120) NOT NULL,
  "message" VARCHAR(3000) NOT NULL,
  "status" VARCHAR(20) NOT NULL DEFAULT 'OPEN',
  "adminReply" VARCHAR(3000),
  "repliedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "DeveloperFeedback_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "DeveloperFeedback_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "DeveloperFeedback_userId_createdAt_idx" ON "DeveloperFeedback"("userId", "createdAt");
CREATE INDEX IF NOT EXISTS "DeveloperFeedback_status_createdAt_idx" ON "DeveloperFeedback"("status", "createdAt");
