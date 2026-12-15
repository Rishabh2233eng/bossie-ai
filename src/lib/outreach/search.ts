import type { SearchHit } from "./discovery";

export class SearchError extends Error {
  status?: number;
}

export function searchConfigured(): boolean {
  return Boolean(process.env.SEARCH_API_KEY);
}

// Replaceable: change this one function to use another search service.
export async function webSearch(query: string, count = 6): Promise<SearchHit[]> {
  const key = process.env.SEARCH_API_KEY;
  if (!key) throw new SearchError("Search is not configured.");
  const params = new URLSearchParams({ q: query, count: String(count), country: "IN", safesearch: "moderate" });
  const res = await fetch("https://api.search.brave.com/res/v1/web/search?" + params, {
    headers: { Accept: "application/json", "X-Subscription-Token": key },
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) {
    const err = new SearchError("Search error " + res.status);
    err.status = res.status;
    throw err;
  }
  const j = (await res.json()) as { web?: { results?: { url?: unknown; title?: unknown; description?: unknown }[] } };
  return (j.web?.results ?? [])
    .filter((r) => typeof r.url === "string")
    .map((r) => ({ url: r.url as string, title: String(r.title ?? "").slice(0, 200), snippet: String(r.description ?? "").slice(0, 400) }));
}
