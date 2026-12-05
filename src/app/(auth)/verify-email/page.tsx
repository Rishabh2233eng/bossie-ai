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
