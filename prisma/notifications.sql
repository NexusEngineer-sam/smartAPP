CREATE TABLE IF NOT EXISTS "NotificationRead" (
  "id" TEXT PRIMARY KEY,
  "notificationId" TEXT NOT NULL UNIQUE REFERENCES "Notification"("id") ON DELETE CASCADE,
  "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,
  "readAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "NotificationRead_userId_readAt_idx"
ON "NotificationRead"("userId", "readAt");
