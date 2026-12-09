import { describe, it, expect } from "vitest";
import { memoryLimit, getClientIp, waitText, type Entry } from "../rate-limit-core";
import { cleanRequest } from "../validation/privacy";
import { consentRows } from "./consent";

describe("memoryLimit", () => {
  it("allows up to the maximum, then blocks with a wait time", () => {
    const s = new Map<string, Entry>();
    for (let i = 0; i < 3; i++) expect(memoryLimit(s, "k", 3, 60000, 1000 + i).ok).toBe(true);
    const r = memoryLimit(s, "k", 3, 60000, 2000);
    expect(r.ok).toBe(false);
    expect(r.retryAfterSec).toBeGreaterThan(0);
  });
  it("resets after the window and keeps keys separate", () => {
    const s = new Map<string, Entry>();
    memoryLimit(s, "a", 1, 1000, 0);
    expect(memoryLimit(s, "a", 1, 1000, 500).ok).toBe(false);
    expect(memoryLimit(s, "b", 1, 1000, 500).ok).toBe(true);
    expect(memoryLimit(s, "a", 1, 1000, 1500).ok).toBe(true);
  });
});

describe("getClientIp", () => {
  const h = (o: Record<string, string>) => (n: string) => o[n] ?? null;
  it("prefers x-real-ip, then the first forwarded address", () => {
    expect(getClientIp(h({ "x-real-ip": "203.0.113.5", "x-forwarded-for": "1.1.1.1" }))).toBe("203.0.113.5");
    expect(getClientIp(h({ "x-forwarded-for": "198.51.100.7, 10.0.0.1" }))).toBe("198.51.100.7");
  });
  it("rejects junk and missing values", () => {
    expect(getClientIp(h({}))).toBe("unknown");
    expect(getClientIp(h({ "x-real-ip": "<script>" }))).toBe("unknown");
    expect(getClientIp(h({ "x-forwarded-for": "a".repeat(80) }))).toBe("unknown");
  });
});

describe("waitText", () => {
  it("formats seconds, minutes and hours", () => {
    expect(waitText(30)).toBe("30 seconds");
    expect(waitText(120)).toBe("2 minutes");
    expect(waitText(7200)).toBe("2 hours");
  });
});

describe("cleanRequest", () => {
  it("allows a deletion request without details", () => {
    expect(cleanRequest({ type: "deletion", details: "" }).success).toBe(true);
  });
  it("needs real details for corrections and complaints", () => {
    expect(cleanRequest({ type: "correction", details: "short" }).success).toBe(false);
    expect(cleanRequest({ type: "correction", details: "My city is wrong, please fix it." }).success).toBe(true);
    expect(cleanRequest({ type: "grievance", details: null }).success).toBe(false);
  });
  it("rejects unknown types and over-long text", () => {
    expect(cleanRequest({ type: "sell-my-data", details: "x".repeat(20) }).success).toBe(false);
    expect(cleanRequest({ type: "grievance", details: "x".repeat(2001) }).success).toBe(false);
    expect(cleanRequest({}).success).toBe(false);
  });
});

describe("consentRows", () => {
  it("records terms and privacy with the version", () => {
    const rows = consentRows("u1", "v9");
    expect(rows).toEqual([
      { user_id: "u1", purpose: "terms", version: "v9" },
      { user_id: "u1", purpose: "privacy", version: "v9" },
    ]);
  });
});
