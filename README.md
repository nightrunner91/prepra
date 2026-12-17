# <p align="center">Prepra</p>

<p align="center">
  <strong>Трек от фронтенда к продуктовому инженеру: теория, практика и интервью.</strong>
</p>

<p align="center">
  <img src="site/public/og-cover.jpg" alt="Prepra — открытая платформа для роста от фронтенда к продуктовому инженеру">
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Version-1.5.0-blue?style=for-the-badge" alt="Version">
  <img src="https://img.shields.io/badge/License-AGPL--3.0-green?style=for-the-badge" alt="License">
  <img src="https://img.shields.io/badge/Astro-5.18-BC52EE?style=for-the-badge&logo=astro&logoColor=white" alt="Astro">
  <img src="https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black" alt="React">
  <img src="https://img.shields.io/badge/Tailwind-3.4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white" alt="Tailwind CSS">
</p>

## Содержание

- [Обзор проекта](#обзор-проекта)
- [Возможности](#возможности)
- [Технологический стек](#технологический-стек)
- [Структура проекта](#структура-проекта)
- [Начало работы](#начало-работы)
- [Команды](#команды)
- [Конфигурация](#конфигурация)
- [Разработка](#разработка)
- [Развёртывание](#развёртывание)
- [Лицензия](#лицензия)

## Обзор проекта

Prepra — открытая образовательная платформа для фронтенд-разработчиков: статьи по JavaScript, React, Next.js, Vue, Nuxt, Node.js, PostgreSQL, тестированию, безопасности, производительности, AI и продуктовой инженерии, банк задач и режим интервью.

Сайт не требует регистрации: контент, практика и интервью доступны гостю, прогресс хранится в браузере. Аккаунт нужен только для синхронизации прогресса между устройствами. Опубликованная версия — [prepra.up.railway.app](https://prepra.up.railway.app).

## Возможности

- **Теория (`/theory`)** — размеченные по разделам статьи в Markdown, вопросы для самопроверки, прогресс чтения, поиск и шпаргалки.
- **Практика (`/practice`)** — задачи по базовому JavaScript: выбор ответа с разбором, code-задачи с тестами в Web Worker, фильтры, режим тренировки и ссылки на задачи.
- **Интервью (`/interview`)** — 10 готовых сетов и свой набор разделов, стека и длины; ответы оцениваются вручную, результат разбит по темам.
- **Прогресс** — хранится в `localStorage`; с аккаунтом синхронизируется через API и PostgreSQL.
- **Аккаунт** — email и пароль или Google OAuth, сессии Better Auth.
- **Офлайн** — авторизованный пользователь может сохранить теорию для чтения без сети.

## Технологический стек

| Категория | Технология |
|---|---|
| Фреймворк | Astro 5 (`static` + standalone Node для API) |
| Компоненты | React 19 |
| Язык | TypeScript |
| Стили | Tailwind CSS 3 |
| Контент | Markdown / MDX, Astro Content Collections |
| База данных | PostgreSQL + Drizzle ORM |
| Авторизация | Better Auth |
| Поиск | MiniSearch |
| Иконки | Phosphor Icons |
| CI/CD | GitHub Actions, Lighthouse CI |
| Хостинг | Railway |

## Структура проекта

```text
prepra/
├── .agents/skills/       # Скиллы для работы со статьями
├── .github/workflows/    # CI и Lighthouse
├── docs/                 # Статьи по разделам: <section>/<article>.md
├── site/                 # Astro-приложение
│   ├── src/
│   │   ├── components/   # Astro- и React-компоненты
│   │   ├── content/      # Схемы content collections
│   │   ├── layouts/      # Макеты
│   │   ├── lib/          # Auth, БД, практика, интервью, поиск, офлайн
│   │   ├── pages/        # Роуты и API
│   │   └── styles/       # Стили и CSS-токены
│   ├── drizzle/          # SQL-миграции
│   ├── scripts/          # Миграции, проверка стилей, офлайн-манифест
│   └── .agents/skills/   # Скиллы для интерфейса
├── Dockerfile
└── README.md
```

## Начало работы

Требования: Node.js 24, npm, PostgreSQL (нужен только для входа и аккаунта).

```bash
git clone https://github.com/nightrunner91/prepra.git
cd prepra/site
npm install
cp .env.example .env
npm run db:migrate
npm run dev
```

Заполни в `site/.env` `DATABASE_URL` и `BETTER_AUTH_SECRET` (`openssl rand -hex 32`). Для dev-сервера `BETTER_AUTH_URL=http://localhost:8305`. Переменные Google-входа необязательны.

Dev-сервер запускается на [http://localhost:8305](http://localhost:8305). Контентные страницы собираются без переменных окружения.

## Команды

Выполняются из `site/`.

| Команда | Описание |
|---|---|
| `npm run dev` | Dev-сервер на порту `8305` |
| `npm run build` | Сборка в `site/dist` и офлайн-манифест |
| `npm run preview` | Предпросмотр продакшен-сборки |
| `npm run preview:offline` | Сборка и предпросмотр для проверки офлайна |
| `npm run check:styles` | Проверка запрещённых размеров шрифта и цветов |
| `npm test` | Тесты Vitest |
| `npm run icons` | Пересборка favicon, PNG-иконок и `manifest.json` |
| `npm run db:generate` | Генерация SQL-миграции Drizzle |
| `npm run db:migrate` | Применение миграций к `DATABASE_URL` |

## Конфигурация

Переменные окружения лежат в [`site/.env.example`](site/.env.example):

- `DATABASE_URL` — PostgreSQL для аккаунтов, сессий и прогресса.
- `BETTER_AUTH_SECRET` — секрет Better Auth (минимум 32 случайных байта).
- `BETTER_AUTH_URL` — публичный адрес сайта для Better Auth.
- `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` — необязательный Google OAuth.

Для деплоя также используется порт `8080` и `HOST=0.0.0.0` из Docker-образа.

## Разработка

Интерфейс живёт в `site/src/`, статьи — в `docs/<section>/<file>.md`. Скиллы для контента и интерфейса лежат в `.agents/skills/` и `site/.agents/skills/`.

Перед pull request достаточно `npm run check:styles`, `npm test` и `npm run build` из `site/`.

## Развёртывание

Сайт деплоится на Railway из `main`. Корневой `Dockerfile` собирает приложение на Node 24 и запускает standalone-сервер Astro (`dist/server/entry.mjs`) на порту `8080`. Миграции применяются командой `npm run db:migrate`, healthcheck — `/api/health`.

CI в GitHub Actions запускает проверку стилей, тесты, миграции в PostgreSQL и сборку. Lighthouse CI проверяет главную, список раздела и статью на порогах 0.9.

## Лицензия

Проект распространяется под [GNU Affero General Public License v3.0](LICENSE) (AGPL-3.0).

---

<p align="center">
  Сделано с ❤ <a href="https://t.me/nightrunner91">nightrunner91</a>
</p>
