/**
 * Server-only OpenAI-compatible provider configuration for SAM BOT.
 * Existing GROQ_* variables remain supported for backwards compatibility.
 */
export type AIProviderConfig = {
  apiKey: string;
  model: string;
  chatCompletionsUrl: string;
};

export function getAIProviderConfig(): AIProviderConfig | null {
  const apiKey = process.env.AI_PROVIDER_API_KEY || process.env.GROQ_API_KEY;
  if (!apiKey) return null;

  const configuredBase = process.env.AI_PROVIDER_BASE_URL || "https://api.groq.com/openai/v1";
  let base: URL;
  try {
    base = new URL(configuredBase);
  } catch {
    throw new Error("AI_PROVIDER_BASE_URL must be a valid absolute URL.");
  }

  const isLocalHttp = base.protocol === "http:" && ["localhost", "127.0.0.1"].includes(base.hostname);
  if (base.protocol !== "https:" && !isLocalHttp) {
    throw new Error("AI_PROVIDER_BASE_URL must use HTTPS outside local development.");
  }

  const normalized = base.toString().replace(/\/+$/, "");
  return {
    apiKey,
    model: process.env.AI_MODEL || process.env.GROQ_MODEL || "openai/gpt-oss-20b",
    chatCompletionsUrl: `${normalized}/chat/completions`,
  };
}
