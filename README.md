<!-- PREMIUM DEVELOPER INTRO -->
<div align="center">

# SAMWEL JASTIN MDULI

### Software Engineer · Founder · Lead System Architect

**Engineering Digital Solutions. Building the Future.**

[![GitHub](https://img.shields.io/badge/GitHub-NexusEngineer--sam-111827?style=for-the-badge&logo=github)](https://github.com/NexusEngineer-sam)
[![Repository](https://img.shields.io/badge/Project-smartAPP-2563EB?style=for-the-badge&logo=github)](https://github.com/NexusEngineer-sam/smartAPP)

</div>

---

<!-- PREMIUM VISUAL FEATURES -->
<div align="center">

<img src="https://readme-typing-svg.demolab.com?font=JetBrains+Mono&weight=700&size=22&pause=900&color=38BDF8&center=true&vCenter=true&width=720&lines=SOFTWARE+ENGINEER;FULL-STACK+DEVELOPER;SYSTEM+ARCHITECTURE;BUILDING+NEXUS+GLOBAL" alt="Animated engineering headline" />

<img src="https://komarev.com/ghpvc/?username=NexusEngineer-sam&label=PROFILE+VIEWS&color=2563eb&style=for-the-badge" alt="Profile views" />

</div>

## Engineering Command Center

<div align="center">

<a href="https://github.com/NexusEngineer-sam">
  <img height="165" src="https://github-readme-stats.vercel.app/api?username=NexusEngineer-sam&show_icons=true&theme=tokyonight&hide_border=true&rank_icon=github" alt="GitHub statistics" />
</a>
<a href="https://github.com/NexusEngineer-sam">
  <img height="165" src="https://github-readme-stats.vercel.app/api/top-langs/?username=NexusEngineer-sam&layout=compact&theme=tokyonight&hide_border=true" alt="Most used languages" />
</a>

<img width="70%" src="https://streak-stats.demolab.com?user=NexusEngineer-sam&theme=tokyonight&hide_border=true" alt="GitHub contribution streak" />

<a href="https://github.com/ryo-ma/github-profile-trophy">
  <img width="90%" src="https://github-profile-trophy.vercel.app/?username=NexusEngineer-sam&theme=tokyonight&no-frame=true&no-bg=true&row=1&column=6" alt="GitHub profile trophies" />
</a>

<img width="95%" src="https://github-readme-activity-graph.vercel.app/graph?username=NexusEngineer-sam&theme=tokyo-night&hide_border=true&area=true" alt="Contribution activity graph" />

</div>

## What I Engineer

| Area | Engineering focus |
|---|---|
| Full-stack products | Responsive web applications and secure application workflows |
| System architecture | Modular design, maintainability, and reliable integrations |
| Data engineering | Relational database design, ORM workflows, and data integrity |
| Application security | Authentication, session protection, authorization, and validation |
| Campus technology | Digital student services, schedules, announcements, and campus identity |

> Live statistics and contribution visuals are provided by external GitHub README services. Their availability and refresh timing depend on those providers.

## About the Engineer

I build software products and digital systems with a focus on practical problem-solving, reliable architecture, secure development, and thoughtful user experiences. My work spans full-stack application development, database-backed systems, campus technology, and digital product engineering.

- **Focus:** Software engineering, full-stack development, system architecture, database design, and application security.
- **Currently building:** NEXUS — a campus platform designed to simplify university life.
- **Engineering approach:** Preserve working functionality, improve in measured steps, validate changes, and prioritize security and maintainability.

## Technology Stack

The following technologies are used in this repository:

<p align="center">
  <img src="https://skillicons.dev/icons?i=nextjs,react,ts,postgres,prisma,supabase,nodejs,git,github" alt="Technologies used in smartAPP" />
</p>

- **Application:** Next.js App Router, React, TypeScript
- **Data:** PostgreSQL, Supabase, Prisma ORM
- **Security foundation:** bcrypt password hashing, hashed database-backed sessions, HttpOnly cookies, Zod request validation
- **Engineering workflow:** Git, GitHub Actions

## Featured Project — NEXUS / SAMWEL CAMPUS OS

A modular university platform initially focused on UDOM, with a foundation intended to support multiple institutions.

**Repository:** [NexusEngineer-sam/smartAPP](https://github.com/NexusEngineer-sam/smartAPP)

**Current documented foundation includes:**
- Student registration, sign-in, and secure logout
- Student expense tracking
- Campus announcement feed
- Administrative account and role management
- Timetable scheduling and student timetable views
- Reminder jobs that queue in-app notifications
- Digital campus identity with short-lived, single-use QR passes
- Automated GitHub Actions quality checks

> The project is under active development. Features and deployment readiness should be verified against the current code and environment before being treated as production-ready.

## GitHub

<div align="center">

[![GitHub profile](https://img.shields.io/badge/View_my_GitHub_profile- NEXUSENGINEER--SAM-0A66C2?style=for-the-badge&logo=github)](https://github.com/NexusEngineer-sam)

</div>

---

# SAMWEL CAMPUS OS

**Enterprise-grade Smart University Operating System**  
Founder: **Samwel Jastin Mduli**  
Vision: *Engineering Digital Solutions. Building the Future of Campus Life.*

SAMWEL CAMPUS OS is a modular university platform being developed for UDOM first, with a path to support multiple institutions.

## Technology

- Next.js 16 App Router, React 19 and TypeScript
- Supabase-hosted PostgreSQL with Prisma ORM 6
- Database-backed sessions, HttpOnly cookies and hashed session tokens
- Zod request validation and bcrypt password hashing
- Custom responsive design system and PWA foundation

## Supabase setup (first database connection)

1. Create a project at [Supabase](https://supabase.com/dashboard). Choose a strong database password and save it in a password manager.
2. Wait until the database is ready. Open the project and select **Connect**.
3. Choose **Session pooler** and copy its URI (port **5432**). Do not type the host manually: copy the exact host and username shown by Supabase.
4. In your local project, copy `.env.example` to `.env`. Put the Session pooler URI into `DATABASE_URL`.
5. For `DIRECT_URL`, use the Session pooler URI (port 5432) as well. This is compatible with IPv4-only environments. If your deployment supports IPv6, you can instead use the direct database URI copied from Supabase.
6. Replace the placeholders in both connection strings with the real project reference, host, username and database password. If the password contains reserved URL characters (such as `@`, `#`, `?`, `/` or spaces), URL-encode those characters.
7. Set a unique `CRON_SECRET`, plus `ADMIN_NAME`, `ADMIN_EMAIL` and a strong `ADMIN_PASSWORD` (at least 12 characters).
8. Run the commands below from the repository root.

```bash
npm install
npm run db:generate
npm run db:push
npm run db:seed
npm run lint
npm run dev
```

Open `http://localhost:3000`. Sign in using the administrator email and password you configured. Public registration creates student accounts only. Never put real credentials in GitHub, screenshots, chat messages or source code. Keep `.env` local; it is ignored by Git.

### Connection mode for deployment

- A persistent Node.js server or IPv4-only network: use Supabase **Session pooler** (port 5432) for the runtime connection.
- A serverless deployment: use Supabase **Transaction pooler** (port 6543) for `DATABASE_URL` and append `?pgbouncer=true`; keep `DIRECT_URL` on Session pooler (port 5432) or a supported direct connection for Prisma CLI operations.
- The Prisma schema uses `directUrl` so CLI schema operations can use `DIRECT_URL`, while Prisma Client uses `DATABASE_URL`.

After the first schema push, use reviewed Prisma migrations for ongoing production schema changes. Do not use `db push` as a substitute for a controlled production migration process.

## Current foundation

- Student registration, sign-in and secure logout
- Student expense tracking
- Published campus announcement feed
- Admin account directory, role management and account activation/suspension
- Admin announcement creation, publishing, unpublishing and deletion
- Admin timetable scheduling with explicit student assignment and cancellation
- Admin audit trail
- Authenticated student timetable view
- Protected timetable reminder job that queues in-app notifications
- Automated GitHub Actions quality checks

## Environment variables

See `.env.example` for the required names. The real `.env` file must never be committed. Configure the same values in your deployment host's secret manager.

## Notifications

The reminder job is available at `POST /api/jobs/reminders` and requires `Authorization: Bearer <CRON_SECRET>`. Configure a scheduler to call it regularly. It currently queues in-app notifications only. SMS delivery requires a separate SMS provider, credentials and delivery worker; phone alarms require device notification integration and permissions.

## Security and operational readiness

- Passwords are stored as bcrypt hashes.
- Session tokens are random, hashed in the database and sent in HttpOnly cookies.
- Public sign-up cannot create privileged roles.
- Admin APIs enforce server-side role checks.
- User data is scoped to the authenticated account.
- Keep credentials private, enable backups, review access policies and monitor database health before using real student records.

**Status:** Active development. Database credentials must be configured and a successful build/runtime test completed before deployment.


## Secure digital campus identity

The student dashboard now includes a digital campus ID with a short-lived, one-time QR pass.

- Authenticated students can issue a QR pass that expires after 90 seconds.
- QR tokens are random, stored only as SHA-256 hashes, and invalidated when a newer pass is issued.
- A successful verification consumes the token atomically, so the same QR cannot be reused.
- The public verification screen reveals only the account name and role; it does not expose email, account IDs, or other student records.
- The QR feature requires the database schema update before use.

### Apply the identity database migration

For an existing deployment, apply the SQL in `prisma/migrations/20261127000000_digital_identity/migration.sql` to the connected PostgreSQL database once (for Supabase, use **SQL Editor**). Alternatively, from a trusted project terminal with the correct `DATABASE_URL` and `DIRECT_URL`, run:

```bash
npm install
npx prisma migrate deploy
npx prisma generate
```

Do not paste database passwords or connection strings into GitHub files, screenshots, or chat messages.
