import { createClient } from "@/lib/supabase/server";
import { aiConfigured } from "@/lib/ai/provider";
import { adminConfigured } from "@/lib/supabase/admin";
import { emailConfigured } from "@/lib/outreach/email";
import { searchConfigured } from "@/lib/outreach/search";
import { AgentPanel, ReviewQueue, type Candidate, type QueueItem } from "./agent-ui";

export async function AgentSection({ ideaId, userId, userEmail }: { ideaId: string; userId: string; userEmail: string }) {
  const supabase = await createClient();
  const [cRes, mRes] = await Promise.all([
    supabase.from("outreach_candidates").select("id,organization,investor_type,email,linkedin_url,website_url,source_url,evidence")
      .eq("idea_id", ideaId).eq("user_id", userId).eq("status", "suggested").order("created_at", { ascending: false }).limit(50),
    supabase.from("outreach_messages").select("id,contact_id,subject,body").eq("user_id", userId).eq("channel", "email").eq("status", "draft")
      .order("created_at", { ascending: false }).limit(30),
  ]);
  const candidates = (cRes.data ?? []) as Candidate[];
  const msgs = mRes.data ?? [];
  let queue: QueueItem[] = [];
  if (msgs.length) {
    const { data: cs } = await supabase.from("outreach_contacts").select("id,organization,email,do_not_contact")
      .eq("idea_id", ideaId).eq("user_id", userId).in("id", [...new Set(msgs.map((m) => m.contact_id as string))]);
    const byId = new Map((cs ?? []).map((c) => [c.id as string, c]));
    queue = msgs.flatMap((m) => {
      const c = byId.get(m.contact_id as string);
      if (!c || !c.email || c.do_not_contact) return [];
      return [{ messageId: m.id as string, contactId: c.id as string, organization: c.organization as string, email: c.email as string, subject: (m.subject as string | null) ?? "", body: m.body as string }];
    });
  }
  return (
    <div className="space-y-5">
      <AgentPanel ideaId={ideaId} candidates={candidates} searchReady={searchConfigured()} aiReady={aiConfigured()} loadError={Boolean(cRes.error)} />
      <ReviewQueue items={queue} emailReady={emailConfigured() && adminConfigured()} userEmail={userEmail} />
    </div>
  );
}
