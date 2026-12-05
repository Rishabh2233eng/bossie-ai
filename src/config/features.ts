import {
  MessageSquare, FileText, Palette, Calculator, Presentation,
  Landmark, ListChecks, ShieldCheck, type LucideIcon,
} from "lucide-react";

export type Feature = { icon: LucideIcon; title: string; body: string };

export const features: Feature[] = [
  { icon: MessageSquare, title: "AI founder interview", body: "An adaptive interviewer asks one relevant question at a time and remembers your answers." },
  { icon: ShieldCheck, title: "Business analysis", body: "A structured report covering market, competitors, SWOT, risks and feasibility, with claims labelled by source." },
  { icon: FileText, title: "Business plan", body: "Generate a professional plan and export it as a PDF." },
  { icon: Palette, title: "Brand toolkit", body: "Name ideas, colours, typography, taglines and logo concepts for your startup." },
  { icon: Calculator, title: "Financial planning", body: "Transparent formulas, break-even, cash flow and three scenarios in rupees." },
  { icon: Presentation, title: "Pitch deck", body: "A 10 to 12 slide investor deck you can edit and export." },
  { icon: Landmark, title: "Funding discovery", body: "Match your profile against Indian funding listings that are verified against official sources." },
  { icon: ListChecks, title: "Startup roadmap", body: "Tasks, milestones and next-step recommendations tracked on your dashboard." },
];
