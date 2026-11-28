# Postgres

Раздел посвящён PostgreSQL — реляционной базе данных для production-приложений: от SQL и моделирования схемы до индексов, транзакций и работы с Node.js.

## Начни с базы

1. **[Основы PostgreSQL](./fundamentals.md)** — таблицы и связи, ключи и ограничения, базовые SQL-запросы, индексы и транзакции.

## SQL и схема

- **[JOIN и подзапросы в PostgreSQL](./sql-joins-subqueries.md)** — `LEFT JOIN` и фильтр в `WHERE`, умножение строк, anti-join, `NOT IN` и `NULL`, `LATERAL`, объединения и рекурсивный CTE.
- **[Агрегация и оконные функции](./aggregation-window-functions.md)** — `GROUP BY` и `HAVING`, `FILTER` и `DISTINCT` в агрегатах, `OVER` и frames, top-N на группу, `DISTINCT ON`.
- **[Типы данных PostgreSQL](./data-types.md)** — `text` и `varchar`, `numeric` для денег, `timestamptz` и зоны, `identity` и UUID, массивы, range и граница с JavaScript.
- **[Проектирование схемы: связи и ключи](./schema-design.md)** — 1:1, 1:N и M:N, полиморфные связи, soft delete и `UNIQUE`, аудит-поля, FK-действия и осознанная денормализация.
- **[Запись данных: INSERT, UPSERT и RETURNING](./writes-upsert.md)** — как получить созданную строку, не создать дубль при повторной отправке, обновить много строк сразу и загрузить данные пачками.

## Индексы и запросы

- **[Индексы: B-tree и не только](./indexes.md)** — зачем нужен индекс, порядок колонок, `INCLUDE`, индексы для части таблицы и по выражению, GIN и BRIN, цена записи и `CONCURRENTLY`.
