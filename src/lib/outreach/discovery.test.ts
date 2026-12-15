import { describe, it, expect } from "vitest";
import {
  isPrivateIp, filterResults, buildQueries, htmlToText, extractEmails, pickEmail, emailMatchesHost, extractLinkedInCompany, validateExtraction,
} from "./discovery";

describe("isPrivateIp", () => {
  it("blocks private, loopback, metadata and unknown addresses", () => {
    for (const ip of ["10.0.0.1", "127.0.0.1", "169.254.169.254", "172.16.0.1", "192.168.1.1", "0.0.0.0", "::1", "fd00::1", "::ffff:127.0.0.1", "not-an-ip"]) {
      expect(isPrivateIp(ip)).toBe(true);
    }
  });
  it("allows public addresses", () => {
    for (const ip of ["8.8.8.8", "172.32.0.1", "2606:4700::1111"]) expect(isPrivateIp(ip)).toBe(false);
  });
});

describe("filterResults and buildQueries", () => {
  const hit = (url: string) => ({ url, title: "t", snippet: "s" });
  it("keeps one https page per site and drops social and directory sites", () => {
    const out = filterResults([
      hit("https://www.acme.vc/about"), hit("https://acme.vc/contact"), hit("http://plain.vc"), hit("https://www.linkedin.com/company/x"),
      hit("https://www.crunchbase.com/o/x"), hit("javascript:alert(1)"), hit("https://beta.vc/#top"),
    ], 5);
    expect(out.map((h) => h.url)).toEqual(["https://www.acme.vc/about", "https://beta.vc/"]);
    expect(filterResults([hit("https://a.vc"), hit("https://b.vc"), hit("https://c.vc")], 2).length).toBe(2);
  });
  it("builds searches from the industry", () => {
    expect(buildQueries("Food and beverage")[0]).toContain("Food and beverage");
    expect(buildQueries(null)[0]).toContain("startup");
    expect(buildQueries("x")).toHaveLength(3);
  });
});

describe("page parsing", () => {
  it("turns HTML into plain text without scripts", () => {
    expect(htmlToText("<script>alert(1)</script><p>Hello&nbsp;World &amp; co</p>")).toBe("Hello World & co");
  });
  const html = '<a href="mailto:Pitch@Acme.VC">x</a> info@acme.vc priya.sharma@acme.vc someone@gmail.com logo@2x.png noreply@acme.vc team@other.com';
  it("keeps only addresses printed on the organization's own domain", () => {
    expect(extractEmails(html, "www.acme.vc")).toEqual(["info@acme.vc", "pitch@acme.vc", "priya.sharma@acme.vc"]);
    expect(emailMatchesHost("a@acme.vc", "www.acme.vc")).toBe(true);
    expect(emailMatchesHost("a@acme.vc", "evil.com")).toBe(false);
  });
  it("picks only role addresses", () => {
    expect(pickEmail(["info@acme.vc", "pitch@acme.vc"])).toBe("pitch@acme.vc");
    expect(pickEmail(["priya.sharma@acme.vc"])).toBeNull();
    expect(pickEmail([])).toBeNull();
  });
  it("finds only LinkedIn company pages", () => {
    expect(extractLinkedInCompany('<a href="https://www.linkedin.com/company/acme-ventures/">')).toBe("https://www.linkedin.com/company/acme-ventures/");
    expect(extractLinkedInCompany('<a href="https://www.linkedin.com/in/someone">')).toBeNull();
  });
});

describe("validateExtraction", () => {
  const page = "Acme Ventures is a seed fund. We back early stage food technology startups across India.";
  const good = { is_investor: true, organization: "Acme Ventures", investor_type: "vc", evidence: "We back early stage food technology startups across India." };
  it("accepts a name and quote that appear on the page", () => {
    const r = validateExtraction(good, page, "Acme");
    expect(r.ok).toBe(true);
    if (r.ok) { expect(r.type).toBe("vc"); expect(r.evidence).toContain("food technology"); }
  });
  it("rejects invented names and drops invented quotes", () => {
    expect(validateExtraction({ ...good, organization: "Zeta Capital" }, page, "Acme").ok).toBe(false);
    const r = validateExtraction({ ...good, evidence: "We invest 5 crore in every startup we meet." }, page, "Acme");
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.evidence).toBe("");
  });
  it("rejects non-investors, bad shapes and fixes unknown types", () => {
    expect(validateExtraction({ ...good, is_investor: false }, page, "").ok).toBe(false);
    expect(validateExtraction({ is_investor: "true", organization: 5 }, page, "").ok).toBe(false);
    const r = validateExtraction({ ...good, investor_type: "bank" }, page, "");
    if (r.ok) expect(r.type).toBe("other");
  });
});
