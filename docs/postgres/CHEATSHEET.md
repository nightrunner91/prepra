# Шпаргалка: PostgreSQL

## Основы SQL и типы

- **Реляционная модель:** таблицы, PK / FK / UNIQUE / CHECK · нормализация vs денормализация
- **Логический SELECT:** FROM / JOIN → WHERE → GROUP BY → HAVING → SELECT → ORDER BY
- **JOIN:** INNER (пары), LEFT (все слева); фильтр правой таблицы в ON, не в WHERE
- **NULL и подзапросы:** NOT IN + NULL → пусто · anti-join, NOT EXISTS, скалярный (1 строка)
- **Умножение и LATERAL:** array_agg + GROUP BY по PK · LATERAL (top-1), UNION ALL, рекурсивный CTE
- **Типы:** text ≈ varchar(n), numeric для денег, timestamptz (момент), identity vs serial, UUID
- **Статусы, range, JS:** enum vs text + CHECK · tstzrange + EXCLUDE gist · bigint/numeric → строки

## Схема и запись

- **Связи:** 1:N — FK, 1:1 — PK = FK, M:N — таблица пар · CASCADE / SET NULL / RESTRICT, CHECK в БД
- **Soft delete и полиморфизм:** partial UNIQUE по deleted_at; type + id vs две FK + num_nonnulls
- **Запись:** RETURNING, ON CONFLICT (unique, DO UPDATE, excluded, WHERE), UPDATE FROM, пачки / COPY

## Запросы, индексы, поиск

- **Агрегаты:** WHERE до групп, HAVING после, окна позже; count(*) vs count(col), FILTER, DISTINCT
- **Окна:** PARTITION BY, row_number / rank / dense_rank, ROWS vs RANGE, DISTINCT ON, sum() OVER ()
- **Индексы:** B-tree (a, b) → a / a+b; INCLUDE, partial, expression; CONCURRENTLY, цена записи
- **EXPLAIN:** план без запуска; ANALYZE — actual time × loops, rows vs факт, BUFFERS, сканы / join
- **Пагинация:** OFFSET, tie-break id, keyset (created_at, id) + индекс, курсор, count(*) → limit+1
- **FTS:** tsvector / tsquery, GIN, websearch_to_tsquery, ts_rank A–D, ts_headline, pg_trgm
- **Диагностика:** p95/p99, pg_stat_statements, индекс не работает, SELECT *, N+1, statement_timeout

## Транзакции и конкурентность

- **Транзакции:** ACID, aborted (25P02), savepoint; Read Committed / Repeatable Read / Serializable
- **Аномалии:** write skew → Serializable; 40001 → повтор BEGIN + backoff; side effects после COMMIT
- **MVCC:** UPDATE / DELETE → мёртвые версии; VACUUM reuse, FULL / pg_repack; fillfactor + HOT
- **Autovacuum и bloat:** порог от размера; долгие транзакции / слоты → bloat; wraparound, freeze
- **Блокировки:** FOR UPDATE/SHARE/KEY SHARE, NOWAIT, SKIP LOCKED; ACCESS EXCLUSIVE, lock_timeout
- **Дедлоки:** deadlock_timeout → 40P01, порядок захвата, pg_blocking_pids; advisory locks
- **Гонки:** атомарный UPDATE ... WHERE, optimistic (version → 409), FOR UPDATE, idempotency key

## Доступ и RLS

- **Роли:** LOGIN → только сессия; USAGE на схему + GRANT; роли приложения / миграций / аналитики
- **RLS:** запрет; USING / WITH CHECK; FORCE RLS (владелец); подзапросы под RLS; SET LOCAL в пуле
- **Обход:** BYPASSRLS, SECURITY DEFINER + search_path, service_role — сервер; tenant_id vs база

## Приложение и данные

- **ORM:** SQL + маппинг; bigint/numeric → BigInt / Decimal; include / with → join или запрос по id
- **ORM-практика:** toSQL(), EXPLAIN ANALYZE, raw SQL с параметрами, tx; singleton, edge → HTTP
- **Миграции:** checksum / drift, ACCESS EXCLUSIVE, lock_timeout, expand/contract, backfill пачками
- **DDL:** CHECK NOT VALID + VALIDATE, CONCURRENTLY вне транзакции (INVALID), отдельный шаг
- **Функции/view:** sql/plpgsql, SECURITY DEFINER + search_path, BEFORE/AFTER, CHECK OPTION, matview
- **JSONB:** jsonb vs json, -> / ->>, два NULL, @> вглубь, ? верхний, GIN, jsonb_set / ||, гибрид
- **Пул:** connection = процесс, transaction mode, serverless max: 1, размер (max − запас) / N

## Эксплуатация

- **Бэкапы:** RPO / RTO; pg_dump (логический) vs base backup + WAL → PITR; реплика ≠ бэкап
- **Восстановление:** PITR → отдельный инстанс; 3-2-1, retention, шифрование, учения; fix forward
- **Репликация:** primary / standby, sync / async, лаг / read-your-writes, failover + retry, слоты
- **Партиции:** RANGE / LIST / HASH, pruning по колонке, ключ в PK; шардирование последним
- **Мониторинг:** приросты pg_stat_*, connections, cache hit ratio, temp / deadlocks, auto_explain
