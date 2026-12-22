---
title: "TanStack Query: кэш, мутации, серверное состояние"
section: react
stacks: ["react"]
description: "TanStack Query управляет серверным состоянием в React: кэширует запросы, инвалидирует их после мутаций и поддерживает оптимистичные обновления."
order: 18
tags: ["tanstack-query", "react-query", "server-state", "useQuery", "staleTime"]
questions:
  - "Как queryKey связывает запрос с кэшем и почему ключ сравнивается по содержимому, а не по ссылке"
  - "Чем status отличается от fetchStatus и когда isLoading равен false при ещё идущем запросе"
  - "Чем staleTime отличается от gcTime и что происходит с данными после истечения каждого интервала"
  - "Как useMutation с onMutate делает оптимистичное обновление и почему onError и onSettled возвращают кэш в согласованное состояние"
  - "Что делает invalidateQueries с активными и неактивными запросами и зачем useQuery параметр enabled"
  - "Как HydrationBoundary связывает серверный prefetch с клиентским кэшем и что происходит с данными после ревалидации Next.js"
  - "Чем TanStack Query отличается от Zustand и как они делят состояние приложения"
answers:
  - "TanStack Query хэширует queryKey по содержимому, поэтому новый массив на каждом рендере с теми же значениями указывает на ту же запись кэша; ключ должен быть сериализуемым и включать все параметры, от которых зависит queryFn."
  - "status описывает наличие данных: pending, error или success; fetchStatus показывает, идёт ли сейчас сетевой запрос: fetching, paused или idle. При фоновом обновлении уже загруженных данных status остаётся success, поэтому isLoading равен false, а запрос отслеживает isFetching."
  - "staleTime задаёт, сколько данные считаются свежими; после истечения данные помечаются устаревшими, но новый запрос не запускается по таймеру и происходит при следующем событии вроде фокуса окна или монтирования. gcTime отсчитывается после отписки последнего компонента и удаляет запись из памяти, если за это время никто снова не подписался."
  - "onMutate отменяет активные запросы по ключу, сохраняет снимок кэша и сразу применяет изменение через setQueryData, возвращая снимок как context; onError восстанавливает его при сбое, а onSettled в любом случае инвалидирует запрос, чтобы подтянуть подтверждённое сервером состояние."
  - "invalidateQueries помечает совпавшие запросы устаревшими и сразу перезапрашивает активные, а неактивные обновит при следующем монтировании; `enabled: false` отключает запрос, пока условие не станет истинным, например до загрузки user для зависимого запроса."
  - "Серверный компонент наполняет request-scoped QueryClient через prefetchQuery, dehydrate превращает успешные записи в сериализуемое состояние, а HydrationBoundary записывает их в клиентский QueryClient до первого рендера, поэтому useQuery с тем же ключом сразу получает данные. Next.js кэширует сам RSC payload с этим снимком отдельно от клиентского кэша, поэтому после мутации нужно инвалидировать оба слоя: revalidateTag/updateTag на сервере и invalidateQueries в браузере."
  - "TanStack Query владеет серверным состоянием: кэшем, дедупликацией, инвалидацией, ретраями и мутациями. Zustand хранит клиентское состояние вроде открытых панелей, черновиков форм и локальных настроек; в одном приложении они дополняют друг друга."
---

# TanStack Query: кэш, мутации, серверное состояние

React-компонентам часто нужно показать данные с сервера, обработать загрузку и ошибку и обновить экран после изменения. Ручные `useState` и `useEffect` в каждом компоненте дублируют эту логику и не дают общего кэша. TanStack Query переносит работу с серверным состоянием в хуки и один общий кэш запросов.

Основа API — `queryKey`, состояния запроса и параметры кэша `staleTime` и `gcTime`; поверх них строятся мутации с оптимистичными обновлениями и инвалидация. Пагинация, бесконечная прокрутка и предзагрузка показывают, как это работает в типичных задачах, а сравнение с Zustand и RTK Query помогает выбрать инструмент.

## Содержание

1. [Что такое TanStack Query](#что-такое-tanstack-query)
2. [Какую проблему решает TanStack Query](#какую-проблему-решает-tanstack-query)
3. [Ключевые понятия](#ключевые-понятия)
4. [Базовое использование](#базовое-использование)
5. [Сценарии применения](#сценарии-применения)
6. [Мутации](#мутации)
7. [Продвинутые возможности](#продвинутые-возможности)
8. [SSR, HydrationBoundary и кэш Next.js](#ssr-hydrationboundary-и-кэш-nextjs)
9. [TanStack Query vs Zustand](#tanstack-query-vs-zustand)
10. [Миграция с RTK Query](#миграция-с-rtk-query)
11. [Лучшие практики](#лучшие-практики)
12. [Антипаттерны](#антипаттерны)
13. [Ключевые тезисы для интервью](#ключевые-тезисы-для-интервью)
14. [Заключение](#заключение)
15. [Полезные ссылки](#полезные-ссылки)

---

## Что такое TanStack Query

TanStack Query (ранее React Query) — библиотека для работы с серверным состоянием в React, Vue, Solid и Svelte. В React она даёт хуки `useQuery` и `useMutation`, а общий кэш живёт в объекте `QueryClient` вне дерева компонентов.

Хук описывает, откуда взять данные и по какому ключу их кэшировать. Загрузку, ошибку, повторные обращения и фоновое обновление библиотека берёт на себя: несколько компонентов с одинаковым ключом получают один запрос и общий результат.

Библиотека кэширует и дедуплицирует запросы по ключу, обновляет данные в фоне при фокусе окна и восстановлении сети, поддерживает пагинацию, бесконечную прокрутку и мутации с оптимистичными обновлениями.

## Какую проблему решает TanStack Query

Без библиотеки компонент сам хранит флаги загрузки и ошибки. При смене `id` старому запросу нужно запретить перезаписать новый результат, поэтому появляется флаг `cancelled` и cleanup в `useEffect`.

```jsx
const [user, setUser] = useState(null);
const [loading, setLoading] = useState(true);
const [error, setError] = useState(null);

useEffect(() => {
  let cancelled = false;
  setLoading(true);
  fetch(`/api/users/${id}`)
    .then((res) => res.json())
    .then((data) => { if (!cancelled) setUser(data); })
    .catch((err) => { if (!cancelled) setError(err); })
    .finally(() => { if (!cancelled) setLoading(false); });
  return () => { cancelled = true; };
}, [id]);
```

Код всё ещё не решает задачу целиком: данные не кэшируются между страницами, два компонента с одним пользователем делают два запроса, а после возврата на страницу всё загружается заново. Ошибка предыдущего пользователя также не сбрасывается при смене `id`.

TanStack Query хранит результат под ключом `["user", id]` в общем кэше и выдаёт компоненту готовое состояние запроса. Поэтому ручные флаги, гонки при смене `id` и дублирование запросов уходят из компонентов.

| Ручной подход | Что даёт TanStack Query |
|---|---|
| Состояния `loading`, `error`, `success` в каждом компоненте | Один хук и готовые флаги состояния |
| Запоздавший ответ может перезаписать данные нового `id` | Результаты привязаны к своим ключам и не смешиваются |
| Возврат на страницу запускает новую загрузку | Данные берутся из кэша, если запись ещё не удалена |
| Два компонента делают два одинаковых запроса | Дедупликация запросов по `queryKey` |
| Фоновое обновление и оптимистичные мутации пишутся вручную | Встроенные события refetch и колбэки мутаций |

## Ключевые понятия

### Query, status и fetchStatus

Запись кэша, или query, привязана к `queryKey` и имеет два независимых состояния. `status` описывает данные (`pending`, `error`, `success`), а `fetchStatus` — сетевую активность (`fetching`, `paused`, `idle`).

```jsx
const { data, status, fetchStatus, isFetching } = useQuery({
  queryKey: ["users"],
  queryFn: fetchUsers,
});
// status: "pending" | "error" | "success"
// fetchStatus: "fetching" | "paused" | "idle"
```

Когда данные уже есть в кэше и идёт фоновое обновление, `status` остаётся `success`, а `fetchStatus` становится `fetching`. Флаг `isLoading` равен `isPending && isFetching`, поэтому он показывает только первый запрос без данных; для фоновых обновлений используй `isFetching`. Флаг `isStale` вычисляется из времени последней успешной загрузки и `staleTime`.

### Query Key

`queryKey` — массив-идентификатор записи в кэше. TanStack Query хэширует его по содержимому: `["user", 1]` и новый массив с теми же значениями на следующем рендере дают один и тот же ключ, а порядок свойств внутри объекта не влияет на совпадение.

Мемоизировать массив через `useMemo` не нужно. Важно, чтобы ключ был сериализуемым через `JSON.stringify` и содержал все переменные, которые читает `queryFn`: неполный ключ приведёт к коллизии разных запросов в одной записи кэша.

```jsx
useQuery({ queryKey: ["users"], queryFn: fetchUsers });

useQuery({ queryKey: ["user", id], queryFn: () => fetchUser(id) });

useQuery({
  queryKey: ["users", { status: "active", page: 1 }],
  queryFn: () => fetchUsers({ status: "active", page: 1 }),
});
```

Ключи образуют иерархию: инвалидация по `["users"]` сработает и для `["users"]`, и для `["users", { status: "active", page: 1 }]`. Поэтому общий префикс удобно задавать для целого домена, а конкретные параметры держать следующими элементами массива.

### Query Function

`queryFn` — асинхронная функция, которая возвращает данные или выбрасывает ошибку. `fetch` не считает ответы 4xx и 5xx ошибкой, поэтому проверяй `res.ok` и бросай исключение вручную.

```jsx
useQuery({
  queryKey: ["users"],
  queryFn: async ({ signal }) => {
    const res = await fetch("/api/users", { signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  },
});
```

В аргумент `queryFn` приходит `AbortSignal`; передай его в `fetch`, чтобы `cancelQueries` мог прервать сетевой запрос. Если `queryFn` вернёт `undefined` или проглотит ошибку, TanStack Query не увидит проблему и оставит запрос в неправильном состоянии.

### staleTime и gcTime

`staleTime` определяет, сколько данные считаются свежими, а `gcTime` (раньше `cacheTime`) — сколько запись хранится в памяти после отписки последнего компонента. По умолчанию `staleTime` равен 0, поэтому данные сразу считаются устаревшими, а `gcTime` — 5 минут.

```jsx
useQuery({
  queryKey: ["users"],
  queryFn: fetchUsers,
  staleTime: 5 * 60 * 1000, // 5 минут свежести
  gcTime: 10 * 60 * 1000,   // 10 минут после отписки
});
```

Истечение `staleTime` не запускает запрос по таймеру. Оно лишь помечает данные устаревшими, а фоновый refetch происходит при следующем событии: монтирование подписчика, возврат фокуса окна, восстановление сети или ручной `refetch`.

| Параметр | Когда начинается отсчёт | Что меняется по истечении |
|---|---|---|
| `staleTime` | После успешного получения данных | Данные помечаются stale, следующий refetch запустится при событии или монтировании |
| `gcTime` | После отписки последнего наблюдателя | Запись удаляется из памяти и мусор собирается |

Если компонент размонтирован через 3 минуты, запускается `gcTime`. При возврате на 8-й минуте запись ещё в памяти, поэтому данные показываются сразу; если `staleTime` в 5 минут уже истёк, следом уходит фоновый запрос. После 13-й минуты запись удаляется, и новое монтирование начинается с `pending`.

Типичные значения зависят от частоты изменений: уведомлениям хватает 30 секунд свежести и 5 минут жизни, списку пользователей — 5 и 10 минут, настройкам — часа и суток.

### QueryClient

`QueryClient` хранит кэш и настройки по умолчанию для всех запросов. Создай его один раз на приложение и передай в `QueryClientProvider`.

```jsx
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000,
      gcTime: 10 * 60 * 1000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <MyApp />
    </QueryClientProvider>
  );
}
```

Внутри компонента доступ к этому же объекту возвращает `useQueryClient()`. Если создать `QueryClient` в теле компонента, он будет пересоздаваться при рендере и терять кэш.

### Где хранится кэш

По умолчанию кэш лежит в оперативной памяти вкладки. Навигация внутри SPA данные сохраняет, а перезагрузка страницы и закрытие вкладки уничтожают кэш.

| Событие | Что происходит с кэшем |
|---|---|
| Переход между страницами SPA | Сохраняется |
| Обновление страницы | Теряется |
| Закрытие вкладки | Теряется |
| Возврат назад по истории | Сохраняется, если вкладка не закрывалась |

Память вместо `localStorage` выбрана из-за скорости и размера: чтение синхронное и без десериализации JSON, а лимит `localStorage` в несколько мегабайт быстро становится тесен. Серверные данные к тому же устаревают, поэтому после загрузки страницы их полезно получить заново. Для сохранения кэша между перезагрузками есть `persistQueryClient`.

### Инвалидация

`invalidateQueries` помечает совпавшие записи устаревшими. Активные запросы, которые сейчас используются в смонтированных компонентах, сразу перезапрашиваются в фоне, а неактивные обновятся при следующем монтировании.

```jsx
const queryClient = useQueryClient();

// все ключи с префиксом "users"
queryClient.invalidateQueries({ queryKey: ["users"] });

// только точное совпадение
queryClient.invalidateQueries({
  queryKey: ["users", { status: "active" }],
  exact: true,
});

// произвольное условие по записям
queryClient.invalidateQueries({
  predicate: (query) => query.queryKey[0] === "todos",
});
```

Без `exact: true` совпадение идёт по префиксу массива. Если нужно только пометить данные устаревшими без немедленного запроса, передай `refetchType: "none"`.

## Базовое использование

Пакет ставится одной командой: `npm install @tanstack/react-query`. Клиент из предыдущего раздела оборачивает приложение в `QueryClientProvider`, после чего хуки можно вызывать в любом компоненте.

### Простой запрос

`useQuery` принимает ключ и функцию запроса, а возвращает данные и флаги состояния. Пока первый запрос в процессе, `isPending` равен `true`; после ошибки заполняется `error`.

```jsx
import { useQuery } from "@tanstack/react-query";

function UserList() {
  const { data, isPending, error, refetch } = useQuery({
    queryKey: ["users"],
    queryFn: () => fetch("/api/users").then((res) => res.json()),
  });

  if (isPending) return <Spinner />;
  if (error) return <ErrorMessage error={error} />;

  return (
    <>
      <button onClick={() => refetch()}>Refresh</button>
      <UserTable users={data} />
    </>
  );
}
```

`refetch` запускает запрос вручную поверх текущих данных. Повторное монтирование компонента с тем же ключом сначала отдаст кэшированное значение, а свежесть и необходимость фонового запроса определит `staleTime`.

### Запрос с параметрами и enabled

`enabled` отключает выполнение запроса, пока условие ложно. Типичный случай — id ещё не пришёл из родительского компонента или маршрута.

```jsx
function UserProfile({ userId }) {
  const { data: user, isPending } = useQuery({
    queryKey: ["user", userId],
    queryFn: () => fetchUser(userId),
    enabled: !!userId,
  });

  if (!userId || isPending) return <Spinner />;
  return <Profile user={user} />;
}
```

Пока `enabled` равен `false`, `status` остаётся `pending`, но `fetchStatus` равен `idle` и сетевой запрос не уходит. Когда условие становится истинным, запрос запускается автоматически.

### Зависимые запросы

Если второй запрос использует данные первого, включи его через `enabled` и добавь зависимое значение в ключ.

```jsx
function UserPosts({ userId }) {
  const { data: user } = useQuery({
    queryKey: ["user", userId],
    queryFn: () => fetchUser(userId),
  });

  const { data: posts } = useQuery({
    queryKey: ["posts", user?.id],
    queryFn: () => fetchPosts(user.id),
    enabled: !!user,
  });

  return <PostList user={user} posts={posts ?? []} />;
}
```

Пока `user` не загружен, второй запрос не выполняется и `fetchPosts` не получает `undefined`. Как только пользователь появился, ключ `["posts", user.id]` и `enabled: true` запускают запрос постов.

## Сценарии применения

### Фильтрация и пагинация

При смене страницы или фильтра ключ меняется, и без дополнительных настроек таблица на секунду пропадает и показывает спиннер. Функция `keepPreviousData` из TanStack Query передаётся в `placeholderData` и оставляет на экране данные предыдущего ключа, пока грузятся новые.

```jsx
import { keepPreviousData, useQuery } from "@tanstack/react-query";

function ItemList() {
  const [page, setPage] = useState(1);
  const { data, isPlaceholderData, isFetching } = useQuery({
    queryKey: ["items", page],
    queryFn: () => fetchItems(page),
    placeholderData: keepPreviousData,
  });

  return (
    <Pager
      page={page}
      hasNext={data?.hasNextPage}
      loading={isFetching}
      disabledNext={isPlaceholderData}
      onPage={setPage}
    />
  );
}
```

Пока грузится новая страница, `isPlaceholderData` равен `true`, а `data` содержит ответ старого ключа. В кэш нового ключа placeholder не записывается, поэтому после ответа данные заменяются настоящими. В TanStack Query v5 опции `keepPreviousData: true` больше нет: используется именно `placeholderData: keepPreviousData`.

### Бесконечная прокрутка

`useInfiniteQuery` хранит страницы в массиве `data.pages`. Курсор следующей страницы возвращает `getNextPageParam`; если он вернёт `undefined` или `null`, `hasNextPage` станет `false`.

```jsx
import { useInfiniteQuery } from "@tanstack/react-query";

function InfiniteList() {
  const { data, fetchNextPage, hasNextPage, isFetchingNextPage } =
    useInfiniteQuery({
      queryKey: ["items"],
      queryFn: ({ pageParam }) => fetchItems(pageParam),
      initialPageParam: 1,
      getNextPageParam: (lastPage) => lastPage.nextCursor,
    });

  const items = data?.pages.flatMap((page) => page.items) ?? [];
  // рендер списка и кнопка "Загрузить ещё"
}
```

`initialPageParam` задаёт параметр первой страницы, а `fetchNextPage` запрашивает следующую и дописывает её в `data.pages`. Пока идёт подгрузка, `isFetchingNextPage` позволяет показать индикатор у кнопки или в конце списка.

### Предзагрузка

`prefetchQuery` заранее кладёт данные в кэш, чтобы следующий экран открылся без ожидания. Его обычно вызывают при наведении на ссылку или при появлении элемента во вьюпорте.

```jsx
function ProductLink({ product }) {
  const queryClient = useQueryClient();

  return (
    <Link
      to={`/products/${product.id}`}
      onMouseEnter={() =>
        queryClient.prefetchQuery({
          queryKey: ["product", product.id],
          queryFn: () => fetchProduct(product.id),
        })
      }
    >
      {product.name}
    </Link>
  );
}
```

`prefetchQuery` использует те же правила свежести, что и `useQuery`. Если `staleTime` равен 0, открытый экран сразу запустит фоновый запрос повторно, поэтому для реальной экономии задай `staleTime` в `defaultOptions` или в запросе.

### Параллельные запросы и повторы

Несколько независимых вызовов `useQuery` в одном компоненте выполняются параллельно. Для динамического списка запросов есть `useQueries`, принимающий массив конфигураций.

По умолчанию неудачный запрос повторяется до трёх раз с экспоненциальной задержкой; параметры настраиваются через `retry` и `retryDelay`.

```jsx
useQuery({
  queryKey: ["stats", userId],
  queryFn: fetchStats,
  retry: 3,
  retryDelay: (attempt) => Math.min(1000 * 2 ** attempt, 30000),
});
```

Для мутаций `retry` по умолчанию равен 0: повторять POST или DELETE без явного решения опасно из-за дублирования операций на сервере.

## Мутации

`useMutation` отправляет изменения на сервер: создаёт, обновляет или удаляет данные. В отличие от запросов, результат мутации не кэшируется по ключу, а состояние относится к конкретному вызову: `isPending`, `isError`, `isSuccess`.

Метод `mutate` запускает мутацию и берёт ошибки в состояние хука. `mutateAsync` возвращает промис и пробрасывает ошибку, поэтому его вызов нужно оборачивать в `try/catch`.

### Базовая мутация

`mutationFn` получает аргумент из `mutate`. Пока запрос идёт, кнопку можно заблокировать по `isPending`, а ошибку показать из `error`.

```jsx
function CreatePost() {
  const { mutate, isPending, isError, error } = useMutation({
    mutationFn: (newPost) => api.post("/posts", newPost),
  });

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const form = new FormData(e.currentTarget);
        mutate({ title: form.get("title") });
      }}
    >
      <input name="title" />
      <button disabled={isPending}>Create</button>
      {isError && <p>{error.message}</p>}
    </form>
  );
}
```

После успешной мутации кэш сам не меняется: список постов в памяти останется прежним, пока его не обновить. Это делают через `onSuccess` и `invalidateQueries`.

### Инвалидация после мутации

Колбэк `onSuccess` срабатывает после ответа сервера и получает результат мутации. Инвалидация списка помечает его устаревшим и перезапрашивает активные запросы.

```jsx
function useCreatePost() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (newPost) => api.post("/posts", newPost),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["posts"] });
    },
  });
}
```

Префикс `["posts"]` покрывает все страницы и фильтры списка. Если мутация затронула и детальную страницу, добавь отдельную инвалидацию `["post", id]` или общий префикс домена.

### Оптимистичные обновления

Оптимистичное обновление показывает результат сразу, не дожидаясь ответа сервера. Шаги распределяются по колбэкам: `onMutate` отменяет активные запросы и сохраняет снимок кэша, `onError` откатывает его, `onSettled` синхронизирует данные после любого исхода.

```jsx
function useToggleTodo() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (todo) =>
      api.patch(`/todos/${todo.id}`, { done: !todo.done }),
    onMutate: async (todo) => {
      await queryClient.cancelQueries({ queryKey: ["todos"] });
      const previous = queryClient.getQueryData(["todos"]);
      queryClient.setQueryData(["todos"], (old) =>
        old.map((t) => (t.id === todo.id ? { ...t, done: !t.done } : t))
      );
      return { previous };
    },
    onError: (_err, _todo, context) =>
      queryClient.setQueryData(["todos"], context?.previous),
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: ["todos"] }),
  });
}
```

`cancelQueries` нужен, чтобы уже летящий refetch не перезаписал оптимистичное изменение старыми данными. Возвращённый из `onMutate` объект попадает в третий аргумент `onError` как `context`; при ошибке из него восстанавливается предыдущий список. `onSettled` выполняется и при успехе, и при ошибке, поэтому в конце кэш всё равно сверяется с сервером.

## Продвинутые возможности

### Персистентность и офлайн

Чтобы кэш пережил перезагрузку страницы, его сохраняют в `localStorage` или `sessionStorage` через `persistQueryClient`. `maxAge` задаёт срок хранения в хранилище, а `gcTime` должен быть не меньше, чтобы запись не удалилась из памяти до окончания срока.

```jsx
import { QueryClient } from "@tanstack/react-query";
import { persistQueryClient } from "@tanstack/react-query-persist-client";
import { createSyncStoragePersister } from "@tanstack/query-sync-storage-persister";

const queryClient = new QueryClient({
  defaultOptions: { queries: { gcTime: 1000 * 60 * 60 * 24 } },
});

const persister = createSyncStoragePersister({
  storage: window.localStorage,
});

persistQueryClient({
  queryClient,
  persister,
  maxAge: 1000 * 60 * 60 * 12, // 12 часов
});
```

Восстановленные данные подчиняются `staleTime`: при нулевом значении компонент сразу запросит свежие данные в фоне, а с большим `staleTime` доверится сохранённой копии до истечения срока. Персистентность сохраняет только кэш, а не очередь операций: при отсутствии сети запросы и мутации ставятся на паузу согласно `networkMode` и возобновляются после восстановления соединения.

### DevTools

В режиме разработки полезно подключить панель DevTools. Она показывает записи кэша, их статусы, время последнего обновления и позволяет вручную инвалидировать или удалить запрос.

```jsx
import { ReactQueryDevtools } from "@tanstack/react-query-devtools";

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <MyApp />
      <ReactQueryDevtools initialIsOpen={false} />
    </QueryClientProvider>
  );
}
```

Панель помогает проверить, действительно ли два компонента используют один ключ и не остались ли в кэше старые записи после смены параметров.

### TypeScript

Типы данных и ошибки выводятся из `queryFn`, поэтому явные дженерики нужны редко. Указать их полезно, когда тип ошибки отличается от стандартного `Error`.

```tsx
function useUser(id: number) {
  return useQuery({
    queryKey: ["user", id],
    queryFn: () => fetchUser(id), // Promise<User>
  });
}

// data: User | undefined, error: Error | null
useQuery<User, ApiError>({
  queryKey: ["user", id],
  queryFn: () => fetchUser(id),
});
```

Общий тип ошибки удобно задать в `defaultOptions` через `queries` или в `QueryClient` дженериком. Для переиспользуемых конфигураций есть `queryOptions`, который связывает тип ключа с типом возвращаемых данных.

### Пользовательские хуки

Запросы и мутации домена стоит прятать за хуками. Компонент вызывает `useUser(id)` и не знает, из каких элементов собран ключ и какие запросы нужно инвалидировать после изменения.

```jsx
export function useUser(id) {
  return useQuery({
    queryKey: ["user", id],
    queryFn: () => fetchUser(id),
    enabled: !!id,
  });
}

export function useCreateUser() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (newUser) => api.post("/users", newUser),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["users"] }),
  });
}
```

Такой хук можно переиспользовать в разных экранах, а изменение ключа или стратегии инвалидации делается в одном месте.

### Восстановление прокрутки

TanStack Query не управляет прокруткой и не предоставляет собственного хука для её восстановления. Кэш помогает косвенно: при возврате на страницу данные для прежнего ключа отдаются синхронно, если запись ещё не удалена по `gcTime`, поэтому высота списка не меняется. Саму позицию прокрутки восстанавливает роутер, например `ScrollRestoration` из React Router или TanStack Router.

## SSR, HydrationBoundary и кэш Next.js

При серверном рендере страница приходит с готовой разметкой, но клиентский `QueryClient` пуст. `HydrationBoundary` переносит данные, полученные на сервере, в клиентский кэш, поэтому `useQuery` находит готовую запись и не запускает повторный запрос.

В Next.js App Router серверный этап выполняет Server Component, а состояние передаётся через RSC payload. У этой цепочки два независимых кэша — серверный кэш Next.js и клиентский кэш TanStack Query; `HydrationBoundary` связывает их только в момент передачи данных.

### Серверный prefetch и dehydrate

Server Component создаёт `QueryClient`, наполняет его через `prefetchQuery` и сериализует результат функцией `dehydrate`. Клиентский `QueryClient` для этого не нужен: компонент выполняется только на сервере.

```tsx
import { dehydrate, HydrationBoundary, QueryClient } from "@tanstack/react-query";
import Posts from "./posts";
import { getPosts } from "./api";

export default async function PostsPage() {
  const queryClient = new QueryClient();
  await queryClient.prefetchQuery({
    queryKey: ["posts"],
    queryFn: getPosts,
  });

  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <Posts />
    </HydrationBoundary>
  );
}
```

`prefetchQuery` выполняет запрос и складывает результат в серверный клиент; несколько запросов запускай через `Promise.all`. `dehydrate` по умолчанию включает только успешные запросы, поэтому упавший запрос не попадёт в разметку и будет повторён на клиенте.

Создавай новый `QueryClient` на каждый запрос или используй `cache(() => new QueryClient())` из React. Общий клиент на уровне модуля сохранит данные между пользователями и утечёт один ответ в другой запрос.

### HydrationBoundary на клиенте

В клиентском компоненте вызывается тот же `useQuery` с тем же `queryKey` и `queryFn`. `HydrationBoundary` — клиентский компонент: он берёт `state` из `dehydrate` и вносит записи в ближайший `QueryClient` из контекста.

```tsx
"use client";

import { useQuery } from "@tanstack/react-query";
import { getPosts } from "./api";

export default function Posts() {
  const { data, isPending, error } = useQuery({
    queryKey: ["posts"],
    queryFn: getPosts,
  });

  if (isPending) return <Spinner />;
  if (error) return <ErrorMessage error={error} />;
  return <PostList posts={data} />;
}
```

Новые ключи попадают в кэш во время рендера, поэтому первый клиентский рендер совпадает с HTML сервера и не даёт hydration mismatch. Для ключа, который уже есть в кэше, применяются только более новые данные по `dataUpdatedAt`, причём для существующих записей обновление происходит в эффекте после commit. Если данные в кэше новее dehydrated state, снимок с сервера его не перезапишет.

`HydrationBoundary` можно вкладывать на разных уровнях дерева и создавать отдельный `QueryClient` в каждом Server Component. Вложенные `Suspense` и параллельные маршруты Next.js позволяют стримить готовые части страницы, пока остальные prefetch ещё выполняются.

### Клиентский QueryClient в App Router

Провайдер должен быть клиентским компонентом и создавать `QueryClient` один раз на вкладку. На сервере тот же компонент рендерится заново под каждый запрос, поэтому `useState` с ленивым инициализатором создаёт отдельный клиент на запрос.

```tsx
"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState } from "react";

function makeQueryClient() {
  return new QueryClient({
    defaultOptions: { queries: { staleTime: 60 * 1000 } },
  });
}

export default function Providers({ children }) {
  const [queryClient] = useState(makeQueryClient);

  return (
    <QueryClientProvider client={queryClient}>
      {children}
    </QueryClientProvider>
  );
}
```

`staleTime` больше нуля нужен, чтобы сразу после гидратации TanStack Query не считал данные устаревшими и не запускал фоновый refetch только что отрендеренных данных. Без него на каждой загрузке будет двойной запрос: серверный prefetch и клиентский refetch поверх него.

### Два кэша и ревалидация Next.js

`HydrationBoundary` не читает кэш Next.js и не подписывается на его ревалидацию. Он один раз переносит снимок из RSC payload, после чего серверные и клиентские данные меняются независимо.

| Слой | Чем управляется | Что видит клиент |
|---|---|---|
| Данные на сервере | `"use cache"`, `cacheLife`, `cacheTag`, `fetch` cache / `revalidate` | Только через результат серверного рендера |
| RSC payload и Router Cache | Пререндер, ISR, `Link prefetch`, `revalidatePath` | HTML и `dehydratedState` на момент рендера |
| Кэш TanStack Query | `staleTime`, `gcTime`, `invalidateQueries` | Данные в памяти браузера после гидратации |

Next.js кэширует на нескольких уровнях: результат `"use cache"` с `cacheLife` и `cacheTag`, данные `fetch` с `revalidate` в прежней модели, а также RSC payload статической страницы или prefetch по `Link`. Если RSC payload закэширован на час, то `dehydratedState` внутри него тоже описывает данные часовой давности.

Поэтому `staleTime` задаёт свежесть данных в браузере, а `cacheLife.revalidate` или `revalidate` — как часто сервер пересобирает ответ. При `staleTime: 0` клиент сразу после гидратации сделает фоновый запрос и сведёт на нет свежий SSR; при очень больших значениях в обоих кэшах данные перестанут обновляться после изменения на сервере.

При клиентской навигации новый RSC payload может прийти из Router Cache Next.js. Если в TanStack Query уже лежат более свежие данные, `HydrationBoundary` игнорирует старый снимок; если payload новее, запись обновится.

Не рендерь результат одного и того же запроса из `queryClient.query` в Server Component и из `useQuery` в клиентском компоненте. После клиентского refetch серверный фрагмент не перерисуется и разойдётся с клиентским.

В TanStack Query v5.40+ можно не ждать окончания prefetch: разреши дегидратацию `pending`-запросов через `shouldDehydrateQuery` и вызывай `prefetchQuery` без `await`. Next.js передаст promise потоково в RSC payload, а клиент подхватит его через `useSuspenseQuery`; с обычным `useQuery` эта часть отрендерится в `pending` и не попадёт в серверный HTML.

### Инвалидация после мутации

После мутации нужно обновить оба слоя: серверный кэш Next.js и клиентский кэш TanStack Query. Server Action меняет данные и вызывает серверную ревалидацию, а `onSuccess` мутации инвалидирует совпавшие запросы в браузере.

```tsx
"use server";

import { updateTag } from "next/cache";

export async function createPost(data) {
  await db.post.create({ data });
  updateTag("posts");
}
```

`updateTag` действует только в Server Actions и сразу сбрасывает кэш для сценария read-your-own-writes. Для фонового обновления подойдёт `revalidateTag("posts", "max")` в Server Action или Route Handler; в проектах без Cache Components используют `revalidateTag("posts")` и `revalidatePath("/posts")`.

```tsx
function useCreatePost() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data) => createPost(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["posts"] });
    },
  });
}
```

Ревалидация Next.js не очищает `QueryClient` в браузере, а `invalidateQueries` не меняет серверный кэш, поэтому вызывай оба действия. Если часть страницы рендерит Server Component без TanStack Query, после мутации дополнительно вызови `router.refresh()`, чтобы получить новый RSC payload.

Server Actions подходят для мутаций, но не для `queryFn`: клиентские вызовы выполняются последовательно и конфликтуют с параллельными и фоновыми запросами TanStack Query. Для чтения используй Route Handler или RPC-слой, а Server Action оставляй на запись.

## TanStack Query vs Zustand

У TanStack Query и Zustand разные источники истины. Серверные данные принадлежат серверу и могут измениться после запроса, а UI-состояние существует только в браузере.

| | TanStack Query | Zustand |
|---|---|---|
| Источник истины | Сервер, запросы и мутации | Браузер, клиентский код |
| Что хранит | Кэш ответов по `queryKey` | Произвольные поля и действия |
| Жизненный цикл | Инвалидация, refetch, `gcTime` | Пока открыта страница, плюс `persist` |
| Типичные примеры | Список пользователей, профиль, пагинация | Открытая панель, черновик фильтра, тема |

Если данные приходят с сервера, держи их в кэше TanStack Query и не копируй в Zustand: копия потребует ручной синхронизации после каждой мутации. Если значение создаётся в браузере и не имеет серверного источника, ему место в Zustand или локальном `useState`.

```jsx
const useUIStore = create((set) => ({
  sidebarOpen: false,
  toggleSidebar: () =>
    set((state) => ({ sidebarOpen: !state.sidebarOpen })),
}));

function UserList() {
  const sidebarOpen = useUIStore((state) => state.sidebarOpen);
  const { data: users } = useQuery({
    queryKey: ["users"],
    queryFn: fetchUsers,
  });

  return sidebarOpen ? <Sidebar /> : <UserGrid users={users} />;
}
```

Компонент читает список с сервера из кэша запросов, а флаг панели — из клиентского стора. Аутентификация может сочетать оба инструмента: токен или признак сессии хранится в браузере, а профиль пользователя приходит запросом.

Небольшому приложению с одним API и без глобального UI-состояния хватает TanStack Query и локального `useState`. Статическому сайту без запросов Zustand тоже не нужен. В большинстве приложений с API и сложным интерфейсом используют оба инструмента.

## Миграция с RTK Query

RTK Query — слой кэширования запросов внутри Redux Toolkit. TanStack Query решает ту же задачу без Redux store и middleware: endpoint превращается в `queryKey` и `queryFn`, а mutation endpoint — в `useMutation`.

| RTK Query | TanStack Query |
|---|---|
| `createApi` и `endpoints` | `useQuery` с `queryKey` и `queryFn` |
| Инвалидация через теги | `invalidateQueries` по префиксу ключа |
| `onQueryStarted` и `updateQueryData` | `onMutate` и `setQueryData` |
| Автоматический refetch при фокусе | `refetchOnWindowFocus` и `staleTime` |

В RTK Query описание API выглядит как набор endpoint'ов в одном объекте и подключается к store.

```jsx
const api = createApi({
  baseQuery: fetchBaseQuery({ baseUrl: "/api" }),
  endpoints: (builder) => ({
    getUsers: builder.query({
      query: () => "/users",
    }),
    createUser: builder.mutation({
      query: (body) => ({ url: "/users", method: "POST", body }),
    }),
  }),
});

export const { useGetUsersQuery, useCreateUserMutation } = api;
```

В TanStack Query те же операции описываются обычными хуками, а инвалидация вызывается в `onSuccess` мутации.

```jsx
export function useUsers() {
  return useQuery({
    queryKey: ["users"],
    queryFn: () => fetch("/api/users").then((res) => res.json()),
  });
}

export function useCreateUser() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (newUser) => api.post("/users", newUser),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["users"] }),
  });
}
```

Redux store для загрузки данных больше не нужен. Если на Redux Toolkit оставался другой клиентский код, его можно оставить или перевести на Zustand, а сетевой слой держать в TanStack Query.

## Лучшие практики

1. Ключ должен содержать все параметры из `queryFn` и состоять из сериализуемых значений. Новый массив на каждом рендере допустим, потому что ключ сравнивается по содержимому.
2. Держи иерархию ключей по доменам: `["users", filters]` и `["user", id]`. Тогда инвалидация `["users"]` обновит списки, не задевая детальные записи.
3. Создавай `QueryClient` один раз вне компонента и задавай общие `staleTime`, `gcTime`, `retry` и `refetchOnWindowFocus` в `defaultOptions`.
4. Прячь ключи и инвалидацию в доменные хуки `useUsers`, `useCreateUser`, чтобы компоненты не собирали `queryKey` вручную.
5. Не дублируй серверные данные в `useState` или Zustand. Читай их из `useQuery`, а локальное состояние держи для ввода пользователя и интерфейса.
6. Используй `placeholderData: keepPreviousData` для пагинации и смены фильтров, а `enabled` — для запросов, у которых ещё нет зависимости.

## Антипаттерны

1. Загружать данные в `useEffect` с ручными `loading` и `error`. Это возвращает гонки состояний и лишает компоненты общего кэша.
2. Хранить копию серверного списка в Zustand и синхронизировать её после мутаций вручную. Копии расходятся, если сервер изменился в другом месте.
3. Рендерить `data.name` без проверки `isPending` и `isError`. До успешного ответа `data` может быть `undefined`.
4. Строить `queryKey` без части параметров или класть в него несериализуемые объекты. Разные запросы попадут в одну запись, а одинаковые перестанут совпадать.
5. Забывать обновить кэш после мутации. Если не обновить затронутые записи через `setQueryData`, вызывай `invalidateQueries` в `onSuccess`.
6. Создавать `QueryClient` внутри компонента или вызывать `useQuery` без `QueryClientProvider`. Кэш будет теряться при каждом рендере или хук выбросит ошибку.
7. Хранить UI-состояние вроде открытой модалки в `useQuery`. Для этого достаточно `useState` или Zustand.

## Ключевые тезисы для интервью

- `queryKey` — массив, который хэшируется по содержимому и задаёт запись кэша, дедупликацию и префиксную инвалидацию. Он должен быть сериализуемым и включать все параметры `queryFn`.
- `status` отвечает за данные (`pending`, `error`, `success`), а `fetchStatus` — за сетевой запрос (`fetching`, `paused`, `idle`). При фоновом обновлении `status` остаётся `success`, а `isLoading` равен `false`.
- `staleTime` задаёт свежесть данных и не запускает запрос по таймеру; `gcTime` отсчитывается после отписки последнего компонента и удаляет запись из памяти. `persistQueryClient` сохраняет кэш между перезагрузками.
- В `useMutation` `onMutate` сохраняет снимок кэша и применяет оптимистичное изменение, `onError` откатывает его, а `onSettled` инвалидирует запрос после любого исхода.
- `invalidateQueries` сразу перезапрашивает активные запросы и помечает неактивные устаревшими; `enabled: false` не даёт запросу стартовать до появления зависимости.
- В Next.js App Router Server Component наполняет `QueryClient`, созданный на запрос, `dehydrate` сериализует успешные запросы, а `HydrationBoundary` вносит их в клиентский кэш. Кэш RSC payload и TanStack Query живут отдельно, поэтому после мутации нужны и `revalidateTag`/`updateTag`, и `invalidateQueries`.
- TanStack Query хранит серверное состояние, Zustand — клиентское UI-состояние; дублировать одни и те же данные в обоих инструментах не нужно.

## Заключение

TanStack Query держит серверные данные в одном кэше и синхронизирует их через ключи, мутации и инвалидацию. Клиентское UI-состояние оставляй в Zustand или локальном `useState`, чтобы не смешивать два источника истины.

## Полезные ссылки

- [TanStack Query: Overview](https://tanstack.com/query/latest/docs/framework/react/overview)
- [Query Keys](https://tanstack.com/query/latest/docs/framework/react/guides/query-keys)
- [Mutations](https://tanstack.com/query/latest/docs/framework/react/guides/mutations)
- [Optimistic Updates](https://tanstack.com/query/latest/docs/framework/react/guides/optimistic-updates)
- [Query Invalidation](https://tanstack.com/query/latest/docs/framework/react/guides/query-invalidation)
- [Advanced Server Rendering](https://tanstack.com/query/latest/docs/framework/react/guides/advanced-ssr)
- [Next.js: Caching](https://nextjs.org/docs/app/getting-started/caching)
- [Next.js: Revalidating](https://nextjs.org/docs/app/getting-started/revalidating)
