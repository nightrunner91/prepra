/**
 * Кэш пользователя для шапки. Живёт в localStorage, чтобы аватар
 * появлялся сразу при переходе между страницами, не дожидаясь
 * ответа /api/auth/get-session. Ключ и формат дублируются в
 * AuthMenu.astro: там нужен синхронный доступ до первой отрисовки.
 */
export const AUTH_USER_CACHE_KEY = "prepra:auth-user";

export interface CachedAuthUser {
  name: string;
  email: string;
  image: string | null;
}

interface AuthUserLike {
  name?: string | null;
  email?: string | null;
  image?: string | null;
}

export function cacheAuthUser(user: AuthUserLike): void {
  if (typeof window === "undefined" || !user.email) return;

  try {
    const cached: CachedAuthUser = {
      name: user.name ?? "",
      email: user.email,
      image: user.image ?? null,
    };
    window.localStorage.setItem(AUTH_USER_CACHE_KEY, JSON.stringify(cached));
  } catch {
    // Приватный режим или переполненное хранилище: шапка обойдётся без кэша.
  }
}

export function clearAuthUserCache(): void {
  if (typeof window === "undefined") return;

  try {
    window.localStorage.removeItem(AUTH_USER_CACHE_KEY);
  } catch {
    // См. выше.
  }
}
