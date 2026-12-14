---
name: humanizer-ru
description: Cleans Russian docs/ article prose of AI-slop phrasing so it reads like one person explaining a topic to another. Removes fake contrasts, staged openers, dramatic closers, forced triads, dash chains and inflated vocabulary. Works on one article at a time.
---

# Protocol: Humanizer RU

## 1. Purpose

Russian technical articles in `docs/` should sound like an engineer explaining a
topic to another engineer at a table. This skill removes the phrasing that makes
text sound generated: fake contrasts, staged intros, rhetorical questions,
aphorisms, inflated significance, pattern repetition and decorative formatting.

It changes prose only. Facts, numbers, API names, code, commands, paths,
frontmatter, headings, anchors, tables and link targets stay as they are.

## 2. What to remove

### Fake contrasts

The strongest tell. Act on the first occurrence.

- «это не X, а Y», «не просто X, а Y», «не в X, а в Y», «дело не в X, а в Y»;
- «причина не в формальности», «ждать `load` стоит не из вежливости»;
- trailing negatives like «..., а не X» when the tail adds no fact;
- split contrasts across sentences: «Это не значит X. Это значит Y.»

Bad:
> Ждать `load` стоит не из вежливости: регистрация запускает скачивание и разбор воркера.

Good:
> Регистрировать воркер лучше после события `load`: скачивание и разбор `sw.js` делят канал с загрузкой самой страницы.

Bad:
> Причина не в формальности: воркер перехватывает все запросы вкладки.

Good:
> Воркер перехватывает все запросы вкладки, поэтому подмена скрипта по пути означала бы подмену всего приложения.

Bad:
> Мутации в офлайне — задача не фреймворка, а слоя поверх хранилища.

Good:
> Офлайн-мутации решает слой поверх хранилища: действие кладётся в очередь в IndexedDB и отправляется при `online`.

### Staged openers and meta narration

Remove phrases that announce the point or describe the document instead of stating the subject:

- «стоит отметить», «важно понимать», «стоит знать», «здесь важно», «ещё две опции стоит знать»;
- «на практике», «по сути», «фактически», «в итоге», «таким образом», «именно поэтому»;
- «ниже —», «дальше по инструментам», «в этой статье», «приёмы, о которых пойдёт речь»;
- «отдельная деталь, которая», «важна деталь:», «практическое правило простое:».

Bad:
> Ещё две опции стоит знать, если в проекте включены эксперименты Nuxt.

Good:
> Если в проекте включены эксперименты Nuxt, есть ещё две опции.

### One-line closers and aphorisms

Cut sentences that only add drama or restate the paragraph:

- «... — это и есть точка, где решается судьба каждого запроса»;
- «Минусы начинаются там, где абстракция не совпадает с задачей»;
- «Проверить обещания про push и офлайн стоит до релиза — ..., а не вера в статью из интернета»;
- «Работает как ...» when it is just a decorative metaphor with no mechanism behind it.

Replace with the concrete fact, or cut the sentence.

### Rhetorical questions as transitions

«Зачем это нужно?», «Почему?», «А что дальше?» in the middle of prose. Use a
statement or a heading.

### Forced triads and rhythm by rule

Three parallel examples or a three-item list added just to sound complete. Keep
three items only when all three are real and carry different facts. Vary
sentence length instead of making every paragraph the same shape.

### Dash chains

A single Russian тире is normal grammar. Two or more dashes in one sentence, or
a dash in every paragraph, is a tell. Use a colon, comma, period or parentheses
instead. Do not remove dashes inside code blocks, inline code, commands, paths
and URLs.

### Inflated vocabulary

Replace with a plain verb or noun:

- «ключевой», «критически важный», «мощный», «элегантный», «бесшовный», «комплексный», «оптимальный», «идеально подходит», «позволяет вам»;
- «надёжный», «гибкий», «эффективный», «наглядный», «богатый», «уникальный», «поистине»;
- «играет роль», «является», «представляет собой», «демонстрирует», «подчёркивает», «обеспечивает», «позволяет».

Bad:
> API заморожен, новые возможности не появляются — только исправления. Активно развивается форк Serwist.

Good:
> API заморожен, новые возможности не появляются, выходят только исправления. Форк Serwist развивается активнее.

### Fake authority and hedging

«как известно», «многие считают», «очевидно», «разумеется», «как правило», «в
большинстве случаев», «на самом деле», «фактически», «по сути». If a claim is
true, state it; if not, cut it.

### Bold labels on every list item

When every bullet starts with a bold label and a colon, remove the bold or turn
the list into prose. Keep bold for glossary terms, UI control names and headings,
where it carries navigation value. Do not use «**Важно:**» inside prose.

### Preachy afterthoughts

Accusatory or moralising tails like «Ответ „кэш“ выдаёт заученную формулировку
без понимания модели». State what the answer misses instead.

## 3. How to rewrite

1. Read the whole article first.
2. Mark every sentence matching §2. Fix the paragraph around the worst ones;
   do not patch single words if the sentence still sounds like a press release.
3. Draft with concrete subjects and active verbs. Explain cause, then effect.
4. Keep every supported claim. If a sentence needs a detail you do not have,
   either verify it against docs/spec or write a simpler sentence.
5. Vary sentence length. Do not compress everything into bullet fragments.
6. Read the draft aloud. If it sounds like a motivational quote or a product
   page, rewrite it.
7. Grep the result for surviving patterns before finishing.

## 4. Grep check

```bash
grep -nE "не [а-яA-Za-z`]+[,—-] а |а не |не просто|стоит не|причина не|по сути|фактически|на практике|в итоге|таким образом|именно поэтому|стоит знать|важно понимать|стоит отметить|ключев|критически важн|мощн|элегант|бесшовн|комплексн|оптимальн|идеально подход|позволяет вам" docs/html-css/pwa.md
```

Also check visually for: rhetorical question openers, one-line closers, dash
chains, bold labels starting every bullet, three-item lists that carry only two
distinct facts.

## 5. Checklist

- [ ] no fake contrasts «не X, а Y» / «не в X, а в Y» / «стоит не из ...»
- [ ] no staged openers («стоит знать», «важно понимать», «ниже —», «на практике», «по сути»)
- [ ] no one-line closers or aphorisms
- [ ] no rhetorical question transitions
- [ ] no forced triads without three distinct facts
- [ ] no dash chains
- [ ] no inflated vocabulary from §2
- [ ] no bold label starting every list item
- [ ] no preachy afterthoughts
- [ ] facts, numbers, API names, code and commands unchanged
- [ ] frontmatter, headings, anchors, tables and links unchanged
- [ ] prose reads like one person explaining the topic to another

## 6. Report

State how many sections were reviewed, what patterns were removed, and any
sentences that stayed because a fact could not be verified.
