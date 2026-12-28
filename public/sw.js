const OFFLINE = '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Offline</title><style>body{font-family:system-ui,sans-serif;background:#f7f8fc;color:#0f172a;display:flex;min-height:100vh;align-items:center;justify-content:center;margin:0;padding:24px;text-align:center}div{max-width:360px}h1{font-size:24px;margin:0 0 8px}p{color:#5b6784;margin:0 0 20px}button{background:#4f46e5;color:#fff;border:0;border-radius:12px;padding:12px 20px;font-size:15px;font-weight:600}</style></head><body><div><h1>You are offline</h1><p>Check your internet connection and try again. Your work is saved on the server.</p><button onclick="location.reload()">Try again</button></div></body></html>';

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (e) => {
  if (e.request.mode !== "navigate") return;
  e.respondWith(
    fetch(e.request).catch(
      () => new Response(OFFLINE, { status: 503, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } })
    )
  );
});
