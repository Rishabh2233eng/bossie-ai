export const siteConfig = {
  name: process.env.NEXT_PUBLIC_BRAND_NAME ?? "Bossie AI",
  description:
    "AI startup partner for Indian founders: build your plan and brand, discover funding, and reach investors.",
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
  supportEmail: process.env.NEXT_PUBLIC_SUPPORT_EMAIL ?? "",
  country: "India",
  currency: "INR",
  nav: [
    { href: "/features", label: "Features" },
    { href: "/readiness", label: "Readiness check" },
    { href: "/how-it-works", label: "How it works" },
    { href: "/pricing", label: "Pricing" },
    { href: "/about", label: "About" },
    { href: "/contact", label: "Contact" },
  ],
} as const;
