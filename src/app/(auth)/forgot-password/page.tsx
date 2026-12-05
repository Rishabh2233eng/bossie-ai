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
