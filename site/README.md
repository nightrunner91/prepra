# Prepra Site

This directory contains the Astro application that powers the Prepra learning platform.

For full project documentation, setup instructions, and contribution guidelines, see the [README](../README.md).

## Motion

Правила анимации и перехода между страницами — в [MOTION.md](./MOTION.md).

## Offline

Теорию можно сохранять для чтения без сети. Доступен только авторизованным
пользователям: гость видит в поповере ссылку на регистрацию вместо кнопки
скачивания.

Как это устроено:

- `src/pages/offline-manifest.json.ts` перечисляет разделы и статьи из коллекций;
- `scripts/build-offline-manifest.mjs` после `astro build` считает хэши HTML,
  собирает используемые `_astro`-ассеты и размеры, дописывает `buildId`;
- `public/sw.js` отдаёт сохранённые страницы только при активном маркере
  доступа в IndexedDB (`prepra-offline`);
- `src/lib/offline/download.ts` скачивает раздел в Cache Storage: страницы,
  core-страницы, ассеты и поисковые индексы;
- кнопка скачивания живёт в шапке раздела теории иконкой в правом верхнем углу,
  панель управления — в профиле (`/account`).

Кэш наполняется только явной загрузкой: service worker ничего не кэширует сам.
`npm run dev` офлайн не поддерживает: dev-сервер отдаёт модули Vite с HMR и
query-хэшами, их нельзя стабильно скачать в Cache Storage. Локальная проверка —
`npm run preview:offline` (сборка и `astro preview` на localhost).

## Skills

The project, its articles and this interface are written and corrected with a
set of skill protocols. A skill is a step-by-step procedure for the AI agent: it
fixes how an article is structured, what tone it uses, how many takeaways and
questions it carries, how a cheat sheet is built and in which order a section's
articles go. The same protocol applies to new material and to edits, which keeps
all articles in one standard.

Content skills live in [`.agents/skills`](../.agents/skills); site skills live in
[`.agents/skills`](./.agents/skills). They are picked up by OpenCode and invoked
by name.

| Skill | Location | What it does |
|---|---|---|
| `article-editor` | root | Brings one article to the PrePra standard in a single pass: normalizes frontmatter, intro, table of contents, sections, conclusion and links; trims takeaways to 5–7 and questions to 5–8; keeps answers in sync. Its beginner profile adds a mini-glossary, explains terms at first use and allows one analogy per section. |
| `article-prose` | root | Rewrites prose so an article reads like a story: a situation-driven intro, "why" before code, theory between code blocks, scenarios and "what interviewers ask" breakdowns. Preserves facts, code and the structural canon. |
| `generate-answers` | root | Fills the `answers` frontmatter field for a whole section or a single article: one answer per question, 1–2 sentences, drawn only from the article. |
| `generate-cheatsheet` | root | Builds `docs/<section>/CHEATSHEET.md`, a one-page A4 cheat sheet of terms and anchors only, with no sentences and a hard 3800-character limit. |
| `arrange` | root | Checks and proposes a logical article order for a section, simple to advanced, and syncs the `order` field with the section README; makes no edits without confirmation. |
| `design-taste-frontend` | root | Anti-slop protocol for landing pages, portfolios and redesigns: reads the brief first, infers a design direction and runs a pre-flight check so the UI does not look templated. |
| `find-animation-opportunities` | site | Finds places in the interface where motion genuinely helps and rejects those where it does not. Read-only: proposes exact values, does not implement them. |

The usual article loop is `article-editor` (`structure`) → `article-prose` →
`generate-answers` → `arrange` → `article-editor` (`check`) before shipping. A
section cheat sheet is refreshed with `generate-cheatsheet` once its articles
have passed review.

## Quick commands

```bash
cd site
npm install
npm run dev
npm run check:styles   # запрет произвольных размеров шрифта и цветов
npm run test           # unit/regression-тесты (vitest + jsdom)
npm run icons          # пересобрать favicon, PNG-иконки и manifest.json
```

## Deploy

The site is deployed to Railway from `main`. The root `Dockerfile` builds the
static bundle with Node 24 and serves it with nginx; a push to `main` triggers a
new deployment automatically.
