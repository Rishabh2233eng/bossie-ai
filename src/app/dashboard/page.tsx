import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/auth/guards";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { formatINR } from "@/lib/utils";

export const metadata: Metadata = { title: "Dashboard" };

export default async function Page() {
  const { supabase, profile } = await requireUser();
  const { data } = await supabase
    .from("business_ideas").select("id,title").neq("status", "archived").order("created_at", { ascending: false }).limit(5);
  const ideas = data ?? [];
  const rows: [string, string][] = [
    ["Location", [profile?.city, profile?.state].filter(Boolean).join(", ") || "Not provided"],
    ["Business stage", profile?.business_stage ?? "Not provided"],
    ["Experience", profile?.experience_level ?? "Not provided"],
    ["Industry of interest", profile?.industry ?? "Not provided"],
    ["Approximate budget", profile?.budget_inr != null ? formatINR(Number(profile.budget_inr)) : "Not provided"],
  ];
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-primary">Welcome, {profile?.full_name ?? "founder"}</h1>
      <Card>
        <CardHeader><CardTitle>Your ideas</CardTitle></CardHeader>
        <CardContent className="space-y-3 text-sm">
          {ideas.length === 0 ? (
            <>
              <p className="text-muted-foreground">You have no business ideas yet.</p>
              <Button asChild variant="accent"><Link href="/dashboard/ideas">Add your first idea</Link></Button>
            </>
          ) : (
            <ul className="space-y-2">
              {ideas.map((i) => (
                <li key={i.id}><Link className="text-accent hover:underline" href={"/dashboard/interview?idea=" + i.id}>{i.title}</Link></li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>Your profile</CardTitle></CardHeader>
        <CardContent>
          <dl className="grid gap-3 text-sm sm:grid-cols-2">
            {rows.map(([k, v]) => (
              <div key={k}><dt className="text-muted-foreground">{k}</dt><dd className="font-medium">{v}</dd></div>
            ))}
          </dl>
        </CardContent>
      </Card>
    </div>
  );
}
