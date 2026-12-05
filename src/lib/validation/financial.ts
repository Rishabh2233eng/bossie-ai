import { z } from "zod";

const money = z.number({ error: "Enter valid numbers only." }).min(0, "Values cannot be negative.").max(10000000000, "A value is too large.");

export const inputsSchema = z.object({
  startingCapital: money,
  initialInvestment: money,
  fixedExpenses: money,
  marketingExpenses: money,
  staffingExpenses: money,
  otherExpenses: money,
  pricePerUnit: money,
  variableCostPerUnit: money,
  monthlyCustomers: money,
  ordersPerCustomer: z.number({ error: "Enter valid numbers only." }).min(0, "Values cannot be negative.").max(1000, "Orders per customer is too large."),
  monthlyGrowthPct: z.number({ error: "Enter valid numbers only." }).min(-50, "Growth cannot be below -50%.").max(100, "Growth cannot be above 100%."),
});
