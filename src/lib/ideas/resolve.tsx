import Link from "next/link";
import type { ReactNode } from "react";
import { notFound, redirect } from "next/navigation";
import type { SupabaseClient } from "@supabase/supabase-js";
import { Button } from "@/components/ui/button";

export async function resolveIdea(
  supabase: SupabaseClient, ideaId: string | null, basePath: string, heading: string
): Promise<{ idea?: { id: string; title: string }; node?: ReactNode }> {
  if (!ideaId) {
    const { data } = await supabase
      .from("business_ideas").select("id,title").neq("status", "archived").order("created_at", { ascending: false });
    if (!data || data.length === 0) {
      return {
        node: (
          <div className="space-y-3">
            <h1 className="text-2xl font-bold text-primary">{heading}</h1>
            <p className="text-sm text-muted-foreground">Add a business idea first.</p>
            <Button asChild variant="accent"><Link href="/dashboard/ideas">Add an idea</Link></Button>
          </div>
        ),
      };
    }
    if (data.length === 1) redirect(basePath + (basePath.includes("?") ? "&" : "?") + "idea=" + data[0].id);
    return {
      node: (
        <div className="space-y-3">
          <h1 className="text-2xl font-bold text-primary">Choose an idea</h1>
          {data.map((i) => (
            <Link key={i.id} href={basePath + (basePath.includes("?") ? "&" : "?") + "idea=" + i.id}
              className="block rounded-xl border border-border bg-background p-4 hover:bg-muted">{i.title}</Link>
          ))}
        </div>
      ),
    };
  }
  const { data: idea } = await supabase.from("business_ideas").select("id,title").eq("id", ideaId).maybeSingle();
  if (!idea) notFound();
  return { idea };
}
