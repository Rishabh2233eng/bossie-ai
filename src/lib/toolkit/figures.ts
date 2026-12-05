import { EMPTY_INPUTS, project, type Inputs } from "@/lib/finance/calculations";
import { formatINR } from "@/lib/utils";
import type { Fig } from "./toolkit";

export function figuresFromInputs(raw: unknown): Fig[] | null {
  const i = { ...EMPTY_INPUTS, ...(typeof raw === "object" && raw ? (raw as Partial<Inputs>) : {}) } as Inputs;
  if (!(i.pricePerUnit > 0 && i.monthlyCustomers > 0)) return null;
  const r = project(i, "realistic");
  const c = project(i, "conservative");
  return [
    { label: "Starting capital", value: formatINR(i.startingCapital) },
    { label: "One-time startup costs", value: formatINR(i.initialInvestment) },
    { label: "Monthly operating expenses", value: formatINR(r.summary.monthlyOpex) },
    { label: "Month 1 revenue (realistic)", value: formatINR(r.months[0].revenue) },
    { label: "Month 1 operating profit (realistic)", value: formatINR(r.months[0].operatingProfit) },
    { label: "First profitable month (realistic)", value: r.summary.breakEvenMonth ? "Month " + r.summary.breakEvenMonth : "Not within 12 months" },
    { label: "Funding gap (realistic)", value: formatINR(r.summary.fundingGap) },
    { label: "Funding gap (conservative)", value: formatINR(c.summary.fundingGap) },
  ];
}
