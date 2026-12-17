---
title: "Next.js Server API: headers, cookies, cache"
section: nextjs
description: "Как next/headers, next/navigation и next/cache читают запрос, управляют редиректами и сбрасывают кэш. Почему часть API включает динамический рендеринг."
order: 8
tags: ["nextjs", "next-headers", "next-navigation", "next-cache", "cookies", "server-components"]
questions:
  - "Какие функции входят в next/headers и как они влияют на рендеринг маршрута"
  - "Почему redirect и notFound нельзя вызывать внутри try/catch"
  - "Чем revalidatePath отличается от revalidateTag и как выбрать профиль revalidateTag"
  - "Почему запись cookies запрещена в Server Components"
  - "Как draftMode обходит кэширование и какой cookie он использует"
  - "Когда useSearchParams требует Suspense boundary"
  - "Какие API переводят маршрут в динамический рендеринг, а какие нет"
answers:
  - "В next/headers входят headers() для чтения HTTP-заголовков, cookies() для чтения и записи cookies и draftMode() для управления режимом черновика. Все три асинхронные и читают данные запроса, поэтому их вызов в page или layout переводит маршрут в динамический рендеринг, если не включены Cache Components."
  - "Обе функции прерывают рендеринг, выбрасывая специальную ошибку: NEXT_REDIRECT у redirect() и NEXT_HTTP_ERROR_FALLBACK;404 у notFound(). Блок catch перехватит её как обычную ошибку, поэтому вызов оставляют вне try или пропускают ошибку дальше через unstable_rethrow()."
  - "revalidatePath инвалидирует конкретный URL или route file страницы или layout, а revalidateTag помечает устаревшими все данные с указанным тегом на любых страницах. У revalidateTag обязателен профиль: 'max' отдаёт stale-ответ и обновляет данные в фоне, а { expire: 0 } заставляет следующий запрос ждать свежие данные."
  - "Cookies меняют заголовок Set-Cookie исходящего ответа, а Server Component рендерится в поток ответа, где заголовки уже нельзя менять. Читать cookies в Server Component можно, записывать и удалять их разрешено только в Server Functions и Route Handlers."
  - "draftMode() выставляет cookie __prerender_bypass, значение которого заново генерируется при каждом next build. Пока режим включён, области 'use cache' пересчитываются на каждом запросе и не сохраняют результат в кэш."
  - "При пререндеринге статической страницы вызов useSearchParams() переводит клиентское дерево до ближайшего Suspense boundary в клиентский рендеринг. В production сборка статической страницы без Suspense падает, поэтому компонент с хуком оборачивают в Suspense."
  - "Без Cache Components динамический рендеринг включают headers(), cookies(), draftMode() и чтение searchParams в page. Клиентские хуки useSearchParams() и usePathname() не переводят серверный маршрут в динамический режим, а useSearchParams() влияет только на клиентский пререндер через Suspense."
---

# Next.js Server API: headers, cookies, cache

`next/headers`, `next/navigation` и `next/cache` дают серверному коду Next.js доступ к запросу: заголовкам, cookies, навигации и сбросу кэша. Все они работают на сервере и определяют, будет ли маршрут рендериться статически или на каждый запрос.

В статье разобраны функции этих пакетов и клиентские хуки `next/navigation`, контракты чтения и записи, а также разница между инвалидацией по пути и по тегу.

## Содержание

1. [next/headers](#nextheaders)
2. [next/navigation](#nextnavigation)
3. [next/cache](#nextcache)
4. [Клиентские хуки](#клиентские-хуки)
5. [Сводная таблица](#сводная-таблица)
6. [Динамический рендеринг](#динамический-рендеринг)
7. [Ключевые тезисы для интервью](#ключевые-тезисы-для-интервью)
8. [Заключение](#заключение)
9. [Полезные ссылки](#полезные-ссылки)

---

## next/headers

Пакет `next/headers` читает данные входящего запроса: заголовки, cookies и режим черновика. Все три функции асинхронные с Next.js 15. Без Cache Components любой вызов из пакета в `layout` или `page` переводит маршрут в динамический рендеринг, а с Cache Components вызов вне `<Suspense>` не даёт странице пререндериться.

### headers()

`headers()` возвращает read-only объект Web Headers с методами `get()`, `has()`, `entries()`, `keys()`, `values()` и `forEach()`. Методов `set()` и `delete()` нет: запрос уже сформирован клиентом.

```tsx
import { headers } from 'next/headers'

export default async function Page() {
  const headersList = await headers()
  const userAgent = headersList.get('user-agent')

  return <p>Клиент: {userAgent}</p>
}
```

Заголовок `authorization` приходит от клиента, поэтому доверять ему без проверки нельзя, если перед приложением нет прокси, который перезаписывает это значение.

### cookies()

`cookies()` возвращает объект с методами `get()`, `getAll()`, `has()`, `set()` и `delete()`. В Server Component доступно только чтение: установка cookie меняет заголовок `Set-Cookie` ответа, а Server Component рендерится в уже начатый поток, где заголовки менять поздно. Запись и удаление разрешены в Server Functions и Route Handlers.

```tsx
import { cookies } from 'next/headers'

export default async function Page() {
  const cookieStore = await cookies()
  const theme = cookieStore.get('theme')

  return <p>Тема: {theme?.value}</p>
}
```

В Server Action `set()` добавляет `Set-Cookie` к ответу и может сразу вернуть обновлённый UI. Опции передаются браузеру: `httpOnly` скрывает cookie от JavaScript, `secure` разрешает её только по HTTPS, `sameSite` ограничивает кросс-сайтовые запросы, `maxAge` задаёт срок жизни в секундах, `path` по умолчанию равен `/`.

```tsx
'use server'

import { cookies } from 'next/headers'

export async function setTheme(theme: string) {
  const cookieStore = await cookies()
  cookieStore.set('theme', theme, {
    httpOnly: true,
    secure: true,
    sameSite: 'lax',
    maxAge: 60 * 60 * 24 * 30,
  })
}
```

Удаление выполняют через `cookieStore.delete(name)` там же, где разрешена запись: метод работает только на том же домене и протоколе, где cookie была установлена.

### draftMode()

Режим черновика позволяет редактору видеть неопубликованные страницы в обход кэша. Он включается cookie `__prerender_bypass`, значение которой заново генерируется при каждом `next build`, поэтому подобрать его нельзя. В Server Component проверяют свойство `isEnabled`, а переключают режим только в Route Handler.

```tsx
import { draftMode } from 'next/headers'

export async function GET() {
  const draft = await draftMode()
  draft.enable()
  return new Response('Draft mode enabled')
}
```

Метод `enable()` ставит cookie, `disable()` удаляет её. Пока режим включён, код внутри директивы `'use cache'` пересчитывается на каждом запросе и не пишет результат в кэш. Внутри caching-директив доступно только чтение `isEnabled`; вызывать там `cookies()` и `headers()` нельзя.

## next/navigation

Функции `next/navigation` прерывают рендер текущего сегмента специальной ошибкой, которую Next.js ловит на границе и превращает в редирект или 404. Клиентские хуки работают иначе: они читают URL и запускают переходы уже после загрузки страницы.

### redirect()

`redirect('/login')` завершает рендер и выбрасывает ошибку `NEXT_REDIRECT`. Функция возвращает `never`, поэтому `return` после неё не нужен.

```tsx
import { redirect } from 'next/navigation'

export default async function PostPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const post = await getPost(id)

  if (!post) redirect('/login')
  return <article>{post.title}</article>
}
```

Ошибку `NEXT_REDIRECT` перехватит любой `try/catch` на пути вызова, и редирект не сработает. Вызывай `redirect()` вне `try` или пропускай ошибку дальше через `unstable_rethrow()`. Второй аргумент задаёт тип перехода: `'replace'` по умолчанию заменяет запись в истории, `'push'` добавляет новую (он же используется по умолчанию в Server Actions); в Server Components аргумент ни на что не влияет.

В Server Action с JavaScript переход выполняет клиент, а при прогрессивном улучшении формы сервер отвечает 303. В остальных случаях `redirect()` отвечает 307, `permanentRedirect()` — 308. Функция работает при рендеринге Server и Client Components, в Server Functions и Route Handlers, но не в клиентских обработчиках событий: там нужен `useRouter()`. Абсолютные URL разрешены, поэтому редирект может вести на внешний сайт.

### notFound()

`notFound()` выбрасывает `NEXT_HTTP_ERROR_FALLBACK;404`, рендерит ближайший `not-found.tsx` и добавляет `<meta name="robots" content="noindex" />`. Функция доступна в Server Components, Server Functions и Route Handlers, а в Client Components её не вызывают.

```tsx
import { notFound } from 'next/navigation'

export default async function PostPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const post = await getPost(slug)

  if (!post) notFound()
  return <article>{post.title}</article>
}
```

Как и с `redirect()`, общий `try/catch` подавляет выброшенную ошибку, и 404 не показывается. Тип `never` позволяет обойтись без `return` и сохраняет сужение `post` после проверки.

### useRouter()

В обработчике клика рендер уже завершён, поэтому `redirect()` там не работает. Переход из события выполняют через `useRouter()` в Client Component.

```tsx
'use client'

import { useRouter } from 'next/navigation'

export function GoDashboard() {
  const router = useRouter()
  return (
    <button onClick={() => router.push('/dashboard', { scroll: false })}>
      В дашборд
    </button>
  )
}
```

`push()` добавляет запись в историю, `replace()` заменяет текущую. `refresh()` заново запрашивает серверные компоненты текущего маршрута и очищает клиентский кэш, но не трогает серверный. `prefetch()` загружает маршрут заранее, `back()` и `forward()` ходят по истории. Опция `scroll: false` сохраняет позицию прокрутки, по умолчанию переход прокручивает страницу наверх. Для обычных ссылок используется `<Link>`: он префетчит маршрут при появлении в зоне видимости и даёт семантичный якорь.

## next/cache

`next/cache` содержит две функции ручной инвалидации: одна работает по пути, другая по тегам данных. Обе вызываются только в Server Functions и Route Handlers.

### revalidatePath()

Сигнатура функции — `revalidatePath(path, type?)`. Без `type` аргумент задаёт конкретный URL, например `/blog/post-1`. С `type: 'page'` или `'layout'` путь указывает на файл маршрута внутри `app`, например `/blog/[slug]`; для динамических сегментов `type` обязателен, иначе вызов ничего не сделает.

```ts
'use server'

import { revalidatePath } from 'next/cache'

export async function updatePost(id: string) {
  await savePost(id)
  revalidatePath(`/blog/${id}`)
}
```

Если страница лежит в route group, группу включают в путь. При rewrites нужен destination path, а не адрес из адресной строки. В Server Function `revalidatePath` сразу обновляет UI, если пользователь открыт на этом пути. В Route Handler путь только помечается для ревалидации: данные пересчитаются при следующем посещении. Другие страницы, использующие те же данные с тегом, останутся со старым кэшем — для них нужен `revalidateTag()`.

### revalidateTag()

Тег навешивают при загрузке данных: `fetch(url, { next: { tags: ['posts'] } })`, а в функциях с директивой `'use cache'` — через `cacheTag('posts')`. Инвалидация по тегу затрагивает все страницы, где эти данные используются, независимо от маршрута.

В Next.js 16 второй аргумент `revalidateTag()` обязателен: он задаёт окно, в течение которого можно отдавать устаревшие данные. Значение `'max'` включает stale-while-revalidate: первый запрос после инвалидации получает старый ответ и запускает фоновое обновление, свежие данные увидит следующий запрос. Объект `{ expire: 0 }` убирает это окно, и следующий запрос блокируется до пересчёта.

```ts
'use server'

import { revalidateTag } from 'next/cache'

export async function addPost() {
  await savePost()
  revalidateTag('posts', 'max')
}
```

В Server Action для немедленного истечения тега с обновлением клиентского UI есть `updateTag('posts')`: он не отдаёт stale-ответ. Одноаргументный вызов `revalidateTag('posts')` устарел и ведёт себя как `{ expire: 0 }`.

## Клиентские хуки

Во время клиентской навигации меняется URL, и компонентам в браузере нужно на это реагировать. Хуки `usePathname()` и `useSearchParams()` читают части адреса, `useRouter()` меняет его программно. Все они требуют директивы `'use client'`; в Server Component путь и query хуками не читают, а `searchParams` приходит пропом страницы.

### usePathname()

`usePathname()` возвращает текущий путь без query string и обновляет компонент при каждом переходе. Компонент загружается один раз и перерисовывается при навигации, повторного запроса к серверу не происходит.

```tsx
'use client'

import { usePathname } from 'next/navigation'

export function Breadcrumb() {
  const pathname = usePathname()
  return <p>Текущий путь: {pathname}</p>
}
```

При rewrites путь в браузере может отличаться от пути пререндера, и тогда `usePathname()` даёт hydration mismatch; значение в этом случае читают после монтирования. С Cache Components и неизвестным динамическим параметром хуку может понадобиться `<Suspense>`.

### useSearchParams()

`useSearchParams()` возвращает read-only `URLSearchParams` с методами `get()`, `getAll()`, `has()`, `keys()`, `values()`, `entries()`, `forEach()` и `toString()`.

```tsx
'use client'

import { useSearchParams } from 'next/navigation'

export function SearchBar() {
  const searchParams = useSearchParams()
  return <p>Поиск: {searchParams.get('q')}</p>
}
```

При пререндеринге статической страницы компонент не может получить query заранее, поэтому Next.js переводит клиентское дерево до ближайшего `<Suspense>` в клиентский рендеринг. В начальный HTML попадает фолбэк, а строка поиска подставляется после гидратации. В production статическая страница без `<Suspense>` вокруг такого компонента падает на сборке, хотя в development ошибки может не быть из-за рендера по запросу. Если значение нужно серверному компоненту, его читают из пропа `searchParams` страницы и передают ниже пропсами.

## Сводная таблица

| API | Импорт | Где работает | Назначение |
|-----|--------|--------------|------------|
| `headers()` | `next/headers` | Server Components | Чтение HTTP-заголовков запроса |
| `cookies()` | `next/headers` | Server Components (чтение), Server Functions и Route Handlers (чтение и запись) | Работа с cookies |
| `draftMode()` | `next/headers` | Server Components (`isEnabled`), Route Handlers (`enable`/`disable`) | Режим черновика |
| `redirect()` | `next/navigation` | Server и Client Components при рендеринге, Server Functions, Route Handlers | Перенаправление |
| `notFound()` | `next/navigation` | Server Components, Server Functions, Route Handlers | Страница 404 |
| `useRouter()` | `next/navigation` | Client Components | Программная навигация |
| `usePathname()` | `next/navigation` | Client Components | Текущий путь |
| `useSearchParams()` | `next/navigation` | Client Components | Параметры поиска |
| `revalidatePath()` | `next/cache` | Server Functions, Route Handlers | Инвалидация кэша по пути |
| `revalidateTag()` | `next/cache` | Server Functions, Route Handlers | Инвалидация кэша по тегу |

## Динамический рендеринг

Без Cache Components маршрут становится динамическим, когда код читает данные, которых нет на этапе сборки: `headers()`, `cookies()`, `draftMode()` или проп `searchParams` в `page`. Next.js рендерит такой маршрут на каждый запрос и не кладёт готовый HTML в Full Route Cache. Функция `connection()` из `next/server` делает то же самое явно, если нужно дождаться входящего запроса.

С Cache Components приложение собирает оболочку заранее, а request-time API внутри `<Suspense>` стримят только своё поддерево на запросе. Вызов `headers()` или `cookies()` вне `<Suspense>` не даёт маршруту пререндериться и приводит к ошибке сборки. `usePathname()` и `useSearchParams()` работают в браузере и сами по себе не включают серверный динамический рендеринг. `useSearchParams()` требует `<Suspense>` при пререндеринге статической страницы, а `usePathname()` может попросить его с Cache Components на неизвестном динамическом параметре.

## Ключевые тезисы для интервью

- `headers()` возвращает read-only Web Headers; вместе с `cookies()` и `draftMode()` он читает данные запроса и переводит маршрут в динамический рендеринг.
- `cookies()` читается в Server Components, а `set()` и `delete()` работают только в Server Functions и Route Handlers, потому что меняют `Set-Cookie` ответа.
- `draftMode()` управляет cookie `__prerender_bypass`, значение которой меняется при каждом `next build`; в режиме черновика caching-директивы не сохраняют результат.
- `redirect()` и `notFound()` прерывают рендер специальными ошибками, поэтому их вызовы держат вне `try/catch`.
- `useRouter()` работает только в Client Components; `useSearchParams()` при пререндеринге требует `<Suspense>`, а `usePathname()` обычно обходится без него.
- `revalidatePath()` инвалидирует конкретный путь или layout, `revalidateTag()` помечает по тегу все зависимые страницы; профиль `'max'` даёт stale-while-revalidate, `{ expire: 0 }` требует свежие данные сразу.
- Без Cache Components `headers()`, `cookies()`, `draftMode()` и `searchParams` в `page` включают динамический рендеринг; с Cache Components их вызов должен находиться внутри `<Suspense>`.

## Заключение

Чтение запроса в Next.js всегда связано с границей между сборкой и рантаймом: `next/headers` отдаёт данные конкретного запроса, а запись cookies переносится в Server Functions и Route Handlers. Навигационные функции прерывают рендер исключениями, а сброс кэша выбирается между конкретным путём и тегом в зависимости от того, где используются данные.

## Полезные ссылки

- [Официальная документация Next.js](https://nextjs.org/docs)
- [Server and Client Components](https://nextjs.org/docs/app/getting-started/server-and-client-components)
- [Caching](https://nextjs.org/docs/app/getting-started/caching)
- [Mutating Data](https://nextjs.org/docs/app/getting-started/mutating-data)
- [headers](https://nextjs.org/docs/app/api-reference/functions/headers)
- [cookies](https://nextjs.org/docs/app/api-reference/functions/cookies)
- [draftMode](https://nextjs.org/docs/app/api-reference/functions/draft-mode)
- [redirect](https://nextjs.org/docs/app/api-reference/functions/redirect)
- [notFound](https://nextjs.org/docs/app/api-reference/functions/not-found)
- [revalidateTag](https://nextjs.org/docs/app/api-reference/functions/revalidateTag)
