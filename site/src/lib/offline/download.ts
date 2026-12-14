import {
  deleteCachedUrls,
  deletePagesCache,
  isCacheStorageAvailable,
  matchCachedPage,
  openAssetsCache,
  openPagesCache,
  pageCacheRequest,
} from "./cache";
import { withBase } from "../urls";
import { broadcastOfflineChange } from "./events";
import {
  emptyOfflineMeta,
  getOfflineMeta,
  isOfflineStorageAvailable,
  saveOfflineSection,
  deleteOfflineSection,
  type OfflineMetaRecord,
  type SavedSection,
} from "./meta";
import {
  diffSection,
  findManifestSection,
  formatBytes,
  type ManifestPage,
  type OfflineManifest,
  type SectionDiff,
} from "./manifest";

export type OfflineErrorCode =
  | "unsupported"
  | "manifest"
  | "network"
  | "space"
  | "permission"
  | "aborted"
  | "failed";

export class OfflineDownloadError extends Error {
  code: OfflineErrorCode;
  failedUrls: string[];

  constructor(
    code: OfflineErrorCode,
    message: string,
    failedUrls: string[] = [],
  ) {
    super(message);
    this.name = "OfflineDownloadError";
    this.code = code;
    this.failedUrls = failedUrls;
  }
}

export interface DownloadProgress {
  loaded: number;
  total: number;
  bytesLoaded: number;
  bytesTotal: number;
}

export interface DownloadSectionOptions {
  userId: string;
  sectionId: string;
  manifest: OfflineManifest;
  meta?: OfflineMetaRecord | null;
  onProgress?: (progress: DownloadProgress) => void;
  signal?: AbortSignal;
}

export interface DownloadSectionResult {
  section: SavedSection;
  diff: SectionDiff;
}

interface LockManagerLike {
  request<T>(name: string, callback: () => Promise<T>): Promise<T>;
}

const INDEX_URLS = [
  withBase("/search-index.json"),
  withBase("/theory-index.json"),
];
const CONCURRENCY = 5;
const PROGRESS_INTERVAL = 100;

export function isOfflineSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    "serviceWorker" in navigator &&
    isCacheStorageAvailable() &&
    isOfflineStorageAvailable()
  );
}

function throwIfAborted(signal?: AbortSignal): void {
  if (signal?.aborted) {
    throw new OfflineDownloadError("aborted", "Загрузка отменена.");
  }
}

function absoluteUrl(url: string): string {
  return new URL(url, window.location.origin).href;
}

async function checkFreeSpace(neededBytes: number): Promise<void> {
  if (!navigator.storage?.estimate) return;

  try {
    const estimate = await navigator.storage.estimate();
    const quota = estimate.quota ?? 0;
    const usage = estimate.usage ?? 0;

    if (quota > 0 && quota - usage < neededBytes * 1.1) {
      throw new OfflineDownloadError(
        "space",
        `Не хватает места: нужно около ${formatBytes(neededBytes)}. Освободите место или удалите сохранённые разделы.`,
      );
    }
  } catch (error) {
    if (error instanceof OfflineDownloadError) throw error;
    // Оценка хранилища недоступна: не блокируем загрузку.
  }
}

async function requestPersistentStorage(): Promise<void> {
  try {
    await navigator.storage?.persist?.();
  } catch {
    // Браузер может отказать: это не ошибка загрузки.
  }
}

export async function downloadSection(
  options: DownloadSectionOptions,
): Promise<DownloadSectionResult> {
  if (!isOfflineSupported()) {
    throw new OfflineDownloadError(
      "unsupported",
      "Этот браузер не поддерживает офлайн-режим.",
    );
  }

  if (!options.manifest.buildId) {
    throw new OfflineDownloadError(
      "manifest",
      "Скачивание доступно только в production-сборке.",
    );
  }

  const section = findManifestSection(options.manifest, options.sectionId);
  if (!section) {
    throw new OfflineDownloadError(
      "manifest",
      "Раздел не найден в манифесте сборки. Обновите страницу.",
    );
  }

  const lockManager = (
    navigator as Navigator & { locks?: LockManagerLike }
  ).locks;

  if (lockManager?.request) {
    return lockManager.request(
      `prepra-offline:${options.userId}:${options.sectionId}`,
      () => runDownload(options, section),
    );
  }

  return runDownload(options, section);
}

async function runDownload(
  options: DownloadSectionOptions,
  section: NonNullable<ReturnType<typeof findManifestSection>>,
): Promise<DownloadSectionResult> {
  const { manifest, userId, sectionId, signal } = options;
  const buildId = manifest.buildId;

  if (!buildId) {
    throw new OfflineDownloadError(
      "manifest",
      "Скачивание доступно только в production-сборке.",
    );
  }

  const meta =
    (await getOfflineMeta(userId).catch(() => null)) ??
    options.meta ??
    emptyOfflineMeta(userId);
  const saved = meta.sections[sectionId] ?? null;
  const diff = diffSection(
    section,
    saved,
    manifest.assets.map((asset) => asset.url),
    manifest.core,
  );

  const pagesCache = await openPagesCache(userId);
  const assetsCache = await openAssetsCache();

  if (diff.removed.length > 0) {
    await deleteCachedUrls(pagesCache, diff.removed);
  }

  const nextPages: Record<string, string> = { ...(saved?.pages ?? {}) };
  for (const url of diff.removed) delete nextPages[url];

  const plannedPages: ManifestPage[] = [];
  for (const page of [...section.pages, ...manifest.core]) {
    throwIfAborted(signal);

    if (nextPages[page.url] === page.hash) {
      const cached = await matchCachedPage(
        pagesCache,
        pageCacheRequest(page.url),
      );
      if (cached) continue;
    }

    plannedPages.push(page);
  }

  const assetUrls = [
    ...manifest.assets.map((asset) => asset.url),
    ...INDEX_URLS.map((url) => absoluteUrl(url)),
  ].filter((url, index, list) => list.indexOf(url) === index);

  const plannedAssets: string[] = [];
  for (const url of assetUrls) {
    throwIfAborted(signal);

    const cached = await assetsCache.match(pageCacheRequest(url));
    if (!cached) plannedAssets.push(url);
  }

  const pageSizes = new Map(plannedPages.map((page) => [page.url, page.size]));
  const assetSizes = new Map(
    manifest.assets.map((asset) => [asset.url, asset.size]),
  );

  const total = plannedPages.length + plannedAssets.length;
  const bytesTotal =
    plannedPages.reduce((sum, page) => sum + page.size, 0) +
    plannedAssets.reduce((sum, url) => sum + (assetSizes.get(url) ?? 0), 0);

  await requestPersistentStorage();
  await checkFreeSpace(bytesTotal);

  let loaded = 0;
  let bytesLoaded = 0;
  let lastReport = 0;
  const report = (force = false) => {
    const now = Date.now();
    if (!force && now - lastReport < PROGRESS_INTERVAL) return;
    lastReport = now;
    options.onProgress?.({ loaded, total, bytesLoaded, bytesTotal });
  };

  const sectionSnapshot = (
    status: SavedSection["status"],
  ): SavedSection => ({
    sectionId,
    label: section.label,
    href: absoluteUrl(withBase(`/${sectionId}/`)),
    buildId,
    savedAt: saved?.savedAt ?? Date.now(),
    updatedAt: Date.now(),
    status,
    pages: { ...nextPages },
    bytes: section.bytes,
    articleCount: section.articleCount,
    assetUrls: manifest.assets.map((asset) => asset.url),
  });

  let saveChain: Promise<void> = Promise.resolve();
  const savePartial = () => {
    const snapshot = sectionSnapshot("partial");
    saveChain = saveChain.then(async () => {
      await saveOfflineSection(userId, snapshot);
    });
    return saveChain;
  };

  const failures: string[] = [];

  const runTask = async (run: () => Promise<void>) => {
    let lastError: unknown = null;

    for (let attempt = 0; attempt < 2; attempt += 1) {
      throwIfAborted(signal);

      try {
        await run();
        return;
      } catch (error) {
        if (signal?.aborted) {
          throw new OfflineDownloadError("aborted", "Загрузка отменена.");
        }

        const errorName = (error as { name?: string } | null)?.name;
        if (
          errorName === "QuotaExceededError" ||
          errorName === "NS_ERROR_DOM_QUOTA_REACHED"
        ) {
          throw new OfflineDownloadError(
            "space",
            "В хранилище браузера закончилось место. Удалите сохранённые разделы и повторите.",
          );
        }

        lastError = error;
      }
    }

    throw lastError ?? new Error("Не удалось скачать файл.");
  };

  const jobs: Array<() => Promise<void>> = [];

  for (const page of plannedPages) {
    jobs.push(async () => {
      await runTask(async () => {
        const response = await fetch(absoluteUrl(page.url), {
          cache: "reload",
          credentials: "same-origin",
          signal,
        });

        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }

        await pagesCache.put(pageCacheRequest(page.url), response);
      });

      nextPages[page.url] = page.hash;
      loaded += 1;
      bytesLoaded += pageSizes.get(page.url) ?? 0;
      report();
    });
  }

  for (const url of plannedAssets) {
    jobs.push(async () => {
      await runTask(async () => {
        const response = await fetch(url, {
          cache: "reload",
          credentials: "same-origin",
          signal,
        });

        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }

        await assetsCache.put(pageCacheRequest(url), response);
      });

      loaded += 1;
      bytesLoaded += assetSizes.get(url) ?? 0;
      report();
    });
  }

  report(true);

  let cursor = 0;
  const workers = Array.from(
    { length: Math.min(CONCURRENCY, jobs.length) },
    async () => {
      while (true) {
        const index = cursor;
        cursor += 1;
        if (index >= jobs.length) return;

        try {
          await jobs[index]();
        } catch (error) {
          if (
            error instanceof OfflineDownloadError &&
            (error.code === "aborted" || error.code === "space")
          ) {
            throw error;
          }

          const url =
            index < plannedPages.length
              ? plannedPages[index].url
              : plannedAssets[index - plannedPages.length];
          failures.push(url);
        }

        if (loaded % CONCURRENCY === 0) {
          await savePartial();
        }
      }
    },
  );

  try {
    await Promise.all(workers);
  } catch (error) {
    await savePartial();
    broadcastOfflineChange();
    throw error;
  }

  report(true);

  if (failures.length > 0) {
    await savePartial();
    broadcastOfflineChange();
    throw new OfflineDownloadError(
      "failed",
      `Не удалось скачать ${failures.length} файлов. Проверьте соединение и повторите.`,
      failures,
    );
  }

  const now = Date.now();
  const nextSection: SavedSection = {
    sectionId,
    label: section.label,
    href: absoluteUrl(withBase(`/${sectionId}/`)),
    buildId,
    savedAt: saved?.savedAt ?? now,
    updatedAt: now,
    status: "complete",
    pages: nextPages,
    bytes: section.bytes,
    articleCount: section.articleCount,
    assetUrls: manifest.assets.map((asset) => asset.url),
  };

  await saveChain;
  await saveOfflineSection(userId, nextSection);
  broadcastOfflineChange();

  return { section: nextSection, diff };
}

export async function removeSavedSection(
  userId: string,
  sectionId: string,
): Promise<void> {
  const meta = await getOfflineMeta(userId);
  const saved = meta?.sections?.[sectionId];

  if (!meta || !saved) return;

  const pagesCache = await openPagesCache(userId);
  await deleteCachedUrls(pagesCache, Object.keys(saved.pages));

  await deleteOfflineSection(userId, sectionId);

  const remaining = await getOfflineMeta(userId).catch(() => null);
  if (remaining && Object.keys(remaining.sections).length === 0) {
    await deletePagesCache(userId);
  }

  broadcastOfflineChange();
}
