-- Additive NEXUS Messenger edit/delete and delivery receipt support.
ALTER TABLE "ChatMessage" ADD COLUMN IF NOT EXISTS "deliveredAt" TIMESTAMP(3);
ALTER TABLE "ChatMessage" ADD COLUMN IF NOT EXISTS "isDeleted" BOOLEAN NOT NULL DEFAULT false;

-- Voice-note attachments. Audio is stored as a Cloudinary video resource.
ALTER TABLE "ChatMessage" ALTER COLUMN "body" SET DEFAULT '';
ALTER TABLE "ChatMessage" ADD COLUMN IF NOT EXISTS "mediaUrl" TEXT;
ALTER TABLE "ChatMessage" ADD COLUMN IF NOT EXISTS "messageType" VARCHAR(12) NOT NULL DEFAULT 'text';


-- Idempotency key for safe client retries after uncertain network outcomes.
ALTER TABLE "ChatMessage" ADD COLUMN IF NOT EXISTS "clientMessageId" VARCHAR(64);
CREATE UNIQUE INDEX IF NOT EXISTS "ChatMessage_senderId_clientMessageId_key"
  ON "ChatMessage"("senderId", "clientMessageId");
