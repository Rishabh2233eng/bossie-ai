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
