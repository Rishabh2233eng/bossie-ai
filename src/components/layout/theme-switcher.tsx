"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

const themes = [
  { id: "ocean", label: "Ocean", color: "#2563eb" },
  { id: "violet", label: "Violet", color: "#6d28d9" },
  { id: "emerald", label: "Emerald", color: "#047857" },
];

export function ThemeSwitcher() {
  const [t, setT] = useState("ocean");
  useEffect(() => {
    try {
      const s = localStorage.getItem("theme");
      if (s && themes.some((x) => x.id === s)) setT(s);
    } catch { /* storage unavailable */ }
  }, []);
  function pick(id: string) {
    setT(id);
    if (id === "ocean") delete document.documentElement.dataset.theme;
    else document.documentElement.dataset.theme = id;
    try { localStorage.setItem("theme", id); } catch { /* ignore */ }
  }
  return (
    <div role="group" aria-label="Colour theme" className="flex items-center gap-1.5">
      {themes.map((x) => (
        <button key={x.id} type="button" aria-label={x.label + " theme"} aria-pressed={t === x.id} onClick={() => pick(x.id)}
          className={cn("h-6 w-6 rounded-full border-2 border-white shadow ring-1 ring-border transition-transform hover:scale-110", t === x.id && "ring-2 ring-primary")}
          style={{ background: x.color }} />
      ))}
    </div>
  );
}
