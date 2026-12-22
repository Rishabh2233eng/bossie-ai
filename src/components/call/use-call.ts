"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import { MAX_PEERS, channelName, cleanName, parseSignal, shouldInitiate, type Signal } from "@/lib/call/signal";

export type Peer = { id: string; name: string; host: boolean; stream: MediaStream | null };
type Entry = { pc: RTCPeerConnection; queue: RTCIceCandidateInit[]; hasRemote: boolean };

function iceServers(): RTCIceServer[] {
  const list: RTCIceServer[] = [{ urls: "stun:stun.l.google.com:19302" }];
  const url = process.env.NEXT_PUBLIC_TURN_URL;
  if (url) list.push({ urls: url, username: process.env.NEXT_PUBLIC_TURN_USERNAME, credential: process.env.NEXT_PUBLIC_TURN_CREDENTIAL });
  return list;
}

// Peer-to-peer call. The Supabase Realtime channel only carries the connection setup messages.
export function useCall(o: {
  token: string | null; name: string; host: boolean; stream: MediaStream | null;
  onStream?: (s: MediaStream) => void; onSignal?: (s: Signal) => void;
}) {
  const { token, name, host, stream } = o;
  const [peers, setPeers] = useState<Peer[]>([]);
  const [status, setStatus] = useState<"idle" | "connecting" | "live" | "error">("idle");
  const idRef = useRef("");
  const chRef = useRef<RealtimeChannel | null>(null);
  const entries = useRef(new Map<string, Entry>());
  const cb = useRef({ onStream: o.onStream, onSignal: o.onSignal });
  useEffect(() => { cb.current = { onStream: o.onStream, onSignal: o.onSignal }; });
  if (!idRef.current) idRef.current = crypto.randomUUID();

  const send = useCallback((s: Record<string, unknown>) => {
    const ch = chRef.current;
    if (ch) void ch.send({ type: "broadcast", event: "sig", payload: { ...s, from: idRef.current } });
  }, []);

  useEffect(() => {
    if (!token || !stream) return;
    setStatus("connecting");
    const me = idRef.current;
    const myName = cleanName(name) || (host ? "Host" : "Guest");
    const supabase = createClient();
    const ch = supabase.channel(channelName(token), { config: { broadcast: { self: false } } });
    chRef.current = ch;
    const map = entries.current;

    const upsert = (id: string, patch: Partial<Peer>) =>
      setPeers((list) => {
        const i = list.findIndex((x) => x.id === id);
        if (i < 0) return [...list, { id, name: "Guest", host: false, stream: null, ...patch }];
        const next = [...list];
        next[i] = { ...next[i], ...patch };
        return next;
      });
    const drop = (id: string) => {
      const e = map.get(id);
      if (e) { e.pc.close(); map.delete(id); }
      setPeers((list) => list.filter((x) => x.id !== id));
    };
    const connect = (id: string): Entry => {
      const have = map.get(id);
      if (have) return have;
      const pc = new RTCPeerConnection({ iceServers: iceServers() });
      const e: Entry = { pc, queue: [], hasRemote: false };
      map.set(id, e);
      stream.getTracks().forEach((t) => pc.addTrack(t, stream));
      pc.onicecandidate = (ev) => { if (ev.candidate) send({ t: "ice", to: id, cand: ev.candidate.toJSON() }); };
      pc.ontrack = (ev) => {
        const s = ev.streams[0] ?? new MediaStream([ev.track]);
        upsert(id, { stream: s });
        cb.current.onStream?.(s);
      };
      pc.onconnectionstatechange = () => { if (pc.connectionState === "failed") drop(id); };
      return e;
    };
    const flush = async (e: Entry) => {
      for (const c of e.queue.splice(0)) await e.pc.addIceCandidate(c).catch(() => {});
    };

    const onSig = async (raw: unknown) => {
      const s = parseSignal(raw);
      if (!s || s.from === me || ("to" in s && s.to && s.to !== me)) return;
      try {
        switch (s.t) {
          case "hello": {
            if (map.has(s.from)) { upsert(s.from, { name: s.name, host: s.host }); break; }
            if (map.size >= MAX_PEERS - 1) { send({ t: "full", to: s.from }); return; }
            upsert(s.from, { name: s.name, host: s.host });
            const e = connect(s.from);
            if (!s.reply) send({ t: "hello", to: s.from, name: myName, host, reply: true });
            if (shouldInitiate(me, s.from)) {
              const offer = await e.pc.createOffer();
              await e.pc.setLocalDescription(offer);
              send({ t: "offer", to: s.from, sdp: offer.sdp ?? "" });
            }
            break;
          }
          case "offer": {
            const e = connect(s.from);
            upsert(s.from, {});
            await e.pc.setRemoteDescription({ type: "offer", sdp: s.sdp });
            e.hasRemote = true;
            await flush(e);
            const ans = await e.pc.createAnswer();
            await e.pc.setLocalDescription(ans);
            send({ t: "answer", to: s.from, sdp: ans.sdp ?? "" });
            return;
          }
          case "answer": {
            const e = map.get(s.from);
            if (!e || e.pc.signalingState !== "have-local-offer") return;
            await e.pc.setRemoteDescription({ type: "answer", sdp: s.sdp });
            e.hasRemote = true;
            await flush(e);
            return;
          }
          case "ice": {
            const e = map.get(s.from);
            if (!e) return;
            if (e.hasRemote) await e.pc.addIceCandidate(s.cand).catch(() => {});
            else e.queue.push(s.cand);
            return;
          }
          case "bye":
            drop(s.from);
            break;
          default:
            break;
        }
        cb.current.onSignal?.(s);
      } catch (e) {
        console.error("Call signalling error:", e);
      }
    };

    ch.on("broadcast", { event: "sig" }, (m) => { void onSig(m.payload); }).subscribe((st) => {
      if (st === "SUBSCRIBED") { setStatus("live"); send({ t: "hello", name: myName, host }); }
      else if (st === "CHANNEL_ERROR" || st === "TIMED_OUT") setStatus("error");
    });

    return () => {
      send({ t: "bye" });
      map.forEach((e) => e.pc.close());
      map.clear();
      void supabase.removeChannel(ch);
      chRef.current = null;
      setPeers([]);
      setStatus("idle");
    };
  }, [token, stream, name, host, send]);

  return { peers, status, send };
}
