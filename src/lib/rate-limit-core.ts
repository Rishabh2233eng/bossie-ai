export type Entry = { count: number; start: number };

export function memoryLimit(store: Map<string, Entry>, key: string, max: number, windowMs: number, now: number) {
  if (store.size > 5000) {
    for (const [k, e] of store) if (now - e.start >= windowMs) store.delete(k);
  }
  const e = store.get(key);
  if (!e || now - e.start >= windowMs) {
    store.set(key, { count: 1, start: now });
    return { ok: true, retryAfterSec: 0 };
  }
  e.count += 1;
  return { ok: e.count <= max, retryAfterSec: Math.max(1, Math.ceil((e.start + windowMs - now) / 1000)) };
}

// Only trust IP headers that your hosting platform sets. They can be forged if the app is exposed directly.
export function getClientIp(get: (name: string) => string | null): string {
  const raw = get("x-real-ip") ?? (get("x-forwarded-for") ?? "").split(",")[0] ?? "";
  const ip = raw.trim();
  return /^[0-9a-fA-F:.]{2,45}$/.test(ip) ? ip : "unknown";
}

export function waitText(sec: number): string {
  if (sec < 90) return Math.max(1, Math.round(sec)) + " seconds";
  const m = Math.ceil(sec / 60);
  return m < 90 ? m + " minutes" : Math.ceil(m / 60) + " hours";
}
