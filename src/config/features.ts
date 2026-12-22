import { MessageSquare, FileText, Palette, Calculator, Presentation, Landmark, ListChecks, Send, type LucideIcon } from "lucide-react";

export type Feature = { icon: LucideIcon; title: string; body: string };

export const features: Feature[] = [
  { icon: MessageSquare, title: "AI founder interview", body: "A call with an AI interviewer that asks one question at a time and remembers your answers." },
  { icon: FileText, title: "Business analysis and plan", body: "An 18-section report and a business plan, with every claim labelled by how reliable it is." },
  { icon: Calculator, title: "Financial planning", body: "Transparent formulas, break-even, cash flow and three scenarios in rupees." },
  { icon: Palette, title: "Brand and marketing", body: "Names, colours, taglines, posts, emails and website copy for your startup." },
  { icon: Presentation, title: "Pitch deck", body: "A 12-slide investor deck you can edit and export as PDF or PowerPoint." },
  { icon: Landmark, title: "Funding discovery", body: "Indian funding programmes checked against official sources, matched to your profile." },
  { icon: Send, title: "Investor outreach", body: "Find investors, review personal messages written for each, send and track replies." },
  { icon: ListChecks, title: "Startup roadmap", body: "Tasks, milestones and next-step recommendations tracked on your dashboard." },
];
