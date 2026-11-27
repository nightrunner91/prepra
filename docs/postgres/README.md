# Postgres

Раздел посвящён PostgreSQL — реляционной базе данных для production-приложений: от SQL и моделирования схемы до индексов, транзакций и работы с Node.js.

## Начни с базы

1. **[Основы PostgreSQL](./fundamentals.md)** — таблицы и связи, ключи и ограничения, базовые SQL-запросы, индексы и транзакции.

## SQL и схема

- **[JOIN и подзапросы в PostgreSQL](./sql-joins-subqueries.md)** — `LEFT JOIN` и фильтр в `WHERE`, умножение строк, anti-join, `NOT IN` и `NULL`, `LATERAL`, объединения и рекурсивный CTE.
- **[Агрегация и оконные функции](./aggregation-window-functions.md)** — `GROUP BY` и `HAVING`, `FILTER` и `DISTINCT` в агрегатах, `OVER` и frames, top-N на группу, `DISTINCT ON`.
- **[Типы данных PostgreSQL](./data-types.md)** — `text` и `varchar`, `numeric` для денег, `timestamptz` и зоны, `identity` и UUID, массивы, range и граница с JavaScript.
