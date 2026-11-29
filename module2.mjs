import fs from "node:fs";
import path from "node:path";

const w = (p, c) => {
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, c.replace(/^\n/, ""));
};

/* ---------- DATABASE ---------- */
w("supabase/migrations/0002_auth_onboarding.sql", `
-- Consent timestamps (DPDP-aligned consent records)
alter table public.profiles
  add column if not exists terms_accepted_at timestamptz,
  add column if not exists privacy_accepted_at timestamptz;

-- Capture consent given at signup (stored in auth metadata by the signup action)
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  consent timestamptz := nullif(new.raw_user_meta_data->>'consent_at', '')::timestamptz;
begin
  insert into public.profiles (id, email, full_name, terms_accepted_at, privacy_accepted_at)
  values (new.id, new.email, new.raw_user_meta_data->>'full_name', consent, consent)
  on conflict (id) do nothing;
  insert into public.user_roles (user_id, role) values (new.id, 'user')
  on conflict (user_id, role) do nothing;
  return new;
end;
$$;
`);

/* ---------- SUPABASE CLIENTS + PROXY ---------- */
w("src/lib/supabase/client.ts", `
import { createBrowserClient } from "@supabase/ssr";

export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );
}
`);

w("src/lib/supabase/server.ts", `
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

export async function createClient() {
  const cookieStore = await cookies();
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
          } catch {
            // Called from a Server Component: the proxy refreshes the session instead.
          }
        },
      },
    }
  );
}
`);

w("src/proxy.ts", `
import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";

const PROTECTED = ["/dashboard", "/onboarding", "/admin"];
const GUEST_ONLY = ["/login", "/signup", "/forgot-password"];
const matches = (p: string, list: string[]) => list.some((x) => p === x || p.startsWith(x + "/"));

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return response;

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });

  const { data: { user } } = await supabase.auth.getUser();
  const path = request.nextUrl.pathname;

  const redirectTo = (to: string, search = "") => {
    const u = request.nextUrl.clone();
    u.pathname = to;
    u.search = search;
    const r = NextResponse.redirect(u);
    response.cookies.getAll().forEach((c) => r.cookies.set(c));
    return r;
  };

  if (!user && matches(path, PROTECTED)) return redirectTo("/login", "?next=" + encodeURIComponent(path));
  if (user && matches(path, GUEST_ONLY)) return redirectTo("/dashboard");
  return response;
}

export const config = {
  matcher: ["/dashboard/:path*", "/onboarding/:path*", "/admin/:path*", "/login", "/signup", "/forgot-password"],
};
`);

/* ---------- TYPES + CONFIG ---------- */
w("src/types/index.ts", `
export type ActionState = { error?: string; success?: string };

export type Profile = {
  id: string;
  full_name: string | null;
  email: string | null;
  country: string;
  state: string | null;
  city: string | null;
  preferred_language: string;
  experience_level: "none" | "beginner" | "intermediate" | "experienced" | null;
  business_stage: "idea" | "validating" | "building" | "launched" | "scaling" | null;
  budget_inr: number | null;
  industry: string | null;
  onboarding_completed: boolean;
  terms_accepted_at: string | null;
  privacy_accepted_at: string | null;
};

export type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;
`);

w("src/config/india.ts", `
export const INDIAN_STATES = [
  "Andhra Pradesh","Arunachal Pradesh","Assam","Bihar","Chhattisgarh","Goa","Gujarat","Haryana",
  "Himachal Pradesh","Jharkhand","Karnataka","Kerala","Madhya Pradesh","Maharashtra","Manipur",
  "Meghalaya","Mizoram","Nagaland","Odisha","Punjab","Rajasthan","Sikkim","Tamil Nadu","Telangana",
  "Tripura","Uttar Pradesh","Uttarakhand","West Bengal",
  "Andaman and Nicobar Islands","Chandigarh","Dadra and Nagar Haveli and Daman and Diu","Delhi",
  "Jammu and Kashmir","Ladakh","Lakshadweep","Puducherry",
];

export const INDUSTRIES = [
  "Food and beverage","E-commerce and retail","Education","Healthcare","Fintech","Agriculture",
  "Manufacturing","Technology and software","Travel and hospitality","Media and entertainment",
  "Logistics","Real estate","Fashion and lifestyle","Clean energy","Professional services","Other",
];

export const LANGUAGES = [
  { value: "en", label: "English" }, { value: "hi", label: "Hindi" }, { value: "bn", label: "Bengali" },
  { value: "ta", label: "Tamil" }, { value: "te", label: "Telugu" }, { value: "mr", label: "Marathi" },
  { value: "gu", label: "Gujarati" }, { value: "kn", label: "Kannada" }, { value: "ml", label: "Malayalam" },
  { value: "pa", label: "Punjabi" },
];

export const EXPERIENCE = [
  { value: "none", label: "First-time founder" }, { value: "beginner", label: "Beginner" },
  { value: "intermediate", label: "Intermediate" }, { value: "experienced", label: "Experienced" },
];

export const STAGES = [
  { value: "idea", label: "Just an idea" }, { value: "validating", label: "Validating" },
  { value: "building", label: "Building" }, { value: "launched", label: "Launched" },
  { value: "scaling", label: "Scaling" },
];
`);

w("src/config/nav.ts", `
export const dashboardNav = [
  { href: "/dashboard", label: "Overview" },
  { href: "/dashboard/ideas", label: "Ideas" },
  { href: "/dashboard/interview", label: "Interview" },
  { href: "/dashboard/business-analysis", label: "Analysis" },
  { href: "/dashboard/business-plan", label: "Business plan" },
  { href: "/dashboard/branding", label: "Branding" },
  { href: "/dashboard/pitch-deck", label: "Pitch deck" },
  { href: "/dashboard/financial-planning", label: "Financials" },
  { href: "/dashboard/action-plan", label: "Action plan" },
  { href: "/dashboard/funding", label: "Funding" },
  { href: "/dashboard/documents", label: "Documents" },
  { href: "/dashboard/settings", label: "Settings" },
  { href: "/dashboard/billing", label: "Billing" },
];

export const adminNav = [
  { href: "/admin", label: "Overview" },
  { href: "/admin/users", label: "Users" },
  { href: "/admin/subscriptions", label: "Subscriptions" },
  { href: "/admin/usage", label: "Usage" },
  { href: "/admin/content", label: "Content" },
  { href: "/admin/funding-sources", label: "Funding sources" },
  { href: "/admin/system-settings", label: "System settings" },
];
`);

/* ---------- VALIDATION + HELPERS ---------- */
w("src/lib/auth/redirect.ts", `
// Only allow same-site relative paths (prevents open-redirect attacks)
export function safeNext(next: string | null | undefined, fallback = "/dashboard"): string {
  if (!next) return fallback;
  if (!next.startsWith("/") || next.startsWith("//")) return fallback;
  if (next.includes(String.fromCharCode(92))) return fallback;
  return next;
}
`);

w("src/lib/validation/auth.ts", `
import { z } from "zod";

export const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters.")
  .max(72, "Password must be at most 72 characters.")
  .refine((v) => /[a-zA-Z]/.test(v) && /[0-9]/.test(v), "Password must include a letter and a number.");

const emailSchema = z.string().trim().toLowerCase().pipe(z.email("Enter a valid email address."));

export const signupSchema = z.object({
  fullName: z.string().trim().min(1, "Please enter your name.").max(100, "Name is too long."),
  email: emailSchema,
  password: passwordSchema,
  consent: z.string().refine((v) => v === "on", "Please accept the Terms and Privacy Policy to continue."),
});

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Enter your password."),
});

export const forgotSchema = z.object({ email: emailSchema });

export const resetSchema = z
  .object({ password: passwordSchema, confirm: z.string() })
  .refine((v) => v.password === v.confirm, { message: "Passwords do not match.", path: ["confirm"] });
`);

w("src/lib/validation/profile.ts", `
import { z } from "zod";

const optText = z.string().trim().max(100, "One of the fields is too long.").nullable();

export const profileSchema = z.object({
  full_name: z.string().trim().min(1, "Please enter your name.").max(100, "Name is too long."),
  state: optText,
  city: optText,
  preferred_language: z.string().min(2).max(10),
  experience_level: z.enum(["none", "beginner", "intermediate", "experienced"]).nullable(),
  business_stage: z.enum(["idea", "validating", "building", "launched", "scaling"]).nullable(),
  budget_inr: z
    .number({ error: "Enter a valid budget in rupees." })
    .min(0, "Budget cannot be negative.")
    .max(10000000000, "Budget is too large.")
    .nullable(),
  industry: optText,
});

export function parseProfileForm(fd: FormData) {
  const s = (k: string) => {
    const v = fd.get(k);
    return typeof v === "string" && v.trim() !== "" ? v.trim() : null;
  };
  const budget = s("budget_inr");
  return profileSchema.safeParse({
    full_name: s("full_name") ?? "",
    state: s("state"),
    city: s("city"),
    preferred_language: s("preferred_language") ?? "en",
    experience_level: s("experience_level"),
    business_stage: s("business_stage"),
    budget_inr: budget === null ? null : Number(budget),
    industry: s("industry"),
  });
}
`);

w("src/lib/validation/auth.test.ts", `
import { describe, it, expect } from "vitest";
import { signupSchema, resetSchema, loginSchema } from "./auth";
import { parseProfileForm } from "./profile";
import { safeNext } from "../auth/redirect";

const good = { fullName: "Asha", email: "ASHA@Example.com", password: "abcd1234", consent: "on" };

describe("signupSchema", () => {
  it("accepts valid input and lowercases email", () => {
    const r = signupSchema.safeParse(good);
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.email).toBe("asha@example.com");
  });
  it("rejects short or letter-only passwords", () => {
    expect(signupSchema.safeParse({ ...good, password: "ab12" }).success).toBe(false);
    expect(signupSchema.safeParse({ ...good, password: "abcdefgh" }).success).toBe(false);
  });
  it("requires consent", () => {
    expect(signupSchema.safeParse({ ...good, consent: "" }).success).toBe(false);
  });
  it("rejects bad email", () => {
    expect(signupSchema.safeParse({ ...good, email: "nope" }).success).toBe(false);
  });
});

describe("loginSchema / resetSchema", () => {
  it("requires a password on login", () => {
    expect(loginSchema.safeParse({ email: "a@b.co", password: "" }).success).toBe(false);
  });
  it("requires matching passwords on reset", () => {
    expect(resetSchema.safeParse({ password: "abcd1234", confirm: "abcd1235" }).success).toBe(false);
    expect(resetSchema.safeParse({ password: "abcd1234", confirm: "abcd1234" }).success).toBe(true);
  });
});

describe("safeNext", () => {
  it("allows relative paths", () => expect(safeNext("/dashboard/ideas")).toBe("/dashboard/ideas"));
  it("blocks external and protocol-relative URLs", () => {
    expect(safeNext("https://evil.com")).toBe("/dashboard");
    expect(safeNext("//evil.com")).toBe("/dashboard");
  });
  it("falls back when empty", () => expect(safeNext(null)).toBe("/dashboard"));
});

describe("parseProfileForm", () => {
  it("turns empty optional fields into null", () => {
    const fd = new FormData();
    fd.set("full_name", "Asha");
    fd.set("state", "");
    const r = parseProfileForm(fd);
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data.state).toBeNull();
      expect(r.data.budget_inr).toBeNull();
    }
  });
  it("rejects negative or non-numeric budget", () => {
    const a = new FormData(); a.set("full_name", "A"); a.set("budget_inr", "-5");
    const b = new FormData(); b.set("full_name", "A"); b.set("budget_inr", "abc");
    expect(parseProfileForm(a).success).toBe(false);
    expect(parseProfileForm(b).success).toBe(false);
  });
  it("requires a name", () => {
    expect(parseProfileForm(new FormData()).success).toBe(false);
  });
});
`);

/* ---------- GUARDS ---------- */
w("src/lib/auth/guards.ts", `
import { redirect, notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Profile } from "@/types";

export async function requireUser() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data } = await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle();
  return { supabase, user, profile: (data as Profile | null) ?? null };
}

// Non-admins get a 404 so the admin area is not revealed.
export async function requireAdmin() {
  const ctx = await requireUser();
  const { data } = await ctx.supabase.rpc("is_admin");
  if (data !== true) notFound();
  return ctx;
}
`);

/* ---------- AUTH ACTIONS ---------- */
w("src/app/(auth)/actions.ts", `
"use server";

import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { signupSchema, loginSchema, forgotSchema, resetSchema } from "@/lib/validation/auth";
import { safeNext } from "@/lib/auth/redirect";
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

  const supabase = await createClient();
  const origin = await getOrigin();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: origin + "/auth/callback?next=/onboarding",
      data: { full_name: fullName, consent_at: new Date().toISOString() },
    },
  });
  if (error) return { error: error.message };
  if (data.session) redirect("/onboarding");
  redirect("/verify-email?email=" + encodeURIComponent(email));
}

export async function signInAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = loginSchema.safeParse({ email: str(fd, "email"), password: str(fd, "password") });
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) {
    if (error.code === "email_not_confirmed") {
      redirect("/verify-email?email=" + encodeURIComponent(parsed.data.email));
    }
    return { error: "Invalid email or password." };
  }
  redirect(safeNext(str(fd, "next")));
}

export async function signOutAction() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}

export async function forgotPasswordAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = forgotSchema.safeParse({ email: str(fd, "email") });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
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
  redirect("/dashboard");
}

export async function resendVerificationAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = forgotSchema.safeParse({ email: str(fd, "email") });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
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
`);

w("src/app/auth/callback/route.ts", `
import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { safeNext } from "@/lib/auth/redirect";

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = safeNext(searchParams.get("next"));
  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(origin + next);
  }
  return NextResponse.redirect(origin + "/login?error=link_invalid");
}
`);

/* ---------- UI PRIMITIVES ---------- */
w("src/components/ui/field.tsx", `
import { cn } from "@/lib/utils";

const base =
  "w-full rounded-lg border border-border bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent";

export function Field({
  label, name, hint, className, ...props
}: React.InputHTMLAttributes<HTMLInputElement> & { label: string; name: string; hint?: string }) {
  return (
    <div className={className}>
      <label htmlFor={name} className="mb-1 block text-sm font-medium">{label}</label>
      <input id={name} name={name} className={base} {...props} />
      {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

export function SelectField({
  label, name, options, defaultValue, placeholder = "Skip / prefer not to say", className,
}: {
  label: string; name: string; options: { value: string; label: string }[];
  defaultValue?: string | null; placeholder?: string; className?: string;
}) {
  return (
    <div className={className}>
      <label htmlFor={name} className="mb-1 block text-sm font-medium">{label}</label>
      <select id={name} name={name} defaultValue={defaultValue ?? ""} className={cn(base, "h-10")}>
        <option value="">{placeholder}</option>
        {options.map((o) => (<option key={o.value} value={o.value}>{o.label}</option>))}
      </select>
    </div>
  );
}

export function FormMessage({ error, success }: { error?: string; success?: string }) {
  if (error) return <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>;
  if (success) return <p role="status" className="rounded-lg bg-green-50 p-3 text-sm text-green-800">{success}</p>;
  return null;
}
`);

w("src/components/ui/submit-button.tsx", `
"use client";

import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui/button";

export function SubmitButton({ children }: { children: React.ReactNode }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant="accent" className="w-full" disabled={pending}>
      {pending ? "Please wait…" : children}
    </Button>
  );
}
`);

/* ---------- AUTH FORMS ---------- */
w("src/components/auth/forms.tsx", `
"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { Field, FormMessage } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import {
  signInAction, signUpAction, forgotPasswordAction, resetPasswordAction, resendVerificationAction,
} from "@/app/(auth)/actions";
import type { ActionState } from "@/types";

const initial: ActionState = {};

export function GoogleButton({ next = "/dashboard" }: { next?: string }) {
  const [err, setErr] = useState("");
  if (process.env.NEXT_PUBLIC_GOOGLE_AUTH_ENABLED !== "true") return null;
  async function go() {
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: window.location.origin + "/auth/callback?next=" + encodeURIComponent(next) },
    });
    if (error) setErr(error.message);
  }
  return (
    <div className="mb-4 space-y-2">
      <Button type="button" variant="outline" className="w-full" onClick={go}>Continue with Google</Button>
      {err && <p className="text-sm text-red-700">{err}</p>}
      <p className="text-center text-xs text-muted-foreground">or use email</p>
    </div>
  );
}

export function LoginForm({ next }: { next: string }) {
  const [state, action] = useActionState(signInAction, initial);
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="next" value={next} />
      <Field label="Email" name="email" type="email" required autoComplete="email" />
      <Field label="Password" name="password" type="password" required autoComplete="current-password" />
      <FormMessage error={state.error} />
      <SubmitButton>Log in</SubmitButton>
      <p className="text-center text-sm">
        <Link href="/forgot-password" className="text-accent hover:underline">Forgot password?</Link>
      </p>
    </form>
  );
}

export function SignupForm() {
  const [state, action] = useActionState(signUpAction, initial);
  return (
    <form action={action} className="space-y-4">
      <Field label="Full name" name="fullName" required autoComplete="name" />
      <Field label="Email" name="email" type="email" required autoComplete="email" />
      <Field label="Password" name="password" type="password" required autoComplete="new-password"
        hint="At least 8 characters, with a letter and a number." />
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" name="consent" required className="mt-1" />
        <span>
          I agree to the <Link href="/terms" target="_blank" className="text-accent hover:underline">Terms</Link> and{" "}
          <Link href="/privacy" target="_blank" className="text-accent hover:underline">Privacy Policy</Link>.
        </span>
      </label>
      <FormMessage error={state.error} />
      <SubmitButton>Create account</SubmitButton>
    </form>
  );
}

export function ForgotForm() {
  const [state, action] = useActionState(forgotPasswordAction, initial);
  return (
    <form action={action} className="space-y-4">
      <Field label="Email" name="email" type="email" required autoComplete="email" />
      <FormMessage error={state.error} success={state.success} />
      <SubmitButton>Send reset link</SubmitButton>
    </form>
  );
}

export function ResetForm() {
  const [state, action] = useActionState(resetPasswordAction, initial);
  return (
    <form action={action} className="space-y-4">
      <Field label="New password" name="password" type="password" required autoComplete="new-password"
        hint="At least 8 characters, with a letter and a number." />
      <Field label="Confirm new password" name="confirm" type="password" required autoComplete="new-password" />
      <FormMessage error={state.error} />
      <SubmitButton>Update password</SubmitButton>
    </form>
  );
}

export function ResendForm({ email }: { email: string }) {
  const [state, action] = useActionState(resendVerificationAction, initial);
  return (
    <form action={action} className="space-y-4">
      {email ? <input type="hidden" name="email" value={email} /> :
        <Field label="Email" name="email" type="email" required />}
      <FormMessage error={state.error} success={state.success} />
      <SubmitButton>Resend verification email</SubmitButton>
    </form>
  );
}
`);

/* ---------- AUTH PAGES ---------- */
w("src/app/(auth)/layout.tsx", `
import Link from "next/link";
import { siteConfig } from "@/config/site";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-muted px-4 py-10">
      <Link href="/" className="mb-6 text-xl font-bold text-primary">{siteConfig.name}</Link>
      <div className="w-full max-w-md rounded-2xl border border-border bg-background p-6 shadow-sm">{children}</div>
    </div>
  );
}
`);

w("src/app/(auth)/login/page.tsx", `
import type { Metadata } from "next";
import Link from "next/link";
import { LoginForm, GoogleButton } from "@/components/auth/forms";
import { safeNext } from "@/lib/auth/redirect";
import type { SearchParams } from "@/types";

export const metadata: Metadata = { title: "Log in" };

const messages: Record<string, string> = {
  link_invalid: "That link is invalid or has expired. Open it in the same browser you used to sign up, or request a new one.",
};

export default async function Page({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const next = safeNext(typeof sp.next === "string" ? sp.next : null);
  const err = typeof sp.error === "string" ? messages[sp.error] : undefined;
  return (
    <>
      <h1 className="mb-4 text-2xl font-bold text-primary">Log in</h1>
      {err && <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{err}</p>}
      <GoogleButton next={next} />
      <LoginForm next={next} />
      <p className="mt-4 text-center text-sm text-muted-foreground">
        New here? <Link href="/signup" className="text-accent hover:underline">Create an account</Link>
      </p>
    </>
  );
}
`);

w("src/app/(auth)/signup/page.tsx", `
import type { Metadata } from "next";
import Link from "next/link";
import { SignupForm, GoogleButton } from "@/components/auth/forms";

export const metadata: Metadata = { title: "Sign up" };

export default function Page() {
  return (
    <>
      <h1 className="mb-4 text-2xl font-bold text-primary">Create your account</h1>
      <GoogleButton next="/onboarding" />
      <SignupForm />
      <p className="mt-4 text-center text-sm text-muted-foreground">
        Already have an account? <Link href="/login" className="text-accent hover:underline">Log in</Link>
      </p>
    </>
  );
}
`);

w("src/app/(auth)/forgot-password/page.tsx", `
import type { Metadata } from "next";
import Link from "next/link";
import { ForgotForm } from "@/components/auth/forms";

export const metadata: Metadata = { title: "Forgot password" };

export default function Page() {
  return (
    <>
      <h1 className="mb-2 text-2xl font-bold text-primary">Reset your password</h1>
      <p className="mb-4 text-sm text-muted-foreground">Enter your email and we will send you a reset link.</p>
      <ForgotForm />
      <p className="mt-4 text-center text-sm"><Link href="/login" className="text-accent hover:underline">Back to log in</Link></p>
    </>
  );
}
`);

w("src/app/(auth)/reset-password/page.tsx", `
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ResetForm } from "@/components/auth/forms";

export const metadata: Metadata = { title: "Choose a new password" };

export default async function Page() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/forgot-password");
  return (
    <>
      <h1 className="mb-4 text-2xl font-bold text-primary">Choose a new password</h1>
      <ResetForm />
    </>
  );
}
`);

w("src/app/(auth)/verify-email/page.tsx", `
import type { Metadata } from "next";
import Link from "next/link";
import { ResendForm } from "@/components/auth/forms";
import type { SearchParams } from "@/types";

export const metadata: Metadata = { title: "Verify your email" };

export default async function Page({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const email = typeof sp.email === "string" ? sp.email : "";
  return (
    <>
      <h1 className="mb-2 text-2xl font-bold text-primary">Check your email</h1>
      <p className="mb-4 text-sm text-muted-foreground">
        {email ? "We sent a verification link to " + email + ". " : "We sent you a verification link. "}
        Click it to activate your account. Open it in the same browser you signed up in.
      </p>
      <ResendForm email={email} />
      <p className="mt-4 text-center text-sm"><Link href="/login" className="text-accent hover:underline">Back to log in</Link></p>
    </>
  );
}
`);

/* ---------- PROFILE / ONBOARDING ---------- */
w("src/app/onboarding/actions.ts", `
"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth/guards";
import { parseProfileForm } from "@/lib/validation/profile";
import type { ActionState } from "@/types";

export async function saveProfileAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const { supabase, user, profile } = await requireUser();
  const parsed = parseProfileForm(fd);
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const mode = fd.get("mode");
  const update: Record<string, unknown> = { ...parsed.data, country: "India" };

  if (!profile?.terms_accepted_at) {
    if (fd.get("consent") !== "on") return { error: "Please accept the Terms and Privacy Policy to continue." };
    const now = new Date().toISOString();
    update.terms_accepted_at = now;
    update.privacy_accepted_at = now;
  }
  if (mode === "onboarding") update.onboarding_completed = true;

  const { error } = await supabase.from("profiles").update(update).eq("id", user.id);
  if (error) return { error: "Could not save your profile. Please try again." };

  if (mode === "onboarding") redirect("/dashboard");
  revalidatePath("/dashboard", "layout");
  return { success: "Profile saved." };
}

// Skipping is only offered once consent has been recorded.
export async function skipOnboardingAction() {
  const { supabase, user, profile } = await requireUser();
  if (!profile?.terms_accepted_at) redirect("/onboarding");
  await supabase.from("profiles").update({ onboarding_completed: true }).eq("id", user.id);
  redirect("/dashboard");
}
`);

w("src/components/profile/profile-form.tsx", `
"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Field, SelectField, FormMessage } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { saveProfileAction } from "@/app/onboarding/actions";
import { INDIAN_STATES, INDUSTRIES, LANGUAGES, EXPERIENCE, STAGES } from "@/config/india";
import type { ActionState, Profile } from "@/types";

const toOpts = (a: string[]) => a.map((v) => ({ value: v, label: v }));

export function ProfileForm({
  profile, mode, needsConsent,
}: { profile: Profile | null; mode: "onboarding" | "settings"; needsConsent: boolean }) {
  const [state, action] = useActionState(saveProfileAction, {} as ActionState);
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="mode" value={mode} />
      <Field label="Full name" name="full_name" required defaultValue={profile?.full_name ?? ""} autoComplete="name" />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Country" name="country_display" value="India" readOnly disabled />
        <SelectField label="State" name="state" options={toOpts(INDIAN_STATES)} defaultValue={profile?.state} />
        <Field label="City" name="city" defaultValue={profile?.city ?? ""} />
        <SelectField label="Preferred language" name="preferred_language" options={LANGUAGES}
          defaultValue={profile?.preferred_language ?? "en"} placeholder="English" />
        <SelectField label="Entrepreneurial experience" name="experience_level" options={EXPERIENCE} defaultValue={profile?.experience_level} />
        <SelectField label="Business stage" name="business_stage" options={STAGES} defaultValue={profile?.business_stage} />
        <Field label="Approximate startup budget (₹)" name="budget_inr" type="number" min={0} step={1000}
          defaultValue={profile?.budget_inr ?? ""} />
        <SelectField label="Industry of interest" name="industry" options={toOpts(INDUSTRIES)} defaultValue={profile?.industry} />
      </div>
      {needsConsent && (
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" name="consent" required className="mt-1" />
          <span>
            I agree to the <Link href="/terms" target="_blank" className="text-accent hover:underline">Terms</Link> and{" "}
            <Link href="/privacy" target="_blank" className="text-accent hover:underline">Privacy Policy</Link>.
          </span>
        </label>
      )}
      <FormMessage error={state.error} success={state.success} />
      <SubmitButton>{mode === "onboarding" ? "Save and continue" : "Save changes"}</SubmitButton>
    </form>
  );
}
`);

w("src/app/onboarding/page.tsx", `
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/guards";
import { ProfileForm } from "@/components/profile/profile-form";
import { skipOnboardingAction } from "./actions";

export const metadata: Metadata = { title: "Welcome" };

export default async function Page() {
  const { profile } = await requireUser();
  if (!profile) {
    return <main className="p-6">Your profile was not found. Make sure the Module 2 database migration has been run.</main>;
  }
  if (profile.onboarding_completed && profile.terms_accepted_at) redirect("/dashboard");
  const needsConsent = !profile.terms_accepted_at;

  return (
    <main className="mx-auto max-w-2xl px-4 py-10">
      <h1 className="text-3xl font-bold text-primary">Tell us about you</h1>
      <p className="mt-2 text-muted-foreground">
        Only your name is required. Everything else is optional and helps tailor advice to you. All amounts are in rupees.
      </p>
      <div className="mt-6 rounded-2xl border border-border p-6">
        <ProfileForm profile={profile} mode="onboarding" needsConsent={needsConsent} />
      </div>
      {!needsConsent && (
        <form action={skipOnboardingAction} className="mt-4 text-center">
          <button className="text-sm text-muted-foreground underline">Skip for now</button>
        </form>
      )}
    </main>
  );
}
`);

/* ---------- DASHBOARD SHELL ---------- */
w("src/components/layout/dashboard-nav.tsx", `
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

export function NavLinks({ items, orientation }: {
  items: { href: string; label: string }[]; orientation: "vertical" | "horizontal";
}) {
  const pathname = usePathname();
  return (
    <nav aria-label="Sidebar" className={cn("flex gap-1", orientation === "vertical" ? "flex-col" : "overflow-x-auto")}>
      {items.map((i) => {
        const active = i.href === items[0].href ? pathname === i.href : pathname.startsWith(i.href);
        return (
          <Link key={i.href} href={i.href}
            className={cn("whitespace-nowrap rounded-lg px-3 py-2 text-sm",
              active ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted")}>
            {i.label}
          </Link>
        );
      })}
    </nav>
  );
}
`);

w("src/app/dashboard/layout.tsx", `
import Link from "next/link";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/guards";
import { signOutAction } from "@/app/(auth)/actions";
import { NavLinks } from "@/components/layout/dashboard-nav";
import { dashboardNav } from "@/config/nav";
import { siteConfig } from "@/config/site";
import { Button } from "@/components/ui/button";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { profile, user } = await requireUser();
  if (!profile || !profile.onboarding_completed || !profile.terms_accepted_at) redirect("/onboarding");

  return (
    <div className="min-h-screen bg-muted">
      <header className="flex h-14 items-center justify-between border-b border-border bg-background px-4">
        <Link href="/dashboard" className="font-bold text-primary">{siteConfig.name}</Link>
        <div className="flex items-center gap-3">
          <span className="hidden text-sm text-muted-foreground sm:inline">{profile.full_name ?? user.email}</span>
          <form action={signOutAction}><Button variant="outline" size="sm" type="submit">Log out</Button></form>
        </div>
      </header>
      <div className="border-b border-border bg-background p-2 md:hidden">
        <NavLinks items={dashboardNav} orientation="horizontal" />
      </div>
      <div className="mx-auto flex max-w-7xl gap-6 p-4">
        <aside className="hidden w-52 shrink-0 md:block"><NavLinks items={dashboardNav} orientation="vertical" /></aside>
        <div className="min-w-0 flex-1">{children}</div>
      </div>
    </div>
  );
}
`);

w("src/app/dashboard/page.tsx", `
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
`);

w("src/app/dashboard/settings/page.tsx", `
import type { Metadata } from "next";
import { requireUser } from "@/lib/auth/guards";
import { ProfileForm } from "@/components/profile/profile-form";

export const metadata: Metadata = { title: "Settings" };

export default async function Page() {
  const { profile, user } = await requireUser();
  return (
    <div className="max-w-2xl space-y-6">
      <h1 className="text-2xl font-bold text-primary">Settings</h1>
      <div className="rounded-2xl border border-border bg-background p-6">
        <p className="mb-4 text-sm text-muted-foreground">Signed in as {user.email}</p>
        <ProfileForm profile={profile} mode="settings" needsConsent={!profile?.terms_accepted_at} />
      </div>
      <p className="text-xs text-muted-foreground">
        Data export and account deletion requests will be added in the privacy module.
      </p>
    </div>
  );
}
`);

/* ---------- ADMIN SHELL ---------- */
w("src/app/admin/layout.tsx", `
import Link from "next/link";
import { requireAdmin } from "@/lib/auth/guards";
import { NavLinks } from "@/components/layout/dashboard-nav";
import { adminNav } from "@/config/nav";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  return (
    <div className="min-h-screen bg-muted">
      <header className="flex h-14 items-center justify-between border-b border-border bg-primary px-4 text-primary-foreground">
        <span className="font-bold">Admin</span>
        <Link href="/dashboard" className="text-sm text-white/80 hover:text-white">Back to app</Link>
      </header>
      <div className="mx-auto flex max-w-7xl gap-6 p-4">
        <aside className="hidden w-52 shrink-0 md:block"><NavLinks items={adminNav} orientation="vertical" /></aside>
        <div className="min-w-0 flex-1">
          <div className="mb-4 md:hidden"><NavLinks items={adminNav} orientation="horizontal" /></div>
          {children}
        </div>
      </div>
    </div>
  );
}
`);

/* ---------- ENV ---------- */
const envAdd = [
  "NEXT_PUBLIC_SUPABASE_URL=",
  "NEXT_PUBLIC_SUPABASE_ANON_KEY=",
  "NEXT_PUBLIC_GOOGLE_AUTH_ENABLED=false",
];
let env = fs.existsSync(".env.example") ? fs.readFileSync(".env.example", "utf8") : "";
for (const line of envAdd) if (!env.includes(line.split("=")[0] + "=")) env += (env && !env.endsWith("\n") ? "\n" : "") + line + "\n";
fs.writeFileSync(".env.example", env);

fs.rmSync(".next", { recursive: true, force: true });
console.log("Module 2 files written.");