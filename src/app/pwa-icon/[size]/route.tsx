import { ImageResponse } from "next/og";
import { siteConfig } from "@/config/site";

export async function GET(_req: Request, { params }: { params: Promise<{ size: string }> }) {
  const { size } = await params;
  const px = size === "512" ? 512 : size === "192" ? 192 : 0;
  if (!px) return new Response("Not found", { status: 404 });
  const letter = (siteConfig.name.trim().charAt(0) || "B").toUpperCase();
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "linear-gradient(135deg,#4f46e5,#7c3aed)", color: "white", fontSize: Math.round(px * 0.5), fontWeight: 800 }}>
        {letter}
      </div>
    ),
    { width: px, height: px, headers: { "Cache-Control": "public, max-age=86400" } }
  );
}
