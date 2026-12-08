# Architecture

## System boundary
The public website and customer app expose only public catalogue and customer-owned order data. The admin app uses role-based access and server-side authorization.

## Applications
1. Customer app: catalogue, cart, order submission, order status, customer profile and support.
2. Admin app: operations overview, production batches, products, inventory, orders, payments, deliveries, customers, staff and reports.
3. Shared backend: authentication, API, business rules, audit trail and PostgreSQL persistence.

## Core data domains
- users and role assignments
- customer profiles and delivery addresses
- products and package variants
- production batches and quality checks
- inventory movements
- orders and order items
- payment records and reconciliation
- delivery assignments and delivery events
- expenses and suppliers
- audit events

## Security principles
- Deny access by default.
- Enforce roles and record ownership on the server.
- Hash passwords with a modern password-hashing algorithm through a trusted auth library.
- Never store card/mobile-money PINs or provider secrets.
- Verify payment callbacks server-to-server and make webhook handling idempotent.
- Record sensitive admin actions in an audit log.
- Back up the database before migrations and destructive operations.

## Payments
Payment methods are configurable. Cash and bank transfer can be recorded manually with evidence and reconciliation status. Mobile-money API integrations require official merchant credentials and provider callback verification. No live payment collection is enabled in this foundation.

## Deployment
Keep application runtime, database and object storage separable. Configure production environment variables only in the hosting provider. Do not commit .env files or credentials.
