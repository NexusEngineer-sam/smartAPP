import { createHash } from "node:crypto";
import {
  isNepCheckpointPayload,\n  verifyNepCheckpointEnvelope,
  type NepCheckpointEnvelope,
  type NepCheckpointPayload,
  type NepPreviousCheckpoint,
  type NepTrustedSigningKey,
} from "./checkpoint";
import { stableNepJson } from "./hash";

export type NepCheckpointSigner = {
  keyId: string;
  /** Calls a managed KMS/HSM. Private key material must never leave the provider. */
  sign(message: Uint8Array): Promise<string>;
};

export type NepCheckpointRangeVerifier = {
  /** Must verify every event/link from the previous trusted head (or genesis) to this proposed head. */
  verifyRange(payload: NepCheckpointPayload, previous?: NepPreviousCheckpoint): Promise<
    { valid: true } | { valid: false; reason: string }
  >;
};

export type NepCheckpointStorageReceipt = {
  objectKey: string;
  versionId: string;
  retentionMode: "COMPLIANCE";
  retainUntil: string;
};

export type NepCheckpointStore = {
  /** Must be an atomic conditional create; existing objects must never be overwritten. */
  putIfAbsent(objectKey: string, envelope: NepCheckpointEnvelope): Promise<
    { created: true; receipt: NepCheckpointStorageReceipt } |
    { created: false; receipt: NepCheckpointStorageReceipt }
  >;
  get(objectKey: string): Promise<{
    envelope: NepCheckpointEnvelope;
    receipt: NepCheckpointStorageReceipt;
  } | null>;
};

export type NepCheckpointPublishResult =
  | { status: "PUBLISHED_AND_READBACK_VERIFIED"; digest: string; receipt: NepCheckpointStorageReceipt }
  | { status: "ALREADY_PUBLISHED_AND_VERIFIED"; digest: string; receipt: NepCheckpointStorageReceipt }
  | { status: "RANGE_VERIFICATION_FAILED"; reason: string }
  | { status: "SIGNER_KEY_MISMATCH" }
  | { status: "SIGNATURE_VERIFICATION_FAILED" }
  | { status: "OBJECT_CONFLICT" }
  | { status: "READBACK_VERIFICATION_FAILED" }
  | { status: "STORAGE_RETENTION_UNCONFIRMED" };

const HEX_256 = /^[a-f0-9]{64}$/;
const SAFE_CHAIN = /^[a-zA-Z0-9][a-zA-Z0-9._:-]{2,127}$/;

function validReceipt(receipt: NepCheckpointStorageReceipt): boolean {
  return typeof receipt.objectKey === "string" && receipt.objectKey.length > 0 &&
    typeof receipt.versionId === "string" && receipt.versionId.length > 0 &&
    receipt.retentionMode === "COMPLIANCE" &&
    Number.isFinite(Date.parse(receipt.retainUntil)) &&
    Date.parse(receipt.retainUntil) > Date.now();
}

/** Provider-neutral publication orchestration. No provider SDK or database write is performed here. */
export async function publishNepCheckpoint(input: {
  payload: NepCheckpointPayload;
  signer: NepCheckpointSigner;
  trustedKey: NepTrustedSigningKey;
  rangeVerifier: NepCheckpointRangeVerifier;
  store: NepCheckpointStore;
  previous?: NepPreviousCheckpoint;
}): Promise<NepCheckpointPublishResult> {
  const { payload, signer, trustedKey, rangeVerifier, store, previous } = input;
  if (payload.signingKeyId !== signer.keyId || trustedKey.keyId !== signer.keyId) {
    return { status: "SIGNER_KEY_MISMATCH" };
  }

  if (!isNepCheckpointPayload(payload)) return { status: "SIGNATURE_VERIFICATION_FAILED" };\n\n  const range = await rangeVerifier.verifyRange(payload, previous);
  if (!range.valid) return { status: "RANGE_VERIFICATION_FAILED", reason: range.reason };

  const canonical = stableNepJson(payload);
  const digest = createHash("sha256").update(canonical, "utf8").digest("hex");
  const signature = await signer.sign(Buffer.from(canonical, "utf8"));
  const envelope: NepCheckpointEnvelope = { payload, payloadDigest: digest, signature };
  const verified = verifyNepCheckpointEnvelope(envelope, trustedKey, previous);
  if (!verified.valid) return { status: "SIGNATURE_VERIFICATION_FAILED" };

  if (!SAFE_CHAIN.test(payload.chainId) || !HEX_256.test(digest)) {
    return { status: "SIGNATURE_VERIFICATION_FAILED" };
  }
  const objectKey = `nep/v1/${payload.chainId}/${payload.headSequence}-${digest}.json`;
  const write = await store.putIfAbsent(objectKey, envelope);
  if (!validReceipt(write.receipt) || write.receipt.objectKey !== objectKey) return { status: "STORAGE_RETENTION_UNCONFIRMED" };

  const stored = await store.get(objectKey);
  if (!stored || !validReceipt(stored.receipt) ||
      stored.receipt.versionId !== write.receipt.versionId ||
      stableNepJson(stored.envelope) !== stableNepJson(envelope)) {
    return { status: "OBJECT_CONFLICT" };
  }
  const readback = verifyNepCheckpointEnvelope(stored.envelope, trustedKey, previous);
  if (!readback.valid || readback.payloadDigest !== digest) {
    return { status: "READBACK_VERIFICATION_FAILED" };
  }

  return write.created
    ? { status: "PUBLISHED_AND_READBACK_VERIFIED", digest, receipt: stored.receipt }
    : { status: "ALREADY_PUBLISHED_AND_VERIFIED", digest, receipt: stored.receipt };
}
