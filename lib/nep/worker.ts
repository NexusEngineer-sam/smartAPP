import {
  publishNepCheckpoint,
  type NepCheckpointPublishResult,
  type NepCheckpointSigner,
  type NepCheckpointRangeVerifier,
  type NepCheckpointStore,
} from "./publisher";
import type { NepCheckpointPayload, NepPreviousCheckpoint, NepTrustedSigningKey } from "./checkpoint";

export type NepCheckpointJob = {
  id: string;
  idempotencyKey: string;
  attempt: number;
  payload: NepCheckpointPayload;
  previous?: NepPreviousCheckpoint;
};

export type NepCheckpointJobQueue = {
  /** Atomically claims one eligible job and establishes a time-bounded lease. */
  claim(input: { leaseMs: number }): Promise<NepCheckpointJob | null>;
  /** Acknowledge only after external object readback verification succeeds. */
  complete(job: NepCheckpointJob, result: Extract<NepCheckpointPublishResult, { status: "PUBLISHED_AND_READBACK_VERIFIED" | "ALREADY_PUBLISHED_AND_VERIFIED" }>): Promise<void>;
  /** Requeue with a delay; adapter must preserve idempotencyKey and enforce a maximum delivery count. */
  retry(job: NepCheckpointJob, input: { delayMs: number; reasonCode: string }): Promise<void>;
  /** Move exhausted or non-retryable jobs to a restricted dead-letter queue. */
  deadLetter(job: NepCheckpointJob, input: { reasonCode: string }): Promise<void>;
};

export type NepCheckpointWorkerResult =
  | { status: "NO_JOB" }
  | { status: "COMPLETED"; jobId: string; publishStatus: "PUBLISHED_AND_READBACK_VERIFIED" | "ALREADY_PUBLISHED_AND_VERIFIED" }
  | { status: "RETRY_SCHEDULED"; jobId: string; delayMs: number }
  | { status: "DEAD_LETTERED"; jobId: string; reasonCode: string };

const RETRYABLE_PUBLISH_STATES = new Set([
  "READBACK_VERIFICATION_FAILED",
  "STORAGE_RETENTION_UNCONFIRMED",
]);

function safeErrorCode(error: unknown): string {
  if (error && typeof error === "object" && "name" in error &&
      typeof (error as { name?: unknown }).name === "string") {
    const name = (error as { name: string }).name.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 40);
    return name || "PROVIDER_ERROR";
  }
  return "PROVIDER_ERROR";
}

/** One bounded worker tick. Scheduling, durable leases and queue storage are supplied by a trusted adapter. */
export async function runNepCheckpointWorkerOnce(input: {
  queue: NepCheckpointJobQueue;
  signer: NepCheckpointSigner;
  trustedKey: NepTrustedSigningKey;
  rangeVerifier: NepCheckpointRangeVerifier;
  store: NepCheckpointStore;
  leaseMs?: number;
  maxAttempts?: number;
  baseRetryMs?: number;
  maxRetryMs?: number;
  random?: () => number;
}): Promise<NepCheckpointWorkerResult> {
  const leaseMs = input.leaseMs ?? 60_000;
  const maxAttempts = input.maxAttempts ?? 8;
  const baseRetryMs = input.baseRetryMs ?? 5_000;
  const maxRetryMs = input.maxRetryMs ?? 15 * 60_000;
  const random = input.random ?? Math.random;
  if (!Number.isInteger(leaseMs) || leaseMs < 5_000 ||
      !Number.isInteger(maxAttempts) || maxAttempts < 1 || maxAttempts > 20 ||
      !Number.isFinite(baseRetryMs) || baseRetryMs < 100 ||
      !Number.isFinite(maxRetryMs) || maxRetryMs < baseRetryMs) {
    throw new Error("Invalid NEP worker policy.");
  }

  const job = await input.queue.claim({ leaseMs });
  if (!job) return { status: "NO_JOB" };
  if (!job.id || !job.idempotencyKey || !Number.isInteger(job.attempt) ||
      job.attempt < 1 || job.attempt > maxAttempts) {
    await input.queue.deadLetter(job, { reasonCode: "MALFORMED_JOB" });
    return { status: "DEAD_LETTERED", jobId: job.id || "unknown", reasonCode: "MALFORMED_JOB" };
  }

  try {
    const result = await publishNepCheckpoint({
      payload: job.payload,
      previous: job.previous,
      signer: input.signer,
      trustedKey: input.trustedKey,
      rangeVerifier: input.rangeVerifier,
      store: input.store,
    });
    if (result.status === "PUBLISHED_AND_READBACK_VERIFIED" ||
        result.status === "ALREADY_PUBLISHED_AND_VERIFIED") {
      await input.queue.complete(job, result);
      return { status: "COMPLETED", jobId: job.id, publishStatus: result.status };
    }
    if (!RETRYABLE_PUBLISH_STATES.has(result.status)) {
      await input.queue.deadLetter(job, { reasonCode: result.status });
      return { status: "DEAD_LETTERED", jobId: job.id, reasonCode: result.status };
    }
    if (job.attempt >= maxAttempts) {
      await input.queue.deadLetter(job, { reasonCode: "RETRY_LIMIT_EXCEEDED" });
      return { status: "DEAD_LETTERED", jobId: job.id, reasonCode: "RETRY_LIMIT_EXCEEDED" };
    }
    const exponential = Math.min(maxRetryMs, baseRetryMs * (2 ** Math.min(job.attempt - 1, 20)));
    const jitter = Math.floor(exponential * 0.2 * Math.min(1, Math.max(0, random())));
    const delayMs = Math.min(maxRetryMs, exponential + jitter);
    await input.queue.retry(job, { delayMs, reasonCode: result.status });
    return { status: "RETRY_SCHEDULED", jobId: job.id, delayMs };
  } catch (error) {
    if (job.attempt >= maxAttempts) {
      await input.queue.deadLetter(job, { reasonCode: "RETRY_LIMIT_EXCEEDED" });
      return { status: "DEAD_LETTERED", jobId: job.id, reasonCode: "RETRY_LIMIT_EXCEEDED" };
    }
    const exponential = Math.min(maxRetryMs, baseRetryMs * (2 ** Math.min(job.attempt - 1, 20)));
    const jitter = Math.floor(exponential * 0.2 * Math.min(1, Math.max(0, random())));
    const delayMs = Math.min(maxRetryMs, exponential + jitter);
    await input.queue.retry(job, { delayMs, reasonCode: safeErrorCode(error) });
    return { status: "RETRY_SCHEDULED", jobId: job.id, delayMs };
  }
}
