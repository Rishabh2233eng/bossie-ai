export type ChatMessage = { role: "system" | "user" | "assistant"; content: string };
export type LLMResult = { text: string; model: string; promptTokens?: number; completionTokens?: number };
export interface LLMProvider {
  name: string;
  chat(messages: ChatMessage[], opts?: { temperature?: number; maxTokens?: number }): Promise<LLMResult>;
}

export class AiNotConfiguredError extends Error {}
export class AiRequestError extends Error {
  status?: number;
  retryAfterMs?: number;
}

export function aiConfigured() {
  return Boolean(process.env.LLM_BASE_URL && process.env.LLM_API_KEY && process.env.LLM_MODEL);
}

// Works with any OpenAI-compatible chat API. Swap providers by changing env variables,
// or add another class that implements LLMProvider.
export function getProvider(): LLMProvider {
  const baseUrl = process.env.LLM_BASE_URL;
  const apiKey = process.env.LLM_API_KEY;
  const model = process.env.LLM_MODEL;
  if (!baseUrl || !apiKey || !model) {
    throw new AiNotConfiguredError("AI is not configured yet. Set LLM_BASE_URL, LLM_API_KEY and LLM_MODEL in .env.local and restart the server.");
  }
  return {
    name: "openai-compatible",
    async chat(messages, opts) {
      const res = await fetch(baseUrl.replace(/\/$/, "") + "/chat/completions", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + apiKey },
        body: JSON.stringify({ model, messages, temperature: opts?.temperature ?? 0.4, max_tokens: opts?.maxTokens ?? 1500 }),
        signal: AbortSignal.timeout(60000),
      });
      if (!res.ok) {
        const t = await res.text().catch(() => "");
        const err = new AiRequestError("Provider error " + res.status + ": " + t.slice(0, 300));
        err.status = res.status;
        const m = /try again in (?:(\d+)m)?([\d.]+)s/i.exec(t);
        if (m) err.retryAfterMs = Math.ceil((Number(m[1] ?? 0) * 60 + Number(m[2])) * 1000);
        throw err;
      }
      const data = await res.json();
      const text = data?.choices?.[0]?.message?.content;
      if (typeof text !== "string" || !text.trim()) throw new AiRequestError("Empty response from provider.");
      return {
        text,
        model,
        promptTokens: data?.usage?.prompt_tokens,
        completionTokens: data?.usage?.completion_tokens,
      };
    },
  };
}
