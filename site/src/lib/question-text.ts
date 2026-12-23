/** Гарантирует ровно один вопросительный знак в конце текста вопроса. */
export function withQuestionMark(text: string): string {
  return `${text.replace(/[\s?]+$/u, "")}?`;
}
