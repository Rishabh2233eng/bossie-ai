import type { Metadata } from "next";
import { signOutAction } from "@/app/(auth)/actions";
import { Button } from "@/components/ui/button";
import { siteConfig } from "@/config/site";

export const metadata: Metadata = { title: "Account suspended" };

export default function Page() {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-4 p-6">
      <h1 className="text-2xl font-bold text-primary">Your account is suspended</h1>
      <p className="text-sm text-muted-foreground">
        You cannot use {siteConfig.name} while your account is suspended.
        {siteConfig.supportEmail ? " If you think this is a mistake, contact " + siteConfig.supportEmail + "." : " If you think this is a mistake, please contact support."}
      </p>
      <form action={signOutAction}><Button type="submit" variant="outline">Log out</Button></form>
    </main>
  );
}
