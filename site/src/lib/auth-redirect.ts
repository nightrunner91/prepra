const FALLBACK = "/account";
const BLOCKED = ["/login", "/register", "/api/"];

/**
 * Разрешаем только локальные пути: открытый редирект после входа
 * должен оставаться внутри сайта.
 */
export function safeNextPath(value: string | null | undefined): string {
  if (!value) return FALLBACK;
  if (!value.startsWith("/") || value.startsWith("//")) return FALLBACK;
  if (BLOCKED.some((prefix) => value.startsWith(prefix))) return FALLBACK;
  return value;
}
