# NEXUS Autonomous Software Factory

## Mission

Build a reusable, multi-project engineering platform that can plan, implement, test, review, and deploy websites, SaaS products, APIs, and mobile applications. The factory is an engineering system with auditable jobs, not an unbounded agent with unrestricted production credentials.

## Existing product baseline

The connected repository is `NexusEngineer-sam/smartAPP` (default branch: `main`). Its README identifies the product as SAMWEL CAMPUS OS and documents Next.js 16 App Router, React 19, TypeScript, Prisma 6, and PostgreSQL hosted on Supabase. It already has authentication, student and admin features, a PWA foundation, notification queueing, and GitHub Actions quality checks. Keep this product's existing identity and data model intact; the factory should be a separate control plane and must not rewrite the campus app as part of its bootstrap.

## Target architecture

1. **Control plane**
   - Project registry: project name, repository, default branch, environments, owners, risk tier, allowed deployment targets.
   - Job queue: immutable job ID, request, plan, status, attempt count, timestamps, logs, artifact references.
   - Policy engine: permissions, budget ceilings, protected paths, deployment gates, secret scopes.
   - Owner dashboard: project health, queued/running jobs, pull requests, test results, deploy status, cost and incident summaries.

2. **Agent orchestration**
   - Planner converts an approved objective into small, verifiable tasks and acceptance criteria.
   - Implementer works in an isolated branch/worktree or ephemeral sandbox.
   - Test agent runs formatting, type checks, unit/integration/e2e tests, dependency and security scans.
   - Reviewer checks the diff against requirements, security rules, accessibility, performance and regression risks.
   - Release agent creates a pull request and deploys only after the configured policy checks pass.
   - Recovery agent diagnoses failed builds/deploys and proposes a fix; it must not repeatedly retry destructive operations.

3. **Execution layer**
   - GitHub is the source of truth for code, branches, pull requests and CI.
   - Ephemeral isolated workers execute untrusted build/test code; never run arbitrary repository scripts with broad account credentials.
   - Render can host the persistent control-plane API and queue worker where appropriate.
   - Cloudflare can provide edge routing, Workers, D1/R2 where compatible, but migration from the current Render/Supabase stack is a separate, staged project.
   - Supabase remains the current PostgreSQL system of record until a verified migration plan and data reconciliation exist.
   - PostHog is optional product analytics; it is not required for the factory's core execution.

4. **Observability**
   - Structured logs with job, project, commit, environment and deploy IDs.
   - Build/test/deploy status, error tracking, uptime checks and alerts.
   - Audit log for every write action and policy decision.
   - Daily digest reports completed work, blocked tasks, failures, pending approvals and cost usage.

## Autonomous job lifecycle

`REQUESTED -> PLANNED -> POLICY_CHECKED -> IMPLEMENTING -> TESTING -> REVIEWING -> PR_READY -> DEPLOYING -> VERIFIED`

Terminal or recovery states: `BLOCKED`, `FAILED`, `ROLLED_BACK`, `CANCELLED`.

Every job must have:
- A bounded objective and explicit acceptance criteria.
- A time/token/compute budget and maximum retry count.
- An isolated working branch and reproducible commit.
- Test evidence and a human-readable change summary.
- A rollback or recovery path for deployable changes.

## Full-autonomy policy

The owner has selected full autonomy for routine engineering. Apply that within these guardrails:

- The agent may plan, edit, test, open/merge changes and deploy to approved environments when all checks pass and the project policy explicitly permits it.
- Production deploys are automatic only for allowlisted services and non-destructive changes after successful CI, review, backup/rollback checks and health verification.
- Never expose, print, commit or copy secrets into logs, prompts, source files or artifacts.
- Never delete databases, buckets, user records, backups, production services or domains automatically.
- Never run destructive schema migrations, bulk user-data changes, billing upgrades, paid resource creation, DNS cutovers, or external communications without a separate explicit approval.
- Use least-privilege, short-lived credentials scoped per project/environment.
- Keep production data isolated from test environments; tests use synthetic or scrubbed data.
- Stop and notify the owner on security findings, data-loss risk, unexpected cost, failed rollback, or ambiguous requirements.

## Phased implementation

### Phase 0 — Inventory and safety baseline
- Confirm repository, branch protections, CI workflows, Render services, Supabase project linkage and backup status.
- Record the current production architecture and environment variable *names only*; never export secret values.
- Establish staging and smoke-test strategy.

### Phase 1 — Factory foundation
- Add project/job/policy data models and audit events.
- Add a job API and queue worker with idempotency, leases, retry limits and cancellation.
- Add GitHub App or narrowly scoped GitHub token integration.
- Add isolated execution environments and artifact retention.
- Add owner dashboard and daily digest.

### Phase 2 — Agent workflow
- Implement planner, coder, test, reviewer and release stages behind explicit policy checks.
- Require tests and review evidence before merge.
- Store prompts, plans, diffs, test reports and deployment IDs for traceability.

### Phase 3 — Deployment adapters
- Start with the current Render deployment and existing Supabase database.
- Add Cloudflare as a separate target with a staging-only proof of compatibility.
- Migrate traffic/data only after schema compatibility, backup verification, data reconciliation, rollback rehearsal and owner approval.

### Phase 4 — Multi-project factory
- Add reusable templates for web apps, APIs, SaaS and mobile projects.
- Add per-project quotas, secrets, environments, deployment policies and reporting.
- Add Android/iOS build pipelines as separate runners; app-store publishing still requires platform signing credentials and store account approvals.

## Initial acceptance criteria

- A job can be created, planned, executed in isolation, tested and reported with traceable logs.
- Failed tests block merge and deployment.
- A successful job produces a pull request with a concise summary and evidence.
- No secret is written to Git or logs.
- No destructive production action can run without an approval event.
- The daily report distinguishes completed code changes from monitoring-only checks; it never claims work was deployed unless health verification confirms it.

## Current blockers / prerequisites

- Confirm which repository should own the factory control plane. This document is currently staged in the existing campus application repository for review only.
- Supabase and PostHog connectors have been offered but are not yet confirmed connected.
- Cloudflare account permissions for Workers, Pages, D1 and R2 need to be verified before provisioning.
- A persistent isolated execution environment and an authorized model/runtime credential are required for unattended coding. A ChatGPT daily reminder alone cannot run repository code or guarantee background deployments.
- Define a daily report time and notification destination before enabling scheduled reporting.
