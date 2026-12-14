export const OFFLINE_ASSETS_CACHE = "prepra-offline-assets-v1";
export const OFFLINE_PAGES_CACHE_PREFIX = "prepra-offline-pages-v1-";

/**
 * Cache API принимает почти любую строку, но имя должно быть одинаковым
 * в странице и service worker. Кодируем userId и оставляем только
 * безопасные символы, чтобы имя не зависело от формата идентификатора.
 */
export function safeUserId(userId: string): string {
  return encodeURIComponent(userId);
}

export function pagesCacheName(userId: string): string {
  return `${OFFLINE_PAGES_CACHE_PREFIX}${safeUserId(userId)}`;
}

export function isCacheStorageAvailable(): boolean {
  return typeof caches !== "undefined";
}

export async function openOfflineCache(name: string): Promise<Cache> {
  if (!isCacheStorageAvailable()) {
    throw new Error("Cache Storage недоступен в этом браузере.");
  }

  return caches.open(name);
}

export function openPagesCache(userId: string): Promise<Cache> {
  return openOfflineCache(pagesCacheName(userId));
}

export function openAssetsCache(): Promise<Cache> {
  return openOfflineCache(OFFLINE_ASSETS_CACHE);
}

export async function deleteCachedUrls(
  cache: Cache,
  urls: Iterable<string>,
): Promise<void> {
  await Promise.all(
    [...urls].map((url) => cache.delete(pageCacheRequest(url))),
  );
}

export async function deletePagesCache(userId: string): Promise<void> {
  if (!isCacheStorageAvailable()) return;
  await caches.delete(pagesCacheName(userId));
}

export function pageCacheRequest(url: string): Request {
  const absolute = new URL(url, window.location.origin).href;
  return new Request(absolute, { method: "GET" });
}

/**
 * Ссылки на статьи в проекте встречаются и со слэшем, и без него.
 * В манифесте URL канонический (со слэшем), поэтому при поиске
 * проверяем оба варианта.
 */
export async function matchCachedPage(
  cache: Cache,
  request: Request,
): Promise<Response | undefined> {
  const direct = await cache.match(request, { ignoreSearch: true });
  if (direct) return direct;

  const url = new URL(request.url);
  const withSlash = url.pathname.endsWith("/")
    ? url.pathname
    : `${url.pathname}/`;
  const withoutSlash = url.pathname.replace(/\/$/, "");

  return (
    (await cache.match(new URL(withSlash, url.origin).href)) ??
    (await cache.match(new URL(withoutSlash, url.origin).href))
  );
}
