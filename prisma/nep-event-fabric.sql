CREATE TABLE IF NOT EXISTS "NepEvent" (
  "sequence" BIGSERIAL PRIMARY KEY,
  "eventId" UUID NOT NULL UNIQUE,
  "actorId" TEXT,
  "eventType" VARCHAR(80) NOT NULL CHECK ("eventType" ~ '^[A-Z][A-Z0-9_]{2,79}$'),
  "resourceType" VARCHAR(80),
  "resourceId" VARCHAR(190),
  "metadata" JSONB NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof("metadata") = 'object'),
  "canonicalPayload" TEXT NOT NULL,
  "previousHash" CHAR(64) CHECK ("previousHash" IS NULL OR "previousHash" ~ '^[a-f0-9]{64}$'),
  "eventHash" CHAR(64) NOT NULL UNIQUE CHECK ("eventHash" ~ '^[a-f0-9]{64}$'),
  "occurredAt" TIMESTAMPTZ(3) NOT NULL,
  "recordedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS "NepEvent_eventType_recordedAt_idx" ON "NepEvent" ("eventType", "recordedAt" DESC);
CREATE INDEX IF NOT EXISTS "NepEvent_actorId_recordedAt_idx" ON "NepEvent" ("actorId", "recordedAt" DESC);
CREATE INDEX IF NOT EXISTS "NepEvent_resourceType_resourceId_idx" ON "NepEvent" ("resourceType", "resourceId");
CREATE INDEX IF NOT EXISTS "NepEvent_recordedAt_idx" ON "NepEvent" ("recordedAt" DESC);

CREATE OR REPLACE FUNCTION nep_reject_event_mutation() RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'NepEvent is append-only; UPDATE, DELETE and TRUNCATE are prohibited';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS "NepEvent_no_update" ON "NepEvent";
CREATE TRIGGER "NepEvent_no_update" BEFORE UPDATE ON "NepEvent" FOR EACH ROW EXECUTE FUNCTION nep_reject_event_mutation();

DROP TRIGGER IF EXISTS "NepEvent_no_delete" ON "NepEvent";
CREATE TRIGGER "NepEvent_no_delete" BEFORE DELETE ON "NepEvent" FOR EACH ROW EXECUTE FUNCTION nep_reject_event_mutation();

DROP TRIGGER IF EXISTS "NepEvent_no_truncate" ON "NepEvent";
CREATE TRIGGER "NepEvent_no_truncate"
  BEFORE TRUNCATE ON "NepEvent"
  FOR EACH STATEMENT EXECUTE FUNCTION nep_reject_event_mutation();
