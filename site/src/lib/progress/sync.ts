import { readCachedAuthUser } from "../auth-cache";
import {
  AUTH_STATE_EVENT,
  SIGNOUT_EVENT,
} from "../offline/events";
import { fetchProgress, importProgress } from "./api";
import {
  flushSync,
  getSyncStatus,
  hasPendingSync,
  setSyncSignedIn,
  setSyncStatus,
  subscribeSyncStatus,
  type SyncStatus,
} from "./queue";
import {
  applyProgressSnapshot,
  readLocalProgressSnapshot,
} from "./snapshot";

interface AuthStateDetail {
  user?: { id?: string | null } | null;
}

let started = false;
let syncedUserId: string | null = null;
let runningSync: Promise<void> | null = null;

function hasLocalData(): boolean {
  const snapshot = readLocalProgressSnapshot();
  return (
    snapshot.reads.length > 0 ||
    Object.keys(snapshot.quizzes).length > 0 ||
    Object.keys(snapshot.practice).length > 0 ||
    snapshot.interview.active !== null ||
    snapshot.interview.history.length > 0
  );
}

async function doSync(): Promise<void> {
  if (typeof window === "undefined") return;

  setSyncStatus("syncing");

  try {
    const response = await fetch("/api/auth/get-session", {
      credentials: "same-origin",
      headers: { accept: "application/json" },
    });

    if (!response.ok) {
      setSyncStatus("error");
      return;
    }

    const data = (await response.json()) as {
      user?: { id?: string | null } | null;
    };
    const userId = data?.user?.id ?? null;

    if (!userId) {
      setSyncSignedIn(null);
      syncedUserId = null;
      setSyncStatus("idle");
      return;
    }

    setSyncSignedIn(userId);

    if (hasLocalData()) {
      await importProgress(readLocalProgressSnapshot());
    }

    if (hasPendingSync()) {
      await flushSync();
    }

    let remote = await fetchProgress();

    if (hasPendingSync()) {
      await flushSync();
      remote = await fetchProgress();
    }

    applyProgressSnapshot(remote);
    syncedUserId = userId;
    setSyncStatus("synced");
  } catch {
    setSyncStatus("error");
  }
}

function syncWithServer(): Promise<void> {
  if (runningSync) return runningSync;
  runningSync = doSync().finally(() => {
    runningSync = null;
  });
  return runningSync;
}

export function initProgressSync(): void {
  if (typeof window === "undefined" || started) return;
  started = true;

  const cached = readCachedAuthUser();
  if (cached?.id) setSyncSignedIn(cached.id);

  window.addEventListener(AUTH_STATE_EVENT, (event) => {
    const detail = (event as CustomEvent<AuthStateDetail>).detail;
    const userId = detail?.user?.id ?? null;

    if (!userId) {
      setSyncSignedIn(null);
      syncedUserId = null;
      return;
    }

    setSyncSignedIn(userId);
    if (userId !== syncedUserId) {
      void syncWithServer();
    }
  });

  window.addEventListener(SIGNOUT_EVENT, () => {
    setSyncSignedIn(null);
    syncedUserId = null;
    setSyncStatus("idle");
  });

  void syncWithServer();
}

export { getSyncStatus, subscribeSyncStatus };
export type { SyncStatus };
