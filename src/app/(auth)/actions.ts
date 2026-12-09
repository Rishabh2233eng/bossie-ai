"use server";

import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { signupSchema, loginSchema, forgotSchema, resetSchema } from "@/lib/validation/auth";
import { safeNext } from "@/lib/auth/redirect";
import { clientIp, checkAll } from "@/lib/rate-limit";
import { logAudit } from "@/lib/audit";
import { POLICY_VERSION } from "@/config/privacy";
import type { ActionState } from "@/types";

const str = (fd: FormData, k: string) => {
  const v = fd.get(k);
  return typeof v === "string" ? v : "";
};

async function getOrigin() {
  const h = await headers();
  return h.get("origin") ?? process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
}

export async function signUpAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = signupSchema.safeParse({
    fullName: str(fd, "fullName"),
    email: str(fd, "email"),
    password: str(fd, "password"),
    consent: str(fd, "consent"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { fullName, email, password } = parsed.data;

  const ip = await clientIp();
  const blocked = await checkAll([["signup:ip:" + ip, 10, 3600]]);
  if (blocked) return { error: blocked };

  const supabase = await createClient();
  const origin = await getOrigin();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: origin + "/auth/callback?next=/onboarding",
      data: { full_name: fullName, consent_at: new Date().toISOString(), policy_version: POLICY_VERSION },
    },
  });
  if (error) return { error: error.message };
  if (data.session) redirect("/onboarding");
  redirect("/verify-email?email=" + encodeURIComponent(email));
}

export async function signInAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = loginSchema.safeParse({ email: str(fd, "email"), password: str(fd, "password") });
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const ip = await clientIp();
  const blocked = await checkAll([
    ["signin:ip:" + ip, 30, 900],
    ["signin:email:" + parsed.data.email, 8, 900],
  ]);
  if (blocked) return { error: blocked };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) {
    if (error.code === "email_not_confirmed") {
      redirect("/verify-email?email=" + encodeURIComponent(parsed.data.email));
    }
    return { error: "Invalid email or password." };
  }
  await logAudit({ actorId: data.user?.id ?? null, action: "auth.login" });
  redirect(safeNext(str(fd, "next")));
}

export async function signOutAction() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  await supabase.auth.signOut();
  if (user) await logAudit({ actorId: user.id, action: "auth.logout" });
  redirect("/");
}

export async function signOutEverywhereAction() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  await supabase.auth.signOut({ scope: "global" });
  if (user) await logAudit({ actorId: user.id, action: "auth.logout_all_devices" });
  redirect("/login");
}

export async function forgotPasswordAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = forgotSchema.safeParse({ email: str(fd, "email") });
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const ip = await clientIp();
  const blocked = await checkAll([
    ["forgot:ip:" + ip, 10, 3600],
    ["forgot:email:" + parsed.data.email, 3, 3600],
  ]);
  if (blocked) return { error: blocked };

  const supabase = await createClient();
  const origin = await getOrigin();
  await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: origin + "/auth/callback?next=/reset-password",
  });
  // Same message whether or not the account exists (prevents account enumeration)
  return { success: "If an account exists for that email, a reset link has been sent." };
}

export async function resetPasswordAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = resetSchema.safeParse({ password: str(fd, "password"), confirm: str(fd, "confirm") });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/forgot-password");
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return { error: error.message };
  await logAudit({ actorId: user.id, action: "auth.password_change" });
  redirect("/dashboard");
}

export async function resendVerificationAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = forgotSchema.safeParse({ email: str(fd, "email") });
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const ip = await clientIp();
  const blocked = await checkAll([
    ["resend:ip:" + ip, 10, 3600],
    ["resend:email:" + parsed.data.email, 3, 3600],
  ]);
  if (blocked) return { error: blocked };

  const supabase = await createClient();
  const origin = await getOrigin();
  const { error } = await supabase.auth.resend({
    type: "signup",
    email: parsed.data.email,
    options: { emailRedirectTo: origin + "/auth/callback?next=/onboarding" },
  });
  if (error) return { error: error.message };
  return { success: "Verification email sent. Check your inbox and spam folder." };
}
