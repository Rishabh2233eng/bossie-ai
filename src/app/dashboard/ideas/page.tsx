import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/auth/guards";
import { IdeaForm } from "@/components/ideas/idea-form";
import { archiveIdeaAction } from "./actions";
import { getEntitlements } from "@/lib/billing/entitlements";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata: Metadata = { title: "Ideas" };

export default async function Page() {
  const { supabase, user } = await requireUser();
  const ent = await getEntitlements(supabase, user.id);
  const { data } = await supabase
    .from("business_ideas").select("id,title,description,status")
    .neq("status", "archived").order("created_at", { ascending: false });
  const ideas = data ?? [];
  const atLimit = ideas.length >= ent.maxIdeas;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-primary">Your business ideas</h1>

      {ideas.length === 0 && <p className="text-sm text-muted-foreground">You have no ideas yet. Add your first one below.</p>}
      {ideas.map((i) => (
        <Card key={i.id}>
          <CardHeader><CardTitle>{i.title}</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <p className="line-clamp-3 text-sm text-muted-foreground">{i.description}</p>
            <div className="flex gap-2">
              <Button asChild variant="accent" size="sm"><Link href={"/dashboard/interview?idea=" + i.id}>Open interview</Link></Button>
              <form action={archiveIdeaAction}>
                <input type="hidden" name="id" value={i.id} />
                <Button type="submit" variant="outline" size="sm">Archive</Button>
              </form>
            </div>
          </CardContent>
        </Card>
      ))}

      <Card>
        <CardHeader><CardTitle>Add a new idea</CardTitle></CardHeader>
        <CardContent>
          {atLimit ? (
            <p className="text-sm text-muted-foreground">
              Your {ent.planName} plan allows {ent.maxIdeas} active idea{ent.maxIdeas === 1 ? "" : "s"}. Archive an idea to add another, or{" "}
              <Link href="/dashboard/billing" className="text-accent hover:underline">view plans</Link>.
            </p>
          ) : <IdeaForm />}
        </CardContent>
      </Card>
    </div>
  );
}
