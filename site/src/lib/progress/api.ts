import type {
  AnswerStatus,
  InterviewHistoryEntry,
  InterviewSession,
  PracticeTaskProgress,
  ProgressSnapshot,
  QuizProgress,
} from "./types";

export class ProgressRequestError extends Error {
  status: number;

  constructor(status: number, message = "progress-request-failed") {
    super(message);
    this.name = "ProgressRequestError";
    this.status = status;
  }
}

const BASE = "/api/progress";

async function request(
  path: string,
  init: RequestInit = {},
): Promise<Response> {
  let response: Response;
  try {
    response = await fetch(path, {
      credentials: "same-origin",
      ...init,
      headers: {
        accept: "application/json",
        ...(init.body ? { "content-type": "application/json" } : {}),
        ...(init.headers ?? {}),
      },
    });
  } catch {
    throw new ProgressRequestError(0);
  }

  if (!response.ok) {
    throw new ProgressRequestError(response.status);
  }

  return response;
}

async function putJson(path: string, body: unknown): Promise<void> {
  await request(path, { method: "PUT", body: JSON.stringify(body) });
}

export async function fetchProgress(): Promise<ProgressSnapshot> {
  const response = await request(BASE);
  return (await response.json()) as ProgressSnapshot;
}

export async function importProgress(local: ProgressSnapshot): Promise<void> {
  await request(`${BASE}/import`, {
    method: "POST",
    body: JSON.stringify({ local }),
  });
}

export function putRead(articleId: string, isRead: boolean): Promise<void> {
  return putJson(`${BASE}/read`, { articleId, isRead });
}

export function putQuiz(
  articleId: string,
  answers: Record<string, AnswerStatus>,
  updatedAt: number,
): Promise<void> {
  return putJson(`${BASE}/quiz`, { articleId, answers, updatedAt });
}

export function putPractice(
  taskId: string,
  task: PracticeTaskProgress,
): Promise<void> {
  return putJson(`${BASE}/practice`, {
    taskId,
    status: task.status,
    attempts: task.attempts,
    lastAt: task.lastAt,
  });
}

export function deletePractice(taskId?: string): Promise<void> {
  return putJsonJsonDelete(
    `${BASE}/practice`,
    taskId ? { taskId } : { all: true },
  );
}

async function putJsonJsonDelete(
  path: string,
  body: unknown,
): Promise<void> {
  await request(path, { method: "DELETE", body: JSON.stringify(body) });
}

export function putInterview(
  active: InterviewSession | null,
): Promise<void> {
  return putJson(`${BASE}/interview`, { active });
}

export async function completeInterview(
  entry: InterviewHistoryEntry,
): Promise<void> {
  await request(`${BASE}/interview/complete`, {
    method: "POST",
    body: JSON.stringify({ entry }),
  });
}

export type { QuizProgress };
