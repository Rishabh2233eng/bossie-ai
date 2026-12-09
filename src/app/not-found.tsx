import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main id="main" className="mx-auto flex min-h-[70vh] max-w-md flex-col items-center justify-center gap-4 p-6 text-center">
      <p className="text-5xl font-bold text-accent">404</p>
      <h1 className="text-2xl font-bold text-primary">Page not found</h1>
      <p className="text-sm text-muted-foreground">The page you are looking for does not exist, or you do not have access to it.</p>
      <div className="flex gap-2">
        <Button asChild variant="accent"><Link href="/dashboard">Go to dashboard</Link></Button>
        <Button asChild variant="outline"><Link href="/">Home</Link></Button>
      </div>
    </main>
  );
}
