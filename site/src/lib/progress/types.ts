import type {
  AnswerStatus,
  InterviewConfig,
  InterviewHistoryEntry,
  InterviewSession,
} from "../mock-interview/types";

export interface QuizProgress {
  answers: Record<string, AnswerStatus>;
  updatedAt: number;
}

export interface PracticeTaskProgress {
  status: "solved" | "failed";
  attempts: number;
  lastAt: number;
}

export interface InterviewProgress {
  active: InterviewSession | null;
  history: InterviewHistoryEntry[];
}

export interface ProgressSnapshot {
  reads: string[];
  quizzes: Record<string, QuizProgress>;
  practice: Record<string, PracticeTaskProgress>;
  interview: InterviewProgress;
}

export type {
  AnswerStatus,
  InterviewConfig,
  InterviewHistoryEntry,
  InterviewSession,
};
