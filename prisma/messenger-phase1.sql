-- Additive NEXUS Messenger Phase 1 migration.
-- Safe to apply after backing up the database; no existing rows are changed.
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
