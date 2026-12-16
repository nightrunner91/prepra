# PostgreSQL

Раздел посвящён PostgreSQL — реляционной базе данных для production-приложений: от SQL и моделирования схемы до индексов, транзакций и работы с Node.js.

## Начни с базы

1. **[Основы PostgreSQL](./fundamentals.md)** — таблицы и связи, ключи и ограничения, базовые SQL-запросы, индексы и транзакции.
2. **[JOIN и подзапросы в PostgreSQL](./sql-joins-subqueries.md)** — `LEFT JOIN` и фильтр в `WHERE`, умножение строк, anti-join, `NOT IN` и `NULL`, `LATERAL`, объединения и рекурсивный CTE.
3. **[Типы данных PostgreSQL](./data-types.md)** — `text` и `varchar`, `numeric` для денег, `timestamptz` и зоны, `identity` и UUID, массивы, range и граница с JavaScript.
4. **[Проектирование схемы: связи и ключи](./schema-design.md)** — 1:1, 1:N и M:N, полиморфные связи, soft delete и `UNIQUE`, аудит-поля, FK-действия и осознанная денормализация.
5. **[Запись данных: INSERT, UPSERT и RETURNING](./writes-upsert.md)** — как получить созданную строку, не создать дубль при повторной отправке, обновить много строк сразу и загрузить данные пачками.

## Углубись в детали

### Запросы и индексы

- **[Агрегация и оконные функции](./aggregation-window-functions.md)** — `GROUP BY` и `HAVING`, `FILTER` и `DISTINCT` в агрегатах, `OVER` и frames, top-N на группу, `DISTINCT ON`.
- **[Индексы: B-tree и не только](./indexes.md)** — зачем нужен индекс, порядок колонок, `INCLUDE`, индексы для части таблицы и по выражению, GIN и BRIN, цена записи и `CONCURRENTLY`.
- **[EXPLAIN ANALYZE: чтение планов](./explain-analyze.md)** — `EXPLAIN` против `ANALYZE`, сканы и соединения, `loops`, оценка строк против факта, `BUFFERS` и доказательство ускорения.
- **[Пагинация: OFFSET, keyset и курсоры](./pagination.md)** — почему глубокая страница тормозит, tie-breaker и стабильный порядок, keyset по `(created_at, id)`, непрозрачный курсор, цена `count(*)`.
- **[Поиск по тексту: FTS и триграммы](./full-text-search.md)** — `tsvector` и `tsquery`, generated column и GIN, ранжирование и подсветка, триграммы для опечаток и граница с внешним поиском.
- **[Медленные запросы: диагностика](./query-performance.md)** — p95 и p99, `pg_stat_statements` и логи, условия, которые отключают индекс, `SELECT *` и N+1, кеш, materialized view и таймауты.

### Транзакции, конкурентность и доступ

- **[Транзакции и уровни изоляции](./transactions-isolation.md)** — ACID на практике, `BEGIN` и autocommit, aborted-транзакция и savepoints, аномалии, Read Committed и Repeatable Read, Serializable и повтор по `40001`, границы транзакции в приложении.
- **[MVCC, VACUUM и раздувание таблиц](./mvcc-vacuum.md)** — версии строк и снимок, мёртвые строки после `UPDATE` и `DELETE`, autovacuum и его пороги, долгие транзакции и слоты, `VACUUM FULL`, `pg_repack`, `fillfactor` и HOT, мониторинг раздувания и wraparound.
- **[Блокировки и дедлоки](./locks-deadlocks.md)** — какие блокировки база берёт сама, четыре режима строковых и восемь табличных, `NOWAIT` и `SKIP LOCKED`, `ALTER TABLE` и `lock_timeout`, дедлоки и `pg_blocking_pids`, advisory locks и очередь задач.
- **[Гонки данных и идемпотентность](./races-idempotency.md)** — потерянное обновление и read-modify-write, атомарный `UPDATE`, версия строки и `409`, `FOR UPDATE` для многшаговых решений, ключ идемпотентности и лайки без дублей.
- **[Роли, RLS и мультитенантность](./roles-rls.md)** — `GRANT` и наименьшие привилегии, отдельные роли для приложения и миграций, политики `USING` и `WITH CHECK`, контекст через `SET LOCAL`, изоляция тенантов и подводные камни Supabase.

### Приложение и данные

- **[ORM, query builder и чистый SQL](./orm-and-sql.md)** — что ORM генерирует и что скрывает, маппинг типов и `BigInt` в JSON, eager loading без N+1, лог и `EXPLAIN`, raw SQL с параметрами, транзакции через `tx`, singleton и edge runtime в Next.js.
- **[Миграции без простоя](./migrations.md)** — история и checksum, блокировки DDL, expand/contract, backfill пачками, `CONCURRENTLY` и запуск миграций отдельным шагом деплоя.
- **[Функции, триггеры и представления](./functions-triggers-views.md)** — SQL- и plpgsql-функции, `RETURNS TABLE`, `SECURITY DEFINER` и `search_path`, RPC в Supabase, триггеры `updated_at` и аудита, view и materialized view.
- **[JSONB: документы внутри таблицы](./jsonb.md)** — `json` против `jsonb`, `->` и `->>`, два вида `NULL`, containment и JSONPath, обновление вложенных ключей, GIN и индексы по выражению, гибридная схема и границы JSONB.
- **[Пул соединений и serverless](./connection-pooling.md)** — почему соединение дорого, пул в приложении и внешний пулер, режимы PgBouncer, шторм соединений в Vercel и Lambda, расчёт размера пула и диагностика «too many clients».

## Не будет лишним

- **[Бэкапы и восстановление PostgreSQL](./backups-recovery.md)** — RPO и RTO, `pg_dump` и логические копии, WAL и PITR, восстановление одной таблицы, хранение копий и учения.
- **[Реплики, партиции и масштабирование](./replication-scaling.md)** — primary и standby, синхронная и асинхронная репликация, лаг и read-your-writes, failover и split-brain, RANGE/LIST/HASH-партиции, pruning и границы партиционирования, почему шардирование идёт последним.
- **[Мониторинг и эксплуатация PostgreSQL](./monitoring-operations.md)** — метрики, которые смотрят первыми, карта `pg_stat_*`, cache hit ratio и временные файлы, логи и `auto_explain`, алерты и SLO, runbook инцидента и планирование ёмкости.
