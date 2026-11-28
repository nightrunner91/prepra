---
name: article-editor
description: Brings a single docs/ article up to the PrePra standard in one pass: structural normalization (frontmatter, table of contents, intro, conclusion, links), focus (key takeaways, questions and answers) and beginner-friendly delivery (mini-glossary, term explanations, analogies). Works on one article at a time; in focus mode it reads only the blocks it needs.
---

# Protocol: Article Editor

## 1. Purpose

One pass over one article in `docs/`: bring it up to the PrePra standard and
focus it on what matters. This skill replaces the former `article-format` and
`article-focus` protocols and runs in three modes.

**Goal:** the reader finds what they need quickly, and after reading remembers
5–7 key ideas and can answer 5–8 conceptual questions.

If the article targets a reader with no experience in the topic, enable the
beginner profile (§6.1): it changes delivery but does not override the canon,
takeaways or questions.

## 2. Modes

| Mode | When | What changes | What to read |
|---|---|---|---|
| `structure` | a new article, or the structure has fallen apart | everything: frontmatter, intro, table of contents, sections, takeaways, conclusion, links | the whole article |
| `focus` | structure is fine, takeaways/questions are weak | only `## Ключевые тезисы для интервью` (Key interview takeaways), `questions`, `answers` | 4 blocks (§3) |
| `check` | before shipping, no edits | nothing; a report against the §10 checklist | as needed |

If no mode is given, check the structure first (`structure`), then the focus
(`focus`). Do not mix them: in `focus`, leave `title`, `section`, `order`, `tags`,
`description` and the article body untouched.

`beginner` is not a separate mode but a delivery profile for the `structure` pass
(§6.1): it changes the article body, so it is not applied in `focus`.

## 3. Saving context (`focus` mode)

**Do not load the whole article.** Four blocks are enough:

1. **Frontmatter** — the first ~20 lines: `title`, `section`, `questions`.
2. **`## Содержание`** (Table of contents) — the list of sections, to see the
   structure.
3. **`## Ключевые тезисы для интервью`** (Key interview takeaways) — find the
   heading with grep and read up to the next `##`.
4. **`## Заключение`** (Conclusion) — what the author considers most important.

Only if the key concepts are still unclear from these four blocks, read
individual sections selectively.

## 4. Canonical article shape

The literals in the block are Russian because the articles are written in
Russian; English glosses are in HTML comments.

```markdown
---
title: "..."
section: ...
description: "..."
order: N
tags: [...]
questions:
  - "Вопрос 1"
answers:
  - "Ответ на вопрос 1"
---

# Заголовок (совпадает с title)   <!-- H1 matches title -->

Вводная: 2–4 предложения.          <!-- intro: 2–4 sentences -->

## Содержание

1. [Секция 1](#секция-1)
2. ...

---

## Секция 1

...

## Практика            <!-- optional, for sections with a spine project -->

...

## Ключевые тезисы для интервью

- 5–7 тезисов.

## Заключение

3–7 предложений или нумерованный список выводов.

## Полезные ссылки     <!-- optional -->

- [Название](https://...)
```

`## Практика` (Practice) is the only permitted extension of the canon. It belongs
to the new sections (`backend`, `databases`, `practices`, System Design cases)
and must be listed in the table of contents. Older articles do not have it; do
not add it artificially.

## 5. Frontmatter

**`title`** — required, ≤ 6 words, conveys the essence. Forbidden: «Глубокое
погружение» ("Deep dive"), «Глубокое понимание» ("Deep understanding"),
«Руководство для…» ("A guide for…"), one- or two-word titles, and anything longer
than 8 words.

Good: «XSS: анатомия атаки и методы защиты» ("XSS: anatomy of an attack and
defences"), «useTransition and useDeferredValue». Bad: «Fiber», «Гидратация —
Глубокое погружение» ("Hydration — Deep dive"), «Next.js как монолит: прямое
обращение к базе данных без отдельного API» ("Next.js as a monolith: talking to
the database directly without a separate API").

**`description`** — 1–3 sentences, ≤ 160 characters, for meta tags and cards. Not
a table of contents, not a list of links, never empty. If the description is
garbage, rewrite it from the article's content.

**`tags`** — 3–6 terms, the first one is the main topic. Nouns and established
terms only; hyphens are allowed. Forbidden: splitting the title into words
(`"передача"`, `"данных"`, `"через"`), generic words (`"глубокое"`,
`"погружение"`, `"основы"`), prepositions and verbs, repeating `section` in every
article.

Good: `["usecontext", "createcontext", "context", "prop-drilling", "provider"]`.
Bad: `["usecontext", "передача", "данных", "через", "дерево"]`.

**Plan fields** — `level`, `requires`, `project`, `market`: keep and validate them
if present. `level` is 1 to 5; `requires` must not point to an article of the same
or a higher level. Do not add them to old articles without a separate task.

**`questions`** — 5–8; **`answers`** — exactly the same number. Neither list may be
empty.

## 6. Article body

**H1** — one, identical to `title`.

**Intro** — 2–4 sentences: what the topic is, why it matters, what the reader will
learn. Do not start with "X is…"; start with context or a problem.

**Table of contents** — `## Содержание`, a numbered list of anchors for every
`##`. Do not include `###`. Put `---` after the list.

**Sections** — `##` for the main ones, `###` inside them. Each must read on its
own. `---` between large sections is optional.

**Takeaways** — see §7. **Conclusion** — 3–7 sentences, no new information.
**Useful links** — external MDN pages and specifications; if there are none, do
not write the section.

### 6.1. Beginner-friendly delivery

For sections where the reader may not know the topic (for example `postgres`),
enable the beginner profile in the `structure` pass. It does not replace
`structure` or `focus`: the structure, takeaways and questions stay, only the way
things are explained changes. Reference: `docs/postgres/writes-upsert.md`.

1. **Mini-glossary.** After `## Содержание` and before the first substantive
   section, add `## Мини-словарь` (Mini-glossary) with 7–9 terms that actually
   appear later. Each is one sentence in plain words, with no new terms inside the
   definition. If the section is narrow and the basics are known, the
   mini-glossary may be skipped, but still explain the terms in place.
2. **A term comes with an explanation.** At a term's first appearance (index,
   transaction, CTE, upsert, sequence, RLS) explain it in 3–10 words or in
   parentheses. Keep the SQL term in code, but put a human meaning next to it. Do
   not explain the same term twice: refer back to what was already said.
3. **Intro — a situation.** 2–4 sentences about a familiar symptom: the answer got
   lost after "Save", the form was submitted twice, a duplicate appeared in the
   list. Do not start with "X is…".
4. **One analogy per substantive section.** A receipt after a purchase, two people
   booking the last seat, an Excel sheet. An analogy explains the mechanism but
   does not replace the precise rule: it must still be followed by "how this works
   in the database".
5. **Short paragraphs.** 2–4 sentences, one idea. If a paragraph has three new
   terms or two nested conditions, split it.
6. **"Why" before code.** Before every code block, give 1–2 sentences about the
   problem; after it, say what follows. Do not put two large code blocks in a row.
7. **Depth only when needed.** Do not drag advanced exceptions (`NOT DEFERRABLE`,
   `40001`, `clock_timestamp`, `ctid`, `unnest`, internals) into the main flow.
   Cut them to one sentence, move them into a short `### Если хотите глубже` (If
   you want to go deeper) at the end, or remove them if the article stays correct
   without them. The main part covers what appears in a CRUD application.
8. **Not a textbook.** A beginner article targets 3–4 thousand words and 8–12
   substantive sections. If it grows beyond that, cut advanced details,
   repetitions and extra examples, not facts and runnable code.
9. **Questions and answers are about understanding.** Phrase a question the way a
   newcomer would ask it, and keep the answer to 1–2 sentences. Do not introduce
   new terms in the answer without explaining them.
10. **Address form.** In a beginner article use «вы» (formal "you"); elsewhere
    «ты» (informal "you") is allowed. Do not mix the forms in one article.

**What not to do:** do not turn the article into a summary of definitions, do not
hide the main idea behind a list of exceptions, and do not replace a runnable
example with pseudocode.

## 7. Key interview takeaways

**Count: 5–7, never more.** Eight or more means duplication or points that are too
small.

Each takeaway answers the question: "If X comes up in an interview, what do I say
in one sentence?" A takeaway is a complete thought, a key concept, a combination
of 2–3 related facts. It is **not** a retelling of a section, not a description of
a single method, and not a fact you can google in ten seconds.

Format: a `-` list, 1–2 lines per item, inline `code` allowed. Never start with
"Эта статья…" ("This article…") or "В статье рассматривается…" ("The article
discusses…").

**Example: 12 items → 6**

Bad (fragment):

```markdown
- `useEffect` выполняется после commit phase.
- Массив зависимостей определяет, когда эффект перезапускается.
- `Object.is` используется для сравнения зависимостей.
- Cleanup-функция чистит подписки.
- Cleanup-функция чистит таймеры.
```

Good:

```markdown
- `useEffect` выполняется после commit phase; массив зависимостей через `Object.is` определяет перезапуск. Честные зависимости обязательны — иначе stale closure.
- Cleanup-функция освобождает подписки, таймеры и AbortController перед повторным запуском и при размонтировании.
- Один эффект — одна ответственность; производные данные вычисляй в рендере, а не в `useEffect`.
```

## 8. Questions and answers

**Count: 5–8 questions, never more.** They test understanding, not recall:

| Bad (a fact) | Good (understanding) |
|---|---|
| «Что такое useEffect» ("What is useEffect") | «Как useEffect связан с жизненным циклом и commit phase» ("How useEffect relates to the lifecycle and the commit phase") |
| «Сколько осей у Flexbox» ("How many axes does Flexbox have") | «Как алгоритм распределения пространства объясняет поведение flex-grow и flex-shrink» ("How the space-distribution algorithm explains flex-grow and flex-shrink") |
| «Что делает Partial<T>» ("What does Partial<T> do") | «Как mapped types позволяют строить utility-типы вроде Partial и Required» ("How mapped types let you build utility types like Partial and Required") |

Patterns: «Как X связан с Y и почему это важно» ("How X relates to Y and why it
matters"), «Почему X работает именно так» ("Why X works this way"), «Чем X
отличается от Y в контексте Z» ("How X differs from Y in the context of Z"),
«Что произойдёт, если сделать X» ("What happens if you do X").

**Coverage without repetition**
- Questions cover **all main sections**, not just one.
- If two questions rest on the same answer paragraph, merge them.
- Questions **complement** the takeaways rather than duplicate them: a takeaway
  gives the answer, a question checks whether the reader understood it.

Bad: the takeaway «Cleanup чистит подписки и таймеры» and the question «Зачем
нужна cleanup-функция». Good: «Что произойдёт, если не вызвать cleanup при
размонтировании компонента с подпиской».

**Answers**
- Exactly as many as `questions`; no empty strings.
- 1–2 sentences: the mechanism plus a practical detail.
- Only from the article, without restating the question or stock phrases.
- Language matches the article; the full rules are in the `generate-answers`
  skill.

The block is derived from the frontmatter. Never add `## Вопросы для самопроверки`
(Self-check questions) or `## Ответы` (Answers) headings to the article body.

## 9. Algorithm

### Pass 1 — structure (`structure`)

1. Read the article in full.
2. Check what is missing: intro, table of contents, takeaways, questions with
   answers, conclusion, links, a correct `description`, correct `tags`.
3. Reorder the sections into the right sequence, **preserving all content**.
4. Add what is missing, deriving it from the existing text.
5. Verify the table-of-contents anchors against the real headings.
6. If the beginner profile is enabled, add the mini-glossary, explain the terms
   and cut advanced details per §6.1.

### Pass 2 — focus (`focus`)

1. Take the 4 blocks (§3).
2. Takeaways: count them (more than 7 — cut), find duplicates, small points and
   section retellings; group them by topic; reduce to 5–7.
3. Questions: count them (more than 8 — cut), find repetitions, rephrase factual
   ones, check coverage and overlap with the takeaways; reduce to 5–8.
4. Rewrite `questions` and sync `answers`.

### Pass 3 — check (`check`)

Go through the §10 checklist and produce a report: what was fixed, what remains
debatable. If there is nothing to fix, say so.

## 10. Checklist

- [ ] if the beginner profile is enabled, there is a `## Мини-словарь` or the terms are explained in place
- [ ] terms are explained at first appearance, no "dangling" terms
- [ ] paragraphs are short, advanced details do not overload the main flow
- [ ] the address form is consistent: «вы» in a beginner article, «ты» elsewhere
- [ ] a beginner article is within the target: 3–4 thousand words, 8–12 substantive sections
- [ ] one H1, identical to `title`
- [ ] `title` ≤ 6 words, no stock phrases
- [ ] `description` is substantive, ≤ 160 characters, not a table of contents
- [ ] `tags` — 3–6 terms, the first one is the main topic
- [ ] intro is 2–4 sentences and does not start with "X is…"
- [ ] `## Содержание` covers every `##`, the anchors work
- [ ] no duplicate sections, code and examples preserved
- [ ] `## Ключевые тезисы для интервью` contains 5–7 complete thoughts
- [ ] `questions` — 5–8, conceptual, covering the whole article
- [ ] `answers` — exactly the same number, 1–2 sentences, none empty
- [ ] `## Заключение` — 3–7 sentences, no new information
- [ ] the body has no "Вопросы для самопроверки" / "Ответы" headings
- [ ] if `## Практика` exists, it is in the table of contents
- [ ] `level` / `requires` (if present) are correct
- [ ] relative links point to existing files

## 11. Constraints

- **One article per run.**
- **Never delete content** — only move, merge and augment it.
- **Beginner exception:** advanced details may be cut or removed if they are not
  needed for the main practice; the facts the article rests on and the runnable
  examples are preserved.
- **Never change the meaning** when rewriting the intro, conclusion and
  takeaways.
- **Never add information** that was not in the article, except the intro,
  conclusion, mini-glossary and term explanations derived from the existing text,
  and questions/answers.
- **Code, examples, tables and diagrams** are left alone; in the beginner profile
  a redundant example may be removed if it duplicates what was already shown, but
  runnable examples of the core mechanics are preserved.
- **In `focus` mode** leave `title`, `section`, `order`, `tags`, `description` and
  the article body unchanged.
- **Never change the article's language.**

## 12. Full pass example

Before: no table of contents, takeaways, questions or conclusion; the
`description` is garbage.

```markdown
---
title: "CSS Flexbox"
section: html-css
order: 3
---
# CSS Flexbox

CSS Flexbox — это модуль CSS для одномерной раскладки.

## Основные свойства
...
```

After:

```markdown
---
title: "Flexbox в глубину: оси, flex-basis, grow/shrink"
section: html-css
order: 3
description: "Как Flexbox распределяет пространство: оси, flex-basis, grow/shrink и выравнивание."
tags: ["flexbox", "flex-basis", "flex-grow", "alignment", "layout"]
questions:
  - "Как `flex-direction` определяет главную ось и что от этого зависит"
  - "Чем `justify-content` отличается от `align-items`"
  - "Как `flex-grow`, `flex-shrink` и `flex-basis` делят свободное пространство"
  - "Почему `margin` не схлопывается в flex-контексте"
  - "Что делает `min-width: auto` у flex-элементов"
answers:
  - "`flex-direction` задаёт главную ось; от неё зависит, что выравнивает `justify-content`, а что `align-items`."
  - "`justify-content` работает по главной оси, `align-items` — по поперечной."
  - "`flex-basis` задаёт базовый размер, `flex-grow` добавляет долю свободного места, `flex-shrink` сжимает при нехватке."
  - "Flex-контекст не создаёт схлопывания margin, поэтому отступы складываются, а не пересекаются."
  - "`min-width: auto` не даёт flex-элементу сжаться меньше содержимого, из-за чего возможен overflow."
---

# Flexbox в глубину: оси, flex-basis, grow/shrink

Flexbox решает задачу одномерной раскладки: элементы выстраиваются по оси и
делят доступное пространство по правилам, которые легко предсказать. Понимание
этих правил объясняет, почему вёрстка «плывёт» при изменении контента.

## Содержание

1. [Основные свойства](#основные-свойства)
2. [Ключевые тезисы для интервью](#ключевые-тезисы-для-интервью)
3. [Заключение](#заключение)
4. [Полезные ссылки](#полезные-ссылки)

---

## Основные свойства
...

## Ключевые тезисы для интервью

- Flexbox — одномерная раскладка: главная ось и поперечная.
- `flex-direction` определяет главную ось, а значит и смысл выравнивания.
- `justify-content` работает по главной оси, `align-items` — по поперечной.
- `flex-grow`, `flex-shrink`, `flex-basis` распределяют свободное пространство.
- `margin` в flex-контексте не схлопывается.
- `min-width: auto` у flex-элементов предотвращает сжатие ниже содержимого.

## Заключение

Flexbox закрывает одномерные задачи; для двумерных — Grid. Ключ к предсказуемой
вёрстке — понимание осей и того, как `flex-basis`, `flex-grow` и `flex-shrink`
делят пространство.

## Полезные ссылки

- [A Complete Guide to Flexbox](https://css-tricks.com/snippets/css/a-guide-to-flexbox/)
- [Flexbox](https://developer.mozilla.org/en-US/docs/Learn/CSS/CSS_layout/Flexbox)
```
