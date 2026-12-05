import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/guards";
import { aiConfigured } from "@/lib/ai/provider";
import { ChatWindow, type Msg } from "@/components/interview/chat-window";
import { AnswersPanel } from "@/components/interview/answers-panel";
import { Button } from "@/components/ui/button";
import type { Answers } from "@/lib/ai/interview";
import type { SearchParams } from "@/types";

export const metadata: Metadata = { title: "AI Interview" };

export default async function Page({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const ideaId = typeof sp.idea === "string" ? sp.idea : null;
  const { supabase } = await requireUser();

  if (!ideaId) {
    const { data } = await supabase
      .from("business_ideas").select("id,title").neq("status", "archived").order("created_at", { ascending: false });
    if (!data || data.length === 0) {
      return (
        <div className="space-y-3">
          <h1 className="text-2xl font-bold text-primary">AI interview</h1>
          <p className="text-sm text-muted-foreground">Add a business idea first, then the interview starts.</p>
          <Button asChild variant="accent"><Link href="/dashboard/ideas">Add an idea</Link></Button>
        </div>
      );
    }
    if (data.length === 1) redirect("/dashboard/interview?idea=" + data[0].id);
    return (
      <div className="space-y-3">
        <h1 className="text-2xl font-bold text-primary">Choose an idea</h1>
        {data.map((i) => (
          <Link key={i.id} href={"/dashboard/interview?idea=" + i.id}
            className="block rounded-xl border border-border bg-background p-4 hover:bg-muted">{i.title}</Link>
        ))}
      </div>
    );
  }

  const { data: idea } = await supabase
    .from("business_ideas").select("id,title").eq("id", ideaId).maybeSingle();
  if (!idea) notFound();

  const { data: interview } = await supabase
    .from("interviews").select("id,status,answers").eq("idea_id", idea.id).maybeSingle();

  let messages: Msg[] = [];
  if (interview) {
    const { data: rows } = await supabase
      .from("interview_messages").select("id,role,content").eq("interview_id", interview.id)
      .order("created_at", { ascending: true });
    messages = (rows ?? []) as Msg[];
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-primary">{idea.title}</h1>
        <p className="text-sm text-muted-foreground">Your answers save automatically. You can leave and resume any time.</p>
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <ChatWindow ideaId={idea.id} messages={messages} aiReady={aiConfigured()} />
        </div>
        <AnswersPanel ideaId={idea.id} answers={(interview?.answers ?? {}) as Answers} completed={interview?.status === "completed"} />
      </div>
    </div>
  );
}
