"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

export function VideoTile({ stream, name, muted, camOff }: { stream: MediaStream | null; name: string; muted?: boolean; camOff?: boolean }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const v = ref.current;
    if (v && v.srcObject !== stream) {
      v.srcObject = stream;
      if (stream) v.play().catch(() => {});
    }
  }, [stream]);
  const noVideo = !stream || camOff || stream.getVideoTracks().length === 0;
  return (
    <div className="relative aspect-video overflow-hidden rounded-2xl bg-slate-900 shadow-sm">
      <video ref={ref} autoPlay playsInline muted={muted} className={cn("h-full w-full object-cover", noVideo && "invisible")} />
      {noVideo && (
        <div className="absolute inset-0 flex items-center justify-center">
          <span className="flex h-16 w-16 items-center justify-center rounded-full bg-slate-700 text-2xl font-semibold text-white">{name.trim().charAt(0).toUpperCase() || "?"}</span>
        </div>
      )}
      <span className="absolute bottom-2 left-2 rounded-lg bg-black/60 px-2 py-0.5 text-xs text-white">{name}</span>
    </div>
  );
}

export function AiTile({ speaking }: { speaking: boolean }) {
  return (
    <div className="relative flex aspect-video items-center justify-center overflow-hidden rounded-2xl bg-linear-to-br from-hero-start via-hero-mid to-hero-end shadow-sm">
      <div className="relative">
        {speaking && <span aria-hidden className="absolute -inset-4 animate-ping rounded-full bg-accent/40" />}
        <span className="relative flex h-20 w-20 items-center justify-center rounded-full bg-white/10 text-2xl font-bold text-white ring-2 ring-white/30">AI</span>
      </div>
      {speaking && (
        <div aria-hidden className="absolute bottom-8 flex items-end gap-1">
          {[0, 1, 2, 3, 4].map((i) => (<span key={i} className="w-1 animate-pulse rounded bg-sky-300" style={{ height: 8 + ((i * 7) % 16), animationDelay: i * 120 + "ms" }} />))}
        </div>
      )}
      <span className="absolute bottom-2 left-2 rounded-lg bg-black/60 px-2 py-0.5 text-xs text-white">AI interviewer{speaking ? " (speaking)" : ""}</span>
    </div>
  );
}
