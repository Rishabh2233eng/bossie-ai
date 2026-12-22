"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Mic, MicOff, Video, VideoOff, PhoneOff, UserPlus, Square, Volume2, VolumeX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { startInterviewAction, sendMessageAction } from "@/app/dashboard/interview/actions";
import {
  transcribeRecordingAction, submitVideoAnswerAction, deleteRecordingAction, grantRecordingConsentAction,
} from "@/app/dashboard/interview/video-actions";
import { createRoomAction, endRoomAction } from "@/app/dashboard/interview/room-actions";
import {
  BUCKET, MAX_SECONDS, MAX_BYTES, LANG_OPTIONS, baseMime, isAllowedMime, extFromMime, pickRecorderMime, recordingPath, formatClock,
} from "@/lib/interview/video";
import { getLocalStream, makeMixer, mediaError, type Mixer } from "./media";
import { speak, stopSpeaking, speechSupported } from "./speech";
import { AiTile, VideoTile } from "./tiles";
import { useCall } from "./use-call";
import { cn } from "@/lib/utils";

type Stage = "idle" | "recording" | "working" | "retry" | "confirm";
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const field = "w-full rounded-xl border border-border bg-background px-3 py-2 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40";

function Ctl({ label, onClick, on = true, danger, disabled, children }: { label: string; onClick: () => void; on?: boolean; danger?: boolean; disabled?: boolean; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} aria-label={label} title={label}
      className={cn("flex h-11 w-11 items-center justify-center rounded-full border transition-colors disabled:opacity-50",
        danger ? "border-red-600 bg-red-600 text-white hover:bg-red-700" : on ? "border-border bg-background hover:bg-muted" : "border-red-200 bg-red-50 text-red-700")}>
      {children}
    </button>
  );
}

export function CallRoom(p: {
  ideaId: string; userId: string; userName: string; question: string | null; hasMessages: boolean;
  sttReady: boolean; aiReady: boolean; consented: boolean;
}) {
  const router = useRouter();
  const [phase, setPhase] = useState<"lobby" | "call">("lobby");
  const [stage, setStage] = useState<Stage>("idle");
  const [consented, setConsented] = useState(p.consented);
  const [ack, setAck] = useState(false);
  const [audioOnly, setAudioOnly] = useState(false);
  const [language, setLanguage] = useState("");
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(true);
  const [voiceOn, setVoiceOn] = useState(true);
  const [speaking, setSpeaking] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [transcript, setTranscript] = useState("");
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [room, setRoom] = useState<{ token: string; id: string } | null>(null);
  const [inviteUrl, setInviteUrl] = useState("");
  const [copied, setCopied] = useState(false);
  const [canSpeak, setCanSpeak] = useState(true);
  useEffect(() => { setCanSpeak(speechSupported()); }, []);

  const streamRef = useRef<MediaStream | null>(null);
  const recRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const startedRef = useRef(0);
  const durationRef = useRef(1);
  const uploadedRef = useRef<{ id: string; ext: string } | null>(null);
  const mixerRef = useRef<Mixer | null>(null);
  const questionRef = useRef<string | null>(p.question);
  const stageRef = useRef<Stage>("idle");
  const sendRef = useRef<(s: Record<string, unknown>) => void>(() => {});

  const call = useCall({
    token: room?.token ?? null, name: p.userName, host: true, stream,
    onStream: (s) => { s.getAudioTracks().forEach((t) => mixerRef.current?.add(t)); },
    onSignal: (s) => {
      if (s.t !== "hello") return;
      if (questionRef.current) sendRef.current({ t: "question", text: questionRef.current });
      sendRef.current({ t: "rec", on: stageRef.current === "recording" });
    },
  });
  useEffect(() => { sendRef.current = call.send; }, [call.send]);
  useEffect(() => { stageRef.current = stage; }, [stage]);
  useEffect(() => {
    questionRef.current = p.question;
    if (room && p.question) call.send({ t: "question", text: p.question });
  }, [p.question, room]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (phase !== "call" || !voiceOn || !p.question) { if (!voiceOn) { stopSpeaking(); setSpeaking(false); } return; }
    speak(p.question, { start: () => setSpeaking(true), end: () => setSpeaking(false) });
  }, [p.question, phase, voiceOn]);

  useEffect(() => () => {
    if (timerRef.current !== null) window.clearInterval(timerRef.current);
    stopSpeaking();
    mixerRef.current?.close();
    streamRef.current?.getTracks().forEach((t) => t.stop());
  }, []);

  const canRecord = p.sttReady && consented;

  async function allow() {
    setError("");
    const r = await grantRecordingConsentAction();
    if (r.error) setError(r.error); else setConsented(true);
  }

  async function join() {
    setError("");
    try {
      const s = await getLocalStream(audioOnly);
      streamRef.current = s;
      setStream(s);
      setMicOn(true);
      setCamOn(!audioOnly);
      setPhase("call");
    } catch (e) {
      setError(e instanceof Error && e.message === "unsupported" ? "This browser cannot make calls. Use a current Chrome, Edge, Firefox or Safari." : mediaError(e));
    }
  }

  async function stopSharing() {
    if (!room) return;
    call.send({ t: "ended" });
    await sleep(300);
    await endRoomAction(room.id);
    setRoom(null);
    setInviteUrl("");
  }

  async function leave() {
    if (recRef.current?.state === "recording") { recRef.current.onstop = null; recRef.current.stop(); }
    if (timerRef.current !== null) { window.clearInterval(timerRef.current); timerRef.current = null; }
    stopSpeaking();
    setSpeaking(false);
    await stopSharing();
    mixerRef.current?.close();
    mixerRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setStream(null);
    setStage("idle");
    setPhase("lobby");
  }

  function toggleMic() {
    const on = !micOn;
    stream?.getAudioTracks().forEach((t) => { t.enabled = on; });
    setMicOn(on);
  }
  function toggleCam() {
    const on = !camOn;
    stream?.getVideoTracks().forEach((t) => { t.enabled = on; });
    setCamOn(on);
  }

  async function invite() {
    setError("");
    const r = await createRoomAction(p.ideaId);
    if (r.error || !r.token || !r.roomId) { setError(r.error ?? "Could not create the link."); return; }
    setRoom({ token: r.token, id: r.roomId });
    const url = window.location.origin + "/call/" + r.token;
    setInviteUrl(url);
    try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 2500); } catch { /* the link is shown below */ }
  }

  async function begin() {
    setBusy(true); setError("");
    const r = await startInterviewAction(p.ideaId);
    setBusy(false);
    if (r.error) setError(r.error);
    router.refresh();
  }

  async function startRec() {
    if (!stream) return;
    setError("");
    stopSpeaking();
    setSpeaking(false);
    mixerRef.current?.close();
    const mixer = makeMixer(stream);
    mixerRef.current = mixer;
    call.peers.forEach((pr) => pr.stream?.getAudioTracks().forEach(mixer.add));
    await mixer.ctx.resume().catch(() => {});
    const mime = pickRecorderMime((m) => MediaRecorder.isTypeSupported(m), mixer.stream.getVideoTracks().length === 0);
    let rec: MediaRecorder;
    try {
      rec = new MediaRecorder(mixer.stream, { ...(mime ? { mimeType: mime } : {}), videoBitsPerSecond: 600000, audioBitsPerSecond: 64000 });
    } catch {
      setError("This browser could not start recording. Try Chrome or Edge, or type your answer.");
      return;
    }
    chunksRef.current = [];
    rec.ondataavailable = (e) => { if (e.data && e.data.size > 0) chunksRef.current.push(e.data); };
    rec.onstop = () => {
      if (timerRef.current !== null) { window.clearInterval(timerRef.current); timerRef.current = null; }
      durationRef.current = Math.max(1, Math.round((Date.now() - startedRef.current) / 1000));
      const type = rec.mimeType || mime || "video/webm";
      const blob = new Blob(chunksRef.current, { type });
      mixerRef.current?.close();
      mixerRef.current = null;
      call.send({ t: "rec", on: false });
      if (blob.size < 2000) { setError("The recording was empty. Check your microphone and try again."); setStage("idle"); return; }
      if (blob.size > MAX_BYTES) { setError("That recording is too large. Record a shorter answer."); setStage("idle"); return; }
      if (!isAllowedMime(type)) { setError("This browser records in a format we do not support. Try Chrome, Edge or Safari, or type your answer."); setStage("idle"); return; }
      void upload(blob);
    };
    recRef.current = rec;
    startedRef.current = Date.now();
    setElapsed(0);
    rec.start(1000);
    setStage("recording");
    call.send({ t: "rec", on: true });
    timerRef.current = window.setInterval(() => {
      const s = (Date.now() - startedRef.current) / 1000;
      setElapsed(s);
      if (s >= MAX_SECONDS && recRef.current?.state === "recording") recRef.current.stop();
    }, 250);
  }

  function stopRec() {
    if (recRef.current?.state === "recording") recRef.current.stop();
  }

  async function upload(blob: Blob) {
    setStage("working");
    setStatus("Uploading your answer…");
    try {
      const base = baseMime(blob.type);
      const ext = extFromMime(base);
      const id = crypto.randomUUID();
      const { error: upErr } = await createClient().storage.from(BUCKET).upload(recordingPath(p.userId, id, ext), blob, { contentType: base, upsert: false });
      if (upErr) { setError("Upload failed: " + upErr.message); setStage("idle"); return; }
      uploadedRef.current = { id, ext };
      await transcribe();
    } catch (e) {
      console.error(e);
      setError("Something went wrong. Please try again.");
      setStage("idle");
    }
  }

  async function transcribe() {
    const up = uploadedRef.current;
    if (!up) return;
    setStage("working");
    setStatus("Turning your speech into text…");
    setError("");
    const r = await transcribeRecordingAction(p.ideaId, up.id, up.ext, durationRef.current, language);
    if (r.removed) uploadedRef.current = null;
    if (r.error || !r.transcript) { setError(r.error ?? "Could not transcribe your answer."); setStage(r.removed ? "idle" : "retry"); return; }
    setTranscript(r.transcript);
    setStage("confirm");
  }

  async function sendAnswer() {
    const up = uploadedRef.current;
    if (!up) return;
    setBusy(true); setError("");
    const r = await submitVideoAnswerAction(p.ideaId, up.id, transcript);
    setBusy(false);
    if (r.error) { setError(r.error); return; }
    uploadedRef.current = null;
    setTranscript("");
    setStage("idle");
    router.refresh();
  }

  async function discard() {
    const up = uploadedRef.current;
    uploadedRef.current = null;
    setTranscript("");
    setError("");
    setStage("idle");
    if (up) await deleteRecordingAction(up.id);
  }

  async function sendTyped() {
    if (!typed.trim()) return;
    setBusy(true); setError("");
    const r = await sendMessageAction(p.ideaId, typed);
    setBusy(false);
    if (r.error) { setError(r.error); return; }
    setTyped("");
    router.refresh();
  }

  if (phase === "lobby") {
    return (
      <section className="space-y-4 rounded-2xl border border-border bg-background p-5">
        <h2 className="text-lg font-semibold text-primary">Interview call</h2>
        <p className="text-sm text-muted-foreground">
          Join a call with the AI interviewer. It asks each question aloud and as text. You answer on camera, check the transcript, and it asks the next question. You can invite a co-founder or advisor to join.
        </p>
        <div className="flex flex-wrap items-end gap-4 text-sm">
          <label className="flex items-center gap-2"><input type="checkbox" checked={audioOnly} onChange={(e) => setAudioOnly(e.target.checked)} />Camera off (audio only)</label>
          <div>
            <label htmlFor="lang" className="mb-1 block text-xs font-medium">Language you will speak</label>
            <select id="lang" value={language} onChange={(e) => setLanguage(e.target.value)} className={field + " h-10"}>
              {LANG_OPTIONS.map((o) => (<option key={o.value} value={o.value}>{o.label}</option>))}
            </select>
          </div>
        </div>
        {p.sttReady && !consented && (
          <div className="space-y-2 rounded-xl bg-muted p-3 text-sm">
            <p className="font-medium text-primary">Recording your answers</p>
            <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
              <li>Recordings are stored privately in your account and you can delete them any time.</li>
              <li>Audio goes to a speech-to-text provider, and the transcript text goes to the AI provider.</li>
              <li>If you invite guests, their voices are part of the recording, and they are told when you record.</li>
              <li>The AI reviews what was said. It does not analyse faces, voices or emotions.</li>
            </ul>
            <label className="flex items-start gap-2"><input type="checkbox" className="mt-1" checked={ack} onChange={(e) => setAck(e.target.checked)} />I understand and agree.</label>
            <Button size="sm" variant="accent" disabled={!ack} onClick={allow}>Allow recording</Button>
          </div>
        )}
        {!p.sttReady && <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">Speech-to-text is not set up, so you can join the call but will answer by typing.</p>}
        {!canSpeak && <p className="text-xs text-muted-foreground">Your browser cannot speak the questions aloud, so you will see them as text.</p>}
        {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>}
        <Button variant="accent" onClick={join} disabled={!p.aiReady}>Join call</Button>
        {!p.aiReady && <p className="text-sm text-amber-800">AI is not configured. Check the LLM_ settings in .env.local.</p>}
      </section>
    );
  }

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="rounded-full bg-green-50 px-2 py-1 font-medium text-green-800">In call · {call.peers.length + 1} participant(s)</span>
        {room && call.status === "connecting" && <span className="rounded-full bg-amber-50 px-2 py-1 text-amber-900">Connecting invite channel…</span>}
        {room && call.status === "error" && <span className="rounded-full bg-red-50 px-2 py-1 text-red-800">Invite channel failed. Check Supabase Realtime.</span>}
        {stage === "recording" && <span className="rounded-full bg-red-50 px-2 py-1 font-medium text-red-700">● Recording {formatClock(elapsed)} / {formatClock(MAX_SECONDS)}</span>}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <AiTile speaking={speaking} />
        <VideoTile stream={stream} name={p.userName + " (you)"} muted camOff={!camOn} />
        {call.peers.map((pr) => (<VideoTile key={pr.id} stream={pr.stream} name={pr.name + (pr.host ? " (host)" : "")} />))}
      </div>

      <div role="status" aria-live="polite" className="rounded-2xl border border-border bg-background p-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-accent">Interviewer</p>
        <p className="mt-1 text-lg font-medium text-primary">{p.question ?? "Press Start interview and I will ask the first question."}</p>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-3">
        <Ctl label={micOn ? "Mute microphone" : "Unmute microphone"} onClick={toggleMic} on={micOn}>{micOn ? <Mic className="h-5 w-5" /> : <MicOff className="h-5 w-5" />}</Ctl>
        <Ctl label={camOn ? "Turn camera off" : "Turn camera on"} onClick={toggleCam} on={camOn} disabled={audioOnly}>{camOn ? <Video className="h-5 w-5" /> : <VideoOff className="h-5 w-5" />}</Ctl>
        <Ctl label={voiceOn ? "Turn interviewer voice off" : "Turn interviewer voice on"} onClick={() => setVoiceOn((v) => !v)} on={voiceOn}>{voiceOn ? <Volume2 className="h-5 w-5" /> : <VolumeX className="h-5 w-5" />}</Ctl>
        {!p.hasMessages ? (
          <Button variant="accent" disabled={busy} onClick={begin}>{busy ? "Starting…" : "Start interview"}</Button>
        ) : stage === "recording" ? (
          <Button variant="default" onClick={stopRec}><Square className="h-4 w-4" />Done answering</Button>
        ) : (
          <Button variant="accent" disabled={!canRecord || stage !== "idle" || !p.question} onClick={() => void startRec()}>Answer</Button>
        )}
        <Ctl label="Invite someone" onClick={() => void invite()} on><UserPlus className="h-5 w-5" /></Ctl>
        <Ctl label="Leave call" onClick={() => void leave()} danger><PhoneOff className="h-5 w-5" /></Ctl>
      </div>
      {!canRecord && p.hasMessages && <p className="text-center text-xs text-muted-foreground">{p.sttReady ? "Allow recording on the join screen to answer by voice." : "Voice answers need speech-to-text. Type your answer below."}</p>}

      {room && (
        <div className="space-y-2 rounded-2xl border border-border bg-background p-4 text-sm">
          <p className="font-medium text-primary">Invite link (valid for 4 hours, up to 4 people)</p>
          <input readOnly value={inviteUrl} onFocus={(e) => e.currentTarget.select()} aria-label="Invite link" className={field} />
          <p className="text-xs text-muted-foreground">Share it only with people who agree to be on the call. Guests see a notice and must agree before joining, and they see when you record. {copied ? "Link copied." : ""}</p>
          <Button size="sm" variant="outline" onClick={() => void stopSharing()}>Stop sharing and remove guests</Button>
        </div>
      )}

      {stage === "working" && <p role="status" className="rounded-xl bg-blue-50 px-3 py-3 text-sm text-blue-900">{status} Please keep this page open.</p>}
      {stage === "retry" && (
        <div className="flex flex-wrap gap-2">
          <Button variant="accent" onClick={() => void transcribe()}>Try again</Button>
          <Button variant="outline" onClick={() => void discard()}>Discard recording</Button>
        </div>
      )}
      {stage === "confirm" && (
        <div className="space-y-3 rounded-2xl border border-border bg-background p-4">
          <label htmlFor="transcript" className="block text-sm font-medium text-primary">Check the transcript</label>
          <p className="text-xs text-muted-foreground">Speech-to-text can mishear names, numbers and mixed languages. Fix anything wrong before sending.</p>
          <textarea id="transcript" rows={6} maxLength={3000} value={transcript} onChange={(e) => setTranscript(e.target.value)} className={field} />
          <div className="flex flex-wrap gap-2">
            <Button variant="accent" disabled={busy || !transcript.trim()} onClick={() => void sendAnswer()}>{busy ? "Sending…" : "Send answer"}</Button>
            <Button variant="outline" disabled={busy} onClick={() => void discard()}>Discard recording</Button>
          </div>
        </div>
      )}

      {p.hasMessages && (
        <details className="rounded-2xl border border-border bg-background p-4 text-sm">
          <summary className="cursor-pointer font-medium text-primary">Type your answer instead</summary>
          <div className="mt-3 space-y-2">
            <textarea rows={4} maxLength={3000} value={typed} onChange={(e) => setTyped(e.target.value)} className={field} disabled={busy} aria-label="Typed answer" />
            <Button variant="accent" disabled={busy || !typed.trim()} onClick={() => void sendTyped()}>{busy ? "Sending…" : "Send answer"}</Button>
          </div>
        </details>
      )}
      {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>}
    </section>
  );
}
