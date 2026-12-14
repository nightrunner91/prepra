/* Prepra offline service worker.
 * Кэш наполняется только явной загрузкой раздела из страницы.
 * Воркер ничего не кэширует сам: иначе гость получал бы офлайн-копии,
 * а модель обновлений стала бы непредсказуемой.
 */

const DB_NAME = "prepra-offline";
const DB_VERSION = 1;
const STORE = "state";
const ACCESS_KEY = "access";
const ASSETS_CACHE = "prepra-offline-assets-v1";
const PAGES_CACHE_PREFIX = "prepra-offline-pages-v1-";
const NETWORK_TIMEOUT = 3500;

const BASE_PATH = new URL(self.registration.scope).pathname;
const FONT_URLS = [
  `${BASE_PATH}fonts/RobotoSlab-cyrillic.woff2`,
  `${BASE_PATH}fonts/RobotoSlab-latin.woff2`,
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    Promise.all([
      self.skipWaiting(),
      caches
        .open(ASSETS_CACHE)
        .then((cache) =>
          Promise.all(
            FONT_URLS.map((url) => cache.add(new Request(url, { cache: "reload" }))),
          ),
        )
        .catch(() => {}),
    ]),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "skip-waiting") {
    self.skipWaiting();
  }
});

function openDb() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE, { keyPath: "key" });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error("IndexedDB blocked"));
  });
}

function readRecord(key) {
  return openDb()
    .then(
      (db) =>
        new Promise((resolve, reject) => {
          const transaction = db.transaction(STORE, "readonly");
          const request = transaction.objectStore(STORE).get(key);

          request.onsuccess = () => resolve(request.result || null);
          request.onerror = () => reject(request.error);
        }),
    )
    .catch(() => null);
}

async function getAccess() {
  const access = await readRecord(ACCESS_KEY);
  return access && access.active && access.userId ? access : null;
}

async function getMeta(userId) {
  if (!userId) return null;
  const meta = await readRecord(`meta:${userId}`);
  return meta && meta.sections ? meta : null;
}

function stripBase(pathname) {
  if (BASE_PATH !== "/" && pathname.startsWith(BASE_PATH)) {
    return `/${pathname.slice(BASE_PATH.length)}`;
  }
  return pathname;
}

function isExcluded(path) {
  return (
    path === "/login" ||
    path === "/register" ||
    path === "/account" ||
    path.startsWith("/login/") ||
    path.startsWith("/register/") ||
    path.startsWith("/account/") ||
    path.startsWith("/api/")
  );
}

function isCorePage(path) {
  return path === "/" || path === "/theory" || path === "/theory/";
}

function isAsset(path) {
  return (
    path.startsWith("/_astro/") ||
    path.startsWith("/images/") ||
    /\.(css|js|mjs|woff2|png|jpe?g|svg|ico|webp|avif)$/i.test(path)
  );
}

function isIndexJson(path) {
  return (
    path === "/search-index.json" || path === "/theory-index.json"
  );
}

function pagesCacheName(userId) {
  return `${PAGES_CACHE_PREFIX}${encodeURIComponent(userId)}`;
}

function pageRequest(url) {
  return new Request(new URL(url, self.location.origin).href, {
    method: "GET",
  });
}

async function matchPage(cache, request) {
  const direct = await cache.match(request, { ignoreSearch: true });
  if (direct) return direct;

  const url = new URL(request.url);
  const withSlash = url.pathname.endsWith("/")
    ? url.pathname
    : `${url.pathname}/`;
  const withoutSlash = url.pathname.replace(/\/$/, "");

  return (
    (await cache.match(new URL(withSlash, url.origin).href)) ||
    (await cache.match(new URL(withoutSlash, url.origin).href))
  );
}

function fetchWithTimeout(request) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), NETWORK_TIMEOUT);

  return fetch(request, { signal: controller.signal }).finally(() => {
    clearTimeout(timer);
  });
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function sectionLinks(meta) {
  if (!meta || !meta.sections) return [];

  return Object.values(meta.sections)
    .filter((section) => section && section.label && section.href)
    .map((section) => ({
      label: section.label,
      href: section.href,
    }));
}

function offlineStub(meta, hasAccess) {
  const links = hasAccess ? sectionLinks(meta) : [];
  const linksHtml = links
    .map(
      (link) =>
        `<a class="link" href="${escapeHtml(link.href)}">${escapeHtml(link.label)}</a>`,
    )
    .join("");

  const status = hasAccess
    ? links.length > 0
      ? `<p class="text">Вы офлайн. Открыть можно сохранённые разделы:</p><nav class="links">${linksHtml}</nav>`
      : `<p class="text">Вы офлайн. Сохранённых разделов нет.</p>`
    : `<p class="text">Вы офлайн. Войдите в аккаунт, чтобы открыть сохранённые разделы.</p>`;

  return new Response(
    `<!doctype html>
<html lang="ru">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Нет соединения | Prepra</title>
<style>
  @font-face { font-family: "Roboto Slab"; font-style: normal; font-weight: 100 900; font-display: swap; src: url("${FONT_URLS[0]}") format("woff2"); unicode-range: U+0301, U+0400-045F, U+0490-0491, U+04B0-04B1, U+2116; }
  @font-face { font-family: "Roboto Slab"; font-style: normal; font-weight: 100 900; font-display: swap; src: url("${FONT_URLS[1]}") format("woff2"); unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD; }
  :root { color-scheme: light dark; }
  * { box-sizing: border-box; }
  body { margin: 0; min-height: 100vh; display: grid; place-items: center; padding: 24px; background: #f2f2ec; color: #000; font-family: "Roboto Slab", Georgia, Cambria, "Times New Roman", serif; }
  .card { width: 100%; max-width: 520px; border: 3px solid #000; background: #fff; padding: 32px; }
  .eyebrow { margin: 0 0 8px; font-size: 12px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; color: #666; }
  h1 { margin: 0; font-size: 24px; line-height: 1.15; text-transform: uppercase; }
  .text { margin: 16px 0 0; font-size: 14px; line-height: 1.6; color: #333; }
  .links { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 16px; }
  .link { border: 2px solid #000; padding: 6px 10px; color: #000; font-size: 12px; font-weight: 700; text-decoration: none; text-transform: uppercase; }
  .link:hover { background: #e8e8e0; }
  button { margin-top: 20px; border: 2px solid #000; background: #85e65b; color: #000; padding: 8px 14px; font: inherit; font-size: 12px; font-weight: 700; text-transform: uppercase; cursor: pointer; }
  @media (prefers-color-scheme: dark) {
    body { background: #0a0a0a; color: #f2f2ec; }
    .card { border-color: #f2f2ec; background: #111; }
    h1, .link, button { color: #f2f2ec; }
    .link, button { border-color: #f2f2ec; }
    .link:hover { background: #222; }
    .text { color: #ccc; }
    .eyebrow { color: #999; }
  }
</style>
</head>
<body>
  <main class="card">
    <p class="eyebrow">Prepra</p>
    <h1>Эта страница не сохранена для офлайна</h1>
    ${status}
    <button type="button" onclick="location.reload()">Повторить</button>
  </main>
</body>
</html>`,
    {
      status: 200,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store",
      },
    },
  );
}

async function handleNavigation(event) {
  const url = new URL(event.request.url);
  const path = stripBase(url.pathname);
  const access = await getAccess();
  const userId = access && access.userId;
  const meta = await getMeta(userId);
  const sectionId = path.split("/").filter(Boolean)[0] || "";
  const savedSection = meta && meta.sections ? meta.sections[sectionId] : null;
  const canUseCache = Boolean(access && (savedSection || isCorePage(path)));

  if (!canUseCache) {
    try {
      return await fetch(event.request);
    } catch {
      return offlineStub(meta, Boolean(access));
    }
  }

  try {
    return await fetchWithTimeout(event.request);
  } catch {
    const cache = await caches.open(pagesCacheName(access.userId));
    const cached = await matchPage(cache, event.request);
    if (cached) return cached;

    return offlineStub(meta, true);
  }
}

async function handleAsset(event) {
  const cache = await caches.open(ASSETS_CACHE);
  const cached = await cache.match(event.request, { ignoreSearch: true });
  if (cached) return cached;

  try {
    return await fetch(event.request);
  } catch {
    return new Response("", { status: 504, statusText: "Offline" });
  }
}

async function handleIndex(event) {
  try {
    const response = await fetch(event.request);
    if (response.ok) return response;
  } catch {
    // Переходим к кэшу ниже.
  }

  const cache = await caches.open(ASSETS_CACHE);
  const cached = await cache.match(event.request, { ignoreSearch: true });
  if (cached) return cached;

  return new Response("{}", {
    status: 200,
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
}

self.addEventListener("fetch", (event) => {
  const request = event.request;

  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  const path = stripBase(url.pathname);
  if (isExcluded(path)) return;

  if (request.mode === "navigate") {
    event.respondWith(handleNavigation(event));
    return;
  }

  if (isIndexJson(path)) {
    event.respondWith(handleIndex(event));
    return;
  }

  if (isAsset(path)) {
    event.respondWith(handleAsset(event));
  }
});
