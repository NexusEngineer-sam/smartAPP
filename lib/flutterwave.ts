import { timingSafeEqual } from "node:crypto";

const FLUTTERWAVE_API = "https://api.flutterwave.com/v3";

type FlutterwaveEnvelope<T> = {
  status?: string;
  message?: string;
  data?: T;
};

export type FlutterwaveCheckoutInput = {
  reference: string;
  amount: number;
  currency: "TZS" | "USD";
  email: string;
  customerName: string;
  redirectUrl: string;
  description: string;
};

export type FlutterwaveVerifiedTransaction = {
  id: number;
  tx_ref: string;
  status: string;
  amount: number;
  currency: string;
  charged_amount?: number;
};

function secretKey() {
  const key = process.env.FLW_SECRET_KEY?.trim();
  if (!key) throw new Error("FLUTTERWAVE_NOT_CONFIGURED");
  return key;
}

async function flutterwaveRequest<T>(path: string, init?: RequestInit): Promise<FlutterwaveEnvelope<T>> {
  const response = await fetch(`${FLUTTERWAVE_API}${path}`, {
    ...init,
    cache: "no-store",
    headers: {
      Authorization: `Bearer ${secretKey()}`,
      "Content-Type": "application/json",
      Accept: "application/json",
      ...init?.headers,
    },
  });
  const body = await response.json().catch(() => null) as FlutterwaveEnvelope<T> | null;
  if (!response.ok || body?.status !== "success" || !body.data) {
    throw new Error("FLUTTERWAVE_REQUEST_FAILED");
  }
  return body;
}

/** Creates a hosted checkout using server-owned order values only. */
export async function createFlutterwaveCheckout(input: FlutterwaveCheckoutInput): Promise<string> {
  if (!Number.isSafeInteger(input.amount) || input.amount <= 0) {
    throw new Error("INVALID_PAYMENT_AMOUNT");
  }
  if (!/^https:\/\//i.test(input.redirectUrl)) {
    throw new Error("INVALID_PAYMENT_REDIRECT");
  }

  const result = await flutterwaveRequest<{ link?: string }>("/payments", {
    method: "POST",
    body: JSON.stringify({
      tx_ref: input.reference,
      amount: input.amount,
      currency: input.currency,
      redirect_url: input.redirectUrl,
      customer: { email: input.email, name: input.customerName },
      customizations: {
        title: "NEXUS-1",
        description: input.description,
      },
    }),
  });

  const link = result.data?.link;
  if (!link || !/^https:\/\/checkout\.flutterwave\.com\//i.test(link)) {
    throw new Error("INVALID_FLUTTERWAVE_CHECKOUT_URL");
  }
  return link;
}

/** Always verify the transaction server-to-server before granting any credits. */
export async function verifyFlutterwaveTransaction(transactionId: string | number) {
  const id = String(transactionId);
  if (!/^\d+$/.test(id)) throw new Error("INVALID_FLUTTERWAVE_TRANSACTION_ID");
  const result = await flutterwaveRequest<FlutterwaveVerifiedTransaction>(
    `/transactions/${encodeURIComponent(id)}/verify`,
  );
  return result.data!;
}

/** v3 webhook secret-hash verification. Never trust webhook body values by themselves. */
export function verifyFlutterwaveWebhookHash(received: string | null, expected = process.env.FLW_SECRET_HASH): boolean {
  const configured = expected?.trim();
  if (!received || !configured) return false;
  const actualBuffer = Buffer.from(received);
  const expectedBuffer = Buffer.from(configured);
  return actualBuffer.length === expectedBuffer.length && timingSafeEqual(actualBuffer, expectedBuffer);
}

/** Strictly checks the canonical verified transaction against an internal pending order. */
export function isFlutterwavePaymentMatch(input: {
  transaction: FlutterwaveVerifiedTransaction;
  reference: string;
  amount: number;
  currency: string;
}): boolean {
  const tx = input.transaction;
  return tx.status === "successful"
    && tx.tx_ref === input.reference
    && tx.currency === input.currency
    && Number.isFinite(tx.amount)
    && tx.amount >= input.amount;
}
