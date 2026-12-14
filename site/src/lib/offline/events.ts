export const OFFLINE_CHANNEL = "prepra-offline";
export const AUTH_STATE_EVENT = "prepra:auth-state";
export const SIGNOUT_EVENT = "prepra:signout";
export const OFFLINE_CHANGED_EVENT = "prepra:offline-changed";

export interface OfflineChangeMessage {
  type: "changed";
  at: number;
}

export function broadcastOfflineChange(): void {
  if (typeof window === "undefined") return;

  try {
    const channel = new BroadcastChannel(OFFLINE_CHANNEL);
    channel.postMessage({
      type: "changed",
      at: Date.now(),
    } satisfies OfflineChangeMessage);
    channel.close();
  } catch {
    // BroadcastChannel нет в старых браузерах: остаются события window.
  }

  window.dispatchEvent(new Event(OFFLINE_CHANGED_EVENT));
}

export function subscribeOfflineChange(
  callback: () => void,
): () => void {
  if (typeof window === "undefined") return () => undefined;

  let channel: BroadcastChannel | null = null;

  const onLocal = () => callback();

  window.addEventListener(OFFLINE_CHANGED_EVENT, onLocal);
  window.addEventListener("online", onLocal);
  window.addEventListener("offline", onLocal);

  try {
    channel = new BroadcastChannel(OFFLINE_CHANNEL);
    channel.addEventListener("message", onLocal);
  } catch {
    channel = null;
  }

  return () => {
    window.removeEventListener(OFFLINE_CHANGED_EVENT, onLocal);
    window.removeEventListener("online", onLocal);
    window.removeEventListener("offline", onLocal);
    channel?.close();
  };
}
