import { Button } from "@/components/ui/button";

export function DownloadLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Button asChild variant="outline" size="sm">
      <a href={href}>{children}</a>
    </Button>
  );
}
