export const MAX_PEERS = 4;
const ID = /^[a-zA-Z0-9-]{8,64}$/;

export const isTokenShape = (t: unknown): t is string => typeof t === "string" && /^[a-f0-9]{64}$/.test(t);
export const channelName = (token: string) => "call-" + token;

// Exactly one of two peers starts the connection.
export const shouldInitiate = (me: string, other: string) => me < other;

export function cleanName(s: unknown, max = 40): string {
  if (typeof s !== "string") return "";
  return s.replace(/[\u0000-\u001f\u007f<>"\\]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
}

export type Cand = { candidate: string; sdpMid: string | null; sdpMLineIndex: number | null; usernameFragment: string | null };
export type Signal =
  | { t: "hello"; from: string; to?: string; name: string; host: boolean; reply: boolean }
  | { t: "offer" | "answer"; from: string; to: string; sdp: string }
  | { t: "ice"; from: string; to: string; cand: Cand }
  | { t: "question"; from: string; text: string }
  | { t: "rec"; from: string; on: boolean }
  | { t: "bye" | "ended" | "full"; from: string; to?: string };

// Anyone with the link can send messages, so every field is checked.
export function parseSignal(raw: unknown): Signal | null {
  if (typeof raw !== "object" || raw === null) return null;
  const r = raw as Record<string, unknown>;
  const from = r.from;
  if (typeof from !== "string" || !ID.test(from)) return null;
  const to = typeof r.to === "string" && ID.test(r.to) ? r.to : undefined;
  if (r.to !== undefined && !to) return null;
  const t = r.t;
  switch (t) {
    case "hello":
      return { t, from, to, name: cleanName(r.name) || "Guest", host: r.host === true, reply: r.reply === true };
    case "offer":
    case "answer":
      if (!to || typeof r.sdp !== "string" || r.sdp.length < 10 || r.sdp.length > 20000) return null;
      return { t, from, to, sdp: r.sdp };
    case "ice": {
      const c = r.cand as Record<string, unknown> | null;
      if (!to || !c || typeof c.candidate !== "string" || c.candidate.length > 600) return null;
      return {
        t, from, to,
        cand: {
          candidate: c.candidate,
          sdpMid: typeof c.sdpMid === "string" ? c.sdpMid : null,
          sdpMLineIndex: typeof c.sdpMLineIndex === "number" ? c.sdpMLineIndex : null,
          usernameFragment: typeof c.usernameFragment === "string" ? c.usernameFragment : null,
        },
      };
    }
    case "question": {
      const text = typeof r.text === "string" ? r.text.trim().slice(0, 1500) : "";
      return text ? { t, from, text } : null;
    }
    case "rec":
      return typeof r.on === "boolean" ? { t, from, on: r.on } : null;
    case "bye":
    case "ended":
    case "full":
      return { t, from, to };
    default:
      return null;
  }
}
