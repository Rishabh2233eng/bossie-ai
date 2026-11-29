import { describe, it, expect } from "vitest";
import { signupSchema, resetSchema, loginSchema } from "./auth";
import { parseProfileForm } from "./profile";
import { safeNext } from "../auth/redirect";

const good = { fullName: "Asha", email: "ASHA@Example.com", password: "abcd1234", consent: "on" };

describe("signupSchema", () => {
  it("accepts valid input and lowercases email", () => {
    const r = signupSchema.safeParse(good);
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.email).toBe("asha@example.com");
  });
  it("rejects short or letter-only passwords", () => {
    expect(signupSchema.safeParse({ ...good, password: "ab12" }).success).toBe(false);
    expect(signupSchema.safeParse({ ...good, password: "abcdefgh" }).success).toBe(false);
  });
  it("requires consent", () => {
    expect(signupSchema.safeParse({ ...good, consent: "" }).success).toBe(false);
  });
  it("rejects bad email", () => {
    expect(signupSchema.safeParse({ ...good, email: "nope" }).success).toBe(false);
  });
});

describe("loginSchema / resetSchema", () => {
  it("requires a password on login", () => {
    expect(loginSchema.safeParse({ email: "a@b.co", password: "" }).success).toBe(false);
  });
  it("requires matching passwords on reset", () => {
    expect(resetSchema.safeParse({ password: "abcd1234", confirm: "abcd1235" }).success).toBe(false);
    expect(resetSchema.safeParse({ password: "abcd1234", confirm: "abcd1234" }).success).toBe(true);
  });
});

describe("safeNext", () => {
  it("allows relative paths", () => expect(safeNext("/dashboard/ideas")).toBe("/dashboard/ideas"));
  it("blocks external and protocol-relative URLs", () => {
    expect(safeNext("https://evil.com")).toBe("/dashboard");
    expect(safeNext("//evil.com")).toBe("/dashboard");
  });
  it("falls back when empty", () => expect(safeNext(null)).toBe("/dashboard"));
});

describe("parseProfileForm", () => {
  it("turns empty optional fields into null", () => {
    const fd = new FormData();
    fd.set("full_name", "Asha");
    fd.set("state", "");
    const r = parseProfileForm(fd);
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data.state).toBeNull();
      expect(r.data.budget_inr).toBeNull();
    }
  });
  it("rejects negative or non-numeric budget", () => {
    const a = new FormData(); a.set("full_name", "A"); a.set("budget_inr", "-5");
    const b = new FormData(); b.set("full_name", "A"); b.set("budget_inr", "abc");
    expect(parseProfileForm(a).success).toBe(false);
    expect(parseProfileForm(b).success).toBe(false);
  });
  it("requires a name", () => {
    expect(parseProfileForm(new FormData()).success).toBe(false);
  });
});
