import { getReadArticles, READ_STORAGE_KEY } from "../readState";
import {
  loadProgress,
  PRACTICE_STORAGE_KEY,
  PRACTICE_UPDATE_EVENT,
} from "../practice/storage";
import {
  loadActiveSession,
  loadHistory,
} from "../mock-interview/storage";
import type { AnswerStatus } from "../mock-interview/types";
import type { ProgressSnapshot, QuizProgress } from "./types";

const QUIZ_PREFIX = "prepra:quiz:";
const INTERVIEW_ACTIVE_KEY = "prepra:interview:active";
const INTERVIEW_HISTORY_KEY = "prepra:interview:history";

function readRaw(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeRaw(key: string, value: string): boolean {
  try {
    if (window.localStorage.getItem(key) === value) return false;
    window.localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

function removeRaw(key: string): boolean {
  try {
    if (window.localStorage.getItem(key) === null) return false;
    window.localStorage.removeItem(key);
    return true;
  } catch {
    return false;
  }
}

function normalizeAnswerObject(raw: unknown): Record<string, AnswerStatus> {
  const result: Record<string, AnswerStatus> = {};
  if (!raw || typeof raw !== "object") return result;

  for (const [key, value] of Object.entries(raw)) {
    if (value === "good" || value === "unsure" || value === "failed") {
      result[key] = value;
    }
  }
  return result;
}

export function readLocalProgressSnapshot(): ProgressSnapshot {
  const reads = getReadArticles().filter(
    (value): value is string => typeof value === "string",
  );

  const quizzes: Record<string, QuizProgress> = {};
  try {
    const keys: string[] = [];
    for (let index = 0; index < window.localStorage.length; index += 1) {
      const key = window.localStorage.key(index);
      if (key?.startsWith(QUIZ_PREFIX)) keys.push(key);
    }

    for (const key of keys) {
      const raw = window.localStorage.getItem(key);
      if (!raw) continue;
      const parsed = JSON.parse(raw) as {
        lastAttempt?: { timestamp?: unknown; answers?: unknown };
      };
      const timestamp = parsed?.lastAttempt?.timestamp;
      if (typeof timestamp !== "number" || !Number.isFinite(timestamp)) continue;
      const articleId = key.slice(QUIZ_PREFIX.length);
      if (!articleId) continue;
      quizzes[articleId] = {
        answers: normalizeAnswerObject(parsed.lastAttempt?.answers),
        updatedAt: timestamp,
      };
    }
  } catch {
    // Повреждённый или недоступный localStorage: отправляем то, что есть.
  }

  const practice = loadProgress().tasks;

  return {
    reads,
    quizzes,
    practice,
    interview: {
      active: loadActiveSession(),
      history: loadHistory(),
    },
  };
}

export function applyProgressSnapshot(snapshot: ProgressSnapshot): void {
  const reads = [...snapshot.reads].sort();
  if (writeRaw(READ_STORAGE_KEY, JSON.stringify(reads))) {
    window.dispatchEvent(new CustomEvent("read:update"));
  }

  let quizChanged = false;
  const quizKeys = new Set(
    Object.entries(snapshot.quizzes).map(
      ([articleId]) => `${QUIZ_PREFIX}${articleId}`,
    ),
  );
  try {
    const staleKeys: string[] = [];
    for (let index = 0; index < window.localStorage.length; index += 1) {
      const key = window.localStorage.key(index);
      if (key?.startsWith(QUIZ_PREFIX) && !quizKeys.has(key)) {
        staleKeys.push(key);
      }
    }
    for (const key of staleKeys) {
      window.localStorage.removeItem(key);
      quizChanged = true;
    }
  } catch {
    // См. выше.
  }

  for (const [articleId, quiz] of Object.entries(snapshot.quizzes)) {
    const value = JSON.stringify({
      version: 1,
      lastAttempt: {
        timestamp: quiz.updatedAt,
        answers: quiz.answers,
      },
    });
    if (writeRaw(`${QUIZ_PREFIX}${articleId}`, value)) quizChanged = true;
  }
  if (quizChanged) window.dispatchEvent(new CustomEvent("quiz:update"));

  const practiceValue = JSON.stringify({
    version: 1,
    tasks: snapshot.practice,
  });
  if (writeRaw(PRACTICE_STORAGE_KEY, practiceValue)) {
    window.dispatchEvent(new CustomEvent(PRACTICE_UPDATE_EVENT));
  }

  let interviewChanged = false;
  if (snapshot.interview.active) {
    if (
      writeRaw(
        INTERVIEW_ACTIVE_KEY,
        JSON.stringify(snapshot.interview.active),
      )
    ) {
      interviewChanged = true;
    }
  } else if (removeRaw(INTERVIEW_ACTIVE_KEY)) {
    interviewChanged = true;
  }

  const historyValue = JSON.stringify(snapshot.interview.history);
  if (writeRaw(INTERVIEW_HISTORY_KEY, historyValue)) {
    interviewChanged = true;
  }

  if (interviewChanged) {
    window.dispatchEvent(new CustomEvent("interview:update"));
  }
  window.dispatchEvent(new CustomEvent("progress:update"));
}
