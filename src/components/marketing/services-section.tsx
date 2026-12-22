import { Landmark, Send, Video, FileText, Calculator, Palette, type LucideIcon } from "lucide-react";
import { Section } from "./section";
import { cn } from "@/lib/utils";

const services: { icon: LucideIcon; title: string; body: string; hot?: boolean }[] = [
  { icon: Landmark, hot: true, title: "Funding discovery", body: "Browse Indian grants, schemes and programmes checked against official sources, matched to your profile with clear reasons for every match." },
  { icon: Send, hot: true, title: "Investor outreach", body: "Find angel networks, funds and accelerators. Get a personal email and LinkedIn message written for each, review it, send it, and track every reply." },
  { icon: Video, title: "AI video interview", body: "Talk through your idea on a call with an AI interviewer, invite a co-founder, and get feedback on your answers." },
  { icon: FileText, title: "Business plan and pitch deck", body: "Generate a plan and a 12-slide investor deck you can edit and export as PDF or PowerPoint." },
  { icon: Calculator, title: "Financial model", body: "Break-even, cash flow and funding gap in rupees, with three clear scenarios and visible formulas." },
  { icon: Palette, title: "Brand and marketing", body: "Names, colours, taglines, social posts and website copy ready to use." },
];

export function ServicesSection() {
  return (
    <Section id="services" eyebrow="Everything in one place" title="From first idea to your first investor conversation" subtitle="One platform for the work that usually takes weeks of tools, templates and cold emails.">
      <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        {services.map(({ icon: Icon, title, body, hot }) => (
          <div key={title} className={cn("group relative overflow-hidden rounded-2xl border p-6 transition-all duration-200 hover:-translate-y-1 hover:shadow-xl",
            hot ? "border-transparent bg-linear-to-br from-primary via-[#102a5c] to-[#1e3a8a] text-white" : "border-border bg-background")}>
            <span className={cn("flex h-11 w-11 items-center justify-center rounded-xl", hot ? "bg-white/15 text-sky-200" : "bg-accent-soft text-accent")}><Icon className="h-5 w-5" /></span>
            <h3 className={cn("mt-5 text-lg font-semibold", hot ? "text-white" : "text-primary")}>{title}</h3>
            <p className={cn("mt-2 text-sm", hot ? "text-white/80" : "text-muted-foreground")}>{body}</p>
          </div>
        ))}
      </div>
    </Section>
  );
}
