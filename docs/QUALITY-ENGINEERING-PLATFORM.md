# NEXUS Quality, Testing, Graphics & Architecture Platform

This repository is the integration control plane for NEXUS engineering quality. The catalogue below deliberately distinguishes **enabled in GitHub Actions**, **ready to connect**, and **requires a separate account/secret**. Listing a provider does not mean its external account has been authorized.

## Current repository profile

- Next.js 16, React 19, TypeScript, Prisma 6 and PostgreSQL/Supabase.
- Existing scripts: Prisma validation/client generation, TypeScript check (`npm run lint`) and production build.
- Existing quality workflows are retained. This platform workflow adds security and supply-chain checks without replacing application features.
- There is not yet a verified Playwright/Cypress test suite or a Storybook component library in the inspected package configuration. Those need to be introduced against real application flows before visual/E2E checks can be claimed as passing.

## 1. GitHub-native checks enabled by this workflow

| Provider / tool | Responsibility | State |
|---|---|---|
| GitHub Actions | CI orchestration | Enabled |
| CodeQL | Static application security testing | Enabled |
| GitHub Dependency Review | PR dependency risk gate | Enabled |
| Trivy | Filesystem and dependency vulnerability scan | Enabled |
| OpenSSF Scorecard | Open-source supply-chain posture | Enabled |
| npm audit | Production dependency audit | Enabled |
| Prisma CLI | Schema validation and client generation | Enabled |
| TypeScript compiler | Static type validation | Enabled |
| Next.js compiler | Production build validation | Enabled |

## 2. QA and automated testing catalogue

| # | Service / tool | Intended use | Connection |
|---:|---|---|---|
| 1 | Playwright | Browser end-to-end journeys | Add test suite |
| 2 | Cypress | Browser E2E alternative | Optional |
| 3 | Vitest | Unit and component tests | Add test suite |
| 4 | Jest | Unit/integration tests | Optional alternative |
| 5 | Testing Library | React component behavior | Add with component tests |
| 6 | Supertest | HTTP/API integration tests | Add with API tests |
| 7 | Pact | Consumer/provider contract tests | Optional |
| 8 | Postman | API collections and smoke tests | Optional workspace |
| 9 | Newman | Run Postman collections in CI | Optional |
| 10 | k6 | Load and performance testing | Optional |
| 11 | Artillery | Load and API performance | Optional |
| 12 | Locust | Load testing | Optional |
| 13 | Lighthouse CI | Web performance budgets | Needs deployed URL/config |
| 14 | axe-core | Accessibility automation | Add to UI tests |
| 15 | Pa11y | Accessibility audits | Optional |
| 16 | OWASP ZAP | Dynamic application security testing | Needs test deployment |
| 17 | Schemathesis | OpenAPI/property-based API testing | Needs OpenAPI spec |
| 18 | Faker | Deterministic test data generation | Add as test dependency |

## 3. Security and dependency assurance

| # | Service / tool | Intended use | Connection |
|---:|---|---|---|
| 19 | Semgrep | SAST and custom rules | Optional CI action |
| 20 | Snyk | Dependency/code/container scanning | Needs token |
| 21 | SonarQube Cloud | Maintainability, bugs and coverage | Needs organization token |
| 22 | SonarQube Server | Self-hosted code quality | Optional |
| 23 | Dependabot | Automated dependency update PRs | GitHub config required |
| 24 | Renovate | Dependency update automation | Optional bot installation |
| 25 | Socket | Supply-chain/package behavior analysis | Needs token for advanced features |
| 26 | OSV Scanner | Known vulnerability scanning | CI-ready |
| 27 | Grype | Container/filesystem vulnerability scanning | Optional CI action |
| 28 | Checkov | IaC security scanning | Add when IaC exists |
| 29 | Gitleaks | Secret leak detection | CI-ready |
| 30 | TruffleHog | Secret discovery/verification | Optional CI action |
| 31 | Hadolint | Dockerfile linting | When Dockerfiles exist |
| 32 | OpenSSF Scorecard | Repository supply-chain checks | Enabled |

## 4. Graphics, UI/UX and visual regression

| # | Service / tool | Intended use | Connection |
|---:|---|---|---|
| 33 | Figma | UI/UX design source of truth | Needs Figma file/team authorization |
| 34 | Storybook | Isolated component workshop | Add to project |
| 35 | Chromatic | Storybook visual review | Needs project token |
| 36 | Percy | Screenshot visual regression | Needs project token |
| 37 | Argos | Visual regression snapshots | Optional CI integration |
| 38 | BackstopJS | Screenshot comparison | Optional |
| 39 | Loki | Storybook visual tests | Requires Storybook |
| 40 | Applitools | AI-assisted visual validation | Needs account/API key |
| 41 | BrowserStack | Real browser/device coverage | Needs account credentials |
| 42 | Sauce Labs | Cross-browser/device testing | Needs account credentials |
| 43 | LambdaTest | Browser/device cloud testing | Needs account credentials |
| 44 | Responsively App | Responsive viewport inspection | Developer workstation tool |
| 45 | SVGO | SVG optimization | Add to asset pipeline |
| 46 | Sharp | Image processing/optimization | Existing stack-compatible option |
| 47 | Squoosh | Image compression workflow | Developer tool |
| 48 | WebPageTest | Real-world page performance | Optional API key |

## 5. Architecture, code health and design governance

| # | Service / tool | Intended use | Connection |
|---:|---|---|---|
| 49 | Madge | Dependency graph and circular imports | CI-ready |
| 50 | dependency-cruiser | Enforce module boundaries | Add architecture rules |
| 51 | Nx | Monorepo/task graph (if needed) | Not required today |
| 52 | Structurizr | C4 architecture as code | Optional |
| 53 | Mermaid | Architecture diagrams in Markdown | GitHub-native |
| 54 | PlantUML | UML/component/sequence diagrams | Optional |
| 55 | Prisma Studio | Database model inspection | Developer tool |
| 56 | Prisma Optimize | Query performance insights | Needs service access |
| 57 | pgMustard | PostgreSQL query plan analysis | Optional |
| 58 | Atlas | Database schema/migration governance | Optional |
| 59 | OpenAPI | API contract documentation | Add specification |
| 60 | Stoplight | API design and governance | Optional workspace |
| 61 | Redocly | OpenAPI linting/documentation | Optional CI |
| 62 | Spectral | API specification linting | CI-ready when spec exists |

## 6. Observability, reliability and release confidence

| # | Service / tool | Intended use | Connection |
|---:|---|---|---|
| 63 | Sentry | Frontend/server error tracking | Needs DSN |
| 64 | OpenTelemetry | Vendor-neutral traces/metrics | Instrumentation required |
| 65 | Grafana | Metrics and dashboards | Needs data source |
| 66 | Prometheus | Metrics collection | Needs deployment |
| 67 | Better Stack | Logs, uptime and alerts | Needs source token |
| 68 | Datadog | APM/logs/metrics | Needs API key |
| 69 | New Relic | APM and browser monitoring | Needs license key |
| 70 | PostHog | Product analytics and feature flags | Needs project key |
| 71 | LogRocket | Session replay and frontend diagnostics | Needs app ID |
| 72 | Checkly | Synthetic browser/API monitoring | Needs account |
| 73 | UptimeRobot | Uptime checks | Needs monitor/API setup |
| 74 | PagerDuty | Incident escalation | Needs service integration key |
| 75 | LaunchDarkly | Controlled feature releases | Needs SDK key |
| 76 | Unleash | Feature flag management | Needs instance |
| 77 | Render | Current deployment platform | Needs deploy hook/API for release automation |
| 78 | Cloudflare | DNS, edge security and performance | Needs account/API token if used |

## Integration rules

1. Never put API keys, database URLs, OAuth refresh tokens or signing secrets in source files.
2. Use GitHub Actions secrets/environments for external credentials and least-privilege permissions.
3. Keep pull-request checks deterministic and avoid requiring production credentials for ordinary builds.
4. Treat each external service as **not connected** until its credential/authorization is configured and a successful test run is visible.
5. Do not add all providers as runtime dependencies. Most QA tools belong in CI or engineering workspaces, not in the NEXUS production bundle.
6. Add E2E, visual and load tests only after defining real user journeys and a safe test environment.
7. Keep existing NEXUS features and database schema unchanged during this QA-platform rollout.

## Next implementation sequence

1. Add unit-test and API-test foundations with coverage reporting.
2. Add Playwright smoke tests for sign-in, profile onboarding, feed, messaging, timetable and daily budget.
3. Add accessibility and visual regression baselines for key screens.
4. Add architecture boundaries and dependency graph checks.
5. Connect optional SaaS providers only after their owners authorize accounts and provide secrets.
6. Add post-deploy smoke checks against the staging URL before production promotion.

## Status

This document is an integration catalogue and implementation plan, not a claim that all 78 external providers are already linked. The GitHub workflow in this branch is the first active integration layer. Review the pull request and workflow results before merging.
