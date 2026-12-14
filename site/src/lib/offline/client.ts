import { withBase } from "../urls";
import {
  activateOfflineAccess,
  clearOfflineData,
  getActiveUserId,
  revokeOfflineAccess,
} from "./access";
import {
  AUTH_STATE_EVENT,
  SIGNOUT_EVENT,
  subscribeOfflineChange,
} from "./events";
import { getOfflineMeta, listOfflineMetas } from "./meta";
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

  if (navigator.onLine) {
    banner.hidden = true;
    return;
  }

  const text = banner.querySelector<HTMLElement>("[data-offline-banner-text]");
  const links = banner.querySelector<HTMLElement>("[data-offline-banner-links]");
  if (!text || !links) return;

  try {
    const activeUserId = await getActiveUserId();

    if (activeUserId) {
      const meta = await getOfflineMeta(activeUserId);
      const sections = meta
        ? Object.values(meta.sections).filter((section) => section.label)
        : [];

      if (sections.length === 0) {
        text.textContent = "Вы офлайн. Сохранённых разделов нет.";
        links.replaceChildren();
      } else {
        text.textContent = "Вы офлайн. Доступны сохранённые разделы:";
        links.replaceChildren(
          ...sections.map((section) => {
            const link = document.createElement("a");
            link.href = section.href;
            link.className =
              "font-mono text-xs font-bold uppercase tracking-wider underline decoration-2 underline-offset-4";
            link.textContent = section.label;
            return link;
          }),
        );
      }
    } else {
      const metas = await listOfflineMetas();
      const hasCopies = metas.some(
        (meta) => Object.keys(meta.sections ?? {}).length > 0,
      );

      text.textContent = hasCopies
        ? "Вы офлайн. Войдите в аккаунт, чтобы открыть сохранённые разделы."
        : "Вы офлайн. Сохранённых разделов нет.";
      links.replaceChildren();
    }

    banner.hidden = false;
  } catch {
    banner.hidden = true;
  }
}
