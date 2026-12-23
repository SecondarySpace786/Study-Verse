const VERSION = "v1";
const PAGES = `pages-${VERSION}`;
const ASSETS = `assets-${VERSION}`;

self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const name of await caches.keys()) if (![PAGES, ASSETS].includes(name)) await caches.delete(name);
      await self.clients.claim();
    })(),
  );
});

const isStatic = (url) => url.pathname.startsWith("/_next/static/") || /^\/(vendor|covers|icons)\//.test(url.pathname) || url.pathname === "/manifest.webmanifest";

async function cacheFirst(request) {
  const cache = await caches.open(ASSETS);
  const hit = await cache.match(request, { ignoreVary: true });
  if (hit) return hit;
  const response = await fetch(request);
  if (response.ok && response.status === 200) await cache.put(request, response.clone());
  return response;
}

// Pages are static shells, so one cached copy serves every query string.
async function pageFirst(request, url) {
  const cache = await caches.open(PAGES);
  try {
    const response = await fetch(request);
    if (response.ok && !response.redirected) await cache.put(url.pathname, response.clone());
    return response;
  } catch {
    return (await cache.match(url.pathname, { ignoreVary: true })) ?? (await cache.match("/dashboard", { ignoreVary: true })) ?? Response.error();
  }
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  if (request.mode === "navigate") event.respondWith(pageFirst(request, url));
  else if (isStatic(url)) event.respondWith(cacheFirst(request));
});

// Parts of a page that load on demand are named only inside other scripts, so follow those names too.
async function saveWithParts(path, seen) {
  if (seen.has(path)) return;
  seen.add(path);
  const response = await cacheFirst(new Request(path));
  if (!path.endsWith(".js")) return;
  const parts = (await response.clone().text()).match(/static\/chunks\/[\w.~-]+\.(?:js|css)/g) ?? [];
  await Promise.allSettled(parts.map((part) => saveWithParts(`/_next/${part}`, seen)));
}

async function warm(routes) {
  const pages = await caches.open(PAGES);
  const seen = new Set();
  for (const route of routes) {
    try {
      const response = await fetch(route, { headers: { accept: "text/html" } });
      if (!response.ok) continue;
      const html = await response.clone().text();
      await pages.put(route, response);
      const files = html.match(/\/_next\/static\/[^"'\\\s)]+/g) ?? [];
      await Promise.allSettled(files.map((file) => saveWithParts(file, seen)));
    } catch {
      return;
    }
  }
}

self.addEventListener("message", (event) => {
  if (event.data?.type === "warm" && Array.isArray(event.data.routes)) event.waitUntil(warm(event.data.routes));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL(event.notification.data?.url ?? "/dashboard", self.location.origin);
  event.waitUntil(
    (async () => {
      const [open] = await self.clients.matchAll({ type: "window" });
      if (open) return open.focus().then((client) => client.navigate(url));
      return self.clients.openWindow(url);
    })(),
  );
});
