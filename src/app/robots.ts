import type { MetadataRoute } from "next";
import { siteConfig } from "@/config/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/dashboard", "/admin", "/api", "/call", "/onboarding", "/auth"] }],
    sitemap: siteConfig.url.replace(/\/$/, "") + "/sitemap.xml",
  };
}
