import type { Metadata } from "next";
import { validateRoomAction } from "../actions";
import { GuestCall } from "@/components/call/guest-call";

export const metadata: Metadata = { title: "Join interview call", robots: { index: false, follow: false } };

export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const v = await validateRoomAction(token);
  if (!v.ok) {
    return (
      <main id="main" className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-3 p-6 text-center">
        <h1 className="text-2xl font-bold text-primary">This call link is not valid</h1>
        <p className="text-sm text-muted-foreground">It may have ended or expired. Ask the person who invited you for a new link.</p>
        {v.error && <p className="text-sm text-red-700">{v.error}</p>}
      </main>
    );
  }
  return <GuestCall token={token} host={v.host ?? "A founder"} />;
}
