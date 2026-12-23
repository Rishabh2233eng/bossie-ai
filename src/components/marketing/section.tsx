import { cn } from "@/lib/utils";

export function Section({ id, title, subtitle, eyebrow, children, muted }: {
  id?: string; title?: string; subtitle?: string; eyebrow?: string; children: React.ReactNode; muted?: boolean;
}) {
  return (
    <section id={id} className={cn("relative py-20 md:py-28", muted && "bg-muted/60")}>
      <div className="mx-auto max-w-6xl px-4">
        {title && (
          <div className="mx-auto mb-14 max-w-3xl text-center">
            {eyebrow && <p className="mb-4 inline-flex rounded-full border border-border bg-accent-soft px-3 py-1 text-xs font-semibold uppercase tracking-widest text-accent">{eyebrow}</p>}
            <h2 className="text-3xl font-extrabold tracking-tight text-primary md:text-5xl">{title}</h2>
            {subtitle && <p className="mt-4 text-base text-muted-foreground md:text-lg">{subtitle}</p>}
          </div>
        )}
        <div className="reveal">{children}</div>
      </div>
    </section>
  );
}
