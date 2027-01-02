import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans, Noto_Sans_Devanagari } from "next/font/google";
import "./globals.css";
import { siteConfig } from "@/config/site";
import { PwaRegister } from "@/components/pwa/register";
import { I18nProvider } from "@/components/i18n/provider";
import { getLocale } from "@/lib/i18n/server";
import { translate } from "@/lib/i18n";

const font = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-jakarta", display: "swap" });
const deva = Noto_Sans_Devanagari({ subsets: ["devanagari", "latin"], variable: "--font-deva", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(siteConfig.url),
  openGraph: { siteName: siteConfig.name, type: "website" },
  title: { default: siteConfig.name, template: "%s | " + siteConfig.name },
  description: siteConfig.description,
};
export const viewport: Viewport = { themeColor: "#ffffff", width: "device-width", initialScale: 1 };

const themeScript = "try{var t=localStorage.getItem('theme');if(t==='ocean'||t==='emerald')document.documentElement.dataset.theme=t}catch(e){}";

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  return (
    <html lang={locale} suppressHydrationWarning className={font.variable + " " + deva.variable}>
      <head><script dangerouslySetInnerHTML={{ __html: themeScript }} /></head>
      <body className="min-h-screen antialiased">
        <I18nProvider locale={locale}>
          <a href="#main" className="skip-link">{translate(locale, "ui_skip")}</a>
          {children}
          <PwaRegister />
        </I18nProvider>
      </body>
    </html>
  );
}
