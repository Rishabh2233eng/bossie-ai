import { cn } from "@/lib/utils";

export function Section({
  id, title, subtitle, eyebrow, children, muted,
}: {
  id?: string;
  title?: string;
  subtitle?: string;
  eyebrow?: string;
  children: React.ReactNode;
  muted?: boolean;
}) {
  return (
    <section id={id} className={cn("py-16 md:py-24", muted && "bg-muted")}>
      <div className="mx-auto max-w-6xl px-4">
        {title && (
          <div className="mx-auto mb-12 max-w-2xl text-center">
            {eyebrow && <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-accent">{eyebrow}</p>}
            <h2 className="text-3xl font-bold tracking-tight text-primary md:text-4xl">{title}</h2>
            {subtitle && <p className="mt-3 text-base text-muted-foreground">{subtitle}</p>}
          </div>
        )}
        <div className="reveal">{children}</div>
      </div>
    </section>
  );
}
