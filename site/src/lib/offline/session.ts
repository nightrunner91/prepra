import { withBase } from "../urls";

export const SESSION_ENDPOINT = withBase("/api/auth/get-session");

export interface OfflineSessionResult {
  /** Сервер ответил, а не упал по сети. */
  reachable: boolean;
  userId: string | null;
}

/**
 * Перед скачиванием нужна именно серверная проверка: кэш в шапке
 * мог устареть, а гостю копии не создаём.
 */
export async function verifyOfflineSession(): Promise<OfflineSessionResult> {
  try {
    const response = await fetch(SESSION_ENDPOINT, {
      cache: "no-store",
      credentials: "same-origin",
      headers: { accept: "application/json" },
    });

    if (!response.ok) {
      return { reachable: false, userId: null };
    }

    const data = (await response.json()) as {
      user?: { id?: string | null } | null;
    } | null;

    return {
      reachable: true,
      userId: data?.user?.id ?? null,
    };
  } catch {
    return { reachable: false, userId: null };
  }
}
