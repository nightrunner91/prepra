import { and, desc, eq, isNull, sql } from "drizzle-orm";
import { db, schema } from "../db/client";
import type {
  AnswerStatus,
  InterviewHistoryEntry,
  InterviewSession,
} from "../mock-interview/types";
import { chooseActiveSession, mergeInterviewHistory } from "./merge";
import type {
  PracticeTaskProgress,
  ProgressSnapshot,
  QuizProgress,
} from "./types";

type InterviewRow = typeof schema.interviewSessions.$inferSelect;

function normalizeAnswers(
  raw: unknown,
): Record<number, AnswerStatus> {
  const result: Record<number, AnswerStatus> = {};
  if (!raw || typeof raw !== "object") return result;

  for (const [key, value] of Object.entries(raw)) {
    const index = Number(key);
    if (!Number.isInteger(index)) continue;
    if (value === "good" || value === "unsure" || value === "failed") {
      result[index] = value;
    }
  }

  return result;
}

function toStringAnswers(
  answers: Record<number, AnswerStatus>,
): Record<string, AnswerStatus> {
  const result: Record<string, AnswerStatus> = {};
  for (const [index, status] of Object.entries(answers)) {
    if (status === "good" || status === "unsure" || status === "failed") {
      result[String(index)] = status;
    }
  }
  return result;
}

function toInterviewSession(row: InterviewRow): InterviewSession {
  return {
    version: 1,
    config: row.config as unknown as InterviewSession["config"],
    questions: row.questions as unknown as InterviewSession["questions"],
    answers: normalizeAnswers(row.answers),
    currentIndex: row.currentIndex,
    startedAt: row.startedAt.getTime(),
  };
}

const EMPTY_COUNTS: Record<AnswerStatus, number> = {
  good: 0,
  unsure: 0,
  failed: 0,
};

function normalizeCounts(raw: unknown): Record<AnswerStatus, number> {
  const counts = { ...EMPTY_COUNTS };
  if (!raw || typeof raw !== "object") return counts;

  for (const status of ["good", "unsure", "failed"] as const) {
    const value = (raw as Record<string, unknown>)[status];
    if (typeof value === "number" && Number.isFinite(value)) {
      counts[status] = value;
    }
  }
  return counts;
}

function toHistoryEntry(row: InterviewRow): InterviewHistoryEntry {
  const completedAt = row.completedAt?.getTime() ?? row.startedAt.getTime();
  return {
    version: 1,
    config: row.config as unknown as InterviewHistoryEntry["config"],
    counts: normalizeCounts(row.counts),
    perSection: (row.perSection ?? {}) as InterviewHistoryEntry["perSection"],
    startedAt: row.startedAt.getTime(),
    completedAt,
    durationSec:
      row.durationSec ??
      Math.max(0, Math.floor((completedAt - row.startedAt.getTime()) / 1000)),
  };
}

export async function getProgressSnapshot(
  userId: string,
): Promise<ProgressSnapshot> {
  const [readRows, quizRows, practiceRows, activeRows, historyRows] =
    await Promise.all([
      db
        .select({ articleId: schema.articleReads.articleId })
        .from(schema.articleReads)
        .where(
          and(
            eq(schema.articleReads.userId, userId),
            eq(schema.articleReads.isRead, true),
          ),
        ),
      db
        .select()
        .from(schema.quizState)
        .where(eq(schema.quizState.userId, userId)),
      db
        .select()
        .from(schema.practiceState)
        .where(eq(schema.practiceState.userId, userId)),
      db
        .select()
        .from(schema.interviewSessions)
        .where(
          and(
            eq(schema.interviewSessions.userId, userId),
            isNull(schema.interviewSessions.completedAt),
          ),
        )
        .orderBy(desc(schema.interviewSessions.startedAt))
        .limit(1),
      db
        .select()
        .from(schema.interviewSessions)
        .where(
          and(
            eq(schema.interviewSessions.userId, userId),
            sql`${schema.interviewSessions.completedAt} is not null`,
          ),
        )
        .orderBy(desc(schema.interviewSessions.startedAt))
        .limit(50),
    ]);

  const quizzes: Record<string, QuizProgress> = {};
  for (const row of quizRows) {
    quizzes[row.articleId] = {
      answers: normalizeAnswers(row.answers) as Record<string, AnswerStatus>,
      updatedAt: row.updatedAt.getTime(),
    };
  }

  const practice: Record<string, PracticeTaskProgress> = {};
  for (const row of practiceRows) {
    practice[row.taskId] = {
      status: row.status,
      attempts: row.attempts,
      lastAt: row.lastAt.getTime(),
    };
  }

  return {
    reads: readRows.map((row) => row.articleId),
    quizzes,
    practice,
    interview: {
      active: activeRows[0] ? toInterviewSession(activeRows[0]) : null,
      history: historyRows.map(toHistoryEntry),
    },
  };
}

export async function setArticleRead(
  userId: string,
  articleId: string,
  isRead: boolean,
): Promise<void> {
  const now = new Date();
  await db
    .insert(schema.articleReads)
    .values({ userId, articleId, isRead, updatedAt: now })
    .onConflictDoUpdate({
      target: [schema.articleReads.userId, schema.articleReads.articleId],
      set: { isRead, updatedAt: now },
    });
}

export async function upsertQuiz(
  userId: string,
  articleId: string,
  answers: Record<string, AnswerStatus>,
  updatedAtMs: number,
): Promise<void> {
  const updatedAt = new Date(updatedAtMs);
  await db
    .insert(schema.quizState)
    .values({ userId, articleId, answers, updatedAt })
    .onConflictDoUpdate({
      target: [schema.quizState.userId, schema.quizState.articleId],
      set: { answers: sql`excluded.answers`, updatedAt: sql`excluded.updated_at` },
      setWhere: sql`excluded.updated_at > ${schema.quizState.updatedAt}`,
    });
}

export async function upsertPracticeTask(
  userId: string,
  taskId: string,
  task: PracticeTaskProgress,
): Promise<void> {
  const lastAt = new Date(task.lastAt);
  await db
    .insert(schema.practiceState)
    .values({
      userId,
      taskId,
      status: task.status,
      attempts: task.attempts,
      lastAt,
    })
    .onConflictDoUpdate({
      target: [schema.practiceState.userId, schema.practiceState.taskId],
      set: {
        status: sql`CASE WHEN ${schema.practiceState.status} = 'solved' THEN 'solved' ELSE excluded.status END`,
        attempts: sql`GREATEST(${schema.practiceState.attempts}, excluded.attempts)`,
        lastAt: sql`GREATEST(${schema.practiceState.lastAt}, excluded.last_at)`,
      },
    });
}

export async function deletePracticeTask(
  userId: string,
  taskId?: string,
): Promise<void> {
  const condition = taskId
    ? and(
        eq(schema.practiceState.userId, userId),
        eq(schema.practiceState.taskId, taskId),
      )
    : eq(schema.practiceState.userId, userId);

  await db.delete(schema.practiceState).where(condition);
}

export async function getActiveInterview(
  userId: string,
): Promise<InterviewSession | null> {
  const rows = await db
    .select()
    .from(schema.interviewSessions)
    .where(
      and(
        eq(schema.interviewSessions.userId, userId),
        isNull(schema.interviewSessions.completedAt),
      ),
    )
    .orderBy(desc(schema.interviewSessions.startedAt))
    .limit(1);

  return rows[0] ? toInterviewSession(rows[0]) : null;
}

export async function saveActiveInterview(
  userId: string,
  session: InterviewSession | null,
): Promise<void> {
  await db.transaction(async (tx) => {
    await tx
      .delete(schema.interviewSessions)
      .where(
        and(
          eq(schema.interviewSessions.userId, userId),
          isNull(schema.interviewSessions.completedAt),
        ),
      );

    if (!session) return;

    const values = {
      userId,
      config: session.config as unknown as Record<string, unknown>,
      questions: session.questions as unknown as unknown[],
      answers: toStringAnswers(session.answers),
      currentIndex: session.currentIndex,
      startedAt: new Date(session.startedAt),
      completedAt: null,
      durationSec: null,
      counts: null,
      perSection: null,
    };

    await tx
      .insert(schema.interviewSessions)
      .values(values)
      .onConflictDoUpdate({
        target: [
          schema.interviewSessions.userId,
          schema.interviewSessions.startedAt,
        ],
        set: {
          config: values.config,
          questions: values.questions,
          answers: values.answers,
          currentIndex: values.currentIndex,
          completedAt: null,
          durationSec: null,
          counts: null,
          perSection: null,
        },
      });
  });
}

export async function completeInterview(
  userId: string,
  entry: InterviewHistoryEntry,
): Promise<void> {
  const startedAt = new Date(entry.startedAt);
  const completedAt = new Date(entry.completedAt);

  const existing = await db
    .select({ id: schema.interviewSessions.id })
    .from(schema.interviewSessions)
    .where(
      and(
        eq(schema.interviewSessions.userId, userId),
        eq(schema.interviewSessions.startedAt, startedAt),
      ),
    )
    .limit(1);

  if (existing[0]) {
    await db
      .update(schema.interviewSessions)
      .set({
        completedAt,
        durationSec: entry.durationSec,
        counts: entry.counts,
        perSection: entry.perSection,
      })
      .where(eq(schema.interviewSessions.id, existing[0].id));
    return;
  }

  await db.insert(schema.interviewSessions).values({
    userId,
    config: entry.config as unknown as Record<string, unknown>,
    questions: [],
    answers: {},
    currentIndex: 0,
    startedAt,
    completedAt,
    durationSec: entry.durationSec,
    counts: entry.counts,
    perSection: entry.perSection,
  });
}

export async function applyImportProgress(
  userId: string,
  local: ProgressSnapshot,
): Promise<void> {
  const reads = [...new Set(local.reads)];
  if (reads.length > 0) {
    const now = new Date();
    await db
      .insert(schema.articleReads)
      .values(
        reads.map((articleId) => ({
          userId,
          articleId,
          isRead: true,
          updatedAt: now,
        })),
      )
      .onConflictDoUpdate({
        target: [schema.articleReads.userId, schema.articleReads.articleId],
        set: { isRead: true, updatedAt: now },
      });
  }

  for (const [articleId, quiz] of Object.entries(local.quizzes)) {
    await upsertQuiz(userId, articleId, quiz.answers, quiz.updatedAt);
  }

  for (const [taskId, task] of Object.entries(local.practice)) {
    await upsertPracticeTask(userId, taskId, task);
  }

  const existingHistory = await db
    .select()
    .from(schema.interviewSessions)
    .where(
      and(
        eq(schema.interviewSessions.userId, userId),
        sql`${schema.interviewSessions.completedAt} is not null`,
      ),
    );

  const history = mergeInterviewHistory(
    existingHistory.map(toHistoryEntry),
    local.interview.history,
  );
  for (const entry of history) {
    const known = existingHistory.some(
      (row) =>
        row.startedAt.getTime() === entry.startedAt &&
        row.completedAt?.getTime() === entry.completedAt,
    );
    if (known) continue;
    await completeInterview(userId, entry);
  }

  if (local.interview.active) {
    const current = await getActiveInterview(userId);
    const chosen = chooseActiveSession(current, local.interview.active);
    if (chosen && chosen === local.interview.active) {
      await saveActiveInterview(userId, chosen);
    }
  }
}
