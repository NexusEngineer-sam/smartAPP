# CRYSTAL COLD WATER COMPANY

Digital ecosystem for a water manufacturing and distribution company based in Moshono, Arusha, Tanzania.

## Applications
- `apps/customer`: customer-facing ordering experience.
- `apps/admin`: internal operations dashboard.
- `packages/shared`: shared types and validation contracts.
- `database`: PostgreSQL schema and migrations.

## Product catalogue
Initial configurable pack sizes: 500ml, 1L, 1.5L, 5L, 10L and 20L. Prices, availability, packaging quantities and delivery coverage must be confirmed by the company before publishing.

## Payment methods
The platform is designed to record mobile money (M-Pesa, Mixx by Yas, Airtel Money, HaloPesa), bank transfer, cash on delivery and cash on pickup. Online payment integrations remain disabled until the company provides approved merchant accounts and provider credentials. Never mark a payment paid based only on a browser redirect or customer claim.

## Development status
Foundation phase. This repository contains the initial customer/admin interface foundations and architecture. Authentication, live database operations, payment-provider integrations, push notifications and production deployment must be implemented and tested before the system is described as production-ready.

## Local development
Each app is independently structured. See each app's package.json and setup notes. Keep secrets in server-side environment variables only.
