export type Inputs = {
  startingCapital: number;
  initialInvestment: number;
  fixedExpenses: number;
  marketingExpenses: number;
  staffingExpenses: number;
  otherExpenses: number;
  pricePerUnit: number;
  variableCostPerUnit: number;
  monthlyCustomers: number;
  ordersPerCustomer: number;
  monthlyGrowthPct: number;
};

export const EMPTY_INPUTS: Inputs = {
  startingCapital: 0, initialInvestment: 0, fixedExpenses: 0, marketingExpenses: 0,
  staffingExpenses: 0, otherExpenses: 0, pricePerUnit: 0, variableCostPerUnit: 0,
  monthlyCustomers: 0, ordersPerCustomer: 1, monthlyGrowthPct: 0,
};

export type ScenarioKey = "conservative" | "realistic" | "optimistic";

// Scenario multipliers are illustrative assumptions, not forecasts.
export const SCENARIOS: Record<ScenarioKey, { label: string; demand: number; cost: number; note: string }> = {
  conservative: { label: "Conservative", demand: 0.7, cost: 1.1, note: "Customers at 70% of your estimate and all running costs 10% higher." },
  realistic: { label: "Realistic", demand: 1, cost: 1, note: "Exactly the numbers you entered." },
  optimistic: { label: "Optimistic", demand: 1.3, cost: 0.95, note: "Customers at 130% of your estimate and running costs 5% lower." },
};

export type MonthRow = {
  month: number; customers: number; units: number; revenue: number; variableCosts: number;
  grossProfit: number; opex: number; operatingProfit: number; cashEnd: number;
};

export type Summary = {
  monthlyOpex: number; initialInvestment: number; openingCash: number;
  breakEvenUnits: number | null; breakEvenMonth: number | null;
  totalRevenue: number; totalOperatingProfit: number; endingCash: number;
  lowestCash: number; fundingGap: number;
};

export function project(i: Inputs, key: ScenarioKey): { months: MonthRow[]; summary: Summary } {
  const sc = SCENARIOS[key];
  const opex = (i.fixedExpenses + i.marketingExpenses + i.staffingExpenses + i.otherExpenses) * sc.cost;
  const unitCost = i.variableCostPerUnit * sc.cost;
  const openingCash = i.startingCapital - i.initialInvestment;

  let cash = openingCash;
  let lowest = openingCash;
  let totalRevenue = 0;
  let totalOperatingProfit = 0;
  let breakEvenMonth: number | null = null;
  const months: MonthRow[] = [];

  for (let m = 1; m <= 12; m++) {
    const customers = i.monthlyCustomers * sc.demand * Math.pow(1 + i.monthlyGrowthPct / 100, m - 1);
    const units = customers * i.ordersPerCustomer;
    const revenue = units * i.pricePerUnit;
    const variableCosts = units * unitCost;
    const grossProfit = revenue - variableCosts;
    const operatingProfit = grossProfit - opex;
    cash += operatingProfit;
    lowest = Math.min(lowest, cash);
    totalRevenue += revenue;
    totalOperatingProfit += operatingProfit;
    if (breakEvenMonth === null && revenue > 0 && operatingProfit >= 0) breakEvenMonth = m;
    months.push({ month: m, customers, units, revenue, variableCosts, grossProfit, opex, operatingProfit, cashEnd: cash });
  }

  const contribution = i.pricePerUnit - unitCost;
  return {
    months,
    summary: {
      monthlyOpex: opex,
      initialInvestment: i.initialInvestment,
      openingCash,
      breakEvenUnits: contribution > 0 ? opex / contribution : null,
      breakEvenMonth,
      totalRevenue,
      totalOperatingProfit,
      endingCash: cash,
      lowestCash: lowest,
      fundingGap: Math.max(0, -lowest),
    },
  };
}
