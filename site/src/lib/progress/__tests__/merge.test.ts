import { describe, expect, it } from "vitest";
import type {
  InterviewHistoryEntry,
  InterviewSession,
} from "../../mock-interview/types";
import {
  chooseActiveSession,
  mergeInterviewHistory,
  mergePracticeTask,
  mergeQuizState,
  mergeReadIds,
} from "../merge";

const baseSession = (startedAt: number): InterviewSession => ({
  version: 1,
  config: { presetId: null, sections: ["javascript"], count: 1 },
  questions: [],
  answers: {},
  currentIndex: 0,
  startedAt,
});

const baseEntry = (startedAt: number, completedAt: number): InterviewHistoryEntry => ({
  version: 1,
  config: { presetId: null, sections: ["javascript"], count: 1 },
  counts: { good: 1, unsure: 0, failed: 0 },
  perSection: { javascript: { good: 1, unsure: 0, failed: 0 } },
  startedAt,
  completedAt,
  durationSec: 10,
});

describe("mergeReadIds", () => {
  it("объединяет прочитанное без дублей", () => {
    expect(mergeReadIds(["a", "b"], ["b", "c"])).toEqual(["a", "b", "c"]);
  });
});

describe("mergeQuizState", () => {
  it("оставляет более позднюю попытку", () => {
    const older = { answers: { "0": "failed" as const }, updatedAt: 100 };
    const newer = { answers: { "0": "good" as const }, updatedAt: 200 };
    expect(mergeQuizState(older, newer)).toBe(newer);
    expect(mergeQuizState(newer, older)).toBe(newer);
  });
});

describe("mergePracticeTask", () => {
  it("не понижает solved и берёт максимум попыток", () => {
    expect(
      mergePracticeTask(
        { status: "solved", attempts: 3, lastAt: 100 },
        { status: "failed", attempts: 5, lastAt: 200 },
      ),
    ).toEqual({ status: "solved", attempts: 5, lastAt: 200 });
  });
});

describe("chooseActiveSession", () => {
  it("выбирает более новую активную сессию", () => {
    const older = baseSession(100);
    const newer = baseSession(200);
    expect(chooseActiveSession(older, newer)).toBe(newer);
    expect(chooseActiveSession(newer, older)).toBe(newer);
    expect(chooseActiveSession(null, older)).toBe(older);
  });
});

describe("mergeInterviewHistory", () => {
  it("убирает дубли и сортирует по времени завершения", () => {
    const first = baseEntry(100, 200);
    const second = baseEntry(300, 400);
    expect(mergeInterviewHistory([first], [first, second])).toEqual([
      second,
      first,
    ]);
  });
});
