export type Cat = "idea" | "customers" | "money" | "launch";
export type Answer = 0 | 1 | 2;
export const CATS: Record<Cat, string> = { idea: "Idea clarity", customers: "Customer insight", money: "Money and funding", launch: "Launch plan" };
export type Q = { id: string; cat: Cat; q: string; tip: string };

export const QUESTIONS: Q[] = [
  { id: "i1", cat: "idea", q: "Can you explain your idea in one clear sentence?", tip: "Use the AI interview to turn a rough idea into one sharp sentence." },
  { id: "i2", cat: "idea", q: "Can you name the specific problem it solves?", tip: "The interview keeps digging until the problem is concrete." },
  { id: "i3", cat: "idea", q: "Do you know what makes you different from the alternatives?", tip: "The analysis maps competitors and suggests a unique selling point." },
  { id: "c1", cat: "customers", q: "Can you describe your ideal customer in detail?", tip: "Your analysis builds customer profiles you can test with real people." },
  { id: "c2", cat: "customers", q: "Have you talked to at least five possible customers?", tip: "Talk to five people this week. Your analysis suggests what to ask." },
  { id: "c3", cat: "customers", q: "Do you know where you would find your first 10 customers?", tip: "The marketing toolkit drafts first-customer ideas and posts." },
  { id: "m1", cat: "money", q: "Do you know roughly what it costs to get started?", tip: "The financial planner turns your costs into a 12-month estimate." },
  { id: "m2", cat: "money", q: "Do you know your price and what each sale costs you?", tip: "Your model shows break-even and what each sale really earns." },
  { id: "m3", cat: "money", q: "Do you know how much funding, if any, you need?", tip: "The model works out your funding gap, and funding discovery shows where to look." },
  { id: "l1", cat: "launch", q: "Do you have a rough launch date and next steps?", tip: "The action plan turns your analysis into tasks with deadlines." },
  { id: "l2", cat: "launch", q: "Do you know which registrations or licences you may need?", tip: "Your analysis lists commonly relevant ones to check with official sources." },
  { id: "l3", cat: "launch", q: "Could you pitch it today with a plan or deck?", tip: "Generate a business plan and a 12-slide deck you can edit and export." },
];

export function score(a: (Answer | null)[]) {
  const val = (i: number) => a[i] ?? 0;
  const cats = {} as Record<Cat, number>;
  for (const c of Object.keys(CATS) as Cat[]) {
    const idx = QUESTIONS.map((q, i) => (q.cat === c ? i : -1)).filter((i) => i >= 0);
    cats[c] = Math.round((idx.reduce((s, i) => s + val(i), 0) / (idx.length * 2)) * 100);
  }
  const total = Math.round((QUESTIONS.reduce((s, _q, i) => s + val(i), 0) / (QUESTIONS.length * 2)) * 100);
  const priorities = QUESTIONS.map((q, i) => ({ q, v: val(i), i })).filter((x) => x.v < 2)
    .sort((x, y) => x.v - y.v || x.i - y.i).slice(0, 3).map((x) => x.q);
  const level = total < 35 ? "Just starting" : total < 60 ? "Taking shape" : total < 80 ? "Almost launch-ready" : "Ready to launch";
  return { total, cats, priorities, level };
}
