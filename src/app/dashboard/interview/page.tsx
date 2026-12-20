import type { Metadata } from "next";
import { requireUser } from "@/lib/auth/guards";
import { resolveIdea } from "@/lib/ideas/resolve";
import { aiConfigured } from "@/lib/ai/provider";
import { sttConfigured } from "@/lib/ai/stt";
import { answeredCount, type Answers } from "@/lib/ai/interview";
import type { Review } from "@/lib/interview/review";
import { AnswersPanel } from "@/components/interview/answers-panel";
import { CallRoom } from "@/components/call/call-room";
import { ConversationLog, ReviewPanel, DeleteAllRecordings, type LogMessage, type VideoInfo } from "@/components/interview/conversation-log";
import type { SearchParams } from "@/types";

export const metadata: Metadata = { title: "AI interview" };
export const maxDuration = 120;

export default async function Page({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const { supabase, user, profile } = await requireUser();
  const r = await resolveIdea(supabase, typeof sp.idea === "string" ? sp.idea : null, "/dashboard/interview", "AI interview");
  if (!r.idea) return r.node;
  const idea = r.idea;

  const { data: interview } = await supabase.from("interviews").select("id,status,answers,review").eq("idea_id", idea.id).maybeSingle();
  let messages: LogMessage[] = [];
  if (interview) {
    const { data: rows } = await supabase.from("interview_messages").select("id,role,content").eq("interview_id", interview.id).order("created_at", { ascending: true });
    messages = (rows ?? []) as LogMessage[];
  }
  const [vidRes, consRes] = await Promise.all([
    supabase.from("video_answers").select("id,message_id,duration_seconds,feedback,storage_path").eq("idea_id", idea.id).eq("status", "submitted").order("created_at", { ascending: true }),
    supabase.from("consents").select("id", { count: "exact", head: true }).eq("user_id", user.id).eq("purpose", "recording"),
  ]);
  const videos: VideoInfo[] = (vidRes.data ?? []).map((v) => ({
    id: v.id as string, messageId: (v.message_id as string | null) ?? null, duration: Number(v.duration_seconds),
    feedback: (v.feedback as string | null) ?? null, hasFile: Boolean(v.storage_path),
  }));
  const answers = (interview?.answers ?? {}) as Answers;
  const lastQuestion = [...messages].reverse().find((m) => m.role === "assistant")?.content ?? null;
  const aiReady = aiConfigured();

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-primary">{idea.title}: AI interview</h1>
        <p className="text-sm text-muted-foreground">Join a video call with the AI interviewer, or answer in writing. Your answers save automatically and you can resume any time.</p>
      </div>
      {vidRes.error && <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-800">Recordings could not be loaded. Make sure the video-interview database migration has been run.</p>}
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <CallRoom userName={profile?.full_name ?? "You"} ideaId={idea.id} userId={user.id} question={lastQuestion} hasMessages={messages.length > 0}
            sttReady={sttConfigured()} aiReady={aiReady} consented={(consRes.count ?? 0) > 0} />
          <ConversationLog messages={messages} videos={videos} />
          <DeleteAllRecordings count={videos.filter((v) => v.hasFile).length} />
        </div>
        <div className="space-y-4">
          <AnswersPanel ideaId={idea.id} answers={answers} completed={interview?.status === "completed"} />
          <ReviewPanel ideaId={idea.id} review={(interview?.review ?? null) as Review | null} canGenerate={answeredCount(answers) >= 3} aiReady={aiReady} />
        </div>
      </div>
    </div>
  );
}
