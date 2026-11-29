import type { Metadata } from "next";
import { requireUser } from "@/lib/auth/guards";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatINR } from "@/lib/utils";

export const metadata: Metadata = { title: "Dashboard" };

export default async function Page() {
  const { profile } = await requireUser();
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
        <CardHeader><CardTitle>Get started</CardTitle></CardHeader>
        <CardContent className="text-sm text-muted-foreground">
          You have no business ideas yet. Idea creation and the AI interview arrive in the next module.
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>Your profile</CardTitle></CardHeader>
        <CardContent>
          <dl className="grid gap-3 text-sm sm:grid-cols-2">
            {rows.map(([k, v]) => (
              <div key={k}><dt className="text-muted-foreground">{k}</dt><dd className="font-medium capitalize-first">{v}</dd></div>
            ))}
          </dl>
        </CardContent>
      </Card>
    </div>
  );
}
