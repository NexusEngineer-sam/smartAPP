import { NextResponse } from "next/server";
import { CREATIVE_PLANS, CREATIVE_TOPUPS, CREATIVE_CREDIT_WEIGHTS } from "@/lib/creative-pricing";

export const runtime = "nodejs";

export async function GET() {
  return NextResponse.json({
    currency: "USD",
    pricingVersion: 1,
    provisional: true,
    checkoutEnabled: false,
    generationEnabled: false,
    plans: CREATIVE_PLANS,
    topUps: CREATIVE_TOPUPS,
    creditWeights: CREATIVE_CREDIT_WEIGHTS,
    notice: "Bei na credits ni za awali. Checkout itafunguliwa baada ya provider verification, sandbox tests na GPU cost validation.",
  });
}
