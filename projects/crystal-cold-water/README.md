# CRYSTAL COLD WATER COMPANY

Digital ecosystem for the water manufacturing and distribution company in Moshono, Arusha, Tanzania.

## Project layout
- `apps/customer`: responsive public customer storefront.
- `apps/admin`: internal operations dashboard shell.
- `apps/api`: shared Next.js API, authentication, product catalogue, orders, production, inventory and admin endpoints.
- `apps/api/prisma/schema.prisma`: PostgreSQL data model.
- `apps/api/prisma/seed.ts`: creates the six initial size variants and can provision the first administrator from server environment variables.

## Product variants
500ml, 1L, 1.5L, 5L, 10L and 20L. Products are seeded unpublished and without prices. A company administrator must configure verified prices, packaging and availability before publication.

## Implemented API foundation
- Health endpoint.
- Customer registration, login and logout using hashed passwords and secure HTTP-only sessions.
- Public published product listing.
- Authenticated customer order creation and order history.
- Admin order listing and status changes with audit events.
- Admin product creation.
- Production batch recording and inventory movements.
- PostgreSQL schema and seed script.

## Important limitations before production
The UI shells are not yet fully wired to every API endpoint. The customer enquiry form is a design placeholder. No live payment gateway, payment webhook, stock reservation/decrement workflow, delivery dispatch integration, email/SMS/WhatsApp provider, push notification, APK, or production hosting is configured. Admin account creation is restricted to controlled seed provisioning; never enable public admin registration.

Payment methods are recorded as requested payment methods only. A payment remains pending until reconciled by an authorized operator or verified provider callback. Do not publish unverified certifications, phone numbers, prices or claims.

## Local setup
For each app, run `npm install`. For API:
1. Copy `.env.example` to `.env` and set a private PostgreSQL `DATABASE_URL`.
2. Run `npx prisma generate`.
3. Run `npx prisma db push` only against a new/dev database or after taking a production backup.
4. Set `CRYSTAL_ADMIN_EMAIL` and a strong `CRYSTAL_ADMIN_PASSWORD` (12+ characters) in the environment, then run `npm run db:seed`.
5. Run `npm run build`.

Do not commit real credentials or run production migrations without a verified backup and approval.


## Automated validation
A dedicated GitHub Actions workflow builds the customer, admin and API applications for pull requests affecting this project.


## Admin onboarding and company profile
- Open the Admin App. If no administrator exists, the first owner can create the initial SUPER_ADMIN account with name, email, phone, job title, profile photo and a strong password (12+ characters).
- The first-owner bootstrap endpoint closes automatically as soon as an admin account exists. It cannot be used to create additional privileged accounts.
- After login, the administrator can maintain the company name, tagline, description, logo, cover/plant photo, public email, phone, WhatsApp, address, opening hours, delivery areas and social links.
- Profile and company image fields currently accept small image uploads (stored as data URLs in PostgreSQL for this foundation build). For production, move image storage to Cloudinary or object storage before accepting large/high-volume uploads.
- Set `NEXT_PUBLIC_API_URL` in the Admin App to the deployed API origin. For production, configure credentialed CORS and deploy the apps on coordinated subdomains under one trusted company domain so secure session cookies work correctly.
- Public company profile endpoint: `GET /api/company`. Admin profile endpoint: `GET/PUT /api/admin/profile`.
