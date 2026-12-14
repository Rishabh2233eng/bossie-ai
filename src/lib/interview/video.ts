export const MAX_SECONDS = 120;
export const MAX_BYTES = 25 * 1024 * 1024;
export const BUCKET = "interview-videos";
export const ALLOWED_MIME = ["video/webm", "video/mp4", "audio/webm", "audio/mp4"];

export const LANG_OPTIONS = [
  { value: "", label: "Detect automatically" }, { value: "en", label: "English" }, { value: "hi", label: "Hindi" },
  { value: "bn", label: "Bengali" }, { value: "ta", label: "Tamil" }, { value: "te", label: "Telugu" },
  { value: "mr", label: "Marathi" }, { value: "gu", label: "Gujarati" }, { value: "kn", label: "Kannada" },
  { value: "ml", label: "Malayalam" }, { value: "pa", label: "Punjabi" },
];

export function baseMime(t: string): string {
  return (t || "").split(";")[0].trim().toLowerCase();
}
export function isAllowedMime(t: string): boolean {
  return ALLOWED_MIME.includes(baseMime(t));
}
export function extFromMime(t: string): "webm" | "mp4" {
  return baseMime(t).endsWith("mp4") ? "mp4" : "webm";
}

export function pickRecorderMime(isSupported: (m: string) => boolean, audioOnly: boolean): string {
  const list = audioOnly
    ? ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"]
    : ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm", "video/mp4"];
  return list.find((m) => isSupported(m)) ?? "";
}

export function clampDuration(n: unknown): number {
  const x = Math.round(Number(n));
  if (!Number.isFinite(x)) return 1;
  return Math.min(MAX_SECONDS + 5, Math.max(1, x));
}

export function recordingPath(userId: string, id: string, ext: string): string {
  return userId + "/" + id + "." + ext;
}

export function cleanLanguage(l: unknown): string {
  const v = typeof l === "string" ? l : "";
  return LANG_OPTIONS.some((o) => o.value === v) ? v : "";
}

export function cleanTranscript(raw: unknown, max: number): string {
  return typeof raw === "string" ? raw.replace(/\s+/g, " ").trim().slice(0, max) : "";
}

export function isUsableTranscript(t: string): boolean {
  return t.length >= 2 && /[\p{L}\p{N}]/u.test(t);
}

export function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
}
