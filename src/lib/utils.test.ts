import { describe, it, expect } from "vitest";
import { formatINR, cn } from "./utils";

describe("formatINR", () => {
  it("formats with the rupee symbol", () => {
    expect(formatINR(1499)).toContain("1,499");
    expect(formatINR(1499)).toContain("₹");
  });
  it("uses Indian digit grouping", () => {
    expect(formatINR(100000)).toContain("1,00,000");
  });
});

describe("cn", () => {
  it("merges conflicting tailwind classes", () => {
    expect(cn("p-2", "p-4")).toBe("p-4");
  });
});
