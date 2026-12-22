# Шпаргалка: Next.js

## Основы и рендеринг

- **Next.js:** файловый роутинг, гибридный рендеринг, `next/image`, `next/font`, Route Handlers
- **Рендеринг:** CSR / SSR / SSG / ISR · `dynamic`, `revalidate`, `cacheComponents`
- **ISR:** stale-while-revalidate: TTL → старый HTML + фоновая регенерация
- **RSC:** сервер, доступ к БД, без хуков и событий, вне клиентского бандла
- **Streaming / PPR:** Suspense-чанки · статическая оболочка + динамика (`cacheComponents`)
- **Static Export:** `output: 'export'` → `out/`, без SSR, ISR, Server Actions, Proxy, Image

## Роутинг

- **Сегменты:** `page.tsx` / `route.ts`; `[slug]` / `[...slug]` / `[[...slug]]`; static > dynamic
- **Route Groups:** `(group)` вне URL, свой layout, дубль пути → ошибка сборки
- **Parallel/Intercept:** `@slot` + `default.tsx` · `(.)` client → модалка / прямой заход → страница
- **layout / template:** состояние / новый key; `error.tsx` не для своего layout; `global-error.tsx`
- **Proxy:** `proxy.ts` (бывший middleware), Node.js, redirect / rewrite / matcher, не авторизация

## Сервер и клиент

- **Граница `'use client'`:** импорты файла → клиентский бандл; защита `server-only`
- **Композиция:** server → client OK; client ↛ server; JSX в `children`; интерактив в листьях
- **Пропсы:** сериализуемые; без функций, классов, local Symbol; callback → Server Action
- **RSC Payload:** Flight, `$` / `$L` / `I`, готовое дерево + client-ссылки → HTML (`self.__next_f`)
- **Гидратация:** только Client-границы, Suspense-чанки, переход → `RSC: 1`, `text/x-component`

## Данные и мутации

- **Server fetch:** async Server Component, прямой доступ к БД, без `'use client'`
- **Параллельно:** `Promise.all` для независимых, `await` для зависимых, `map` → параллельно
- **Server Actions:** `'use server'`, скрытый POST, action ID, свой UI, endpoint, auth + валидация
- **Route Handlers:** `route.ts`, `NextResponse.json`, `params` Promise; webhook, BFF, внешний API
- **Формы:** `useActionState` (state, action, isPending); `useOptimistic` до ответа и ревалидации
- **После мутации:** `updateTag`, `revalidatePath`, `revalidateTag`; свежий payload в ответе

## Кэш и Server API

- **4 уровня:** Router Cache → Full Route Cache → Request Memoization / Data Cache
- **Memoization / Data Cache:** дедуп (рендер) / диск, `cache`, `tags`; 15+ без кэша; без приватных
- **Full Route Cache:** HTML + RSC payload; сброс: deploy, dynamic API, `no-store`, `force-dynamic`
- **Router Cache:** браузер, layout/скелетоны, 15+ без кэша; `router.refresh()` ≠ серверный кэш
- **Ревалидация:** `revalidate` SWR · `revalidatePath` / `revalidateTag` (`'max'` / `{ expire: 0 }`)
- **next/headers:** `headers()`, `cookies()`, `draftMode()` → динамика; set — Actions/Handlers
- **next/navigation:** `redirect` / `notFound` вне `try/catch`; `useSearchParams` → Suspense

## Оптимизация

- **Link prefetch:** viewport (prod); static целиком, dynamic до `loading.tsx`; `prefetch={false}`
- **next/image:** `src`, `alt`, `width`/`height` (без `fill`), WebP/AVIF; `priority` → `preload`
- **font/script:** self-host + fallback CLS / `beforeInteractive`, `afterInteractive`, `lazyOnload`
- **dynamic():** чанк, `ssr: false` только client для `window` / `localStorage`; анализатор бандла
- **Metadata / SEO:** `metadata`, `generateMetadata` (server-only), merge, `sitemap.ts`, `robots.ts`

## Runtime и архитектура

- **Edge Runtime:** V8 Isolate, Web API, без `fs`, `child_process`, `require`, ISR; cold start
- **Next 16:** `runtime = 'edge'` deprecated; Cache Components — Node.js; Proxy Node без `runtime`
- **Лимиты Edge:** Vercel 1–4 MB gzip, ответ 25 с; Cloudflare CPU, 128 MB isolate, 64 MiB script
- **Монолит:** Server Components / Actions → ORM, без API; auth + валидация везде, не только Proxy
- **PrismaClient:** `globalThis` в dev (HMR); serverless — pooler (PgBouncer) + `connection_limit`
- **ORM / API:** Prisma vs Drizzle / Kysely (ближе к SQL); отдельный API — mobile, public, сервисы
