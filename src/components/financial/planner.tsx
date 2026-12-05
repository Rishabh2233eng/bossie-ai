"use client";

import { useMemo, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { LineChart } from "./line-chart";
import { project, SCENARIOS, type Inputs, type ScenarioKey } from "@/lib/finance/calculations";
import { saveModelAction } from "@/app/dashboard/financial-planning/actions";
import { formatINR, cn } from "@/lib/utils";

type FieldDef = { key: keyof Inputs; label: string; hint: string; group: string };

const FIELDS: FieldDef[] = [
  { key: "startingCapital", label: "Starting capital (₹)", hint: "Money available to put into the business.", group: "Capital" },
  { key: "initialInvestment", label: "One-time startup costs (₹)", hint: "Equipment, licences, deposits and launch costs paid up front.", group: "Capital" },
  { key: "fixedExpenses", label: "Monthly fixed expenses (₹)", hint: "Rent, utilities, software and other costs that do not change with sales.", group: "Monthly costs" },
  { key: "marketingExpenses", label: "Monthly marketing (₹)", hint: "Ads, promotions, content and similar spending.", group: "Monthly costs" },
  { key: "staffingExpenses", label: "Monthly staffing (₹)", hint: "Salaries and wages, including your own if you plan to pay yourself.", group: "Monthly costs" },
  { key: "otherExpenses", label: "Other monthly costs (₹)", hint: "Anything else you pay every month.", group: "Monthly costs" },
  { key: "pricePerUnit", label: "Price per order or unit (₹)", hint: "What one customer order or unit sells for.", group: "Sales" },
  { key: "variableCostPerUnit", label: "Variable cost per order or unit (₹)", hint: "Ingredients, packaging, delivery and payment fees: costs that rise with each sale.", group: "Sales" },
  { key: "monthlyCustomers", label: "Customers in month 1", hint: "Your estimate. Be conservative: this is the most uncertain number.", group: "Sales" },
  { key: "ordersPerCustomer", label: "Orders per customer per month", hint: "How often one customer buys in a month.", group: "Sales" },
  { key: "monthlyGrowthPct", label: "Monthly customer growth (%)", hint: "Your assumption. Use 0 if unsure.", group: "Sales" },
];
const GROUPS = ["Capital", "Monthly costs", "Sales"];
const SCENARIO_KEYS: ScenarioKey[] = ["conservative", "realistic", "optimistic"];

function Stat({ label, value, note, tone }: { label: string; value: string; note?: string; tone?: "bad" | "good" }) {
  return (
    <div className="rounded-xl border border-border bg-background p-4">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className={cn("mt-1 text-lg font-semibold", tone === "bad" && "text-red-700", tone === "good" && "text-green-700")}>{value}</p>
      {note && <p className="mt-1 text-[11px] text-muted-foreground">{note}</p>}
    </div>
  );
}

export function Planner({ ideaId, initial, hasSaved, prefilled }: { ideaId: string; initial: Inputs; hasSaved: boolean; prefilled: boolean }) {
  const [vals, setVals] = useState<Record<keyof Inputs, string>>(
    () => Object.fromEntries(FIELDS.map((f) => [f.key, String(initial[f.key])])) as Record<keyof Inputs, string>
  );
  const [scenario, setScenario] = useState<ScenarioKey>("realistic");
  const [dirty, setDirty] = useState(!hasSaved);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  const { inputs, problem } = useMemo(() => {
    const out = {} as Inputs;
    let problem = "";
    for (const f of FIELDS) {
      const raw = vals[f.key].trim();
      const n = raw === "" ? 0 : Number(raw);
      if (!Number.isFinite(n)) problem = "Enter a valid number for " + f.label + ".";
      else if (f.key !== "monthlyGrowthPct" && n < 0) problem = f.label + " cannot be negative.";
      out[f.key] = Number.isFinite(n) ? n : 0;
    }
    return { inputs: out, problem };
  }, [vals]);

  const results = useMemo(() => ({
    conservative: project(inputs, "conservative"),
    realistic: project(inputs, "realistic"),
    optimistic: project(inputs, "optimistic"),
  }), [inputs]);

  const { months, summary: s } = results[scenario];
  const m1 = months[0];

  function save() {
    setMsg(null);
    startTransition(async () => {
      const r = await saveModelAction(ideaId, inputs);
      if (r.error) setMsg({ ok: false, text: r.error });
      else { setMsg({ ok: true, text: "Saved." }); setDirty(false); }
    });
  }

  const labels = months.map((m) => "M" + m.month);
  const hasData = inputs.pricePerUnit > 0 && inputs.monthlyCustomers > 0;

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-border bg-background p-5">
        <h2 className="mb-1 text-lg font-semibold text-primary">Your assumptions</h2>
        <p className="mb-4 text-sm text-muted-foreground">
          All amounts are in rupees. Every number here is your own assumption, so change them and the results update instantly.
          {prefilled && " Starting capital was prefilled from the budget you gave during onboarding."}
        </p>
        {GROUPS.map((g) => (
          <div key={g} className="mb-4">
            <p className="mb-2 text-sm font-medium">{g}</p>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {FIELDS.filter((f) => f.group === g).map((f) => (
                <div key={f.key}>
                  <label htmlFor={f.key} title={f.hint} className="mb-1 block text-xs font-medium">{f.label}</label>
                  <input id={f.key} type="number" step="any" inputMode="decimal" value={vals[f.key]}
                    onChange={(e) => { setVals((v) => ({ ...v, [f.key]: e.target.value })); setDirty(true); setMsg(null); }}
                    className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent" />
                  <p className="mt-1 text-[11px] text-muted-foreground">{f.hint}</p>
                </div>
              ))}
            </div>
          </div>
        ))}
        {problem && <p role="alert" className="mb-3 rounded-lg bg-red-50 p-2 text-sm text-red-700">{problem}</p>}
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="accent" disabled={pending || Boolean(problem) || !dirty} onClick={save}>{pending ? "Saving…" : "Save model"}</Button>
          {dirty && !msg && <span className="text-xs text-muted-foreground">Unsaved changes</span>}
          {msg && <span role="status" className={cn("text-sm", msg.ok ? "text-green-700" : "text-red-700")}>{msg.text}</span>}
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {SCENARIO_KEYS.map((k) => (
          <button key={k} onClick={() => setScenario(k)}
            className={cn("rounded-lg border px-3 py-1.5 text-sm", scenario === k ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background")}>
            {SCENARIOS[k].label}
          </button>
        ))}
        <p className="w-full text-xs text-muted-foreground">{SCENARIOS[scenario].note} Scenario multipliers are illustrative assumptions, not forecasts.</p>
      </div>

      {!hasData && <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">Enter at least a price and an estimated number of customers to see projections.</p>}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Initial startup investment" value={formatINR(s.initialInvestment)} />
        <Stat label="Monthly operating expenses" value={formatINR(s.monthlyOpex)} note="Fixed + marketing + staffing + other" />
        <Stat label="Month 1 revenue" value={formatINR(m1.revenue)} note="Customers × orders × price" />
        <Stat label="Month 1 gross profit" value={formatINR(m1.grossProfit)} note="Revenue − variable costs" />
        <Stat label="Month 1 operating profit" value={formatINR(m1.operatingProfit)} tone={m1.operatingProfit < 0 ? "bad" : "good"} note="Gross profit − operating expenses" />
        <Stat label="Break-even volume" value={s.breakEvenUnits === null ? "Not reachable" : Math.ceil(s.breakEvenUnits) + " orders/month"} note="Operating expenses ÷ (price − variable cost)" />
        <Stat label="First profitable month" value={s.breakEvenMonth ? "Month " + s.breakEvenMonth : "Not within 12 months"} />
        <Stat label="Funding gap" value={formatINR(s.fundingGap)} tone={s.fundingGap > 0 ? "bad" : "good"} note="Deepest shortfall in cash over 12 months" />
      </div>

      <div className="rounded-2xl border border-border bg-background p-5">
        <h2 className="mb-3 text-lg font-semibold text-primary">12-month projection ({SCENARIOS[scenario].label})</h2>
        <LineChart labels={labels} series={[
          { name: "Monthly revenue", values: months.map((m) => m.revenue), color: "#2563eb" },
          { name: "Monthly operating profit", values: months.map((m) => m.operatingProfit), color: "#16a34a" },
          { name: "Cash balance", values: months.map((m) => m.cashEnd), color: "#0b1b3a" },
        ]} />
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[640px] text-right text-sm">
            <thead className="text-xs text-muted-foreground">
              <tr><th className="py-1 text-left">Month</th><th>Customers</th><th>Revenue</th><th>Variable costs</th><th>Operating costs</th><th>Operating profit</th><th>Cash balance</th></tr>
            </thead>
            <tbody>
              {months.map((m) => (
                <tr key={m.month} className="border-t border-border">
                  <td className="py-1 text-left">{m.month}</td>
                  <td>{Math.round(m.customers)}</td>
                  <td>{formatINR(m.revenue)}</td>
                  <td>{formatINR(m.variableCosts)}</td>
                  <td>{formatINR(m.opex)}</td>
                  <td className={m.operatingProfit < 0 ? "text-red-700" : ""}>{formatINR(m.operatingProfit)}</td>
                  <td className={m.cashEnd < 0 ? "text-red-700" : ""}>{formatINR(m.cashEnd)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="rounded-2xl border border-border bg-background p-5">
        <h2 className="mb-3 text-lg font-semibold text-primary">Scenario comparison (12 months)</h2>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[480px] text-right text-sm">
            <thead className="text-xs text-muted-foreground">
              <tr><th className="py-1 text-left">Scenario</th><th>Total revenue</th><th>Total operating profit</th><th>Cash at month 12</th><th>Funding gap</th></tr>
            </thead>
            <tbody>
              {SCENARIO_KEYS.map((k) => {
                const r = results[k].summary;
                return (
                  <tr key={k} className="border-t border-border">
                    <td className="py-1 text-left">{SCENARIOS[k].label}</td>
                    <td>{formatINR(r.totalRevenue)}</td>
                    <td>{formatINR(r.totalOperatingProfit)}</td>
                    <td>{formatINR(r.endingCash)}</td>
                    <td>{formatINR(r.fundingGap)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <details className="rounded-2xl border border-border bg-background p-5 text-sm">
        <summary className="cursor-pointer font-medium text-primary">How these numbers are calculated</summary>
        <ul className="mt-3 list-disc space-y-1 pl-5 text-muted-foreground">
          <li>Customers in month n = month-1 customers × scenario factor × (1 + growth)^(n−1).</li>
          <li>Revenue = customers × orders per customer × price. This is money billed, not profit.</li>
          <li>Gross profit = revenue − (orders × variable cost per order).</li>
          <li>Operating profit = gross profit − monthly operating expenses.</li>
          <li>Cash balance = starting capital − one-time startup costs + cumulative operating profit. Cash differs from profit because of timing.</li>
          <li>Funding gap = the largest shortfall the cash balance reaches below zero.</li>
          <li>Simplifications: customers pay in the same month, and tax, loan repayments, owner drawings and stock purchases ahead of sales are not included.</li>
        </ul>
      </details>

      <p className="text-xs text-muted-foreground">These are estimates built from your own assumptions. They are not forecasts or promises of any financial outcome. Check them with a qualified accountant before making financial decisions.</p>
    </div>
  );
}
