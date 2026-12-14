export const OFFLINE_DB_NAME = "prepra-offline";
export const OFFLINE_DB_VERSION = 1;
export const OFFLINE_STORE = "state";
export const OFFLINE_ACCESS_KEY = "access";

export interface OfflineAccessRecord {
  key: typeof OFFLINE_ACCESS_KEY;
  userId: string | null;
  active: boolean;
  updatedAt: number;
}

export type SavedSectionStatus = "complete" | "updating" | "partial";

export interface SavedSection {
  sectionId: string;
  label: string;
  href: string;
  buildId: string;
  savedAt: number;
  updatedAt: number;
  status: SavedSectionStatus;
  /** url страницы → SHA-256 её HTML. Здесь же лежат core-страницы. */
  pages: Record<string, string>;
  /** Суммарный размер HTML раздела без общих ассетов. */
  bytes: number;
  articleCount: number;
  /** URL общих ассетов, на которые опиралась сохранённая копия. */
  assetUrls?: string[];
}

export interface OfflineMetaRecord {
  key: string;
  ownerId: string;
  updatedAt: number;
  sections: Record<string, SavedSection>;
}

let dbPromise: Promise<IDBDatabase> | null = null;

export function isOfflineStorageAvailable(): boolean {
  return typeof indexedDB !== "undefined";
}

export function openOfflineDb(): Promise<IDBDatabase> {
  if (!isOfflineStorageAvailable()) {
    return Promise.reject(new Error("IndexedDB недоступен в этом браузере."));
  }

  if (!dbPromise) {
    dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
      let request: IDBOpenDBRequest;

      try {
        request = indexedDB.open(OFFLINE_DB_NAME, OFFLINE_DB_VERSION);
      } catch (error) {
        reject(error);
        return;
      }

      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(OFFLINE_STORE)) {
          db.createObjectStore(OFFLINE_STORE, { keyPath: "key" });
        }
      };

      request.onsuccess = () => resolve(request.result);
      request.onerror = () =>
        reject(request.error ?? new Error("Не удалось открыть IndexedDB."));
      request.onblocked = () =>
        reject(new Error("IndexedDB заблокирован другой вкладкой."));
    }).catch((error) => {
      dbPromise = null;
      throw error;
    });
  }

  return dbPromise;
}

async function requestValue<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error("Ошибка IndexedDB."));
  });
}

async function getRecord<T>(key: string): Promise<T | null> {
  const db = await openOfflineDb();

  return new Promise<T | null>((resolve, reject) => {
    const transaction = db.transaction(OFFLINE_STORE, "readonly");
    const request = transaction.objectStore(OFFLINE_STORE).get(key);

    request.onsuccess = () => resolve((request.result as T | undefined) ?? null);
    request.onerror = () =>
      reject(request.error ?? new Error("Ошибка чтения IndexedDB."));
    transaction.onerror = () =>
      reject(transaction.error ?? new Error("Ошибка транзакции IndexedDB."));
  });
}

async function putRecord<T extends { key: string }>(record: T): Promise<void> {
  const db = await openOfflineDb();

  return new Promise<void>((resolve, reject) => {
    const transaction = db.transaction(OFFLINE_STORE, "readwrite");
    transaction.objectStore(OFFLINE_STORE).put(record);

    transaction.oncomplete = () => resolve();
    transaction.onerror = () =>
      reject(transaction.error ?? new Error("Ошибка записи IndexedDB."));
    transaction.onabort = () =>
      reject(transaction.error ?? new Error("Запись IndexedDB отменена."));
  });
}

async function deleteRecord(key: string): Promise<void> {
  const db = await openOfflineDb();

  return new Promise<void>((resolve, reject) => {
    const transaction = db.transaction(OFFLINE_STORE, "readwrite");
    transaction.objectStore(OFFLINE_STORE).delete(key);

    transaction.oncomplete = () => resolve();
    transaction.onerror = () =>
      reject(transaction.error ?? new Error("Ошибка удаления IndexedDB."));
    transaction.onabort = () =>
      reject(transaction.error ?? new Error("Удаление IndexedDB отменено."));
  });
}

export function metaKey(userId: string): string {
  return `meta:${userId}`;
}

export async function getOfflineAccess(): Promise<OfflineAccessRecord | null> {
  return getRecord<OfflineAccessRecord>(OFFLINE_ACCESS_KEY);
}

export async function putOfflineAccess(
  record: OfflineAccessRecord,
): Promise<void> {
  await putRecord(record);
}

export async function deleteOfflineAccess(): Promise<void> {
  await deleteRecord(OFFLINE_ACCESS_KEY);
}

export async function getOfflineMeta(
  userId: string,
): Promise<OfflineMetaRecord | null> {
  const record = await getRecord<OfflineMetaRecord>(metaKey(userId));
  if (!record) return null;

  return {
    ...record,
    ownerId: record.ownerId || userId,
    sections: record.sections ?? {},
  };
}

export async function putOfflineMeta(record: OfflineMetaRecord): Promise<void> {
  await putRecord(record);
}

/**
 * Записывает один раздел в meta, не перезаписывая разделы, которые
 * могли обновить другие вкладки. Одна транзакция: read + write.
 */
export async function saveOfflineSection(
  userId: string,
  section: SavedSection,
): Promise<OfflineMetaRecord> {
  const db = await openOfflineDb();
  const key = metaKey(userId);

  return new Promise<OfflineMetaRecord>((resolve, reject) => {
    const transaction = db.transaction(OFFLINE_STORE, "readwrite");
    const store = transaction.objectStore(OFFLINE_STORE);
    const getRequest = store.get(key);
    let merged: OfflineMetaRecord | null = null;

    getRequest.onsuccess = () => {
      const current = getRequest.result as OfflineMetaRecord | undefined;
      merged = {
        key,
        ownerId: userId,
        updatedAt: Date.now(),
        sections: {
          ...(current?.sections ?? {}),
          [section.sectionId]: section,
        },
      };
      store.put(merged);
    };

    transaction.oncomplete = () => {
      if (merged) resolve(merged);
      else reject(new Error("Не удалось обновить метаданные офлайна."));
    };
    transaction.onerror = () =>
      reject(transaction.error ?? new Error("Ошибка записи IndexedDB."));
    transaction.onabort = () =>
      reject(transaction.error ?? new Error("Запись IndexedDB отменена."));
  });
}

export async function deleteOfflineSection(
  userId: string,
  sectionId: string,
): Promise<OfflineMetaRecord | null> {
  const db = await openOfflineDb();
  const key = metaKey(userId);

  return new Promise<OfflineMetaRecord | null>((resolve, reject) => {
    const transaction = db.transaction(OFFLINE_STORE, "readwrite");
    const store = transaction.objectStore(OFFLINE_STORE);
    const getRequest = store.get(key);
    let merged: OfflineMetaRecord | null = null;

    getRequest.onsuccess = () => {
      const current = getRequest.result as OfflineMetaRecord | undefined;
      if (!current) {
        resolve(null);
        return;
      }

      const sections = { ...(current.sections ?? {}) };
      delete sections[sectionId];
      merged = {
        ...current,
        updatedAt: Date.now(),
        sections,
      };
      store.put(merged);
    };

    transaction.oncomplete = () => resolve(merged);
    transaction.onerror = () =>
      reject(transaction.error ?? new Error("Ошибка записи IndexedDB."));
    transaction.onabort = () =>
      reject(transaction.error ?? new Error("Запись IndexedDB отменена."));
  });
}

export async function deleteOfflineMeta(userId: string): Promise<void> {
  await deleteRecord(metaKey(userId));
}

export async function listOfflineMetas(): Promise<OfflineMetaRecord[]> {
  const db = await openOfflineDb();

  return new Promise<OfflineMetaRecord[]>((resolve, reject) => {
    const transaction = db.transaction(OFFLINE_STORE, "readonly");
    const request = transaction.objectStore(OFFLINE_STORE).getAll();

    request.onsuccess = () => {
      const records = (request.result as Array<{ key?: string }>) ?? [];
      resolve(
        records
          .filter(
            (record): record is OfflineMetaRecord =>
              typeof record?.key === "string" && record.key.startsWith("meta:"),
          )
          .map((record) => ({
            ...record,
            sections: record.sections ?? {},
          })),
      );
    };
    request.onerror = () =>
      reject(request.error ?? new Error("Ошибка чтения IndexedDB."));
  });
}

export function emptyOfflineMeta(userId: string): OfflineMetaRecord {
  return {
    key: metaKey(userId),
    ownerId: userId,
    updatedAt: Date.now(),
    sections: {},
  };
}

export function countSavedSections(meta: OfflineMetaRecord | null): number {
  return meta ? Object.keys(meta.sections).length : 0;
}
