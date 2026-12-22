# Шпаргалка: Node.js

## Рантайм и Event Loop

- **Рантайм:** V8 + libuv + `node:*`, `process`, `globalThis`; нет DOM, `window`
- **Потоки:** JS — один поток · пул libuv 4 (файлы, DNS, crypto, zlib) · CPU → worker
- **Event Loop:** timers → pending → poll → check → close · sync → `nextTick` → Promise → timers
- **Таймеры и лаг:** `setImmediate` раньше в I/O · `setTimeout(0)` ≥ 1 мс · `monitorEventLoopDelay`

## Модули, пакеты, API

- **CJS:** `require` синхронный, кэш-синглтон, перебор `.js`/`index.js`, цикл → частичный `exports`
- **ESM:** граф → связывание → исполнение, live bindings, `import.meta`, top-level await
- **Ловушки:** резолверы разные · dual package (2 копии) · `require(esm)` без TLA · цикл → TDZ
- **npm:** `^` — диапазон · lockfile + `integrity` · `npm ci` · peer deps · pnpm без phantom
- **Node API:** `Buffer.allocUnsafe`, `path.join`/`resolve`, `createReadStream`, `timingSafeEqual`

## Асинхронность и I/O

- **Промисы:** `all` (fail-fast, без отмены остальных) / `allSettled` · лимит параллелизма
- **Ошибки:** `uncaughtException` → лог + shutdown · `AbortSignal`, `TimeoutError` vs `AbortError`
- **EventEmitter:** `emit` синхронный · `error` без слушателя → падение · `captureRejections`
- **Стримы:** `highWaterMark`, `write` → `false` → `drain`, `pipeline`, async iteration, Web Streams
- **Воркеры:** `worker_threads` (изолят, transfer list, `Atomics`) · `cluster` + sticky

## HTTP и API

- **HTTP-клиент:** `res.ok` для 4xx/5xx · `err.cause` · keep-alive пул · ретрай идемпотентного
- **HTTP-сервер:** лимит по байтам · `headersSent` → `destroy` · таймауты keep-alive · reverse proxy
- **Express:** middleware по порядку · `next(err)` → error-handler (4) · Router, `mergeParams`
- **Fastify:** схема на маршрут · хуки `onRequest`/`preValidation`/`preHandler` · `fastify-plugin`
- **Nest:** модули + DI · guard → pipe → handler → interceptor → filter · request scope дорогой
- **Конфиг:** zod на старте · `safeParse` → 422 · `z.coerce.boolean` ловушка · секреты в vault

## Auth, realtime, наблюдаемость

- **Auth:** сессия (Redis, `HttpOnly`) vs JWT · access + refresh (ротация) · `401` vs `403`
- **Пароли и CSRF:** argon2/bcrypt · `SameSite=Lax` + `Origin` + токен · IDOR: `ownerId`
- **WebSocket:** `Upgrade`/101, нет CORS → `Origin`, auth на рукопожатии · heartbeat · backpressure
- **SSE:** `text/event-stream`, сервер → клиент, авто-реконнект · `Last-Event-ID` + дедупликация
- **Realtime масштаб:** Redis pub/sub между инстансами · sticky для Socket.IO (long-polling)
- **Наблюдаемость:** pino + redaction · `AsyncLocalStorage` request-id · liveness vs readiness
- **Метрики:** RED vs USE · метки — шаблон маршрута · алерты на SLO, не CPU

## Данные и фон

- **pg:** пул × реплики ≤ `max_connections` · транзакция — один `client` · `release()` в `finally`
- **Данные:** параметры `$1`, идентификаторы — allowlist · `pool.on('error')` · N+1 · advisory lock
- **Redis:** TTL + `maxmemory-policy` · cache-aside после `commit` · thundering herd · Lua
- **BullMQ:** at-least-once · `jobId` — дедупликация постановки · идемпотентность · `lockDuration`
- **Клиенты Redis:** путь запроса — fail fast · воркер — очередь и ретраи · сессии при рестарте

## Прод и архитектура

- **Тесты:** пирамида · `createApp` + supertest · testcontainers · mutation testing · флейки (DI)
- **Безопасность:** helmet/CORS · `origin: true` + credentials · SSRF allowlist · `realpath`
- **Инъекции:** параметры, allowlist имён, `spawn` без shell · prototype pollution → `Map`
- **Надёжность:** операционная vs программерская · дедлайн, ретрай + jitter, breaker, bulkhead
- **Shutdown:** draining → пауза → `server.close()` → воркеры → пулы → выход · дедлайн
- **Docker:** multi-stage, `npm ci --omit=dev`, non-root, `--init`, heap 70–80%, liveness/readiness
- **Производительность:** перцентили · CPU-профиль / heap snapshot · lag · открытая модель
- **Архитектура:** controller → service → repository · DI composition root · монолит → сервисы
