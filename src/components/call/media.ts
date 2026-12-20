export function mediaError(e: unknown): string {
  const name = e instanceof DOMException ? e.name : "";
  if (name === "NotAllowedError" || name === "SecurityError") return "Camera or microphone access was blocked. Allow it in your browser's site settings (the icon next to the address), or choose audio only.";
  if (name === "NotFoundError" || name === "OverconstrainedError") return "No camera or microphone was found. Connect one, or choose audio only.";
  if (name === "NotReadableError") return "Your camera or microphone is being used by another app or window. Close it and try again, or choose audio only.";
  return "Could not start your camera or microphone on this device.";
}

export async function getLocalStream(audioOnly: boolean): Promise<MediaStream> {
  if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia || typeof RTCPeerConnection === "undefined") {
    throw new Error("unsupported");
  }
  return navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: true, noiseSuppression: true },
    video: audioOnly ? false : { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: "user" },
  });
}

// Mixes your microphone with everyone else's audio so the recording (and transcript) includes the whole call.
export function makeMixer(local: MediaStream) {
  const ctx = new AudioContext();
  const dest = ctx.createMediaStreamDestination();
  const seen = new Set<string>();
  const add = (t: MediaStreamTrack) => {
    if (t.kind !== "audio" || seen.has(t.id) || t.readyState !== "live") return;
    seen.add(t.id);
    ctx.createMediaStreamSource(new MediaStream([t])).connect(dest);
  };
  local.getAudioTracks().forEach(add);
  return {
    ctx,
    add,
    stream: new MediaStream([...local.getVideoTracks(), ...dest.stream.getAudioTracks()]),
    close: () => { void ctx.close().catch(() => {}); },
  };
}
export type Mixer = ReturnType<typeof makeMixer>;
