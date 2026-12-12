const PROGRESS_PREFIXES = [
  "prepra:read-articles",
  "prepra:quiz:",
  "prepra:practice:",
  "prepra:interview:",
];

/**
 * При выходе стираем только серверный прогресс. Тема, история поиска
 * и флаг вступления остаются: они принадлежат устройству, а не аккаунту.
 */
export function clearProgressLocalStorage(): void {
  if (typeof window === "undefined") return;

  try {
    const keys: string[] = [];
    for (let index = 0; index < window.localStorage.length; index += 1) {
      const key = window.localStorage.key(index);
      if (!key) continue;
      if (PROGRESS_PREFIXES.some((prefix) => key.startsWith(prefix))) {
        keys.push(key);
      }
    }
    keys.forEach((key) => window.localStorage.removeItem(key));
  } catch {
    // Приватный режим или переполненное хранилище: молча продолжаем.
  }
}
