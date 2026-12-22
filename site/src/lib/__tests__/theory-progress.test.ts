import { beforeEach, describe, expect, it } from "vitest";
import { READ_STORAGE_KEY } from "../readState";
import {
  getAnsweredCountForHrefs,
  getTheoryProgress,
  type TheoryProgressArticle,
} from "../theory-progress";

const jsArticle: TheoryProgressArticle = {
  section: "javascript",
  title: "Основы JavaScript",
  href: "/javascript/fundamentals",
};
const reactArticle: TheoryProgressArticle = {
  section: "react",
  title: "Хуки",
  href: "/react/hooks",
};

function storeQuiz(href: string, answers: Record<string, string>) {
  window.localStorage.setItem(
    `prepra:quiz:${href}`,
    JSON.stringify({ lastAttempt: { answers } }),
  );
}

beforeEach(() => {
  window.localStorage.clear();
});

describe("getTheoryProgress", () => {
  it("считает отвеченные вопросы только по статьям раздела", () => {
    storeQuiz(jsArticle.href, { "0": "good", "1": "failed" });
    storeQuiz(reactArticle.href, { "0": "unsure" });

    expect(getAnsweredCountForHrefs([jsArticle.href])).toBe(2);
    expect(getTheoryProgress([jsArticle], 1, 5).answered).toBe(2);
  });

  it("не учитывает квизы статей вне индекса", () => {
    storeQuiz("/javascript/fundamentals", { "0": "good" });
    storeQuiz("/javascript/removed-article", { "0": "good" });

    const snapshot = getTheoryProgress([jsArticle], 1, 5);

    expect(snapshot.answered).toBe(1);
  });

  it("возвращает процент прочтения и следующую статью раздела", () => {
    window.localStorage.setItem(
      READ_STORAGE_KEY,
      JSON.stringify([jsArticle.href]),
    );

    const snapshot = getTheoryProgress(
      [jsArticle, reactArticle],
      2,
      4,
    );

    expect(snapshot.read).toBe(1);
    expect(snapshot.percent).toBe(50);
    expect(snapshot.next?.href).toBe(reactArticle.href);
  });
});
