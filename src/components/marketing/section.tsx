import { cn } from "@/lib/utils";

export function Section({
  id, title, subtitle, children, muted,
}: {
  id?: string;
  title?: string;
  subtitle?: string;
  children: React.ReactNode;
  muted?: boolean;
}) {
  return (
    <section id={id} className={cn("py-16 md:py-20", muted && "bg-muted")}>
      <div className="mx-auto max-w-6xl px-4">
        {title && (
          <div className="mx-auto mb-10 max-w-2xl text-center">
            <h2 className="text-3xl font-bold tracking-tight text-primary">{title}</h2>
            {subtitle && <p className="mt-3 text-muted-foreground">{subtitle}</p>}
          </div>
        )}
        {children}
      </div>
    </section>
  );
}
