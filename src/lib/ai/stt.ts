export class SttError extends Error {
  status?: number;
  retryAfterMs?: number;
}

// If STT_BASE_URL points elsewhere, the LLM key is never sent there: STT_API_KEY is required.
export function resolveSttConfig(env: Record<string, string | undefined>) {
  const own = Boolean(env.STT_BASE_URL);
  const base = env.STT_BASE_URL || env.LLM_BASE_URL;
  const key = own ? env.STT_API_KEY : env.STT_API_KEY || env.LLM_API_KEY;
  const model = env.STT_MODEL;
  return { base, key, model, ok: Boolean(base && key && model) };
}

export function sttConfigured(): boolean {
  return resolveSttConfig(process.env).ok;
}

export async function transcribeAudio(file: Blob, filename: string, language?: string): Promise<{ text: string }> {
  const c = resolveSttConfig(process.env);
  if (!c.ok || !c.base || !c.key || !c.model) throw new SttError("Speech-to-text is not configured.");
  const form = new FormData();
  form.append("file", file, filename);
  form.append("model", c.model);
  form.append("response_format", "json");
  form.append("temperature", "0");
  if (language) form.append("language", language);

  const res = await fetch(c.base.replace(/\/$/, "") + "/audio/transcriptions", {
    method: "POST",
    headers: { Authorization: "Bearer " + c.key },
    body: form,
    signal: AbortSignal.timeout(90000),
  });
  if (!res.ok) {
    const t = await res.text().catch(() => "");
    const err = new SttError("Speech-to-text error " + res.status + ": " + t.slice(0, 300));
    err.status = res.status;
    const m = /try again in (?:(\d+)m)?([\d.]+)s/i.exec(t);
    if (m) err.retryAfterMs = Math.ceil((Number(m[1] ?? 0) * 60 + Number(m[2])) * 1000);
    throw err;
  }
  const data = (await res.json()) as { text?: unknown };
  return { text: typeof data.text === "string" ? data.text : "" };
}
