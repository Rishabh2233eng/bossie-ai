"use client";

import { useState } from "react";

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");

export function WordmarkMaker({ colors, suggestions }: { colors: { name: string; hex: string }[]; suggestions: string[] }) {
  const [text, setText] = useState(suggestions[0] ?? "");
  const [hex, setHex] = useState(colors[0]?.hex ?? "#0B1B3A");
  const shown = text.trim().slice(0, 40);
  const size = Math.max(24, Math.min(72, Math.floor((640 / Math.max(1, shown.length)) * 1.7)));
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" width="720" height="240" viewBox="0 0 720 240">' +
    '<rect width="720" height="240" fill="#FFFFFF"/>' +
    '<text x="360" y="135" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="' + size +
    '" font-weight="700" fill="' + hex + '">' + esc(shown) + "</text></svg>";
  const url = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);

  return (
    <div className="space-y-3 rounded-2xl border border-border bg-background p-5">
      <h3 className="font-semibold text-primary">Simple wordmark</h3>
      <p className="text-xs text-muted-foreground">
        A plain text wordmark in one of your brand colours. It is not an AI-generated logo. For a professional logo, work with a designer.
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="wm-text" className="mb-1 block text-xs font-medium">Business name</label>
          <input id="wm-text" list="wm-names" value={text} maxLength={40} onChange={(e) => setText(e.target.value)}
            className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm" />
          <datalist id="wm-names">{suggestions.map((s) => (<option key={s} value={s} />))}</datalist>
        </div>
        <div>
          <label htmlFor="wm-color" className="mb-1 block text-xs font-medium">Colour</label>
          <select id="wm-color" value={hex} onChange={(e) => setHex(e.target.value)}
            className="h-10 w-full rounded-lg border border-border bg-background px-3 text-sm">
            {colors.map((c) => (<option key={c.hex} value={c.hex}>{c.name} {c.hex}</option>))}
          </select>
        </div>
      </div>
      {shown ? (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={url} alt={"Wordmark preview: " + shown} className="w-full max-w-md rounded-lg border border-border" />
          <a href={url} download="wordmark.svg" className="inline-block rounded-lg border border-border px-3 py-1.5 text-sm hover:bg-muted">Download SVG</a>
        </>
      ) : (
        <p className="text-sm text-muted-foreground">Enter a name to preview it.</p>
      )}
    </div>
  );
}
