export type CreativePlan = {
  key: "FREE" | "STARTER" | "CREATOR" | "PRO";
  version: 1;
  name: string;
  monthlyPriceMinor: number;
  currency: "USD";
  monthlyCredits: number;
  features: string[];
};

export const CREATIVE_PLANS: readonly CreativePlan[] = Object.freeze([
  { key: "FREE", version: 1, name: "Free", monthlyPriceMinor: 0, currency: "USD", monthlyCredits: 30, features: ["Basic image access when generation launches", "Monthly credit allowance"] },
  { key: "STARTER", version: 1, name: "Starter", monthlyPriceMinor: 499, currency: "USD", monthlyCredits: 200, features: ["Standard image generation", "Monthly credits", "Credit top-ups"] },
  { key: "CREATOR", version: 1, name: "Creator", monthlyPriceMinor: 999, currency: "USD", monthlyCredits: 600, features: ["Higher monthly allowance", "Priority queue when available", "Credit top-ups"] },
  { key: "PRO", version: 1, name: "Pro", monthlyPriceMinor: 1999, currency: "USD", monthlyCredits: 1600, features: ["Largest monthly allowance", "Priority queue when available", "Credit top-ups"] },
]);

export const CREATIVE_TOPUPS = Object.freeze([
  { key: "TOPUP_100", credits: 100, priceMinor: 299, currency: "USD" as const },
  { key: "TOPUP_300", credits: 300, priceMinor: 749, currency: "USD" as const },
  { key: "TOPUP_700", credits: 700, priceMinor: 1499, currency: "USD" as const },
]);

export const CREATIVE_CREDIT_WEIGHTS = Object.freeze({
  IMAGE_STANDARD: 1,
  VIDEO_3S_480P: 20,
});

export function getCreativePlan(key: string): CreativePlan | undefined {
  return CREATIVE_PLANS.find((plan) => plan.key === key);
}
