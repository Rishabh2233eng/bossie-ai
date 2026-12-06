import Link from "next/link";
import { Button } from "@/components/ui/button";
import { FUNDING_TYPE_VALUES, FUNDING_TYPE_LABELS } from "@/lib/funding/matching";
import { INDIAN_STATES, INDUSTRIES, STAGES } from "@/config/india";

export type FilterValues = {
  idea: string; type: string; state: string; industry: string; stage: string; capital: string;
  matches: boolean; closed: boolean; saved: boolean;
};

const sel = "h-10 w-full rounded-lg border border-border bg-background px-3 text-sm";

function Select({ label, name, value, options }: { label: string; name: string; value: string; options: { value: string; label: string }[] }) {
  return (
    <div>
      <label htmlFor={name} className="mb-1 block text-xs font-medium">{label}</label>
      <select id={name} name={name} defaultValue={value} className={sel}>
        <option value="">Any</option>
        {options.map((o) => (<option key={o.value} value={o.value}>{o.label}</option>))}
      </select>
    </div>
  );
}

export function FundingFilters({ v }: { v: FilterValues }) {
  return (
    <form method="get" className="space-y-3 rounded-2xl border border-border bg-background p-4">
      <input type="hidden" name="idea" value={v.idea} />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <Select label="Funding type" name="type" value={v.type} options={FUNDING_TYPE_VALUES.map((t) => ({ value: t, label: FUNDING_TYPE_LABELS[t] }))} />
        <Select label="State" name="state" value={v.state} options={INDIAN_STATES.map((x) => ({ value: x, label: x }))} />
        <Select label="Industry" name="industry" value={v.industry} options={INDUSTRIES.map((x) => ({ value: x, label: x }))} />
        <Select label="Startup stage" name="stage" value={v.stage} options={STAGES} />
        <div>
          <label htmlFor="capital" className="mb-1 block text-xs font-medium">Capital you need (₹)</label>
          <input id="capital" name="capital" type="number" min={0} step={1000} defaultValue={v.capital} className={sel} />
        </div>
      </div>
      <div className="flex flex-wrap gap-4 text-sm">
        <label className="flex items-center gap-2"><input type="checkbox" name="matches" value="1" defaultChecked={v.matches} />Only listings that fit my profile</label>
        <label className="flex items-center gap-2"><input type="checkbox" name="saved" value="1" defaultChecked={v.saved} />Only saved</label>
        <label className="flex items-center gap-2"><input type="checkbox" name="closed" value="1" defaultChecked={v.closed} />Include closed deadlines</label>
      </div>
      <div className="flex gap-2">
        <Button type="submit" variant="accent" size="sm">Apply filters</Button>
        <Button asChild variant="outline" size="sm"><Link href={"/dashboard/funding?idea=" + v.idea}>Reset</Link></Button>
      </div>
    </form>
  );
}
