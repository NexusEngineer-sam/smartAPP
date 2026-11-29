# NEXUS Multi-Agent Engine

## First implementation scope

This change adds a signed-in NEXUS Engine console and a proposal-only AI council endpoint to SAMWEL CAMPUS OS.

- Google Gemini is the first-party research/architecture agent.
- Groq is an optional second independent reviewer, reusing the existing `GROQ_API_KEY` integration.
- The server orchestrates configured providers concurrently and returns each result separately.
- A provider failure does not discard a successful response from another provider.
- The console never executes generated code or changes application data.
- GitHub writes, branch creation, pull requests, merges and deployments are deliberately not performed by this endpoint.

## Free-tier configuration

Configure these secrets in the Render service environment, never in browser code or Git:

| Variable | Required | Default |
| --- | --- | --- |
| `GEMINI_API_KEY` | Yes for Gemini | — |
| `GEMINI_MODEL` | No | `gemini-2.5-flash` |
| `GROQ_API_KEY` | Optional | — |
| `GROQ_MODEL` | No | `openai/gpt-oss-20b` |

Create a Gemini key in [Google AI Studio](https://aistudio.google.com/api-keys). Gemini's free tier is limited by model and rate limits; check Google's current [Gemini API pricing and limits](https://ai.google.dev/gemini-api/docs/pricing). Groq free access also depends on its account and current rate limits. This code does not enable paid billing or automatically upgrade any provider.

The existing SAM AI endpoints continue to use their current provider configuration; this feature does not replace them.

## Security controls

- All provider calls execute server-side.
- Requires an authenticated campus session.
- Validates request body and caps prompt length at 6,000 characters.
- Applies a basic per-process limit of five requests per user per minute. This is a burst guard, not a distributed quota system.
- Uses 30-second upstream timeouts and does not log prompt or response contents.
- Provider outputs are untrusted suggestions. They are not executable instructions.
- No GitHub token, repository write access, deployment credential, shell or code-execution tool is exposed to the model.

## Review-first GitHub workflow (next phase)

The intended workflow is: generate a task plan -> create a dedicated feature branch -> generate a patch -> run quality checks -> open a Pull Request -> user reviews -> user explicitly approves merge. No automatic merge to `main` is permitted under the selected review policy.

## Route

- UI: `/nexus-engine`
- API: `POST /api/nexus-engine/council`
- Request: `{ "prompt": "Describe the project task..." }`
- Response: one result per configured provider, with status and model metadata.
