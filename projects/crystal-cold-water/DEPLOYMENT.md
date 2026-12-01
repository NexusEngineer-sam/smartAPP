# Deployment
Deploy independent Next.js services from this repository:
- Customer: root directory projects/crystal-cold-water/apps/customer
- Admin: root directory projects/crystal-cold-water/apps/admin
- API: root directory projects/crystal-cold-water/apps/api

API requires DATABASE_URL pointing to a provisioned PostgreSQL database. From the API directory run npm install, npx prisma generate, npx prisma db push, npm run build. Back up production data before schema changes.

Before launch, configure HTTPS, API base URL, domain allowlist/CSRF protection, rate limits, email verification and account recovery. Seed products and admin users through a controlled secure process; never expose public admin registration.

Mobile-money integrations require official merchant accounts, server-side secrets, signed webhook verification, idempotency and reconciliation. Until configured, payment options are order preferences and not proof of payment.

Push/SMS/email providers require company-approved credentials. Android APK packaging should follow acceptance testing using a signed Android wrapper. No APK or deployment is claimed until a build artifact is generated and verified.
Never commit .env or real credentials.