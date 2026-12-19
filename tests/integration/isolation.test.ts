import { describe, it, expect, beforeAll, afterAll, vi } from "vitest";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

vi.setConfig({ testTimeout: 30000, hookTimeout: 120000 });

const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL;
const ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY;
const enabled = process.env.RUN_ISOLATION_TESTS === "1" && Boolean(URL_ && ANON && SERVICE);
const opts = { auth: { persistSession: false, autoRefreshToken: false } };

type U = { id: string; email: string; client: SupabaseClient };

describe.skipIf(!enabled)("data isolation (uses temporary test users)", () => {
  const stamp = Date.now();
  const password = "Isolation-Test-" + stamp;
  const created: string[] = [];
  let admin: SupabaseClient;
  let a: U;
  let b: U;
  let c: U;
  let ideaId = "";
  const blob = () => new Blob([new Uint8Array(3000)], { type: "video/webm" });

  async function makeUser(tag: string): Promise<U> {
    const email = "isolation-" + stamp + "-" + tag + "@example.com";
    const { data, error } = await admin.auth.admin.createUser({
      email, password, email_confirm: true,
      user_metadata: { full_name: "Isolation " + tag, consent_at: new Date().toISOString(), policy_version: "test" },
    });
    if (error || !data.user) throw new Error("Could not create test user: " + error?.message);
    created.push(data.user.id);
    const client = createClient(URL_!, ANON!, opts);
    const { error: e2 } = await client.auth.signInWithPassword({ email, password });
    if (e2) throw new Error("Could not sign in test user: " + e2.message);
    return { id: data.user.id, email, client };
  }

  beforeAll(async () => {
    admin = createClient(URL_!, SERVICE!, opts);
    a = await makeUser("a");
    b = await makeUser("b");
    c = await makeUser("c-admin");
    const r = await admin.from("user_roles").insert({ user_id: c.id, role: "admin" });
    if (r.error) throw new Error("Could not make the admin test user: " + r.error.message);

    const idea = await a.client.from("business_ideas").insert({ user_id: a.id, title: "Isolation idea", description: "Private test idea" }).select("id").single();
    if (idea.error || !idea.data) throw new Error("User A could not create an idea (grants or policies missing): " + idea.error?.message);
    ideaId = idea.data.id as string;
    const task = await a.client.from("startup_tasks").insert({ idea_id: ideaId, user_id: a.id, title: "Private task" });
    if (task.error) throw new Error("User A could not create a task: " + task.error.message);
    await admin.from("payments").insert({ user_id: b.id, razorpay_payment_id: "pay_iso_" + stamp, amount_paise: 100, status: "captured" });
    await admin.from("data_requests").insert({ user_id: a.id, type: "grievance", details: "isolation test request" });
  });

  afterAll(async () => {
    try {
      if (a) await admin.storage.from("interview-videos").remove([a.id + "/isolation.webm", b.id + "/isolation.webm"]);
    } catch { /* best effort */ }
    for (const id of created) await admin.auth.admin.deleteUser(id);
  });

  it("positive controls: owners can read their own data", async () => {
    const i = await a.client.from("business_ideas").select("id").eq("id", ideaId);
    expect(i.data?.length).toBe(1);
    const t = await a.client.from("startup_tasks").select("id").eq("idea_id", ideaId);
    expect(t.data?.length).toBe(1);
    const p = await b.client.from("payments").select("id").eq("user_id", b.id);
    expect(p.data?.length).toBe(1);
  });

  it("another user cannot read, change, delete or create into someone's data", async () => {
    expect((await b.client.from("business_ideas").select("id").eq("id", ideaId)).data ?? []).toEqual([]);
    expect((await b.client.from("startup_tasks").select("id").eq("idea_id", ideaId)).data ?? []).toEqual([]);
    expect((await b.client.from("business_ideas").update({ title: "hacked" }).eq("id", ideaId).select("id")).data ?? []).toEqual([]);
    expect((await b.client.from("business_ideas").delete().eq("id", ideaId).select("id")).data ?? []).toEqual([]);
    expect((await b.client.from("business_ideas").insert({ user_id: a.id, title: "planted" })).error).not.toBeNull();
    expect((await b.client.from("startup_tasks").insert({ idea_id: ideaId, user_id: b.id, title: "planted" })).error).not.toBeNull();
    const row = await admin.from("business_ideas").select("title").eq("id", ideaId).single();
    expect(row.data?.title).toBe("Isolation idea");
  });

  it("users cannot see other people's profile, payments, consents or requests", async () => {
    expect((await b.client.from("profiles").select("id").eq("id", a.id)).data ?? []).toEqual([]);
    expect((await a.client.from("payments").select("id").eq("user_id", b.id)).data ?? []).toEqual([]);
    expect((await b.client.from("consents").select("id").eq("user_id", a.id)).data ?? []).toEqual([]);
    expect((await b.client.from("data_requests").select("id").eq("user_id", a.id)).data ?? []).toEqual([]);
  });

  it("an admin account cannot read or change users' private business data", async () => {
    expect((await c.client.from("business_ideas").select("id").eq("id", ideaId)).data ?? []).toEqual([]);
    expect((await c.client.from("startup_tasks").select("id").eq("idea_id", ideaId)).data ?? []).toEqual([]);
    expect((await c.client.from("business_ideas").update({ title: "admin edit" }).eq("id", ideaId).select("id")).data ?? []).toEqual([]);
  });

  it("an admin account can still use the admin features", async () => {
    expect((await c.client.from("profiles").select("id").eq("id", a.id)).data?.length).toBe(1);
    const n = await c.client.rpc("admin_idea_count");
    expect(n.error).toBeNull();
    expect(Number(n.data)).toBeGreaterThanOrEqual(1);
  });

  it("normal users cannot escalate or call admin-only functions", async () => {
    expect((await a.client.from("profiles").update({ suspended: true }).eq("id", a.id)).error).not.toBeNull();
    expect((await a.client.from("user_roles").insert({ user_id: a.id, role: "admin" })).error).not.toBeNull();
    expect((await a.client.from("subscriptions").insert({ user_id: a.id, plan_code: "professional", status: "active" })).error).not.toBeNull();
    expect((await a.client.rpc("admin_usage_summary", { days: 7 })).error).not.toBeNull();
    expect((await a.client.rpc("admin_idea_count")).error).not.toBeNull();
    expect((await a.client.rpc("purge_operational_data")).error).not.toBeNull();
    expect((await a.client.rpc("check_rate_limit", { p_key: "x", p_max: 1, p_window: 1 })).error).not.toBeNull();
  });

  it("logged-out visitors cannot read private tables", async () => {
    const anon = createClient(URL_!, ANON!, opts);
    const r = await anon.from("business_ideas").select("id").limit(1);
    expect(r.error !== null || (r.data ?? []).length === 0).toBe(true);
    const p = await anon.from("payments").select("id").limit(1);
    expect(p.error !== null || (p.data ?? []).length === 0).toBe(true);
  });

  it("recordings are private to their owner", async () => {
    const own = await a.client.storage.from("interview-videos").upload(a.id + "/isolation.webm", blob(), { contentType: "video/webm", upsert: true });
    expect(own.error).toBeNull();
    const intoOther = await a.client.storage.from("interview-videos").upload(b.id + "/isolation.webm", blob(), { contentType: "video/webm", upsert: true });
    expect(intoOther.error).not.toBeNull();
    const peek = await b.client.storage.from("interview-videos").download(a.id + "/isolation.webm");
    expect(peek.error).not.toBeNull();
  });
});
