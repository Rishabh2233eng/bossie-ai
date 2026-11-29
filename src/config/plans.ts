// Initial test prices (hypotheses, not validated market prices).
// Module 9 moves these into the database so admins can change them.
export type Plan = {
  id: "free" | "starter" | "professional";
  name: string;
  priceInr: number;
  tagline: string;
  features: string[];
  highlighted?: boolean;
};

export const plans: Plan[] = [
  {
    id: "free",
    name: "Free",
    priceInr: 0,
    tagline: "Try the basics with one idea.",
    features: [
      "One active business idea",
      "Limited AI interview",
      "Basic business analysis",
      "Limited report generation",
    ],
  },
  {
    id: "starter",
    name: "Starter",
    priceInr: 499,
    tagline: "Everything to plan your launch.",
    highlighted: true,
    features: [
      "More AI interviews",
      "Complete business plan",
      "Basic financial planning",
      "Branding toolkit",
      "Startup dashboard",
    ],
  },
  {
    id: "professional",
    name: "Professional",
    priceInr: 1499,
    tagline: "For founders ready to raise and scale.",
    features: [
      "Multiple business ideas",
      "Advanced AI analysis",
      "Financial projections",
      "Pitch deck generation",
      "Advanced funding discovery",
      "Expanded AI usage",
      "Priority support",
    ],
  },
];
