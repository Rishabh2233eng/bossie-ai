"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

const themes = [
  { id: "midnight", label: "Midnight", bg: "linear-gradient(135deg,#0a1024,#5558e8)" },
  { id: "daylight", label: "Daylight", bg: "linear-gradient(135deg,#ffffff,#c7d2fe)" },
  { id: "aurora", label: "Aurora", bg: "linear-gradient(135deg,#03231f,#14b8a6)" },
];

export function ThemeSwitcher() {
  const [t, setT] = useState("midnight");
  useEffect(() => {
    try { const s = localStorage.getItem("theme"); if (s && themes.some((x) => x.id === s)) setT(s); } catch { /* storage unavailable */ }
  }, []);
  function pick(id: string) {
    setT(id);
    if (id === "midnight") delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = id;
    try { localStorage.setItem("theme", id); } catch { /* ignore */ }
  }
  return (
    <div role="group" aria-label="Colour theme" className="flex items-center gap-1.5">
      {themes.map((x) => (
        <button key={x.id} type="button" aria-label={x.label + " theme"} aria-pressed={t === x.id} onClick={() => pick(x.id)}
          className={cn("h-6 w-6 rounded-full border border-white/40 shadow transition-transform hover:scale-110", t === x.id && "ring-2 ring-accent ring-offset-2 ring-offset-background")}
          style={{ background: x.bg }} />
      ))}
    </div>
  );
}
