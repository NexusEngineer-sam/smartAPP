# NEXUS-1 ChatGPT-Class Product UX Specification

## Product direction

NEXUS-1 should feel like a polished, general-purpose AI assistant comparable in interaction quality and completeness to leading conversational AI products. Recreate familiar interaction patterns, not another company's branding, proprietary assets, or exact visual identity. Keep NEXUS naming, visual identity, and product differentiation.

## Primary experience

- Responsive web and Android-first mobile layout.
- Collapsible conversation sidebar on desktop; drawer navigation on mobile.
- New Chat action, searchable conversation history, rename, archive, delete, pin, and share.
- Conversation groups by recency, with persistent history and clear empty/loading/error states.
- Central conversation canvas with readable message width, strong typography, generous whitespace, and subtle separators rather than excessive cards.
- Composer anchored to the bottom, multiline, keyboard-aware, with send/stop controls, attachment menu, model selector, and generation-mode selector.
- Prompt suggestions on a genuinely empty conversation; no fake/sample conversations in production.
- Light, dark, and system themes; accessible contrast and reduced-motion support.

## Conversation behavior

- Stream assistant output token-by-token or in small chunks.
- Optimistic user-message rendering and immediate send feedback.
- Stop generation, retry, regenerate, edit-and-resubmit, and branch from a previous message.
- Copy message, copy code, share conversation, and provide feedback.
- Render Markdown, headings, tables, links, math, and syntax-highlighted code safely.
- Support long responses, scroll-to-latest, and preserve scroll position when loading history.
- Show model identity and generation state without misleading claims.
- Handle offline, timeout, rate-limit, moderation, and provider errors with actionable recovery.

## Multimodal workspace

- Image understanding from user-selected uploads.
- Image generation with prompt, aspect ratio, quality presets, progress, variations, and download/share.
- Video generation with prompt, supported duration/quality options, job progress, preview, and export.
- File upload and document Q&A with explicit file context and source references where available.
- Voice input and spoken responses only after a real speech pipeline is connected; show permission and recording states.
- Do not render controls for capabilities that are not connected to working backends.

## Model and tool controls

- Model picker reflects only models actually deployed and available to the current account.
- Separate chat, image, and video modes with clear capability descriptions.
- Tool invocation states (search, file analysis, image/video generation) are visible and understandable.
- User controls for memory/context only if implemented with explicit consent and deletion controls.
- Settings for personalization, language, theme, privacy, data export, and account security.

## Visual design system

- NEXUS identity: clean white/light canvas, deep ink typography, restrained blue accent, neutral surfaces, and a deliberate dark theme.
- Avoid a cluttered dashboard feel: no permanent oversized hero banners, dense grids, or unnecessary nested cards in the chat workspace.
- Use consistent 8-point spacing scale, responsive typography, accessible focus states, 44px minimum touch targets, and clear hover/pressed/disabled states.
- Motion should be subtle: drawer transitions, message appearance, streaming cursor, composer expansion, and progress feedback. Respect reduced-motion preferences.
- Desktop layout: compact sidebar around 260–290px, flexible conversation area, centered readable message column, bottom composer.
- Mobile layout: full-width conversation, top navigation, slide-in history drawer, safe-area-aware composer, and no horizontal overflow.

## Core screens

1. First-run welcome and sign-in.
2. New conversation / empty state.
3. Active conversation with streamed response.
4. Conversation history and search.
5. Image generation workspace.
6. Video generation workspace.
7. File upload and document analysis.
8. Settings and privacy controls.
9. Usage and generation history.
10. Error, offline, loading, and unavailable-model states.

## Data and backend requirements

- Persist conversations, ordered messages, model identifier/version, timestamps, status, attachments, and generation metadata.
- Enforce ownership on every conversation, message, attachment, and generation-job API.
- Use server-side model routing; never expose API keys in browser code.
- Stream responses over SSE or an equivalent reliable transport, with cancellation and reconnect behavior.
- Use asynchronous jobs and queues for image/video generation; do not keep a web request open during long inference.
- Store media in object storage and metadata in PostgreSQL/Supabase; use signed URLs.
- Add rate limits, abuse prevention, audit logs, retention policy, and cost/usage controls.
- Migrate incrementally and preserve all existing Campus OS modules, auth, messenger, schedules, finance, and social features.

## Delivery plan

### A. Audit and foundation
Inspect current app routes, layouts, auth, DB schema, existing AI integration, and Android packaging. Identify what can be reused and what is missing. No broad rewrite.

### B. Chat MVP
Build the responsive chat shell, sidebar/history, composer, message renderer, streaming, cancellation, retry, edit, and persistence. Test on desktop and Android.

### C. Multimodal
Connect file analysis, image generation, and video generation only to verified working backend endpoints. Add real progress and job history.

### D. Product polish
Add settings, accessibility, localization, responsive refinements, keyboard shortcuts, performance optimizations, and telemetry that avoids sensitive prompt logging.

### E. Release verification
Run type checks, production build, API authorization tests, two-account isolation tests, mobile viewport tests, Android install/update tests, and production smoke tests. Deploy only after checks pass.

## Acceptance criteria

- A user can create, search, reopen, rename, archive, delete, and share conversations.
- Messages stream, can be stopped, and survive refresh/reopen.
- Conversation and attachment ownership is enforced server-side.
- Chat layout works from small Android screens through desktop widths.
- Image/video controls are shown only when the real inference backend is ready.
- Existing NEXUS Campus OS features continue to work without regression.
- No sample data, fake generation progress, fabricated model capabilities, or hard-coded secrets in production.

## Implementation status

This document defines the target experience and acceptance criteria. It is not evidence that the UI, chat backend, or multimodal generation has been implemented or deployed. Begin with a code-level audit before modifying the production chat experience.
