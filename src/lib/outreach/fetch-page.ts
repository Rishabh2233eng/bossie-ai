import dns from "node:dns/promises";
import net from "node:net";
import { isPrivateIp } from "./discovery";

const MAX_BYTES = 600_000;

async function readCapped(res: Response): Promise<string> {
  const reader = res.body?.getReader();
  if (!reader) return (await res.text()).slice(0, MAX_BYTES);
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    chunks.push(value);
    if (size >= MAX_BYTES) { await reader.cancel().catch(() => {}); break; }
  }
  return Buffer.concat(chunks).toString("utf8");
}

// Fetches a public web page. Refuses private addresses, odd ports and non-HTML, and checks every redirect.
export async function fetchPublicPage(startUrl: string): Promise<{ finalUrl: string; html: string }> {
  let current = startUrl;
  for (let hop = 0; hop < 4; hop++) {
    const u = new URL(current);
    if (u.protocol !== "https:" && u.protocol !== "http:") throw new Error("Blocked scheme");
    if (u.port && u.port !== "80" && u.port !== "443") throw new Error("Blocked port");
    const host = u.hostname.toLowerCase();
    if (host === "localhost" || host.endsWith(".local") || host.endsWith(".internal")) throw new Error("Blocked host");
    const addrs = net.isIP(host) ? [{ address: host }] : await dns.lookup(host, { all: true });
    if (addrs.length === 0 || addrs.some((a) => isPrivateIp(a.address))) throw new Error("Blocked address");

    const res = await fetch(u, {
      redirect: "manual",
      signal: AbortSignal.timeout(10000),
      headers: { "User-Agent": "BossieAI-InvestorResearch/1.0", Accept: "text/html,application/xhtml+xml" },
    });
    if ([301, 302, 303, 307, 308].includes(res.status)) {
      const loc = res.headers.get("location");
      if (!loc) throw new Error("Bad redirect");
      current = new URL(loc, u).toString();
      continue;
    }
    if (!res.ok) throw new Error("HTTP " + res.status);
    if (!/text\/html|application\/xhtml/i.test(res.headers.get("content-type") ?? "")) throw new Error("Not a web page");
    return { finalUrl: u.toString(), html: await readCapped(res) };
  }
  throw new Error("Too many redirects");
}
