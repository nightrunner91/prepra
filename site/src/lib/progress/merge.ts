import type {
  InterviewHistoryEntry,
  InterviewSession,
} from "../mock-interview/types";
import type { PracticeTaskProgress, QuizProgress } from "./types";

export function mergeReadIds(
  existing: readonly string[],
  incoming: readonly string[],
): string[] {
  const seen = new Set<string>();
  const result: string[] = [];

  for (const id of existing) {
    if (seen.has(id)) continue;
    seen.add(id);
    result.push(id);
  }
  for (const id of incoming) {
    if (seen.has(id)) continue;
    seen.add(id);
    result.push(id);
  }

  return result;
}

export function mergeQuizState(
  existing: QuizProgress | undefined,
  incoming: QuizProgress,
): QuizProgress {
  if (!existing) return incoming;
  return incoming.updatedAt > existing.updatedAt ? incoming : existing;
}

export function mergePracticeTask(
  existing: PracticeTaskProgress | undefined,
  incoming: PracticeTaskProgress,
): PracticeTaskProgress {
  if (!existing) return incoming;

  return {
    status:
      existing.status === "solved" || incoming.status === "solved"
        ? "solved"
        : "failed",
    attempts: Math.max(existing.attempts, incoming.attempts),
    lastAt: Math.max(existing.lastAt, incoming.lastAt),
  };
}

export function mergeQuizMap(
  existing: Record<string, QuizProgress>,
  incoming: Record<string, QuizProgress>,
): Record<string, QuizProgress> {
  const result: Record<string, QuizProgress> = { ...existing };
  for (const [articleId, value] of Object.entries(incoming)) {
    result[articleId] = mergeQuizState(result[articleId], value);
  }
  return result;
}

export function mergePracticeMap(
  existing: Record<string, PracticeTaskProgress>,
  incoming: Record<string, PracticeTaskProgress>,
): Record<string, PracticeTaskProgress> {
  const result: Record<string, PracticeTaskProgress> = { ...existing };
  for (const [taskId, value] of Object.entries(incoming)) {
    result[taskId] = mergePracticeTask(result[taskId], value);
  }
  return result;
}

export function mergeInterviewHistory(
  existing: readonly InterviewHistoryEntry[],
  incoming: readonly InterviewHistoryEntry[],
): InterviewHistoryEntry[] {
  const byKey = new Map<string, InterviewHistoryEntry>();

  for (const entry of [...existing, ...incoming]) {
    const key = `${entry.startedAt}:${entry.completedAt}`;
    if (!byKey.has(key)) byKey.set(key, entry);
  }

  return [...byKey.values()].sort(
    (left, right) => right.completedAt - left.completedAt,
  );
}

export function chooseActiveSession(
  existing: InterviewSession | null,
  incoming: InterviewSession | null,
): InterviewSession | null {
  if (!incoming) return existing;
  if (!existing) return incoming;
  return incoming.startedAt >= existing.startedAt ? incoming : existing;
}
