import type { MetadataRoute } from "next";
import { siteConfig } from "@/config/site";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = siteConfig.url.replace(/\/$/, "");
  return ["", "/features", "/readiness", "/how-it-works", "/pricing", "/about", "/contact", "/privacy", "/terms"].map((p) => ({
    url: base + p, changeFrequency: "monthly", priority: p === "" ? 1 : 0.6,
  }));
}
