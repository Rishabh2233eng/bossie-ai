import { describe, it, expect } from "vitest";
import {
  baseMime, isAllowedMime, extFromMime, pickRecorderMime, clampDuration, recordingPath,
  cleanLanguage, cleanTranscript, isUsableTranscript, formatClock, MAX_SECONDS,
} from "./video";
import { normalizeReview, buildReviewMessages } from "./review";
import { resolveSttConfig } from "../ai/stt";

describe("mime helpers", () => {
  it("strips codecs and checks the allow list", () => {
    expect(baseMime("Video/WebM;codecs=vp9,opus")).toBe("video/webm");
    expect(isAllowedMime("video/webm;codecs=vp8,opus")).toBe(true);
    expect(isAllowedMime("audio/mp4")).toBe(true);
    expect(isAllowedMime("video/x-matroska")).toBe(false);
    expect(isAllowedMime("")).toBe(false);
    expect(extFromMime("video/mp4")).toBe("mp4");
    expect(extFromMime("audio/webm;codecs=opus")).toBe("webm");
  });
  it("picks the first supported recorder format", () => {
    expect(pickRecorderMime((m) => m === "video/webm", false)).toBe("video/webm");
    expect(pickRecorderMime((m) => m === "video/mp4", false)).toBe("video/mp4");
    expect(pickRecorderMime((m) => m.startsWith("audio/webm"), true)).toBe("audio/webm;codecs=opus");
    expect(pickRecorderMime(() => false, false)).toBe("");
  });
});

describe("clampDuration, paths and languages", () => {
  it("keeps durations in range", () => {
    expect(clampDuration(0)).toBe(1);
    expect(clampDuration("abc")).toBe(1);
    expect(clampDuration(45.4)).toBe(45);
    expect(clampDuration(99999)).toBe(MAX_SECONDS + 5);
  });
  it("builds per-user paths", () => {
    expect(recordingPath("u1", "r1", "webm")).toBe("u1/r1.webm");
  });
  it("accepts only known languages", () => {
    expect(cleanLanguage("hi")).toBe("hi");
    expect(cleanLanguage("xx")).toBe("");
    expect(cleanLanguage(5)).toBe("");
  });
});

describe("transcripts", () => {
  it("normalises whitespace and length", () => {
    expect(cleanTranscript("  a \n\n b  ", 100)).toBe("a b");
    expect(cleanTranscript("x".repeat(50), 10).length).toBe(10);
    expect(cleanTranscript(null, 10)).toBe("");
  });
  it("needs a real letter or digit", () => {
    expect(isUsableTranscript("...")).toBe(false);
    expect(isUsableTranscript("a")).toBe(false);
    expect(isUsableTranscript("मेरा विचार")).toBe(true);
    expect(isUsableTranscript("50000")).toBe(true);
  });
  it("formats the clock", () => {
    expect(formatClock(5)).toBe("0:05");
    expect(formatClock(125)).toBe("2:05");
    expect(formatClock(-3)).toBe("0:00");
  });
});

describe("resolveSttConfig", () => {
  it("reuses the LLM settings when no separate STT host is set", () => {
    expect(resolveSttConfig({ LLM_BASE_URL: "https://a", LLM_API_KEY: "k", STT_MODEL: "m" }).ok).toBe(true);
    expect(resolveSttConfig({ LLM_BASE_URL: "https://a", LLM_API_KEY: "k" }).ok).toBe(false);
  });
  it("never sends the LLM key to a different STT host", () => {
    const c = resolveSttConfig({ LLM_BASE_URL: "https://a", LLM_API_KEY: "k", STT_BASE_URL: "https://b", STT_MODEL: "m" });
    expect(c.ok).toBe(false);
    expect(c.key).toBeUndefined();
    expect(resolveSttConfig({ STT_BASE_URL: "https://b", STT_API_KEY: "s", STT_MODEL: "m" }).ok).toBe(true);
  });
});

describe("normalizeReview", () => {
  const good = { summary: " Clear idea. ", strengths: ["a", " ", 5], gaps: ["g"], improvements: [], prepare_for: ["q?"] };
  it("trims, drops junk and stamps a date", () => {
    const r = normalizeReview(good, new Date("2026-12-15T00:00:00Z"));
    expect(r.summary).toBe("Clear idea.");
    expect(r.strengths).toEqual(["a"]);
    expect(r.generated_at).toBe("2026-12-15T00:00:00.000Z");
  });
  it("rejects empty or malformed reviews", () => {
    expect(() => normalizeReview({ summary: "", strengths: ["a"] })).toThrow();
    expect(() => normalizeReview({ summary: "s" })).toThrow();
    expect(() => normalizeReview("nope")).toThrow();
  });
  it("caps list sizes", () => {
    const many = Array.from({ length: 12 }, (_, i) => "item " + i);
    expect(normalizeReview({ summary: "s", strengths: many }).strengths.length).toBe(6);
  });
});

describe("buildReviewMessages", () => {
  it("forbids judging the person and includes the data", () => {
    const m = buildReviewMessages({
      idea: { title: "Tiffin", description: "d" }, answers: { problem: "slow lunch" },
      spoken: [{ question: "Who?", transcript: "office workers", feedback: null }],
    });
    expect(m[0].content).toContain("Never comment on appearance");
    expect(m[1].content).toContain("office workers");
    expect(m[1].content).toContain("slow lunch");
  });
});
