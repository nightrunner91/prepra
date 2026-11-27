---
title: "Агрегация и оконные функции"
section: postgres
description: "GROUP BY и HAVING, FILTER и DISTINCT в агрегатах, оконные функции, frames, top-N на группу и DISTINCT ON."
order: 3
tags: ["aggregation", "window-functions", "sql", "group-by", "distinct-on"]
questions:
  - "Почему фильтр по результату оконной функции нельзя написать в WHERE и что делать вместо этого"
  - "Чем WHERE отличается от HAVING и в каком порядке вычисляются агрегаты и окна"
  - "Чем row_number отличается от rank и dense_rank при одинаковых значениях"
  - "Как получить top-3 задачи в каждом проекте одним запросом"
  - "Почему running total через sum() over (order by ...) даёт одинаковые значения для строк с одной датой"
  - "Как last_value в окне возвращает текущую строку вместо последней и как это исправить"
  - "Чем DISTINCT ON отличается от GROUP BY и row_number при дедупликации"
  - "Как посчитать долю каждой группы от общего числа одним проходом"
answers:
  - "Окно вычисляется после WHERE и HAVING, поэтому сослаться на него там нельзя; PostgreSQL не поддерживает QUALIFY, и результат оборачивают в подзапрос или CTE, а фильтруют снаружи."
  - "WHERE отбрасывает строки до группировки, HAVING — уже сгруппированные строки, а окна считаются после HAVING: логический порядок идёт от FROM и WHERE через GROUP BY и HAVING к окнам, SELECT и ORDER BY."
  - "row_number нумерует строки без повторов, rank оставляет пропуски после равных значений, dense_rank нумерует без пропусков; для стабильного row_number нужен tie-breaker в ORDER BY."
  - "Пронумеровать строки через row_number() over (partition by project_id order by created_at desc, id desc), обернуть в CTE и отфильтровать rn <= 3 снаружи."
  - "По умолчанию frame — RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW, а RANGE включает все строки с тем же значением ORDER BY; построчный итог требует явного rows between unbounded preceding and current row."
  - "По умолчанию frame заканчивается на текущей строке, поэтому last_value возвращает её же; нужен явный rows between unbounded preceding and unbounded following."
  - "DISTINCT ON оставляет первую строку на ключ по ORDER BY и дешевле для top-1, row_number даёт номер и позволяет взять top-N, а GROUP BY сворачивает строки и требует агрегаты для остальных колонок."
  - "Сначала агрегировать в CTE, затем поделить значение на sum(tasks) over () — окно без PARTITION считает по всему результату уже после GROUP BY."
---

# Агрегация и оконные функции

Список задач открывается мгновенно, а дашборд с теми же данными грузится секунды: под капотом десяток агрегатов, счётчиков и «последних записей». Почти все ошибки здесь не синтаксические, а смысловые — `count(*)` считает `NULL` за строку, окно пытаются отфильтровать в `WHERE`, а «последняя задача» оказывается случайной из-за неполной сортировки. Разберём, как агрегаты и окна считают на самом деле и какие конструкции выбирать для отчётов и списков.

## Содержание

1. [Где агрегаты врут](#где-агрегаты-врут)
2. [GROUP BY: одна строка на группу](#group-by-одна-строка-на-группу)
3. [WHERE, HAVING и окно](#where-having-и-окно)
4. [Агрегаты: NULL, FILTER и DISTINCT](#агрегаты-null-filter-и-distinct)
5. [GROUPING SETS, ROLLUP и CUBE](#grouping-sets-rollup-и-cube)
6. [Оконные функции: OVER и PARTITION BY](#оконные-функции-over-и-partition-by)
7. [row_number, rank и dense_rank](#row_number-rank-и-dense_rank)
8. [lag, lead и running total](#lag-lead-и-running-total)
9. [Frames: ROWS, RANGE и GROUPS](#frames-rows-range-и-groups)
10. [Top-N на группу](#top-n-на-группу)
11. [DISTINCT ON: дедупликация и последняя запись](#distinct-on-дедупликация-и-последняя-запись)
12. [Доля от общего и медиана](#доля-от-общего-и-медиана)
13. [Практика: TaskFlow](#практика-taskflow)
14. [Ключевые тезисы для интервью](#ключевые-тезисы-для-интервью)
15. [Заключение](#заключение)
16. [Полезные ссылки](#полезные-ссылки)

---

## Где агрегаты врут

На собеседовании `GROUP BY` звучит как «сгруппировать и посчитать». В приложении за этой же формулировкой стоят разные вопросы: сколько задач у проекта, сколько из них просрочено, какая задача обновлялась последней, как менялась активность по дням. Агрегат отвечает на такой вопрос одной строкой на группу, окно — значением на каждой строке, и путать эти два инструмента дорого.

Дальше используем фрагменты схемы TaskFlow: `tasks` со `status`, `assignee_id`, `due_at` и `deleted_at`, `projects`, `users`, `project_members` и `activity` с `actor_id` и `payload`. Примеры рассчитаны на PostgreSQL 16 и новее; версионные возможности помечены отдельно.

## GROUP BY: одна строка на группу

`GROUP BY` склеивает строки с одинаковым набором значений в одну. В `SELECT` после этого допустимы только выражения из `GROUP BY` и агрегатные функции — иначе база не знает, какое из нескольких значений колонки показать.

```sql
select p.id, p.name, count(t.id) as task_count
from projects as p
left join tasks as t
  on t.project_id = p.id
 and t.deleted_at is null
where p.owner_id = 42
group by p.id
order by task_count desc;
```

Здесь в списке есть `p.name`, хотя в `GROUP BY` только `p.id`. Это работает, потому что `id` — первичный ключ: остальные колонки `projects` функционально зависят от него, и PostgreSQL разрешает их выбирать. На практике это удобно: группировать по PK безопаснее, чем перечислять все колонки, — добавленная колонка не сломает запрос. С `count(t.id)` проект без задач получит `0`, а не `1`.

Порядковые номера в `GROUP BY` (`group by 1, 2`) работают, но делают запрос хрупким: при правке списка колонок легко сгруппировать не по тому. В прикладном коде лучше писать имена.

Количество групп определяется данными, а не запросом: фильтр `WHERE` убирает строки до группировки, поэтому проект, у которого все задачи удалены, останется в результате только при `LEFT JOIN` и вернёт `0`.

## WHERE, HAVING и окно

Три инструмента фильтрации работают на разных этапах, и их порядок — главный вопрос по теме.

| Этап | Что фильтрует | Пример |
|---|---|---|
| `WHERE` | отдельные строки до группировки | `where t.deleted_at is null` |
| `HAVING` | готовые группы после `GROUP BY` | `having count(*) > 10` |
| Окно | не фильтрует, а добавляет значение | `row_number() over (...)` |

Логический порядок вычисления: `FROM` и `JOIN`, затем `WHERE`, `GROUP BY`, `HAVING`, оконные функции, `SELECT`, `DISTINCT`, `ORDER BY`, `LIMIT`. Именно поэтому `HAVING` видит агрегаты, а `WHERE` — нет:

```sql
select t.project_id,
       count(*) as total
from tasks as t
where t.deleted_at is null
group by t.project_id
having count(*) filter (where t.status = 'done') >= 5;
```

Перенести `count(*)` в `WHERE` нельзя: на момент фильтрации групп ещё не существует. Обратная ошибка — фильтровать в `HAVING` то, что относится к строкам: это работает, но заставляет базу группировать лишние данные. Правило простое: условие про одну строку — в `WHERE`, условие про агрегат — в `HAVING`.

С окнами сложнее: они вычисляются после `HAVING`, поэтому фильтр по `row_number()` в `WHERE` или `HAVING` невозможен — PostgreSQL ответит ошибкой `window functions are not allowed in WHERE` (или `in HAVING`). В других базах для этого есть `QUALIFY`, в PostgreSQL его нет — результат оборачивают в подзапрос или CTE:

```sql
with ranked as (
  select t.id, t.project_id, t.title,
         row_number() over (
           partition by t.project_id
           order by t.updated_at desc, t.id desc
         ) as rn
  from tasks as t
  where t.deleted_at is null
)
select id, project_id, title
from ranked
where rn = 1;
```

Обратите внимание: фильтр `rn = 1` стоит снаружи, а `WHERE` внутри CTE отсекает удалённые задачи до нумерации. Если перенести внутренний фильтр наружу, `row_number()` успеет пронумеровать удалённые строки, и «последняя задача» окажется той, которую пользователь удалил.

## Агрегаты: NULL, FILTER и DISTINCT

`count(*)` считает строки, `count(колонка)` — только непустые значения. Это различие объясняет половину неверных счётчиков:

```sql
select count(*) as total,
       count(assignee_id) as assigned,
       count(distinct assignee_id) as assignees
from tasks
where project_id = 1
  and deleted_at is null;
```

`avg`, `sum`, `min` и `max` тоже игнорируют `NULL` — `avg` делит на число непустых значений, а не на число строк. Если пустая выборка должна вернуть ноль, а не `NULL`, пишут `coalesce(sum(...), 0)`: `sum(coalesce(колонка, 0))` даёт `0` для группы из одних `NULL`, но по-прежнему `NULL`, если строк нет вообще.

`FILTER (WHERE ...)` позволяет посчитать несколько метрик за один проход, без отдельных подзапросов и `CASE`:

```sql
select t.assignee_id,
       count(*) as total,
       count(*) filter (where t.status = 'todo') as todo,
       count(*) filter (where t.status = 'in_progress') as in_progress,
       count(*) filter (where t.status = 'done') as done,
       count(*) filter (where t.due_at < now() and t.status <> 'done') as overdue
from tasks as t
where t.project_id = 1
  and t.deleted_at is null
group by t.assignee_id
order by total desc;
```

Это тот же `count(*)`, но каждая строка учитывается только в подходящие счётчики. `FILTER` работает и с оконными функциями, что пригодится в отчётах.

`DISTINCT` внутри агрегата убирает повторы до подсчёта: `count(distinct assignee_id)` — число разных исполнителей, а не число задач. С массивами и строками `DISTINCT` комбинируется с сортировкой:

```sql
select t.project_id,
       count(distinct t.assignee_id) as people,
       array_agg(distinct l.name order by l.name) as labels
from tasks as t
join task_labels as tl on tl.task_id = t.id
join labels as l on l.id = tl.label_id
where t.deleted_at is null
group by t.project_id;
```

Тонкость: при `DISTINCT` выражения в `ORDER BY` внутри агрегата должны совпадать с выражениями из `DISTINCT`. `array_agg(distinct l.name order by l.id)` вернёт ошибку, потому что непонятно, какой `id` соответствует оставленному имени. `string_agg(l.name, ', ' order by l.name)` без `DISTINCT` такого ограничения не имеет.

Для сборки объектов и словарей есть `jsonb_agg` и `jsonb_object_agg`: например, `jsonb_object_agg(t.status, cnt)` превращает строки «статус — счётчик» в один JSON для фронтенда.

## GROUPING SETS, ROLLUP и CUBE

Иногда нужны и детальные строки, и итоги в одном запросе: таблица по проектам и статусам плюс общий итог. `ROLLUP` добавляет промежуточные и общие итоги к обычной группировке:

```sql
select t.project_id,
       t.status,
       count(*) as tasks,
       grouping(t.project_id) as project_rolled_up,
       grouping(t.status) as status_rolled_up
from tasks as t
where t.deleted_at is null
group by rollup (t.project_id, t.status)
order by t.project_id nulls last, t.status nulls last;
```

`ROLLUP (a, b)` даёт группы `(a, b)`, `(a)` и `()`. В итоговых строках `project_id` или `status` становятся `NULL` — и вот здесь вторая ловушка: настоящий `NULL` в данных неотличим от итоговой строки. Функция `grouping(колонка)` возвращает `1` для строки, где колонка была свёрнута, и `0` для реального значения. Именно поэтому её добавляют в `SELECT`, а не пытаются угадать по `NULL`.

`GROUPING SETS` перечисляет нужные наборы явно — например, только `(project_id)` и `(status)`, без комбинации. `CUBE (a, b)` даёт все четыре набора: `(a, b)`, `(a)`, `(b)` и `()`. На больших таблицах каждая комбинация — отдельный проход или хеш-агрегат, поэтому наборы ограничивают осознанно.

В PostgreSQL 16 появился `any_value(колонка)`: он возвращает произвольное значение из группы и избавляет от необходимости добавлять колонку в `GROUP BY`. Например, `select status, any_value(title) as example_title, count(*) from tasks group by status` — удобно для превью, но не для данных, где важна конкретная строка.

## Оконные функции: OVER и PARTITION BY

Оконная функция считает по набору строк, но не сворачивает их: у каждой строки остаётся своё значение. Синтаксис — вызов функции с `OVER`:

```sql
select t.project_id,
       t.title,
       t.created_at,
       row_number() over (
         partition by t.project_id
         order by t.created_at desc, t.id desc
       ) as position
from tasks as t
where t.deleted_at is null;
```

`PARTITION BY` делит строки на независимые группы, `ORDER BY` задаёт порядок внутри группы. Без `PARTITION BY` окно охватывает весь результат, без `ORDER BY` — всю партицию целиком. Комбинация определяет и результат, и стоимость: почти любая оконная функция требует сортировки по ключам окна, если данные уже не пришли в нужном порядке.

Одинаковое окно не нужно повторять. Именованное окно `WINDOW` объявляется один раз:

```sql
select t.id, t.title,
       row_number() over w as position,
       lag(t.title) over w as previous_title
from tasks as t
where t.project_id = 1
window w as (partition by t.project_id order by t.created_at, t.id)
order by position;
```

Оконные функции можно комбинировать с агрегатами: агрегат считается по группе, окно — поверх результата группировки. Это позволяет посчитать лидерборд одним запросом:

```sql
select u.id,
       u.name,
       count(t.id) as done,
       rank() over (order by count(t.id) desc) as place,
       dense_rank() over (order by count(t.id) desc) as dense_place
from users as u
join tasks as t
  on t.assignee_id = u.id
 and t.status = 'done'
where u.id in (select user_id from project_members where project_id = 1)
group by u.id
order by done desc, u.id;
```

Здесь `count(t.id)` — агрегат, а `rank()` смотрит на уже посчитанные значения. Такой запрос читается сверху вниз, хотя логически сначала выполняется группировка.

## row_number, rank и dense_rank

Три функции нумерации различаются только обработкой равных значений в `ORDER BY`:

| Функция | При значениях 100, 100, 90 | Когда нужна |
|---|---|---|
| `row_number()` | 1, 2, 3 | нужен уникальный номер строки |
| `rank()` | 1, 1, 3 | спортивное место с пропусками |
| `dense_rank()` | 1, 1, 2 | место без пропусков |

`row_number()` не гарантирует порядок среди «ровесников»: при одинаковом `created_at` две задачи могут получить номера в любом порядке, и это может измениться после `VACUUM` или смены плана. Поэтому в `ORDER BY` окна всегда добавляют уникальный tie-breaker — `id`:

```sql
row_number() over (order by t.created_at desc, t.id desc)
```

Без второго ключа «первая задача» в списке будет плавать между запросами, а тесты — падать через раз. `rank()` и `dense_rank()` на одинаковых значениях дают одинаковый номер, поэтому их используют для мест в лидерборде, где делить пятое место честнее, чем разыгрывать его по `id`.

Есть ещё `ntile(n)`: делит партицию на `n` примерно равных частей и возвращает номер корзины. Через него делают квантили «топ-10%» и разбиение на страницы, но для пагинации он не подходит: границы корзин пересчитываются при каждом изменении данных.

## lag, lead и running total

`lag` и `lead` возвращают значение из предыдущей или следующей строки окна. Это основной способ посчитать изменение между соседними точками — рост активности, разницу с прошлым периодом, время между событиями:

```sql
with daily as (
  select date_trunc('day', a.created_at) as day,
         count(*) as events
  from activity as a
  where a.task_id in (select id from tasks where project_id = 1)
  group by 1
)
select day,
       events,
       lag(events) over (order by day) as prev_day,
       events - lag(events, 1, 0) over (order by day) as diff,
       sum(events) over (
         order by day
         rows between unbounded preceding and current row
       ) as running_total
from daily
order by day;
```

Разберём детали:

- `lag(events, 1, 0)` — третий аргумент подставляется, когда предыдущей строки нет. Без него первый день получит `NULL`, и `diff` тоже станет `NULL`.
- `sum(...) over (order by day ...)` без `PARTITION BY` считает накопительный итог по всему результату.
- Явный `rows between unbounded preceding and current row` нужен, чтобы итог считался построчно. По умолчанию frame — `RANGE`, и он ведёт себя иначе (следующий раздел).

Окно работает по результату CTE, а не по таблице `activity`. Это важно: сначала агрегат сворачивает события по дням, потом окно считает разницы между днями. Если посчитать `lag(created_at)` прямо по `activity`, получится интервал между соседними событиями, а не между днями: для дневной динамики сначала нужна группировка.

`lead` зеркален `lag` и полезен, когда нужна длительность: `lead(created_at) - created_at` даёт интервал до следующего события. Обе функции имеют смысл только с `ORDER BY`: без него порядок строк не определён, и результат меняется от запроса к запросу.

## Frames: ROWS, RANGE и GROUPS

Frame — это подмножество партиции, по которому считается оконная функция. Умолчание зависит от наличия `ORDER BY`:

- без `ORDER BY` frame — вся партиция;
- с `ORDER BY` — `RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW`.

Именно из-за `RANGE` running total «ломается» на одинаковых датах: `RANGE` включает все строки-ровесники с тем же значением `ORDER BY`. Если две задачи созданы в одну миллисекунду, обе получат одинаковую накопленную сумму, а следующая строка перескочит через две. С `ROWS` итог считается физически построчно и не убывает от строки к строке.

Скользящее среднее задаётся явным frame:

```sql
select day,
       events,
       round(avg(events) over (
         order by day
         rows between 6 preceding and current row
       ), 1) as avg_7d
from daily
order by day;
```

`RANGE` умеет работать с интервалами и датами: `range between interval '7 days' preceding and current row` посчитает события за последнюю неделю для каждой строки, даже если дни в данных пропущены. Это удобно для «активности за 7 дней», но дороже: для каждой строки база ищет границы диапазона, и на больших окнах цена заметна.

`GROUPS` (PostgreSQL 11+) считает не строки и не значения, а группы ровесников: `groups between 6 preceding and current row` — «текущая группа и шесть предыдущих». Опция `EXCLUDE` там же позволяет выкинуть из frame текущую строку или ровесников — например, чтобы не включать сотрудника в среднее по его же команде.

Отдельная ловушка — `last_value`:

```sql
select t.project_id, t.title,
       first_value(t.title) over w as first_title,
       last_value(t.title) over w as current_title,
       last_value(t.title) over (
         partition by t.project_id
         order by t.created_at
         rows between unbounded preceding and unbounded following
       ) as last_title
from tasks as t
where t.deleted_at is null
window w as (
  partition by t.project_id
  order by t.created_at
  rows between unbounded preceding and current row
);
```

В окне `w` frame заканчивается на текущей строке, поэтому `last_value` возвращает саму строку, а не последнюю в партиции. Чтобы получить настоящую последнюю, frame расширяют до `unbounded following`. `first_value` от этого не страдает: начало frame и так на первой строке.

Frame влияет и на производительность: оконная функция считается по каждой строке frame, поэтому широкие рамки на миллионах строк — частая причина медленного дашборда. Индекс по `(project_id, created_at)` помогает получить данные в нужном порядке и убрать сортировку, но не уменьшает объём frame.

## Top-N на группу

Задача «последние три задачи в каждом проекте» одним `LIMIT` не решается: он ограничит весь результат, а не каждую группу. Рабочий шаблон — пронумеровать строки внутри партиции, а затем отфильтровать снаружи:

```sql
with ranked as (
  select t.project_id,
         t.title,
         t.created_at,
         row_number() over (
           partition by t.project_id
           order by t.created_at desc, t.id desc
         ) as rn
  from tasks as t
  where t.deleted_at is null
)
select project_id, title, created_at
from ranked
where rn <= 3
order by project_id, rn;
```

Почему нельзя написать `where row_number() over (...) <= 3`? Потому что окно вычисляется после `WHERE`, и PostgreSQL откажется выполнять такой запрос. CTE разделяет два этапа: внутри — нумерация всех подходящих строк, снаружи — фильтр по номеру. Начиная с PostgreSQL 15 планировщик иногда останавливает окно раньше, как только набралось достаточно строк, но рассчитывать на это не стоит — на больших таблицах запрос всё равно прочитает все строки проекта.

Альтернатива для top-1 — `LATERAL` с `ORDER BY ... LIMIT 1` на каждый проект (этот приём разобран в [статье про соединения](./sql-joins-subqueries.md)). Она выигрывает, когда проектов мало, а задач много: индекс по `(project_id, created_at desc)` позволяет прочитать ровно одну строку на проект вместо сортировки всех. Для top-3 `LATERAL` тоже работает (`LIMIT 3`), но `row_number` читается проще и лучше переносится на «top-N с условиями внутри группы».

Если в группе меньше трёх строк, `rn <= 3` вернёт все имеющиеся — добивать список пустыми строками база не станет, и это обычно то, что нужно интерфейсу.

## DISTINCT ON: дедупликация и последняя запись

`DISTINCT ON (ключ)` оставляет по одной строке на каждое значение ключа — первую согласно `ORDER BY`. Это самый короткий способ получить последнюю задачу в проекте или последнее действие пользователя:

```sql
select distinct on (t.project_id)
       t.project_id, t.id, t.title, t.updated_at
from tasks as t
where t.deleted_at is null
order by t.project_id, t.updated_at desc, t.id desc;
```

Требование жёсткое: `ORDER BY` должен начинаться с выражений из `DISTINCT ON`, иначе PostgreSQL выдаст ошибку. Внутри одного ключа сортировка решает, какая строка останется, поэтому `updated_at desc, id desc` даёт детерминированный результат, а просто `updated_at desc` — нет.

Сравнение трёх подходов к дедупликации:

| Подход | Что делает | Когда выбирать |
|---|---|---|
| `DISTINCT ON` | одна строка на ключ, первая по `ORDER BY` | top-1 на группу, «последняя запись» |
| `row_number()` | нумерует и позволяет взять top-N | нужен N > 1 или номер строки |
| `GROUP BY` | сворачивает строки в агрегаты | нужны счётчики, суммы, массивы |

`DISTINCT ON` — расширение PostgreSQL, в других базах его нет; в переносимом SQL ту же задачу решает `row_number()`. По стоимости оба варианта требуют сортировки по `(project_id, updated_at desc)`, которую может обеспечить обычный B-tree индекс. На таблице `activity` с миллионами строк «последнее действие на пользователя» через `DISTINCT ON` читается как один запрос, а не как N запросов из приложения:

```sql
select distinct on (a.actor_id)
       a.actor_id, a.type, a.created_at
from activity as a
where a.created_at >= now() - interval '30 days'
order by a.actor_id, a.created_at desc, a.id desc;
```

Фильтр по дате здесь важен: без него база отсортирует всю историю, хотя интерфейсу нужны только свежие действия.

## Доля от общего и медиана

Проценты и доли считаются оконной функцией поверх агрегата. Окно без `PARTITION BY` охватывает весь результат запроса — то есть все группы:

```sql
with per_status as (
  select t.status, count(*) as tasks
  from tasks as t
  where t.project_id = 1
    and t.deleted_at is null
  group by t.status
)
select status,
       tasks,
       round(100.0 * tasks / sum(tasks) over (), 1) as pct
from per_status
order by tasks desc;
```

`100.0 * tasks` переводит целое в `numeric`: без этого `tasks / sum(tasks)` выполнило бы целочисленное деление и вернуло нули. `sum(tasks) over ()` — общий итог после группировки, поэтому второй запрос за знаменателем не нужен.

Тот же приём даёт общее число групп:

```sql
select t.assignee_id,
       count(*) as tasks,
       count(*) over () as groups_total
from tasks as t
where t.project_id = 1
  and t.deleted_at is null
group by t.assignee_id;
```

Здесь `count(*) over ()` считает строки результата — то есть исполнителей, — а не исходные задачи. Это частая ошибка при чтении запроса: агрегат и окно выглядят одинаково, но работают на разных уровнях.

Медиана и другие перцентили считаются не оконной функцией, а упорядоченным агрегатом:

```sql
select percentile_cont(0.5) within group (order by p.budget) as median_budget,
       percentile_cont(0.9) within group (order by p.budget) as p90_budget
from projects as p
where p.budget is not null;
```

`percentile_cont` интерполирует значение между соседними строками, `percentile_disc` берёт фактическое. `mode() within group (order by ...)` возвращает самое частое значение — например, самый популярный статус задач. Синтаксис `WITHIN GROUP` отличается от `OVER`, и на собеседовании это удобный вопрос на понимание разницы между «значением на строку» и «одним значением на группу».

## Практика: TaskFlow

**Задача.** Собрать данные для дашборда проекта `$1`: счётчики по исполнителям, три последние задачи, динамика активности за две недели и последнее действие каждого участника.

Разбейте на четыре запроса и проверьте каждый на данных, где есть исполнитель без задач, проект без активности и две задачи с одинаковым `created_at`:

1. **Счётчики по исполнителям** — `count(*)` плюс `filter (where ...)` для каждого статуса и просрочки, `group by assignee_id`. Проверка: `todo + in_progress + done` равно `total` для каждой строки.
2. **Три последние задачи** — `row_number()` с `partition by project_id` внутри CTE, фильтр `rn <= 3` снаружи, `order by created_at desc, id desc`. Проверка: в каждой группе не больше трёх строк, и повторный запуск даёт тот же порядок.
3. **Динамика активности** — CTE с `date_trunc('day', created_at)` и `count(*)`, затем `lag` для разницы и `sum(...) over (order by day rows between unbounded preceding and current row)` для накопленного итога. Проверка: `running_total` не убывает, первый `diff` равен первому дню (благодаря третьему аргументу `lag`).
4. **Последнее действие участника** — `distinct on (actor_id)` с `order by actor_id, created_at desc, id desc` и фильтром по дате. Проверка: строк ровно столько, сколько уникальных `actor_id` в периоде.

Если счётчики не сходятся с `total`, почти всегда виноват `count(*)` там, где нужен `count(колонка)`. Если «последняя задача» меняется между запросами — в `ORDER BY` не хватает tie-breaker. Если проценты получились нулевыми — забыли `100.0` и целочисленное деление.

## Ключевые тезисы для интервью

- Логический порядок — `FROM` → `WHERE` → `GROUP BY` → `HAVING` → окна → `SELECT` → `ORDER BY`; окно считается после `HAVING`, поэтому фильтр по нему возможен только в подзапросе или CTE, а `QUALIFY` в PostgreSQL нет.
- `GROUP BY` сворачивает строки: `count(*)` считает строки, `count(колонка)` игнорирует `NULL`, а `FILTER (WHERE ...)` даёт несколько метрик за один проход без `CASE` и подзапросов.
- Оконная функция не меняет число строк: `OVER (PARTITION BY ... ORDER BY ...)` добавляет значение к каждой строке, а без `ORDER BY` frame охватывает всю партицию.
- `row_number`, `rank` и `dense_rank` различаются обработкой равных значений; стабильный номер требует tie-breaker, а top-N на группу делают через `row_number()` в CTE и фильтр снаружи.
- `DISTINCT ON (ключ)` с `ORDER BY`, начинающимся с этого ключа, — короткий способ взять последнюю запись на группу, но он требует сортировки и является расширением PostgreSQL.
- По умолчанию frame — `RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW`, и он включает ровесников; построчный running total требует `ROWS`, а `last_value` — явного frame до `UNBOUNDED FOLLOWING`.
- `sum(...) over ()` и `count(*) over ()` работают после `GROUP BY`, поэтому доли и проценты считаются одним запросом; медиана — это `percentile_cont ... WITHIN GROUP`, а не окно.

## Заключение

Агрегаты и окна решают одну задачу с разных сторон: агрегат сворачивает строки в группу, окно оставляет строки и добавляет к ним вычисленное значение. Почти все ошибки в отчётах возникают на стыке этих уровней — `count(*)` вместо `count(колонка)`, фильтр по окну в `WHERE`, неявный frame `RANGE` вместо `ROWS`. Понимание логического порядка и того, что именно попадает в frame, превращает «странные цифры на дашборде» в предсказуемый результат. Дальше эти приёмы понадобятся для пагинации, поиска и чтения планов, где стоимость сортировки и агрегации выходит на первый план.

## Полезные ссылки

- [Aggregate Functions — PostgreSQL Documentation](https://www.postgresql.org/docs/current/functions-aggregate.html)
- [Window Functions — PostgreSQL Documentation](https://www.postgresql.org/docs/current/functions-window.html)
- [Window Functions Tutorial](https://www.postgresql.org/docs/current/tutorial-window.html)
- [SELECT — PostgreSQL Documentation](https://www.postgresql.org/docs/current/sql-select.html)
- [PGExercises](https://pgexercises.com/)
