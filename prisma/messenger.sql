CREATE TABLE IF NOT EXISTS "ChatConversation" (
"id" TEXT PRIMARY KEY,"isGroup" BOOLEAN NOT NULL DEFAULT FALSE,"title" VARCHAR(100),
"createdById" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,
"createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,"updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS "ChatParticipant" (
"id" TEXT PRIMARY KEY,"conversationId" TEXT NOT NULL REFERENCES "ChatConversation"("id") ON DELETE CASCADE,
"userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,"joinedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,"lastReadAt" TIMESTAMP(3),
CONSTRAINT "ChatParticipant_conversationId_userId_key" UNIQUE ("conversationId","userId")
);
CREATE TABLE IF NOT EXISTS "ChatMessage" (
"id" TEXT PRIMARY KEY,"conversationId" TEXT NOT NULL REFERENCES "ChatConversation"("id") ON DELETE CASCADE,
"senderId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,"body" VARCHAR(4000) NOT NULL,
"createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,"editedAt" TIMESTAMP(3)
);
CREATE INDEX IF NOT EXISTS "ChatConversation_updatedAt_idx" ON "ChatConversation"("updatedAt");
CREATE INDEX IF NOT EXISTS "ChatParticipant_userId_joinedAt_idx" ON "ChatParticipant"("userId","joinedAt");
CREATE INDEX IF NOT EXISTS "ChatMessage_conversationId_createdAt_idx" ON "ChatMessage"("conversationId","createdAt");
ALTER TABLE "ChatConversation" ADD COLUMN IF NOT EXISTS "requestStatus" VARCHAR(16) NOT NULL DEFAULT 'ACCEPTED';


-- Public NEXUS identity, searchable by other students.
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "nexusId" TEXT;
UPDATE "User" SET "nexusId" = 'NX-' || UPPER(SUBSTRING(MD5("id"), 1, 8)) WHERE "nexusId" IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS "User_nexusId_key" ON "User"("nexusId");

-- NEXUS Messenger additive feature fields. This file runs from the existing db:messenger startup step.
ALTER TABLE "ChatMessage" ADD COLUMN IF NOT EXISTS "replyToId" TEXT;
ALTER TABLE "ChatMessage" ADD COLUMN IF NOT EXISTS "deliveredAt" TIMESTAMP(3);
ALTER TABLE "ChatMessage" ADD COLUMN IF NOT EXISTS "isDeleted" BOOLEAN NOT NULL DEFAULT false;
DO $$ BEGIN
  ALTER TABLE "ChatMessage" ADD CONSTRAINT "ChatMessage_replyToId_fkey"
    FOREIGN KEY ("replyToId") REFERENCES "ChatMessage"("id") ON DELETE SET NULL;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
CREATE INDEX IF NOT EXISTS "ChatMessage_replyToId_idx" ON "ChatMessage"("replyToId");

CREATE TABLE IF NOT EXISTS "ChatMessageReaction" (
  "id" TEXT PRIMARY KEY,
  "messageId" TEXT NOT NULL REFERENCES "ChatMessage"("id") ON DELETE CASCADE,
  "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,
  "emoji" VARCHAR(16) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ChatMessageReaction_messageId_userId_emoji_key"
    UNIQUE ("messageId", "userId", "emoji")
);
CREATE INDEX IF NOT EXISTS "ChatMessageReaction_messageId_createdAt_idx"
  ON "ChatMessageReaction"("messageId", "createdAt");
CREATE INDEX IF NOT EXISTS "ChatMessageReaction_userId_createdAt_idx"
  ON "ChatMessageReaction"("userId", "createdAt");
