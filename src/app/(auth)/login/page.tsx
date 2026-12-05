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
