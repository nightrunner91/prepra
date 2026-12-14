import { withBase } from "../urls";
import {
  activateOfflineAccess,
  clearOfflineData,
  revokeOfflineAccess
} from "./access";
import {
  AUTH_STATE_EVENT,
  SIGNOUT_EVENT,
  subscribeOfflineChange,
} from "./events";
import { verifyOfflineSession } from "./session";

interface AuthStateDetail {
  user?: { id?: string | null } | null;
}

interface PrepraOfflineApi {
  activate: (userId: string) => Promise<void>;
  revoke: () => Promise<void>;
  clearUser: (userId: string) => Promise<void>;
  refresh: () => Promise<void>;
}

declare global {
  interface Window {
    PrepraOffline?: PrepraOfflineApi;
  }
}

let started = false;

export function bootstrapOffline(): void {
  if (started || typeof window === "undefined") return;
  started = true;

  registerServiceWorker();

  window.PrepraOffline = {
    activate: async (userId) => {
      await activateOfflineAccess(userId);
      await renderBanner();
    },
    revoke: async () => {
      await revokeOfflineAccess();
      await renderBanner();
    },
    clearUser: async (userId) => {
      await clearOfflineData(userId);
      await renderBanner();
    },
    refresh: renderBanner,
  };

  let authEventSeen = false;

  window.addEventListener(AUTH_STATE_EVENT, (event) => {
    authEventSeen = true;
    const detail = (event as CustomEvent<AuthStateDetail>).detail;
    void handleAuthUser(detail?.user?.id ?? null);
  });

  window.addEventListener(SIGNOUT_EVENT, () => {
    void revokeOfflineAccess().then(renderBanner);
  });

  subscribeOfflineChange(() => {
    void renderBanner();
  });

  void renderBanner();

  // Шапка знает сессию раньше нас. Если её ответа нет (например,
  // страница без Header), проверяем сессию сами, но не отзываем
  // доступ при сетевой ошибке.
  window.setTimeout(() => {
    if (authEventSeen) return;
    void verifyOfflineSession().then((result) => {
      if (!result.reachable) return;
      void handleAuthUser(result.userId);
    });
  }, 1200);
}

function registerServiceWorker(): void {
  if (!import.meta.env.PROD || !("serviceWorker" in navigator)) return;

  navigator.serviceWorker
    .register(withBase("/sw.js"), {
      scope: import.meta.env.BASE_URL || "/",
    })
    .catch((error) => {
      console.warn("[offline] service worker registration failed", error);
    });
}

async function handleAuthUser(userId: string | null): Promise<void> {
  try {
    if (userId) {
      await activateOfflineAccess(userId);
    } else {
      await revokeOfflineAccess();
    }
  } catch {
    // IndexedDB недоступен (приватный режим): офлайн просто не включаем.
  }

  await renderBanner();
}

async function renderBanner(): Promise<void> {
  const banner = document.querySelector<HTMLElement>("[data-offline-banner]");
  if (!banner) return;

  const text = banner.querySelector<HTMLElement>("[data-offline-banner-text]");
  if (!text) return;

  if (navigator.onLine) {
    setBannerVisible(banner, false);
    return;
  }

  try {
    text.textContent = "Офлайн-режим";
    setBannerVisible(banner, true);
  } catch {
    setBannerVisible(banner, false);
  }
}

/**
 * Полоса закреплена снизу и вынута из потока: её высоту отдаём
 * странице переменной, чтобы конец документа не уезжал под неё.
 */
function setBannerVisible(banner: HTMLElement, visible: boolean): void {
  banner.hidden = !visible;
  document.documentElement.style.setProperty(
    "--offline-banner-h",
    visible ? `${banner.offsetHeight}px` : "0px",
  );
}
