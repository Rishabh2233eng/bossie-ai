import { Landmark, Send, Video, FileText, Calculator, Palette, ListChecks, type LucideIcon } from "lucide-react";
import { Section } from "./section";
import { cn } from "@/lib/utils";

function Tile({ icon: Icon, title, body, className, children }: { icon: LucideIcon; title: string; body: string; className?: string; children?: React.ReactNode }) {
  return (
    <div className={cn("group relative flex flex-col overflow-hidden rounded-3xl border border-border bg-background p-6 shadow-[var(--shadow-card)] transition-all duration-300 hover:-translate-y-1 hover:border-accent/60 hover:shadow-2xl", className)}>
      <div aria-hidden className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-accent/15 blur-2xl transition-opacity group-hover:opacity-100" />
      <span className="relative flex h-11 w-11 items-center justify-center rounded-2xl bg-linear-to-br from-accent to-hero-end text-white shadow-lg shadow-accent/30"><Icon className="h-5 w-5" /></span>
      <h3 className="relative mt-5 text-xl font-bold text-primary">{title}</h3>
      <p className="relative mt-2 text-sm text-muted-foreground">{body}</p>
      {children && <div className="relative mt-5">{children}</div>}
    </div>
  );
}
const pill = "rounded-full border border-border bg-muted px-3 py-1 text-xs text-primary";

export function ServicesSection() {
  return (
    <Section id="services" eyebrow="Everything in one place" title="From first idea to your first investor conversation" subtitle="One platform for the work that usually takes weeks of tools, templates and cold emails.">
      <div className="grid gap-5 md:grid-cols-6">
        <Tile className="md:col-span-3" icon={Landmark} title="Funding discovery" body="Indian grants, schemes and programmes checked against official sources, matched to your profile with a clear reason for every match.">
          <div className="flex flex-wrap gap-2">{["Grants", "Government schemes", "Incubators", "Accelerators", "Angel networks", "VC funds"].map((c) => (<span key={c} className={pill}>{c}</span>))}</div>
        </Tile>
        <Tile className="md:col-span-3" icon={Send} title="Investor outreach" body="Find investors, get a personal email and LinkedIn message written for each, review it, send it, and track every reply.">
          <div className="flex flex-wrap items-center gap-2 text-xs font-medium"><span className="rounded-full bg-amber-50 px-3 py-1 text-amber-900">Drafted</span><span aria-hidden className="text-muted-foreground">→</span><span className="rounded-full bg-blue-50 px-3 py-1 text-blue-800">Sent</span><span aria-hidden className="text-muted-foreground">→</span><span className="rounded-full bg-green-50 px-3 py-1 text-green-800">Replied</span></div>
        </Tile>
        <Tile className="md:col-span-2" icon={Video} title="AI video interview" body="Talk through your idea on a call with an AI interviewer, invite a co-founder, and get feedback on your answers." />
        <Tile className="md:col-span-2" icon={FileText} title="Plan and pitch deck" body="A business plan and a 12-slide investor deck you can edit and export as PDF or PowerPoint." />
        <Tile className="md:col-span-2" icon={Calculator} title="Financial model" body="Break-even, cash flow and funding gap in rupees, with three scenarios.">
          <div aria-hidden className="flex h-14 items-end gap-1.5">{[30, 42, 38, 55, 64, 78, 90].map((h) => (<span key={h} className="flex-1 rounded-t bg-linear-to-t from-accent to-hero-end" style={{ height: h + "%" }} />))}</div>
        </Tile>
        <Tile className="md:col-span-3" icon={Palette} title="Brand and marketing" body="Names, colours, taglines, social posts, emails and website copy, ready to use." />
        <Tile className="md:col-span-3" icon={ListChecks} title="Action plan" body="Turn every next step into a task with a deadline, and watch your startup progress grow." />
      </div>
    </Section>
  );
}
