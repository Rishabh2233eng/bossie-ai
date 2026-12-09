import { cn } from "@/lib/utils";

const base =
  "w-full rounded-xl border border-border bg-background px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 disabled:cursor-not-allowed disabled:bg-muted disabled:opacity-70";

export function Field({
  label, name, hint, className, ...props
}: React.InputHTMLAttributes<HTMLInputElement> & { label: string; name: string; hint?: string }) {
  return (
    <div className={className}>
      <label htmlFor={name} className="mb-1.5 block text-sm font-medium text-primary">{label}</label>
      <input id={name} name={name} className={base} {...props} />
      {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

export function SelectField({
  label, name, options, defaultValue, placeholder = "Skip / prefer not to say", className,
}: {
  label: string; name: string; options: { value: string; label: string }[];
  defaultValue?: string | null; placeholder?: string; className?: string;
}) {
  return (
    <div className={className}>
      <label htmlFor={name} className="mb-1.5 block text-sm font-medium text-primary">{label}</label>
      <select id={name} name={name} defaultValue={defaultValue ?? ""} className={cn(base, "h-10")}>
        <option value="">{placeholder}</option>
        {options.map((o) => (<option key={o.value} value={o.value}>{o.label}</option>))}
      </select>
    </div>
  );
}

export function FormMessage({ error, success }: { error?: string; success?: string }) {
  if (error) {
    return (
      <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
        <span aria-hidden className="mr-1 font-semibold">!</span>{error}
      </p>
    );
  }
  if (success) {
    return (
      <p role="status" className="rounded-xl border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-800">
        <span aria-hidden className="mr-1 font-semibold">✓</span>{success}
      </p>
    );
  }
  return null;
}
