"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { startInterviewAction, sendMessageAction } from "@/app/dashboard/interview/actions";
import {
  transcribeRecordingAction, submitVideoAnswerAction, deleteRecordingAction, grantRecordingConsentAction,
} from "@/app/dashboard/interview/video-actions";
import {
  BUCKET, MAX_SECONDS, MAX_BYTES, LANG_OPTIONS, baseMime, isAllowedMime, extFromMime, pickRecorderMime, recordingPath, formatClock,
} from "@/lib/interview/video";
import { cn } from "@/lib/utils";

type Stage = "idle" | "ready" | "recording" | "review" | "working" | "confirm";
const field =
  "w-full rounded-xl border border-border bg-background px-3 py-2 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40";

function mediaError(e: unknown): string {
  const name = e instanceof DOMException ? e.name : "";
  if (name === "NotAllowedError" || name === "SecurityError") return "Camera or microphone access was blocked. Allow it in your browser's site settings (the icon next to the address), or use the typed answer option.";
  if (name === "NotFoundError" || name === "OverconstrainedError") return "No camera or microphone was found. Connect one, turn the camera off (audio only), or type your answer.";
  if (name === "NotReadableError") return "Your camera or microphone is being used by another app. Close it and try again.";
  return "Could not start recording on this device.";
}

export function VideoInterview(p: {
  ideaId: string; userId: string; question: string | null; hasMessages: boolean; sttReady: boolean; aiReady: boolean; consented: boolean;
}) {
  const router = useRouter();
  const [mode, setMode] = useState<"record" | "type">(p.sttReady ? "record" : "type");
  const [stage, setStage] = useState<Stage>("idle");
  const [consented, setConsented] = useState(p.consented);
  const [ack, setAck] = useState(false);
  const [audioOnly, setAudioOnly] = useState(false);
  const [language, setLanguage] = useState("");
  const [elapsed, setElapsed] = useState(0);
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [transcript, setTranscript] = useState("");
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [autoRead, setAutoRead] = useState(false);

  const streamRef = useRef<MediaStream | null>(null);
  const recRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const startedRef = useRef(0);
  const durationRef = useRef(1);
  const blobRef = useRef<Blob | null>(null);
  const uploadedRef = useRef<{ id: string; ext: string } | null>(null);
  const liveRef = useRef<HTMLVideoElement>(null);

  function releaseStream() {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }
  function clearTimer() {
    if (timerRef.current !== null) { window.clearInterval(timerRef.current); timerRef.current = null; }
  }

  useEffect(() => () => {
    clearTimer();
    releaseStream();
    if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
  }, []);
  useEffect(() => () => { if (blobUrl) URL.revokeObjectURL(blobUrl); }, [blobUrl]);
  useEffect(() => {
    const v = liveRef.current;
    if (v && streamRef.current && (stage === "ready" || stage === "recording")) {
      v.srcObject = streamRef.current;
      v.play().catch(() => {});
    }
  }, [stage]);

  function speak(text: string | null) {
    if (!text || typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "en-IN";
    window.speechSynthesis.speak(u);
  }
  useEffect(() => { if (autoRead && p.question) speak(p.question); }, [p.question, autoRead]);

  async function resetAll(removeRemote: boolean) {
    clearTimer();
    releaseStream();
    const up = uploadedRef.current;
    uploadedRef.current = null;
    blobRef.current = null;
    setBlobUrl(null);
    setTranscript("");
    setElapsed(0);
    setStage("idle");
    if (removeRemote && up) await deleteRecordingAction(up.id);
  }

  async function allow() {
    setError("");
    const r = await grantRecordingConsentAction();
    if (r.error) setError(r.error);
    else setConsented(true);
  }

  async function begin() {
    setBusy(true);
    setError("");
    const r = await startInterviewAction(p.ideaId);
    setBusy(false);
    if (r.error) setError(r.error);
    router.refresh();
  }

  async function openMedia() {
    setError("");
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setError("This browser cannot record. Use a current Chrome, Edge, Firefox or Safari, or type your answer.");
      return;
    }
    try {
      streamRef.current = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true },
        video: audioOnly ? false : { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: "user" },
      });
      setStage("ready");
    } catch (e) {
      setError(mediaError(e));
    }
  }

  function stopRecording() {
    if (recRef.current && recRef.current.state === "recording") recRef.current.stop();
  }

  function startRecording() {
    const stream = streamRef.current;
    if (!stream) return;
    setError("");
    const mime = pickRecorderMime((m) => MediaRecorder.isTypeSupported(m), audioOnly);
    let rec: MediaRecorder;
    try {
      rec = new MediaRecorder(stream, { ...(mime ? { mimeType: mime } : {}), videoBitsPerSecond: 600000, audioBitsPerSecond: 64000 });
    } catch {
      setError("This browser could not start recording. Try Chrome or Edge, or type your answer.");
      return;
    }
    chunksRef.current = [];
    rec.ondataavailable = (e) => { if (e.data && e.data.size > 0) chunksRef.current.push(e.data); };
    rec.onstop = () => {
      clearTimer();
      durationRef.current = Math.max(1, Math.round((Date.now() - startedRef.current) / 1000));
      const type = rec.mimeType || mime || (audioOnly ? "audio/webm" : "video/webm");
      const blob = new Blob(chunksRef.current, { type });
      releaseStream();
      if (blob.size < 2000) { setError("The recording was empty. Check your camera and microphone, then try again."); setStage("idle"); return; }
      if (blob.size > MAX_BYTES) { setError("That recording is too large. Record a shorter answer."); setStage("idle"); return; }
      if (!isAllowedMime(type)) { setError("This browser records in a format we do not support. Try Chrome, Edge or Safari, or type your answer."); setStage("idle"); return; }
      blobRef.current = blob;
      setBlobUrl(URL.createObjectURL(blob));
      setStage("review");
    };
    recRef.current = rec;
    startedRef.current = Date.now();
    setElapsed(0);
    rec.start(1000);
    setStage("recording");
    timerRef.current = window.setInterval(() => {
      const s = (Date.now() - startedRef.current) / 1000;
      setElapsed(s);
      if (s >= MAX_SECONDS) stopRecording();
    }, 250);
  }

  async function useRecording() {
    const blob = blobRef.current;
    if (!blob) return;
    setError("");
    setStage("working");
    try {
      let up = uploadedRef.current;
      if (!up) {
        setStatus("Uploading your recording…");
        const base = baseMime(blob.type);
        const ext = extFromMime(base);
        const id = crypto.randomUUID();
        const { error: upErr } = await createClient().storage.from(BUCKET).upload(recordingPath(p.userId, id, ext), blob, { contentType: base, upsert: false });
        if (upErr) { setError("Upload failed: " + upErr.message); setStage("review"); return; }
        up = { id, ext };
        uploadedRef.current = up;
      }
      setStatus("Turning your speech into text…");
      const r = await transcribeRecordingAction(p.ideaId, up.id, up.ext, durationRef.current, language);
      if (r.removed) uploadedRef.current = null;
      if (r.error || !r.transcript) { setError(r.error ?? "Could not transcribe your answer."); setStage("review"); return; }
      setTranscript(r.transcript);
      setStage("confirm");
    } catch (e) {
      console.error(e);
      setError("Something went wrong. Please try again.");
      setStage("review");
    }
  }

  async function sendAnswer() {
    const up = uploadedRef.current;
    if (!up) return;
    setError("");
    setBusy(true);
    const r = await submitVideoAnswerAction(p.ideaId, up.id, transcript);
    setBusy(false);
    if (r.error) { setError(r.error); return; }
    await resetAll(false);
    router.refresh();
  }

  async function sendTyped() {
    if (!typed.trim()) return;
    setError("");
    setBusy(true);
    const r = await sendMessageAction(p.ideaId, typed);
    setBusy(false);
    if (r.error) { setError(r.error); return; }
    setTyped("");
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-border bg-background p-5">
        {!p.hasMessages ? (
          <div className="space-y-3 text-center">
            <p className="text-sm text-muted-foreground">The AI asks one question at a time. You answer out loud, check the transcript, then send it.</p>
            <Button variant="accent" disabled={busy || !p.aiReady} onClick={begin}>{busy ? "Starting…" : "Start interview"}</Button>
            {!p.aiReady && <p className="text-sm text-amber-800">AI is not configured. Check the LLM_ settings in .env.local.</p>}
          </div>
        ) : (
          <div className="space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-accent">Current question</p>
            <p className="text-lg font-medium text-primary">{p.question}</p>
            <div className="flex flex-wrap items-center gap-3 text-sm">
              <Button size="sm" variant="outline" onClick={() => speak(p.question)}>Hear the question</Button>
              <label className="flex items-center gap-2"><input type="checkbox" checked={autoRead} onChange={(e) => setAutoRead(e.target.checked)} />Read new questions aloud (your browser's voice)</label>
            </div>
          </div>
        )}
      </section>

      {p.hasMessages && (
        <section className="space-y-4 rounded-2xl border border-border bg-background p-5">
          <div className="inline-flex rounded-xl border border-border p-1 text-sm" role="tablist" aria-label="Answer method">
            <button role="tab" aria-selected={mode === "record"} disabled={!p.sttReady}
              onClick={() => setMode("record")} className={cn("rounded-lg px-3 py-1.5 disabled:opacity-50", mode === "record" ? "bg-primary text-primary-foreground" : "text-muted-foreground")}>Video or voice answer</button>
            <button role="tab" aria-selected={mode === "type"} onClick={() => { void resetAll(true); setMode("type"); }}
              className={cn("rounded-lg px-3 py-1.5", mode === "type" ? "bg-primary text-primary-foreground" : "text-muted-foreground")}>Type instead</button>
          </div>

          {!p.sttReady && (
            <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
              Speech-to-text is not set up on this server, so recorded answers cannot be transcribed. Type your answers for now, or set STT_MODEL in .env.local.
            </p>
          )}

          {mode === "record" && p.sttReady && !consented && (
            <div className="space-y-3 text-sm">
              <p className="font-medium text-primary">Before you record</p>
              <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
                <li>Your recording is stored privately in your account. Only you can open it, and you can delete it at any time.</li>
                <li>The audio is sent to a speech-to-text provider to produce a transcript. The transcript text is sent to the AI provider.</li>
                <li>The AI reviews what you said. It does not analyse your face, voice, accent or emotions.</li>
              </ul>
              <label className="flex items-start gap-2"><input type="checkbox" className="mt-1" checked={ack} onChange={(e) => setAck(e.target.checked)} />I understand and agree to this recording and transcription.</label>
              <Button variant="accent" disabled={!ack} onClick={allow}>Allow recording</Button>
            </div>
          )}

          {mode === "record" && p.sttReady && consented && (
            <div className="space-y-4">
              {stage === "idle" && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-end gap-4 text-sm">
                    <label className="flex items-center gap-2"><input type="checkbox" checked={audioOnly} onChange={(e) => setAudioOnly(e.target.checked)} />Camera off (audio only)</label>
                    <div>
                      <label htmlFor="lang" className="mb-1 block text-xs font-medium">Language you will speak</label>
                      <select id="lang" value={language} onChange={(e) => setLanguage(e.target.value)} className={field + " h-10"}>
                        {LANG_OPTIONS.map((o) => (<option key={o.value} value={o.value}>{o.label}</option>))}
                      </select>
                    </div>
                  </div>
                  <Button variant="accent" onClick={openMedia}>{audioOnly ? "Start microphone" : "Start camera"}</Button>
                  <p className="text-xs text-muted-foreground">Answers can be up to {MAX_SECONDS / 60} minutes. Your browser will ask for permission.</p>
                </div>
              )}

              {(stage === "ready" || stage === "recording") && (
                <div className="space-y-3">
                  {!audioOnly && <video ref={liveRef} muted playsInline className="aspect-video w-full max-w-xl rounded-2xl bg-black object-cover" />}
                  {audioOnly && <p className="rounded-xl bg-muted px-3 py-6 text-center text-sm text-muted-foreground">Microphone on</p>}
                  {stage === "recording" && (
                    <div className="max-w-xl space-y-1">
                      <div className="flex justify-between text-sm"><span className="font-medium text-red-700">● Recording {formatClock(elapsed)}</span><span className="text-muted-foreground">max {formatClock(MAX_SECONDS)}</span></div>
                      <div className="h-1.5 rounded-full bg-muted"><div className="h-1.5 rounded-full bg-red-500" style={{ width: Math.min(100, (elapsed / MAX_SECONDS) * 100) + "%" }} /></div>
                    </div>
                  )}
                  <div className="flex gap-2">
                    {stage === "ready" ? <Button variant="accent" onClick={startRecording}>Start recording</Button> : <Button variant="default" onClick={stopRecording}>Stop</Button>}
                    {stage === "ready" && <Button variant="outline" onClick={() => void resetAll(false)}>Cancel</Button>}
                  </div>
                </div>
              )}

              {stage === "review" && blobUrl && (
                <div className="space-y-3">
                  <video src={blobUrl} controls playsInline className="aspect-video w-full max-w-xl rounded-2xl bg-black" />
                  <div className="flex flex-wrap gap-2">
                    <Button variant="accent" onClick={useRecording}>Use this recording</Button>
                    <Button variant="outline" onClick={() => void resetAll(true)}>Record again</Button>
                  </div>
                </div>
              )}

              {stage === "working" && <p role="status" className="rounded-xl bg-blue-50 px-3 py-3 text-sm text-blue-900">{status} Please keep this page open.</p>}

              {stage === "confirm" && (
                <div className="space-y-3">
                  <div>
                    <label htmlFor="transcript" className="mb-1 block text-sm font-medium text-primary">Check your transcript</label>
                    <p className="mb-2 text-xs text-muted-foreground">Speech-to-text can mishear names, numbers and mixed languages. Fix anything wrong before sending.</p>
                    <textarea id="transcript" rows={6} maxLength={3000} value={transcript} onChange={(e) => setTranscript(e.target.value)} className={field} />
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button variant="accent" disabled={busy || !transcript.trim()} onClick={sendAnswer}>{busy ? "Sending…" : "Send answer"}</Button>
                    <Button variant="outline" disabled={busy} onClick={() => void resetAll(true)}>Discard recording</Button>
                  </div>
                </div>
              )}
            </div>
          )}

          {mode === "type" && (
            <div className="space-y-3">
              <label htmlFor="typed" className="block text-sm font-medium text-primary">Your answer</label>
              <textarea id="typed" rows={5} maxLength={3000} value={typed} onChange={(e) => setTyped(e.target.value)} className={field} disabled={busy || !p.aiReady} />
              <Button variant="accent" disabled={busy || !typed.trim() || !p.aiReady} onClick={sendTyped}>{busy ? "Sending…" : "Send answer"}</Button>
            </div>
          )}

          {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>}
        </section>
      )}
    </div>
  );
}
