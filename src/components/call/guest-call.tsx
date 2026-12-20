"use client";

import { useEffect, useRef, useState } from "react";
import { Mic, MicOff, Video, VideoOff, PhoneOff, Volume2, VolumeX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getLocalStream, mediaError } from "./media";
import { speak, stopSpeaking } from "./speech";
import { AiTile, VideoTile } from "./tiles";
import { useCall } from "./use-call";
import { cleanName } from "@/lib/call/signal";
import { cn } from "@/lib/utils";

const field = "w-full rounded-xl border border-border bg-background px-3 py-2 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40";

function Ctl({ label, onClick, on = true, danger, children }: { label: string; onClick: () => void; on?: boolean; danger?: boolean; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} aria-label={label} title={label}
      className={cn("flex h-11 w-11 items-center justify-center rounded-full border transition-colors",
        danger ? "border-red-600 bg-red-600 text-white hover:bg-red-700" : on ? "border-border bg-background hover:bg-muted" : "border-red-200 bg-red-50 text-red-700")}>
      {children}
    </button>
  );
}

export function GuestCall({ token, host }: { token: string; host: string }) {
  const [phase, setPhase] = useState<"lobby" | "call" | "ended">("lobby");
  const [name, setName] = useState("");
  const [ack, setAck] = useState(false);
  const [audioOnly, setAudioOnly] = useState(false);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(true);
  const [voiceOn, setVoiceOn] = useState(true);
  const [speaking, setSpeaking] = useState(false);
  const [question, setQuestion] = useState<string | null>(null);
  const [recording, setRecording] = useState(false);
  const [error, setError] = useState("");
  const streamRef = useRef<MediaStream | null>(null);
  const voiceRef = useRef(true);

  const call = useCall({
    token, name, host: false, stream,
    onSignal: (s) => {
      if (s.t === "question") {
        setQuestion(s.text);
        if (voiceRef.current) speak(s.text, { start: () => setSpeaking(true), end: () => setSpeaking(false) });
      } else if (s.t === "rec") setRecording(s.on);
      else if (s.t === "ended") finish("The host ended the call.");
      else if (s.t === "full") finish("This call is full.");
    },
  });
  useEffect(() => { voiceRef.current = voiceOn; if (!voiceOn) { stopSpeaking(); setSpeaking(false); } }, [voiceOn]);
  useEffect(() => () => { stopSpeaking(); streamRef.current?.getTracks().forEach((t) => t.stop()); }, []);

  function finish(msg: string) {
    stopSpeaking();
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setStream(null);
    setError(msg);
    setPhase("ended");
  }

  async function join() {
    setError("");
    try {
      const s = await getLocalStream(audioOnly);
      streamRef.current = s;
      setStream(s);
      setCamOn(!audioOnly);
      setPhase("call");
    } catch (e) {
      setError(e instanceof Error && e.message === "unsupported" ? "This browser cannot join calls. Use a current Chrome, Edge, Firefox or Safari." : mediaError(e));
    }
  }

  const toggle = (kind: "audio" | "video") => {
    const on = kind === "audio" ? !micOn : !camOn;
    (kind === "audio" ? stream?.getAudioTracks() : stream?.getVideoTracks())?.forEach((t) => { t.enabled = on; });
    if (kind === "audio") setMicOn(on); else setCamOn(on);
  };

  if (phase === "ended") {
    return (
      <main id="main" className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-3 p-6 text-center">
        <h1 className="text-2xl font-bold text-primary">Call ended</h1>
        <p className="text-sm text-muted-foreground">{error || "You left the call."} You can close this page.</p>
      </main>
    );
  }

  if (phase === "lobby") {
    return (
      <main id="main" className="mx-auto flex min-h-screen max-w-lg flex-col justify-center gap-4 p-6">
        <h1 className="text-2xl font-bold text-primary">{host} invited you to an interview call</h1>
        <p className="text-sm text-muted-foreground">An AI interviewer asks questions, and {host} answers. You can join with your camera and microphone to take part.</p>
        <div>
          <label htmlFor="g-name" className="mb-1 block text-sm font-medium">Your name</label>
          <input id="g-name" className={field} value={name} maxLength={40} onChange={(e) => setName(e.target.value)} />
        </div>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={audioOnly} onChange={(e) => setAudioOnly(e.target.checked)} />Camera off (audio only)</label>
        <label className="flex items-start gap-2 rounded-xl bg-muted p-3 text-sm">
          <input type="checkbox" className="mt-1" checked={ack} onChange={(e) => setAck(e.target.checked)} />
          <span>I understand that my video and audio are shared with the people on this call, and that the host may record the call&apos;s audio to create a transcript, which includes what I say. I will see a notice whenever recording is on.</span>
        </label>
        {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>}
        <Button variant="accent" disabled={!ack || cleanName(name).length < 1} onClick={join}>Join call</Button>
      </main>
    );
  }

  return (
    <main id="main" className="mx-auto max-w-4xl space-y-4 p-4">
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="rounded-full bg-green-50 px-2 py-1 font-medium text-green-800">In call · {call.peers.length + 1} participant(s)</span>
        {call.status === "connecting" && <span className="rounded-full bg-amber-50 px-2 py-1 text-amber-900">Connecting…</span>}
        {call.status === "error" && <span className="rounded-full bg-red-50 px-2 py-1 text-red-800">Connection failed. Ask the host for a new link.</span>}
        {recording && <span className="rounded-full bg-red-50 px-2 py-1 font-medium text-red-700">● The host is recording</span>}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <AiTile speaking={speaking} />
        {call.peers.map((pr) => (<VideoTile key={pr.id} stream={pr.stream} name={pr.name + (pr.host ? " (host)" : "")} />))}
        <VideoTile stream={stream} name={cleanName(name) + " (you)"} muted camOff={!camOn} />
      </div>
      <div role="status" aria-live="polite" className="rounded-2xl border border-border bg-background p-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-accent">Interviewer</p>
        <p className="mt-1 text-lg font-medium text-primary">{question ?? "Waiting for the first question…"}</p>
      </div>
      <div className="flex items-center justify-center gap-3">
        <Ctl label={micOn ? "Mute microphone" : "Unmute microphone"} onClick={() => toggle("audio")} on={micOn}>{micOn ? <Mic className="h-5 w-5" /> : <MicOff className="h-5 w-5" />}</Ctl>
        <Ctl label={camOn ? "Turn camera off" : "Turn camera on"} onClick={() => toggle("video")} on={camOn}>{camOn ? <Video className="h-5 w-5" /> : <VideoOff className="h-5 w-5" />}</Ctl>
        <Ctl label={voiceOn ? "Turn interviewer voice off" : "Turn interviewer voice on"} onClick={() => setVoiceOn((v) => !v)} on={voiceOn}>{voiceOn ? <Volume2 className="h-5 w-5" /> : <VolumeX className="h-5 w-5" />}</Ctl>
        <Ctl label="Leave call" onClick={() => finish("You left the call.")} danger><PhoneOff className="h-5 w-5" /></Ctl>
      </div>
    </main>
  );
}
