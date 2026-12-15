import { describe, it, expect } from "vitest";
import {
  cleanLine, fromHeader, linkedInUrl, httpUrl, hasPlaceholders, appendFooter, emailSendCheck, parseContact, normalizeDraft, statusForOutcome, LIMITS,
} from "./core";
import { buildDraftMessages } from "./draft";

describe("header safety", () => {
  it("removes line breaks and header-breaking characters", () => {
    const s = cleanLine("Hi\r\nBcc: x@y.com <evil>", 100);
    expect(s).not.toMatch(/[\r\n<>]/);
    expect(fromHeader("Asha <evil>", "Bossie AI", "out@x.com")).toBe("Asha evil via Bossie AI <out@x.com>");
    expect(fromHeader("", "Bossie AI", "out@x.com")).toBe("Bossie AI <out@x.com>");
  });
});

describe("urls", () => {
  it("accepts only real LinkedIn profile or company addresses", () => {
    expect(linkedInUrl("https://www.linkedin.com/in/asha-rao/?trk=x")).toBe("https://www.linkedin.com/in/asha-rao/");
    expect(linkedInUrl("https://in.linkedin.com/company/acme")).toBe("https://in.linkedin.com/company/acme");
    expect(linkedInUrl("https://evil-linkedin.com/in/a")).toBeNull();
    expect(linkedInUrl("http://linkedin.com/in/a")).toBeNull();
    expect(linkedInUrl("https://linkedin.com/feed")).toBeNull();
    expect(linkedInUrl("javascript:alert(1)")).toBeNull();
  });
  it("accepts only web links", () => {
    expect(httpUrl("https://a.org/p")).toBe("https://a.org/p");
    expect(httpUrl("javascript:1")).toBeNull();
    expect(httpUrl("x")).toBeNull();
  });
});

describe("placeholders and footer", () => {
  it("detects leftover placeholders", () => {
    expect(hasPlaceholders("Hello [Investor name]")).toBe(true);
    expect(hasPlaceholders("Hello {name}")).toBe(true);
    expect(hasPlaceholders("Hello Priya")).toBe(false);
  });
  it("adds an opt-out line", () => {
    const f = appendFooter("Body", "Asha", "Bossie AI");
    expect(f).toContain("reply 'no thanks'");
    expect(f).toContain("Asha");
  });
});

describe("emailSendCheck", () => {
  const now = new Date("2026-12-15T00:00:00Z");
  const daysAgo = (n: number) => new Date(now.getTime() - n * 86400000);
  it("allows a first email, blocks early follow-ups, allows a late one, caps the total", () => {
    expect(emailSendCheck([], now)).toBeNull();
    expect(emailSendCheck([daysAgo(2)], now)).toMatch(/Wait/);
    expect(emailSendCheck([daysAgo(8)], now)).toBeNull();
    expect(emailSendCheck([daysAgo(30), daysAgo(20)], now)).toMatch(String(LIMITS.emailsPerContact));
  });
});

describe("parseContact", () => {
  const good = { organization: "Acme Capital", investor_type: "vc", source_url: "https://acme.vc/contact", email: " Team@Acme.VC ", linkedin_url: "https://www.linkedin.com/company/acme?x=1" };
  it("accepts and normalises", () => {
    const r = parseContact(good);
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data.email).toBe("team@acme.vc");
      expect(r.data.linkedin_url).toBe("https://www.linkedin.com/company/acme");
    }
  });
  it("needs a source and rejects bad fields", () => {
    expect(parseContact({ ...good, source_url: "" }).success).toBe(false);
    expect(parseContact({ ...good, email: "nope" }).success).toBe(false);
    expect(parseContact({ ...good, linkedin_url: "https://example.com/in/a" }).success).toBe(false);
    expect(parseContact({ ...good, investor_type: "bank" }).success).toBe(false);
    expect(parseContact({ ...good, organization: " " }).success).toBe(false);
    expect(parseContact({ ...good, email: "", linkedin_url: "" }).success).toBe(true);
  });
});

describe("normalizeDraft", () => {
  const body = "Hello, I am building a healthy tiffin service for office workers in Delhi and would value your view on whether it fits what you look for.";
  const ok = { subject: " Intro: tiffin startup ", email_body: body, linkedin_note: "Hi, I am a Delhi founder building a tiffin service. Would value connecting.", linkedin_message: "Thanks for connecting. A short note about my idea..." };
  it("accepts and trims a good draft", () => {
    expect(normalizeDraft(ok).subject).toBe("Intro: tiffin startup");
  });
  it("rejects long notes, placeholders and short bodies", () => {
    expect(() => normalizeDraft({ ...ok, linkedin_note: "x".repeat(301) })).toThrow();
    expect(() => normalizeDraft({ ...ok, email_body: body + " [Your name]" })).toThrow();
    expect(() => normalizeDraft({ ...ok, email_body: "short" })).toThrow();
    expect(() => normalizeDraft({ nope: 1 })).toThrow();
  });
});

describe("statusForOutcome and prompt", () => {
  it("maps outcomes", () => {
    expect(statusForOutcome("interested")).toBe("replied");
    expect(statusForOutcome("meeting")).toBe("meeting");
    expect(statusForOutcome("do_not_contact")).toBe("do_not_contact");
  });
  it("forbids invented facts and keeps the notes separate", () => {
    const m = buildDraftMessages({
      founderName: "Asha", idea: { title: "Tiffin", description: "d" }, location: "Delhi", stage: "idea", analysis: {}, figures: null,
      contact: { organization: "Acme", contact_name: null, role: null, investor_type: "vc", focus_notes: "Invests in food tech" },
    });
    expect(m[0].content).toContain("Never invent traction");
    expect(m[1].content).toContain("Invests in food tech");
    expect(m[1].content).toContain("FIGURES");
  });
});
