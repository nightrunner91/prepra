# Nuxt

Раздел посвящён Nuxt 3 — full-stack-фреймворку поверх Vue: файловой маршрутизации, SSR/SSG, data fetching, SEO, Nitro и расширению приложений через модули и слои.

## Начни с базы

1. **[Основы Nuxt 3](./nuxt-fundamentals.md)** — создание проекта, структура папок, конфигурация `nuxt.config.ts`, dev/prod, отличия от Vue SPA.
2. **[Файловая маршрутизация](./nuxt-file-based-routing.md)** — `pages/`, динамические и вложенные роуты, `routeParam`, 404, `useRoute`/`useRouter`.
3. **[Режимы рендеринга](./nuxt-rendering-modes.md)** — SSR, SSG, CSR, ISR (`routeRules`, `prerender`, `ssr`), гидратация Vue-приложения.
4. **[Data fetching](./nuxt-data-fetching.md)** — `useFetch`, `useAsyncData`, `$fetch`, обработка ошибок, отмена запросов, SSR-safe fetching.
5. **[Состояние и SEO](./nuxt-state-and-seo.md)** — `useState`, Pinia в Nuxt, `useHead`, `useSeoMeta`, meta-теги и Open Graph.

## Углубись в детали

- **[Composables и auto-imports](./nuxt-composables-and-auto-imports.md)** — встроенные composables (`useFetch`, `useAsyncData`, `useState`, `useHead`), создание своих, отличие от Vue composables.
- **[Серверная часть Nitro](./nuxt-nitro-server.md)** — `server/api/`, `server/routes/`, `server/middleware/`, обработчики, пресеты деплоя, кэширование.
- **[Жизненный цикл приложения](./nuxt-app-lifecycle.md)** — плагины, middleware, hooks (`app:created`, `page:start`, `page:finish`), порядок выполнения.
- **[Обработка ошибок](./nuxt-error-handling.md)** — `error.vue`, `throwError`, `showError`, `vue:error` hook, логирование.
- **[Модули и экосистема](./nuxt-modules-ecosystem.md)** — официальные модули (`@nuxt/image`, `@nuxt/content`, `@nuxtjs/tailwindcss`), поиск и выбор сторонних, создание собственных через `defineNuxtModule`.

## Не будет лишним

- **[Nuxt Layers](./nuxt-layers.md)** — переиспользование конфигурации, компонентов, composables и middleware между проектами.
- **[PWA в Nuxt](../html-css/pwa.md)** — модуль `@vite-pwa/nuxt`, `$pwa`, манифест через `VitePwaManifest`, офлайн и обновления; платформенная часть в разделе «Браузер и UI».
