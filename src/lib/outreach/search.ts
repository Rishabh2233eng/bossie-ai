import type { SearchHit } from "./discovery";

export class SearchError extends Error {
  status?: number;
}

export function searchProvider(): "tavily" | "brave" | null {
  if (process.env.TAVILY_API_KEY) return "tavily";
  if (process.env.SEARCH_API_KEY) return "brave";
  return null;
}

export function searchConfigured(): boolean {
  return searchProvider() !== null;
}

type Raw = { url?: unknown; title?: unknown; text?: unknown };
const toHits = (rows: Raw[]): SearchHit[] =>
  rows
    .filter((r) => typeof r.url === "string")
    .map((r) => ({ url: r.url as string, title: String(r.title ?? "").slice(0, 200), snippet: String(r.text ?? "").slice(0, 400) }));

async function tavily(query: string, count: number): Promise<SearchHit[]> {
  const res = await fetch("https://api.tavily.com/search", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer " + process.env.TAVILY_API_KEY },
    body: JSON.stringify({ query, max_results: count, search_depth: "basic", include_answer: false, include_raw_content: false }),
    signal: AbortSignal.timeout(20000),
  });
  if (!res.ok) {
    const err = new SearchError("Search error " + res.status);
    err.status = res.status;
    throw err;
  }
  const j = (await res.json()) as { results?: { url?: unknown; title?: unknown; content?: unknown }[] };
  return toHits((j.results ?? []).map((r) => ({ url: r.url, title: r.title, text: r.content })));
}

async function brave(query: string, count: number): Promise<SearchHit[]> {
  const params = new URLSearchParams({ q: query, count: String(count), country: "IN", safesearch: "moderate" });
  const res = await fetch("https://api.search.brave.com/res/v1/web/search?" + params, {
    headers: { Accept: "application/json", "X-Subscription-Token": process.env.SEARCH_API_KEY ?? "" },
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) {
    const err = new SearchError("Search error " + res.status);
    err.status = res.status;
    throw err;
  }
  const j = (await res.json()) as { web?: { results?: { url?: unknown; title?: unknown; description?: unknown }[] } };
  return toHits((j.web?.results ?? []).map((r) => ({ url: r.url, title: r.title, text: r.description })));
}

// Replaceable: change this one function to use another search service.
export async function webSearch(query: string, count = 6): Promise<SearchHit[]> {
  const p = searchProvider();
  if (!p) throw new SearchError("Search is not configured.");
  return p === "tavily" ? tavily(query, count) : brave(query, count);
}
