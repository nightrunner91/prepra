import { readCachedAuthUser } from "../auth-cache";
import {
  completeInterview,
  deletePractice,
  ProgressRequestError,
  putInterview,
  putPractice,
  putQuiz,
  putRead,
} from "./api";
import type {
  AnswerStatus,
  InterviewHistoryEntry,
  InterviewSession,
  PracticeTaskProgress,
} from "./types";

export const SYNC_STATUS_EVENT = "prepra:sync-status";

export type SyncStatus =
  | "idle"
  | "syncing"
  | "synced"
  | "error"
  | "offline";

type Operation = () => Promise<void>;

const pending: Operation[] = [];
let flushing = false;
let status: SyncStatus = "idle";
let signedIn =
  typeof window !== "undefined" && Boolean(readCachedAuthUser()?.id);

export function getSyncStatus(): SyncStatus {
  return status;
}

export function setSyncStatus(next: SyncStatus): void {
  if (status === next) return;
  status = next;
  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent(SYNC_STATUS_EVENT, { detail: { status: next } }),
    );
  }
}

export function subscribeSyncStatus(
  listener: (status: SyncStatus) => void,
): () => void {
  if (typeof window === "undefined") return () => undefined;

  const handler = (event: Event) => {
    const detail = (event as CustomEvent<{ status?: SyncStatus }>).detail;
    if (detail?.status) listener(detail.status);
  };

  window.addEventListener(SYNC_STATUS_EVENT, handler);
  return () => window.removeEventListener(SYNC_STATUS_EVENT, handler);
}

export function setSyncSignedIn(userId: string | null): void {
  signedIn = Boolean(userId);
  if (!signedIn) {
    pending.length = 0;
  }
}

export function hasPendingSync(): boolean {
  return pending.length > 0 || flushing;
}

export function enqueueSync(operation: Operation): void {
  if (typeof window === "undefined" || !signedIn) return;
  pending.push(operation);
  void flushSync();
}

export async function flushSync(): Promise<void> {
  if (typeof window === "undefined" || flushing || !signedIn) return;
  if (pending.length === 0) return;

  if (navigator.onLine === false) {
    setSyncStatus("offline");
    return;
  }

  flushing = true;
  setSyncStatus("syncing");

  try {
    while (pending.length > 0 && signedIn) {
      const operation = pending[0];
      try {
        await operation();
        pending.shift();
      } catch (error) {
        if (error instanceof ProgressRequestError) {
          if (error.status === 401 || error.status === 403) {
            pending.length = 0;
            signedIn = false;
            setSyncStatus("error");
            break;
          }
          if (error.status === 400) {
            // Некорректную операцию повторять бессмысленно.
            pending.shift();
            setSyncStatus("error");
            continue;
          }
        }
        setSyncStatus("error");
        break;
      }
    }

    if (pending.length === 0 && status === "syncing") {
      setSyncStatus("synced");
    }
  } finally {
    flushing = false;
  }
}

if (typeof window !== "undefined") {
  window.addEventListener("online", () => {
    if (pending.length > 0) void flushSync();
  });
}

export function queueReadSync(articleId: string, isRead: boolean): void {
  enqueueSync(() => putRead(articleId, isRead));
}

export function queueQuizSync(
  articleId: string,
  answers: Record<string, AnswerStatus>,
  updatedAt: number,
): void {
  enqueueSync(() => putQuiz(articleId, answers, updatedAt));
}

export function queuePracticeSync(
  taskId: string,
  task: PracticeTaskProgress,
): void {
  enqueueSync(() => putPractice(taskId, task));
}

export function queuePracticeDeleteSync(taskId?: string): void {
  enqueueSync(() => deletePractice(taskId));
}

export function queueInterviewActiveSync(
  session: InterviewSession | null,
): void {
  enqueueSync(() => putInterview(session));
}

export function queueInterviewCompleteSync(
  entry: InterviewHistoryEntry,
): void {
  enqueueSync(() => completeInterview(entry));
}
