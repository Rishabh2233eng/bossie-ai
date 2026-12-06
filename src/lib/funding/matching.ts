import { STAGES } from "@/config/india";
import { formatINR } from "@/lib/utils";
import { formatDue } from "@/lib/dates";

export const FUNDING_TYPE_VALUES = [
  "angel", "vc", "government_scheme", "grant", "incubator",
  "accelerator", "crowdfunding", "bank_finance", "corporate_program",
] as const;
export type FundingType = (typeof FUNDING_TYPE_VALUES)[number];

export const FUNDING_TYPE_LABELS: Record<FundingType, string> = {
  angel: "Angel investors",
  vc: "Venture capital",
  government_scheme: "Government startup scheme",
  grant: "Startup grant",
  incubator: "Incubator",
  accelerator: "Accelerator",
  crowdfunding: "Crowdfunding",
  bank_finance: "Bank and institutional finance",
  corporate_program: "Corporate innovation program",
};

export type FundingSource = {
  id: string;
  organization: string;
  name: string;
  funding_type: FundingType;
  industries: string[];
  stages: string[];
  states: string[];
  eligibility: string;
  geographic_notes: string | null;
  min_amount_inr: number | null;
  max_amount_inr: number | null;
  deadline: string | null;
  website_url: string;
  application_url: string | null;
  source_name: string | null;
  source_url: string | null;
  last_verified_at: string | null;
  status: "draft" | "verified" | "archived";
};

export function toSource(r: Record<string, unknown>): FundingSource {
  const num = (v: unknown) => (v === null || v === undefined || v === "" ? null : Number(v));
  const arr = (v: unknown) => (Array.isArray(v) ? v.map(String) : []);
  const s = (v: unknown) => (typeof v === "string" && v !== "" ? v : null);
  return {
    id: String(r.id),
    organization: String(r.organization ?? ""),
    name: String(r.name ?? ""),
    funding_type: r.funding_type as FundingType,
    industries: arr(r.industries),
    stages: arr(r.stages),
    states: arr(r.states),
    eligibility: String(r.eligibility ?? ""),
    geographic_notes: s(r.geographic_notes),
    min_amount_inr: num(r.min_amount_inr),
    max_amount_inr: num(r.max_amount_inr),
    deadline: s(r.deadline),
    website_url: String(r.website_url ?? ""),
    application_url: s(r.application_url),
    source_name: s(r.source_name),
    source_url: s(r.source_url),
    last_verified_at: s(r.last_verified_at),
    status: r.status as FundingSource["status"],
  };
}

// Only plain web links are ever rendered as links.
export function safeHttpUrl(u: string | null | undefined): string | null {
  if (!u) return null;
  try {
    const x = new URL(u);
    return x.protocol === "https:" || x.protocol === "http:" ? x.toString() : null;
  } catch {
    return null;
  }
}

export const STALE_AFTER_DAYS = 180;
export function verificationAge(last: string | null, now: Date = new Date()) {
  if (!last) return { days: null as number | null, stale: true };
  const days = Math.floor((now.getTime() - new Date(last).getTime()) / 86400000);
  return { days, stale: days > STALE_AFTER_DAYS };
}

export type MatchProfile = {
  state: string | null;
  industry: string | null;
  stage: string | null;
  capitalNeeded: number | null;
};
export type Check = "pass" | "fail" | "unknown";
export type Reason = { criterion: "stage" | "industry" | "location" | "amount" | "deadline"; result: Check; text: string };
export type Verdict = "match" | "possible" | "no_match" | "closed";
export type MatchResult = { verdict: Verdict; reasons: Reason[]; passes: number };

const lc = (s: string) => s.trim().toLowerCase();
const stageLabel = (v: string) => STAGES.find((x) => x.value === v)?.label ?? v;

function listReason(
  criterion: Reason["criterion"], noun: string, allowed: string[], value: string | null,
  show: (v: string) => string, openText: string
): Reason {
  if (allowed.length === 0) return { criterion, result: "pass", text: openText };
  const list = allowed.map(show).join(", ");
  if (!value) return { criterion, result: "unknown", text: "Your " + noun + " is not set in your profile. This listing is for: " + list + "." };
  if (allowed.some((a) => lc(a) === lc(value))) {
    return { criterion, result: "pass", text: "Your " + noun + " (" + show(value) + ") is covered. Listed: " + list + "." };
  }
  return { criterion, result: "fail", text: "This listing is for: " + list + ". Your " + noun + " is " + show(value) + "." };
}

function amountReason(s: FundingSource, need: number | null): Reason {
  const min = s.min_amount_inr;
  const max = s.max_amount_inr;
  if (min === null && max === null) {
    return { criterion: "amount", result: "unknown", text: "The official amount range is not published in this listing." };
  }
  const range =
    min !== null && max !== null ? formatINR(min) + " to " + formatINR(max)
    : max !== null ? "up to " + formatINR(max)
    : "from " + formatINR(min ?? 0);
  if (need === null || need <= 0) {
    return { criterion: "amount", result: "unknown", text: "Published range: " + range + ". Enter the capital you need to compare it." };
  }
  if (max !== null && need > max) return { criterion: "amount", result: "fail", text: "You need about " + formatINR(need) + ", which is above the published maximum (" + range + ")." };
  if (min !== null && need < min) return { criterion: "amount", result: "fail", text: "You need about " + formatINR(need) + ", which is below the published minimum (" + range + ")." };
  return { criterion: "amount", result: "pass", text: "Your capital need (" + formatINR(need) + ") is within the published range (" + range + ")." };
}

// The amount is only used to rule a listing OUT. An unpublished or unentered amount never changes the verdict.
export function evaluateMatch(s: FundingSource, p: MatchProfile, today: string): MatchResult {
  const reasons: Reason[] = [
    listReason("stage", "business stage", s.stages, p.stage, stageLabel, "No startup-stage restriction is recorded for this listing."),
    listReason("industry", "industry", s.industries, p.industry, (v) => v, "This listing is not limited to particular industries."),
    listReason("location", "state", s.states, p.state, (v) => v, "Open across India (no state restriction recorded)."),
    amountReason(s, p.capitalNeeded),
  ];
  const closed = s.deadline !== null && s.deadline < today;
  if (s.deadline) {
    reasons.push({
      criterion: "deadline",
      result: closed ? "fail" : "pass",
      text: closed ? "The recorded deadline (" + formatDue(s.deadline) + ") has passed." : "Recorded deadline: " + formatDue(s.deadline) + ". Confirm it on the official site.",
    });
  }
  const core = reasons.filter((r) => r.criterion !== "deadline");
  const passes = core.filter((r) => r.result === "pass").length;
  let verdict: Verdict;
  if (closed) verdict = "closed";
  else if (core.some((r) => r.result === "fail")) verdict = "no_match";
  else if (core.some((r) => r.result === "unknown" && r.criterion !== "amount")) verdict = "possible";
  else verdict = "match";
  return { verdict, reasons, passes };
}

export type Filters = { type?: string; state?: string; industry?: string; stage?: string; capital?: number | null; showClosed?: boolean };

// Narrowing for browsing. Empty restriction lists on a listing mean "no restriction".
export function filterSources(list: FundingSource[], f: Filters, today: string): FundingSource[] {
  return list.filter((s) => {
    if (f.type && s.funding_type !== f.type) return false;
    if (f.state && s.states.length > 0 && !s.states.some((x) => lc(x) === lc(f.state!))) return false;
    if (f.industry && s.industries.length > 0 && !s.industries.some((x) => lc(x) === lc(f.industry!))) return false;
    if (f.stage && s.stages.length > 0 && !s.stages.includes(f.stage)) return false;
    if (f.capital && f.capital > 0) {
      if (s.max_amount_inr !== null && f.capital > s.max_amount_inr) return false;
      if (s.min_amount_inr !== null && f.capital < s.min_amount_inr) return false;
    }
    if (!f.showClosed && s.deadline !== null && s.deadline < today) return false;
    return true;
  });
}

const RANK: Record<Verdict, number> = { match: 0, possible: 1, no_match: 2, closed: 3 };
export function sortEvaluated<T extends { s: FundingSource; m: MatchResult }>(items: T[]): T[] {
  return [...items].sort(
    (a, b) => RANK[a.m.verdict] - RANK[b.m.verdict] || b.m.passes - a.m.passes || a.s.organization.localeCompare(b.s.organization)
  );
}
