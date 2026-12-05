import { describe, it, expect } from "vitest";
import { project, EMPTY_INPUTS, type Inputs } from "./calculations";
import { inputsSchema } from "../validation/financial";

const base: Inputs = {
  ...EMPTY_INPUTS,
  startingCapital: 100000, initialInvestment: 50000,
  fixedExpenses: 10000, marketingExpenses: 5000, staffingExpenses: 15000, otherExpenses: 0,
  pricePerUnit: 200, variableCostPerUnit: 80, monthlyCustomers: 100, ordersPerCustomer: 4,
};

describe("project (realistic)", () => {
  const { months, summary } = project(base, "realistic");
  it("computes month 1 revenue, gross and operating profit", () => {
    expect(months[0].revenue).toBe(80000);
    expect(months[0].variableCosts).toBe(32000);
    expect(months[0].grossProfit).toBe(48000);
    expect(months[0].operatingProfit).toBe(18000);
  });
  it("tracks cash from capital minus startup costs", () => {
    expect(summary.openingCash).toBe(50000);
    expect(months[0].cashEnd).toBe(68000);
    expect(months[11].cashEnd).toBe(50000 + 18000 * 12);
    expect(summary.fundingGap).toBe(0);
  });
  it("computes break-even units and month", () => {
    expect(summary.monthlyOpex).toBe(30000);
    expect(summary.breakEvenUnits).toBeCloseTo(250);
    expect(summary.breakEvenMonth).toBe(1);
  });
});

describe("scenarios", () => {
  it("conservative is loss-making with these inputs", () => {
    const { months } = project(base, "conservative");
    expect(months[0].operatingProfit).toBeCloseTo(-1640);
  });
  it("optimistic earns more than realistic", () => {
    expect(project(base, "optimistic").months[0].operatingProfit).toBeCloseTo(35980);
  });
});

describe("funding gap", () => {
  it("is the deepest negative cash balance", () => {
    const i = { ...EMPTY_INPUTS, startingCapital: 100000, fixedExpenses: 30000 };
    const s = project(i, "realistic").summary;
    expect(s.lowestCash).toBe(-260000);
    expect(s.fundingGap).toBe(260000);
    expect(s.breakEvenMonth).toBeNull();
  });
  it("counts startup costs that exceed capital", () => {
    const s = project({ ...EMPTY_INPUTS, startingCapital: 20000, initialInvestment: 50000 }, "realistic").summary;
    expect(s.fundingGap).toBe(30000);
  });
});

describe("edge cases", () => {
  it("has no break-even units when price does not cover variable cost", () => {
    const s = project({ ...base, pricePerUnit: 50 }, "realistic").summary;
    expect(s.breakEvenUnits).toBeNull();
  });
  it("applies growth from month 2", () => {
    const { months } = project({ ...base, monthlyGrowthPct: 10 }, "realistic");
    expect(months[1].customers).toBeCloseTo(110);
  });
});

describe("inputsSchema", () => {
  it("accepts valid and rejects negative or non-numeric values", () => {
    expect(inputsSchema.safeParse(base).success).toBe(true);
    expect(inputsSchema.safeParse({ ...base, fixedExpenses: -1 }).success).toBe(false);
    expect(inputsSchema.safeParse({ ...base, pricePerUnit: "abc" }).success).toBe(false);
  });
});
