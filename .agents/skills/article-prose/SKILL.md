---
name: article-prose
description: Rewrites the prose of a docs/ article so it reads like a story rather than a reference. Adds scenarios and mini-stories, explains "why" before code, breaks up code blocks with theory, shows what interviewers actually ask, and removes dry definitions. For beginners — a mini-glossary, term explanations and one analogy per section. Preserves facts, code and the structural canon. Works on one article at a time.
---

# Protocol: Article Prose

## 1. Purpose

A dry article is a list of definitions where code appears without explanation
and the reader cannot see why it matters. This protocol turns such an article
into a story that leads from a problem to a solution. Style references:
`js-functional.md`, `js-event-loop.md`, `js-memory.md`, `js-collections-iterators.md`,
`js-modules.md`, `js-this.md`.

The skill changes **prose**: the intro, transitions between sections, code
explanations, scenarios, pitfalls. It does not touch the takeaways, questions or
answers — those are `article-editor`'s job in `focus` mode.

If the article targets a newcomer, also apply the `article-editor` §6.1 profile
and the techniques from §3.9: a mini-glossary, term explanations and one analogy
per section.

## 2. What must not be touched

- **Facts.** If a statement is unverified, do not rewrite it "more beautifully":
  check it against the specification or documentation first, and if you are not
  sure, flag it in the report.
- **Code.** Examples are preserved. You may add a comment, fix a typo in the code
  or add a short example if it is needed for a scenario. Do not change the logic.
- **Frontmatter.** Do not touch `title`, `section`, `order`, `tags`. Rewrite
  `description` only if it is truncated or contains markdown (≤ 160 characters, no
  markup). Do not touch `questions` and `answers`: that is `article-editor`'s
  territory; in the beginner profile it simplifies them too.
- **Structural canon.** One H1 with the same text as `title`; the
  `## Содержание` (Table of contents) with anchors for every `##`;
  `## Ключевые тезисы для интервью` (Key interview takeaways, 5–7 items);
  `## Заключение` (Conclusion); `## Полезные ссылки` (Useful links) if there
  were any. Update the table-of-contents anchors after renaming headings.
- **Meaning.** Do not add facts that were not in the article, except
  scenario-examples that illustrate what is already described, the mini-glossary
  and term explanations. Do not change the article's language.

## 3. Techniques

Use a technique where it helps. There is no need to squeeze all of them into
every article.

### 3.1. An intro built on a situation

Start with a symptom or scene the reader will recognise: the page is slow, the
button does not respond, `undefined` appears instead of data, the code passes
tests and fails in production. The intro is 2–4 sentences. Do not start with "X
is…" and do not put a definition on the first line.

Bad: «`this` — это контекст выполнения функции.» ("`this` is the function's
execution context.")

Good: «Вы передали метод в `setTimeout`, и через секунду в консоли появилось
`Hello, ` вместо имени. Код выглядит правильно, но `this` определяется не тем,
где написана функция, а тем, как её вызвали.» ("You passed a method to
`setTimeout`, and a second later the console printed `Hello, ` instead of the
name. The code looks right, but `this` is determined not by where the function is
written but by how it is called.")

### 3.2. "Why" before "how"

Before every code block, say in one or two sentences which problem it solves.
After the code, say what follows from it. The reader must understand why they are
looking at the example, not just copy it.

### 3.3. Mini-story or analogy

For an abstract topic, an everyday analogy or a short story works well: a library
and a shelf number for Big O, a checkout queue for the Event Loop, a notebook for
closures. The analogy must work across the whole section and must not replace the
precise explanation. One per section, no more.

### 3.4. Theory between code

Do not put two large code blocks in a row. Between them, add a paragraph
explaining what changed and why it matters. If a block is long, split it into
steps with an explanation for each. Code comments are short and only where the
behaviour is not obvious.

### 3.5. A scenario instead of a definition

A definition can stay, but immediately show a situation where it matters: a form
that will not submit, a list that lags with a thousand items, an app that leaks
memory. The scenario must be plausible and verifiable: the reader can reproduce
it themselves.

### 3.6. What interviewers ask

Where the topic often comes up in interviews, add a short section or subsection
«Что спросят» ("What they will ask") / «Ловушки на собеседовании» ("Interview
traps"). In it:
- a typical question in the interviewer's wording;
- the wrong answer most candidates give;
- the correct answer with an explanation of the mechanism.

No more than two or three such breakdowns per article. They do not replace the
main text.

### 3.7. A transition instead of a list

Keep lists for things that really are enumerations: methods, pitfalls, options.
If a list retells a section, turn it into a paragraph with transitions: "first",
"therefore", "and here", "but". Tables are only for comparisons.

### 3.8. A lively tone

- Choose one address form: «вы» (formal "you") for beginner articles, «ты»
  (informal "you") for the rest. Do not mix «ты» and «вы» in one article.
- Alternate short and long sentences, but avoid bureaucratese.
- No stock phrases: «стоит отметить», «важно понимать», «в данной статье», «таким
  образом», «является» ("it is worth noting", "it is important to understand",
  "in this article", "thus", "constitutes").
- No pathos or promises: "will change forever", "magic". There is no magic, there
  is a rule you can verify.

### 3.9. Beginner-friendly delivery

If the article is read by someone with no experience in the topic (for example,
the `postgres` section), use the `article-editor` §6.1 profile. In prose this
means:

- after the table of contents, a short `## Мини-словарь` (Mini-glossary) with 7–9
  terms that actually appear later; each is one sentence in plain words;
- a term is explained at its first appearance instead of being left "dangling":
  «транзакция — набор команд, которые выполняются целиком или не выполняются
  вообще» ("a transaction is a set of commands that either run as a whole or do
  not run at all");
- one everyday analogy per substantive section: a receipt after a purchase, two
  people booking the last seat, an Excel sheet; after the analogy, the precise
  rule;
- paragraphs of 2–4 sentences, one idea; if a paragraph has three new terms,
  split it;
- advanced details (`NOT DEFERRABLE`, error codes, rare functions) stay out of the
  main flow: one sentence, a footnote or a short subsection at the end;
- target: 3–4 thousand words and 8–12 substantive sections.

Reference: `docs/postgres/writes-upsert.md`.

## 4. Workflow

1. **Read the article in full.** Mark the dry spots: bare definitions, code
   without explanation, lists that retell, an intro that is a definition.
2. **Verify the facts.** If a statement is debatable or imprecise, find a source
   (specification, MDN, documentation). Fix it or flag it in the report. Do not
   make an incorrect statement sound better.
3. **Draft an edit plan** by section: what to add (a scenario, "why", a story,
   interview material), what to cut, what to move.
4. **Rewrite the intro** per 3.1.
5. **Go through the sections**: before every code block — "why", after it — the
   takeaway, between blocks — theory. Turn retelling lists into paragraphs. If the
   article is for newcomers, add the mini-glossary and explain terms per §3.9.
6. **Add interview breakdowns** per 3.6 if the topic is asked about.
7. **Check the canon**: H1, table of contents with working anchors, 5–7
   takeaways, conclusion, links.
8. **Check that nothing is broken**: code preserved, frontmatter untouched (except
   `description` if it was truncated), relative links point to existing files.

Work on one article per run. Do not use a browser or start servers unless the user
asked for a visual check.

## 5. Checklist

- [ ] the intro starts with a situation or symptom, not a definition
- [ ] every major code block has a "why" before it
- [ ] large code blocks are separated by an explanation, not stacked back to back
- [ ] there is at least one plausible scenario where the topic is abstract
- [ ] the analogy (if any) does not replace the precise explanation and is not repeated
- [ ] if the article is beginner-level, there is a mini-glossary and terms are explained at first appearance
- [ ] advanced details do not overload the main flow
- [ ] the address form is consistent: «вы» in a beginner article, «ты» elsewhere
- [ ] where the topic is asked in interviews, there is a «Ловушки» or «Что спросят» breakdown
- [ ] retelling lists are replaced by paragraphs, tables only for comparisons
- [ ] no stock phrases or pathos
- [ ] facts are not changed without verification; debatable points are flagged in the report
- [ ] code is preserved, the logic of the examples is unchanged
- [ ] H1 matches `title`, the table of contents works, takeaways 5–7, the conclusion is in place
- [ ] `title`, `section`, `order`, `tags`, `questions`, `answers` untouched

## 6. Report

After editing, briefly state:
- what was added (scenarios, "why", interview material, analogies);
- what was rewritten (intro, conclusion, lists turned into paragraphs);
- which facts were verified and what was fixed;
- what remains debatable and needs the author's decision.

If the article's prose is already good, say so: there is no need to rewrite for
the sake of rewriting.
