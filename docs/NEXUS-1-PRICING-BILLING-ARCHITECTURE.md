# NEXUS-1 Pricing & Billing Architecture

Status: design specification only. This document does not enable generation, collect payments, provision GPU capacity, or change production data.

## 1. Approved commercial direction
- Pricing: Free, Starter, Creator and Pro subscriptions plus one-off credit top-ups.
- Billing: monthly subscriptions AND credit top-ups.
- Verified platform owner bypasses personal plan/credit quotas for image and video generation. This does not promise infinite physical GPU capacity or zero infrastructure cost. Global spend, queue capacity, safety and availability controls remain.
- Ordinary users have server-enforced entitlements.
- Keep image/video generation disabled until model runtime, moderation, storage, payment-independent quota accounting and real GPU costs are verified.

## 2. Initial price catalogue (USD reference prices)
| Plan | Monthly price | Monthly credits | Reference mix |
|---|---:|---:|---|
| Free | $0 | 30 | 10 images + 1 short video |
| Starter | $4.99 | 200 | 100 images + 5 short videos |
| Creator | $9.99 | 600 | 300 images + 15 short videos |
| Pro | $19.99 | 1,600 | 800 images + 40 short videos |

Suggested one-off top-ups: 100 credits for $2.99; 300 credits for $7.49; 700 credits for $14.99.

Initial credit weights, pending real GPU benchmarks: standard image = 1 credit; initial 3-second 480p video = 20 credits. Higher resolution, longer duration, extra inference steps and upscaling must have explicit higher weights before release. The reference mix is illustrative, not two separate quotas; users can spend their credits on any enabled generation mix.

Subscription credits renew after each successful billing cycle and do not roll over initially. Purchased top-up credits are separately tracked and remain available for 12 months from purchase, subject to clear customer-facing terms and applicable law. Spend subscription credits before purchased credits. Show expiry dates and balances before checkout.

These prices and weights are provisional. Do not publish until GPU benchmarks include startup/idle overhead, retries, failures, storage, payment fees, taxes and sustainable margin.

## 3. Payment providers
### Tanzania-first
Evaluate Flutterwave first. Its Tanzania pricing page lists local mobile-money/wallet collections at 2.5% and card collections at 4.8%, excluding applicable VAT/taxes. Its Tanzania pages advertise TZS collections, cards, mobile money and recurring/payment-plan capabilities. Confirm merchant onboarding, supported mobile networks, settlement currency, recurring-card availability, refunds and live credentials before launch. Do not assume mobile-money subscriptions can be automatically debited; provide monthly manual renewal unless recurring support for that network/account is explicitly confirmed.

### Secondary option
Evaluate Pesapal as an alternative. Its API 3.0 supports M-Pesa, Airtel Money and cards. Its documented recurring subscription flow supports Visa and Mastercard, with payment notifications and server-side transaction-status verification. Confirm current merchant pricing, settlement and enabled Tanzania channels.

### Global expansion
Keep providers behind a provider-neutral adapter. Consider a Merchant of Record such as Paddle for global tax handling only after confirming seller eligibility, onboarding and fees for the NEXUS legal entity. Do not assume Stripe is available to a Tanzania-based merchant; verify the legal entity's country against Stripe's supported-country list.

Provider adapters should implement create checkout, verify transaction, verify webhook signature, fetch canonical payment status, create/cancel subscription where supported, refund, and normalize provider errors.

## 4. Application architecture
Next.js authenticated billing API -> pricing catalogue/entitlement service -> payment provider adapter -> signed webhook endpoint -> payment verification/idempotency -> immutable payment and credit ledger -> subscription entitlement/credit wallet -> creative job submission transaction -> GPU worker.

The browser may request checkout and display provider status, but it must never grant credits, set subscription status, choose a trusted price, or mark a payment successful.

### Proposed domain records
- Plan: stable plan key, active version, price in minor currency units, billing interval, included credits and feature flags.
- Subscription: user, provider, provider subscription reference, plan version, status, current period start/end, cancel-at-period-end and last verified payment.
- Payment: provider reference, internal order ID, user, amount, currency, purpose (subscription/top-up), status, provider payload hash, verified timestamp and idempotency key.
- CreditAccount: user, available subscription credits, available purchased credits and updated timestamp (or derive balances from ledger if scale permits).
- CreditLedgerEntry: immutable grant/debit/refund/expiry/adjustment record, amount, bucket, source reference, reason, timestamp and unique idempotency key.
- GenerationCostRecord: job ID, model/version, GPU worker, actual runtime seconds, estimated/provider-reported cost and credits charged/refunded.
- BillingWebhookEvent: provider event ID, signature verification result, processed status and retry metadata.

Use integer minor currency units and integer credits. Never use floating-point arithmetic for money or balances. Provider references must be unique. Use database transactions and unique constraints for credit grants/debits.

## 5. Critical flows
### Subscription purchase
1. Authenticated user selects a server-defined plan version.
2. Server creates a pending internal order and provider checkout using the server-side price.
3. Provider returns checkout URL; browser redirects.
4. Webhook arrives; verify signature, then fetch transaction status directly from provider.
5. Confirm amount, currency, merchant reference, user/order and final successful status.
6. In one database transaction, mark payment verified, activate/extend subscription and write the monthly credit grant exactly once.
7. Notify user and show receipt.
A redirect or success query parameter alone must never activate access.

### Credit top-up
Use the same verified checkout process. Grant purchased credits only once after server-side provider verification. Failed, pending, duplicate or mismatched transactions grant zero credits.

### Renewal and failed payment
- Card recurring: accept only verified provider renewal events and independently confirm transaction status.
- Mobile money without recurring support: send renewal reminder and require a new user-initiated payment.
- On failed renewal, use a short configurable grace period, then downgrade to Free; do not delete purchased credits.
- Cancellation stops future renewal; paid access remains until period end unless refund/chargeback policy requires otherwise.

### Generation debit
- Compute required credits on the server from an immutable pricing/weight version.
- In the same serializable transaction that creates a generation job, lock/check the wallet, debit credits and create a unique ledger entry.
- If a job fails before generation starts, refund credits idempotently. For failures after compute begins, apply a published retry/refund policy; never double-charge a retry.
- Reused idempotency keys must not debit twice.
- Verified owner generation bypasses personal credits but remains subject to global safety, capacity and infrastructure spend controls.
- Never accept client-supplied owner flags, credits, plan, price, cost or generation weight.

## 6. Security, reliability and compliance
- Verify webhook signatures and provider transaction status server-to-server.
- Use HTTPS and store secrets only in Render/provider secret settings, never source control or client bundles.
- Enforce webhook replay protection, idempotency, amount/currency/order matching, rate limits and audit logs.
- Store only provider tokens/references; never store raw card details.
- Apply least-privilege admin permissions and audit manual grants, refunds, plan changes and price edits.
- Publish renewal, cancellation, refund, credit expiry, tax and support terms.
- Confirm business registration, tax/VAT, consumer protection, data protection and provider requirements before live collection.
- Maintain separate kill switches for new checkouts, subscription activation and generation.
- Reconcile provider settlements against internal payments and GPU costs daily.

## 7. Owner billing console
- Plans and versioned prices.
- Credit weights by model, resolution, duration and quality.
- Payment transactions, pending/failed/refunded status and webhook retry queue.
- Active subscriptions, renewal dates, cancellation and grace periods.
- User balances and immutable credit ledger.
- Revenue by currency/provider, fees, refunds, taxes, GPU/storage spend and gross margin.
- Global daily/monthly spend caps, queue capacity, alerts and emergency pause.
- Manual adjustments require reason, actor, audit record and idempotency.

## 8. Implementation phases and acceptance gates
1. Cost study: do not provision paid GPU yet. Benchmark representative image/video jobs when an approved GPU budget exists. Calculate actual cost per job and contribution margin for every tier.
2. Pricing catalogue and wallet: add schema/migrations, server-side plan catalogue, credit ledger, wallet API and owner-safe entitlement checks. Test concurrency, duplicate requests, refunds and owner bypass.
3. Billing foundation: provider adapter interface, pending orders, signed webhooks, provider status verification, idempotency and reconciliation.
4. Sandbox integration: test successful, failed, pending, duplicate, expired, mismatched amount/currency, webhook replay, refund and subscription cancellation.
5. Billing UI: plans, checkout, top-ups, current plan, credit balance, invoices, renewal/cancel controls and clear terms.
6. Admin console: plans, credit weights, transactions, ledger, revenue, costs and audit.
7. Staged launch: enable paid checkout only after provider onboarding and legal checks; enable generation only after GPU, storage, moderation, spend guard and billing tests pass.
8. Post-launch: daily provider/GPU reconciliation, alerting, chargeback/refund monitoring and monthly margin review.

## 9. Existing repository fit and gaps
The current NEXUS-1 branch has AI generation jobs, provisional USD-micros estimated spend reservations, global spend protection and an exact-ID owner helper. The wallet and credit ledger now support monthly Free-credit grants, atomic generation debits (subscription credits first, then purchased credits), owner credit bypass, and idempotent refunds when a queued job is cancelled/expires or a worker reports failure. These paths are committed but still require database-backed concurrency and failure-injection tests before production use. Provider checkout, signed webhooks, verified payment activation, automatic renewals/top-ups, provider-cost reconciliation and the admin billing console remain unimplemented. Video generation is still hard-disabled.

No production database migration, payment provider account, live credentials, GPU worker, paid checkout or deployment is included in this design document.