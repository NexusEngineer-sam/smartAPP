import { createHash, verify as verifySignature, type KeyObject } from "node:crypto";
import { stableNepJson } from "./hash";

export type NepCheckpointPayload = {
  protocol: "NEXUS-NEP-CHECKPOINT";
  version: 1;
  ledger: "NepEvent";
  chainId: string;
  firstSequence: string;
  headSequence: string;
  headEventHash: string;
  previousCheckpointDigest: string | null;
  issuedAt: string;
  signingKeyId: string;
  signatureAlgorithm: "ED25519";
};

export type NepCheckpointEnvelope = {
  payload: NepCheckpointPayload;
  payloadDigest: string;
  signature: string;
};

export type NepTrustedSigningKey = {
  keyId: string;
  publicKey: KeyObject;
  purpose: "NEP_CHECKPOINT";
  status: "ACTIVE" | "RETIRED" | "REVOKED";
  validFrom: string;
  validUntil: string | null;
};

export type NepPreviousCheckpoint = {
  payload: NepCheckpointPayload;
  payloadDigest: string;
};

export type NepCheckpointVerification =
  | { valid: true; status: "SIGNED_CHECKPOINT_VERIFIED"; payloadDigest: string }
  | {
      valid: false;
      status:
        | "MALFORMED_ENVELOPE"
        | "NON_CANONICAL_PAYLOAD"
        | "DIGEST_MISMATCH"
        | "UNKNOWN_KEY"
        | "KEY_NOT_VALID"
        | "KEY_REVOKED"
        | "SIGNATURE_INVALID"
        | "CHAIN_ID_MISMATCH"
        | "CHAIN_GAP"
        | "CHECKPOINT_ROLLBACK";
    };

const HEX_256 = /^[a-f0-9]{64}$/;
const DECIMAL_SEQUENCE = /^[1-9][0-9]{0,39}$/;
const ISO_UTC = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;

export function isNepCheckpointPayload(value: unknown): value is NepCheckpointPayload {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const p = value as Record<string, unknown>;
  const allowedKeys = [
    "protocol", "version", "ledger", "chainId", "firstSequence", "headSequence",
    "headEventHash", "previousCheckpointDigest", "issuedAt", "signingKeyId", "signatureAlgorithm",
  ];
  if (Object.keys(p).some((key) => !allowedKeys.includes(key)) ||
      allowedKeys.some((key) => !Object.prototype.hasOwnProperty.call(p, key))) return false;
  return p.protocol === "NEXUS-NEP-CHECKPOINT" &&
    p.version === 1 && p.ledger === "NepEvent" &&
    typeof p.chainId === "string" && /^[a-zA-Z0-9][a-zA-Z0-9._:-]{2,127}$/.test(p.chainId) &&
    typeof p.firstSequence === "string" && DECIMAL_SEQUENCE.test(p.firstSequence) &&
    typeof p.headSequence === "string" && DECIMAL_SEQUENCE.test(p.headSequence) &&
    BigInt(p.headSequence) >= BigInt(p.firstSequence) &&
    typeof p.headEventHash === "string" && HEX_256.test(p.headEventHash) &&
    (p.previousCheckpointDigest === null ||
      (typeof p.previousCheckpointDigest === "string" && HEX_256.test(p.previousCheckpointDigest))) &&
    typeof p.issuedAt === "string" && ISO_UTC.test(p.issuedAt) &&
    Number.isFinite(Date.parse(p.issuedAt)) && new Date(p.issuedAt).toISOString() === p.issuedAt &&
    typeof p.signingKeyId === "string" && p.signingKeyId.length > 0 && p.signingKeyId.length <= 200 &&
    p.signatureAlgorithm === "ED25519";
}

/** Verify a detached Ed25519 checkpoint against an independently supplied trust key. */
export function verifyNepCheckpointEnvelope(
  envelope: NepCheckpointEnvelope,
  trustedKey: NepTrustedSigningKey | null,
  previous?: NepPreviousCheckpoint,
): NepCheckpointVerification {
  try {
    if (!envelope || typeof envelope !== "object" || !isNepCheckpointPayload(envelope.payload) ||
        typeof envelope.payloadDigest !== "string" || !HEX_256.test(envelope.payloadDigest) ||
        typeof envelope.signature !== "string" || envelope.signature.length === 0 ||
        envelope.signature.length > 256) {
      return { valid: false, status: "MALFORMED_ENVELOPE" };
    }

    const canonicalPayload = stableNepJson(envelope.payload);
    if (stableNepJson(JSON.parse(canonicalPayload)) !== canonicalPayload) {
      return { valid: false, status: "NON_CANONICAL_PAYLOAD" };
    }
    const digest = createHash("sha256").update(canonicalPayload, "utf8").digest("hex");
    if (digest !== envelope.payloadDigest) return { valid: false, status: "DIGEST_MISMATCH" };

    if (!trustedKey || trustedKey.keyId !== envelope.payload.signingKeyId ||
        trustedKey.purpose !== "NEP_CHECKPOINT") {
      return { valid: false, status: "UNKNOWN_KEY" };
    }
    if (trustedKey.status === "REVOKED") return { valid: false, status: "KEY_REVOKED" };
    const issuedAt = Date.parse(envelope.payload.issuedAt);
    const validFrom = Date.parse(trustedKey.validFrom);
    const validUntil = trustedKey.validUntil === null ? Number.POSITIVE_INFINITY : Date.parse(trustedKey.validUntil);
    if (trustedKey.status !== "ACTIVE" && trustedKey.status !== "RETIRED" ||
        !Number.isFinite(validFrom) || !(validUntil === Number.POSITIVE_INFINITY || Number.isFinite(validUntil)) ||
        issuedAt < validFrom || issuedAt > validUntil) {
      return { valid: false, status: "KEY_NOT_VALID" };
    }

    let signature: Buffer;
    try {
      signature = Buffer.from(envelope.signature, "base64url");
      if (signature.length !== 64 || signature.toString("base64url") !== envelope.signature) {
        return { valid: false, status: "MALFORMED_ENVELOPE" };
      }
    } catch {
      return { valid: false, status: "MALFORMED_ENVELOPE" };
    }
    if (!verifySignature(null, Buffer.from(canonicalPayload, "utf8"), trustedKey.publicKey, signature)) {
      return { valid: false, status: "SIGNATURE_INVALID" };
    }

    if (previous) {
      if (previous.payload.chainId !== envelope.payload.chainId) {
        return { valid: false, status: "CHAIN_ID_MISMATCH" };
      }
      if (!HEX_256.test(previous.payloadDigest) ||
          envelope.payload.previousCheckpointDigest !== previous.payloadDigest) {
        return { valid: false, status: "CHAIN_GAP" };
      }
      if (BigInt(envelope.payload.headSequence) <= BigInt(previous.payload.headSequence) ||
          BigInt(envelope.payload.firstSequence) !== BigInt(previous.payload.headSequence) + 1n) {
        return { valid: false, status: "CHECKPOINT_ROLLBACK" };
      }
    } else if (envelope.payload.firstSequence !== "1" ||
        envelope.payload.previousCheckpointDigest !== null) {
      return { valid: false, status: "CHAIN_GAP" };
    }

    return { valid: true, status: "SIGNED_CHECKPOINT_VERIFIED", payloadDigest: digest };
  } catch {
    return { valid: false, status: "MALFORMED_ENVELOPE" };
  }
}
