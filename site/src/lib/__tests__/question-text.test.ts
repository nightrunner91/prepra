import { describe, expect, it } from "vitest";
import { withQuestionMark } from "../question-text";

describe("withQuestionMark", () => {
  it("adds a question mark when missing", () => {
    expect(withQuestionMark("Что такое замыкание")).toBe(
      "Что такое замыкание?",
    );
  });

  it("keeps a single question mark", () => {
    expect(withQuestionMark("Что такое замыкание?")).toBe(
      "Что такое замыкание?",
    );
  });

  it("collapses duplicate trailing question marks", () => {
    expect(withQuestionMark("Что такое замыкание??")).toBe(
      "Что такое замыкание?",
    );
    expect(withQuestionMark("Что такое замыкание?  ")).toBe(
      "Что такое замыкание?",
    );
  });
});
