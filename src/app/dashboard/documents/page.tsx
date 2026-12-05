import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/auth/guards";
import { SPECS, kindPath, type Kind } from "@/lib/toolkit/toolkit";
import { DownloadLink } from "@/components/toolkit/download-link";

export const metadata: Metadata = { title: "Documents" };

export default async function Page() {
  const { supabase } = await requireUser();
  const { data, error } = await supabase
    .from("generated_documents").select("id,kind,title,source_id,idea_id,created_at")
    .order("created_at", { ascending: false }).limit(100);
  const docs = data ?? [];

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-primary">Documents</h1>
        <p className="text-sm text-muted-foreground">Everything you have generated, newest first. Older versions stay here and can still be downloaded.</p>
      </div>
      {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">Could not load documents. Make sure the Module 7 database migration has been run.</p>}
      {!error && docs.length === 0 && (
        <p className="rounded-2xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
          Nothing here yet. Generate a business plan, pitch deck, brand identity or marketing toolkit and it will be saved here.
        </p>
      )}
      <ul className="space-y-2">
        {docs.map((d) => {
          const kind = d.kind as Kind;
          return (
            <li key={d.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-background p-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">{d.title}</p>
                <p className="text-xs text-muted-foreground">{SPECS[kind]?.label} · {new Date(d.created_at).toLocaleString("en-IN")}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Link href={kindPath(kind) + "?idea=" + d.idea_id} className="rounded-lg border border-border px-3 py-1.5 text-sm hover:bg-muted">Open</Link>
                <DownloadLink href={"/api/documents/pdf?type=" + kind + "&id=" + d.source_id}>PDF</DownloadLink>
                {kind === "deck" && <DownloadLink href={"/api/documents/pptx?id=" + d.source_id}>PowerPoint</DownloadLink>}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
