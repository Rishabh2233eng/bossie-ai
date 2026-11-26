import type { Metadata } from "next";
import "./globals.css";

const brand = process.env.NEXT_PUBLIC_BRAND_NAME ?? "Bossie AI";

export const metadata: Metadata = {
  title: { default: brand, template: `%s | ${brand}` },
  description:
    "AI startup partner for Indian founders: validate ideas, build strategy, create your brand, and discover funding.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}