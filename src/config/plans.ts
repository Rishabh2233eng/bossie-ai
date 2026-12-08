// Fallback shown only if the plans table cannot be read. The database is the source of truth.
export type Plan = {
  id: string;
  name: string;
  priceInr: number;
  tagline: string;
  features: string[];
  highlighted?: boolean;
};

export const plans: Plan[] = [
  { id: "free", name: "Free", priceInr: 0, tagline: "Try the basics with one idea.",
    features: ["One active business idea", "AI interview (30 AI messages per day)", "Business analysis (1 report per day)", "Startup dashboard and task tracking"] },
  { id: "starter", name: "Starter", priceInr: 499, tagline: "Everything to plan your launch.", highlighted: true,
    features: ["One active business idea", "100 AI messages and 3 reports per day", "Business plan with PDF export", "Financial planning", "Branding and marketing toolkit", "Funding discovery"] },
  { id: "professional", name: "Professional", priceInr: 1499, tagline: "For founders ready to raise and scale.",
    features: ["Up to 5 active business ideas", "300 AI messages and 10 reports per day", "Everything in Starter", "Pitch deck with PDF and PowerPoint export"] },
];
