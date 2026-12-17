// QRVault service worker. It never stores pages or account data: every request goes to the network.
// It only exists so the app can be installed, and shows a friendly page if the phone is offline.
const OFFLINE = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>QRVault</title><body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#142d65;color:#fff;font-family:system-ui,sans-serif;text-align:center;padding:24px"><div><h1 style="margin:0 0 8px">You are offline</h1><p style="opacity:.8;margin:0 0 20px">QRVault needs a connection. Check your internet and try again.</p><button onclick="location.reload()" style="border:0;border-radius:999px;background:#ffd21f;color:#142d65;font-weight:700;padding:12px 24px;font-size:16px">Try again</button></div></body>`;

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (event) => {
  if (event.request.mode !== "navigate") return;
  event.respondWith(fetch(event.request).catch(() => new Response(OFFLINE, { status: 503, headers: { "Content-Type": "text/html; charset=utf-8" } })));
});
