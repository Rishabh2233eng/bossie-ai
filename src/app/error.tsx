"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main id="main" className="mx-auto flex min-h-[70vh] max-w-md flex-col items-center justify-center gap-4 p-6 text-center">
      <span aria-hidden className="flex h-14 w-14 items-center justify-center rounded-2xl bg-red-50 text-2xl font-bold text-red-600">!</span>
      <h1 className="text-2xl font-bold text-primary">Something went wrong</h1>
      <p className="text-sm text-muted-foreground">
        We could not load this page. Your data is safe. Try again, and if it keeps happening, contact support.
        {error.digest ? " Reference: " + error.digest : ""}
      </p>
      <div className="flex gap-2">
        <Button variant="accent" onClick={() => reset()}>Try again</Button>
        <Button asChild variant="outline"><Link href="/">Go home</Link></Button>
      </div>
    </main>
  );
}
