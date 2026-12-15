import { redirect } from "next/navigation";
import type { SearchParams } from "@/types";

export default async function Page({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const idea = typeof sp.idea === "string" && /^[0-9a-fA-F-]{36}$/.test(sp.idea) ? "&idea=" + sp.idea : "";
  redirect("/dashboard/funding?tab=investors" + idea);
}
