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
