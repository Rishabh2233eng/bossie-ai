export const speechSupported = () => typeof window !== "undefined" && "speechSynthesis" in window;

export function speak(text: string, cb: { start?: () => void; end?: () => void }) {
  if (!speechSupported()) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "en-IN";
  u.onstart = () => cb.start?.();
  u.onend = () => cb.end?.();
  u.onerror = () => cb.end?.();
  window.speechSynthesis.speak(u);
}

export function stopSpeaking() {
  if (speechSupported()) window.speechSynthesis.cancel();
}
