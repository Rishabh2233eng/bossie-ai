import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/auth/guards";
import { logAudit } from "@/lib/audit";
import { UserActions } from "@/components/admin/user-actions";
import { Button } from "@/components/ui/button";
import { cleanSearch, pageRange } from "@/lib/admin/helpers";
import { cn } from "@/lib/utils";
import type { SearchParams } from "@/types";

export const metadata: Metadata = { title: "Users (admin)" };
const SIZE = 25;

export default async function Page({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const { supabase, user } = await requireAdmin();
  const q = cleanSearch(sp.q);
  const { page, from, to } = pageRange(sp.p, SIZE);
  await logAudit({ actorId: user.id, action: "admin.view_users", entityType: "user_list", meta: { searched: Boolean(q), page } });

  let query = supabase
    .from("profiles")
    .select("id,full_name,email,state,city,onboarding_completed,created_at,suspended,suspended_reason", { count: "exact" })
    .order("created_at", { ascending: false }).range(from, to);
  if (q) query = query.or("email.ilike.*" + q + "*,full_name.ilike.*" + q + "*");
  const { data, error, count } = await query;
  const rows = data ?? [];
  const ids = rows.map((r) => r.id as string);

  const [rolesRes, subsRes] = ids.length
    ? await Promise.all([
        supabase.from("user_roles").select("user_id").eq("role", "admin").in("user_id", ids),
        supabase.from("subscriptions").select("user_id,plan_code,status").in("user_id", ids),
      ])
    : [{ data: [] }, { data: [] }];
  const admins = new Set((rolesRes.data ?? []).map((r) => r.user_id as string));
  const subs = new Map((subsRes.data ?? []).map((s) => [s.user_id as string, s]));
  const total = count ?? 0;
  const link = (p: number) => "/admin/users?p=" + p + (q ? "&q=" + encodeURIComponent(q) : "");

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-primary">Users</h1>
        <p className="text-sm text-muted-foreground">{total} account(s){q ? " matching your search" : ""}. This page shows personal data, so use it only for support and administration.</p>
      </div>
      <form method="get" className="flex gap-2">
        <input name="q" defaultValue={q} placeholder="Search by name or email" aria-label="Search users"
          className="h-10 w-full max-w-sm rounded-lg border border-border bg-background px-3 text-sm" />
        <Button type="submit" variant="accent">Search</Button>
        {q && <Button asChild variant="outline"><Link href="/admin/users">Clear</Link></Button>}
      </form>
      {error && error.code !== "PGRST103" && (
        <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">Could not load users. Make sure the Module 10 migration has been run.</p>
      )}
      {rows.length === 0 && !error && <p className="rounded-2xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">No users found.</p>}
      <ul className="space-y-2">
        {rows.map((r) => {
          const id = r.id as string;
          const s = subs.get(id);
          return (
            <li key={id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-background p-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">{r.full_name ?? "(no name)"} <span className="text-muted-foreground">· {r.email}</span></p>
                <p className="text-xs text-muted-foreground">
                  Joined {new Date(r.created_at as string).toLocaleDateString("en-IN")}
                  {[r.city, r.state].filter(Boolean).length > 0 && " · " + [r.city, r.state].filter(Boolean).join(", ")}
                  {" · "}{r.onboarding_completed ? "onboarded" : "not onboarded"}
                  {s && " · subscription: " + s.plan_code + " (" + s.status + ")"}
                </p>
                {r.suspended && <p className="text-xs text-red-700">Suspended{r.suspended_reason ? ": " + r.suspended_reason : ""}</p>}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {admins.has(id) && <span className={cn("rounded-full bg-blue-50 px-2 py-0.5 text-xs font-medium text-blue-800")}>admin</span>}
                <UserActions id={id} suspended={r.suspended === true} isAdmin={admins.has(id)} isSelf={id === user.id} />
              </div>
            </li>
          );
        })}
      </ul>
      <div className="flex items-center gap-3 text-sm">
        {page > 1 && <Link className="text-accent hover:underline" href={link(page - 1)}>Previous</Link>}
        <span className="text-muted-foreground">Page {page}</span>
        {to + 1 < total && <Link className="text-accent hover:underline" href={link(page + 1)}>Next</Link>}
      </div>
    </div>
  );
}
