import { beforeEach, describe, expect, it, vi } from "vitest";
import { READ_STORAGE_KEY } from "../../readState";
import { PRACTICE_STORAGE_KEY } from "../../practice/storage";
import { ACTIVE_KEY, HISTORY_KEY } from "../../mock-interview/storage";
import {
  applyProgressSnapshot,
  readLocalProgressSnapshot,
} from "../snapshot";

beforeEach(() => {
  window.localStorage.clear();
});

describe("progress snapshot", () => {
  it("читает локальный прогресс из localStorage", () => {
    window.localStorage.setItem(READ_STORAGE_KEY, JSON.stringify(["react/hooks"]));
    window.localStorage.setItem(
      "prepra:quiz:react/hooks",
      JSON.stringify({
        version: 1,
        lastAttempt: { timestamp: 123, answers: { "0": "good" } },
      }),
    );
    window.localStorage.setItem(
      PRACTICE_STORAGE_KEY,
      JSON.stringify({
        version: 1,
        tasks: {
          "closures-1": { status: "solved", attempts: 2, lastAt: 456 },
        },
      }),
    );

    expect(readLocalProgressSnapshot()).toEqual({
      reads: ["react/hooks"],
      quizzes: {
        "react/hooks": { answers: { "0": "good" }, updatedAt: 123 },
      },
      practice: {
        "closures-1": { status: "solved", attempts: 2, lastAt: 456 },
      },
      interview: { active: null, history: [] },
    });
  });

  it("применяет серверный снимок и шлёт события", () => {
    const onRead = vi.fn();
    const onPractice = vi.fn();
    const onQuiz = vi.fn();
    const onInterview = vi.fn();
    window.addEventListener("read:update", onRead);
    window.addEventListener("practice:update", onPractice);
    window.addEventListener("quiz:update", onQuiz);
    window.addEventListener("interview:update", onInterview);

    applyProgressSnapshot({
      reads: ["b", "a"],
      quizzes: {
        article: { answers: { "0": "unsure" }, updatedAt: 999 },
      },
      practice: {
        task: { status: "failed", attempts: 1, lastAt: 777 },
      },
      interview: { active: null, history: [] },
    });

    expect(JSON.parse(window.localStorage.getItem(READ_STORAGE_KEY) || "[]")).toEqual([
      "a",
      "b",
    ]);
    expect(
      JSON.parse(window.localStorage.getItem("prepra:quiz:article") || "{}"),
    ).toEqual({
      version: 1,
      lastAttempt: { timestamp: 999, answers: { "0": "unsure" } },
    });
    expect(
      JSON.parse(window.localStorage.getItem(PRACTICE_STORAGE_KEY) || "{}"),
    ).toEqual({
      version: 1,
      tasks: { task: { status: "failed", attempts: 1, lastAt: 777 } },
    });
    expect(window.localStorage.getItem(ACTIVE_KEY)).toBeNull();
    expect(window.localStorage.getItem(HISTORY_KEY)).toBe("[]");
    expect(onRead).toHaveBeenCalledTimes(1);
    expect(onQuiz).toHaveBeenCalledTimes(1);
    expect(onPractice).toHaveBeenCalledTimes(1);
    expect(onInterview).toHaveBeenCalledTimes(1);
  });
});
