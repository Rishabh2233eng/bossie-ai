import { ImageResponse } from "next/og";
import { siteConfig } from "@/config/site";

export const alt = "Startup builder for founders in India";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", padding: 80, background: "linear-gradient(135deg,#4f46e5,#7c3aed)", color: "white" }}>
        <div style={{ fontSize: 36, opacity: 0.9, display: "flex" }}>{siteConfig.name}</div>
        <div style={{ fontSize: 76, fontWeight: 800, lineHeight: 1.05, marginTop: 24, display: "flex" }}>Start Your Business or Startup in Just 24 Hours</div>
        <div style={{ fontSize: 32, marginTop: 28, opacity: 0.9, display: "flex" }}>Plan, funding and investor outreach for founders in India</div>
      </div>
    ),
    { ...size }
  );
}
