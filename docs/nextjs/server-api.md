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

Страница профиля показывает имя пользователя из cookie, и после добавления `cookies()` в layout её перестаёт отдавать статический кэш. Так проявляется граница между данными, известными на этапе сборки, и данными конкретного запроса. Пакет `next/headers` открывает вторые: заголовки, cookies и режим черновика. Все функции пакета асинхронные с Next.js 15 и работают только на сервере.

## Содержание

1. [next/headers](#nextheaders)
2. [next/navigation](#nextnavigation)
3. [next/cache](#nextcache)
4. [Клиентские хуки](#клиентские-хуки)
5. [Сводная таблица](#сводная-таблица)
6. [Лучшие практики](#лучшие-практики)
7. [Динамический рендеринг](#динамический-рендеринг)
8. [Разбор вопросов с собеседований](#разбор-вопросов-с-собеседований)
9. [Ключевые тезисы для интервью](#ключевые-тезисы-для-интервью)
10. [Заключение](#заключение)
11. [Полезные ссылки](#полезные-ссылки)

---

## next/headers

`next/headers` даёт доступ к данным входящего запроса на сервере. Без Cache Components любой вызов из этого пакета в `layout` или `page` переводит маршрут в динамический рендеринг. С Cache Components вызов вне `<Suspense>` не даёт маршруту пререндериться, а внутри `<Suspense>` на запросе стримится только его поддерево.

### headers()

Заголовок `user-agent` или `authorization` нужен серверному компоненту, чтобы выбрать разметку или передать токен во внутренний API. Функция `headers()` возвращает read-only объект Web Headers, поэтому чтение идёт стандартными методами `get()`, `has()`, `entries()`, `keys()`, `values()` и `forEach()`.

```tsx
import { headers } from 'next/headers'

export default async function Page() {
  const headersList = await headers()
  const userAgent = headersList.get('user-agent')

  return <p>Клиент: {userAgent}</p>
}
```

Методов `set()` и `delete()` у объекта нет: входящий запрос уже сформирован клиентом. Значение `authorization` тоже приходит от клиента, поэтому доверять ему без проверки нельзя, если перед приложением нет прокси, который перезаписывает этот заголовок.

### cookies()

Cookies хранят тему интерфейса или сессию, и компоненту нужно их прочитать. В Server Component доступно только чтение, а запись и удаление разрешены в Server Functions и Route Handlers. Причина в HTTP: установка cookie меняет заголовок `Set-Cookie` исходящего ответа, а Server Component рендерится в уже начатый поток, где заголовки менять поздно.

```tsx
import { cookies } from 'next/headers'

export default async function Page() {
  const cookieStore = await cookies()
  const theme = cookieStore.get('theme')

  return <p>Тема: {theme?.value}</p>
}
```

Объект `cookieStore` даёт методы `get()`, `getAll()`, `has()`, `set()` и `delete()`. В Server Component вызовы `set()` и `delete()` завершатся ошибкой, поэтому запись переносят в Server Action или Route Handler.

Когда пользователь переключает тему, обработчик формы вызывает Server Action. В Server Function метод `set()` добавляет `Set-Cookie` в ответ и может сразу вернуть обновлённый UI.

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

Опции передаются браузеру вместе с cookie. `httpOnly` скрывает значение от JavaScript на клиенте, `secure` разрешает cookie только по HTTPS, `sameSite` ограничивает кросс-сайтовые запросы, `maxAge` задаёт срок жизни в секундах, а `path` по умолчанию равен `/`. Удаление выполняют через `cookieStore.delete(name)` в тех же местах, где разрешена запись; метод работает только на том же домене и протоколе, где cookie была установлена.

### draftMode()

Редактор CMS хочет видеть неопубликованную статью до релиза, а обычные посетители не должны получать её из кэша. Режим черновика включается cookie `__prerender_bypass`, значение которого заново генерируется при каждом `next build`, поэтому подобрать его нельзя. В Server Component проверяют признак `isEnabled`, а меняют режим только в Route Handler.

```tsx
import { draftMode } from 'next/headers'

export async function GET() {
  const draft = await draftMode()
  draft.enable()
  return new Response('Draft mode enabled')
}
```

Метод `enable()` ставит cookie, а `disable()` удаляет её. Пока режим включён, код внутри директивы `'use cache'` пересчитывается на каждом запросе и не пишет результат в кэш, поэтому предпросмотр не застревает в старых данных. Внутри caching-директив доступно только чтение `isEnabled`; вызывать там `cookies()` и `headers()` нельзя.

## next/navigation

Функции навигации из `next/navigation` прерывают рендер текущего сегмента, а не возвращают JSX или Response. Next.js ловит специальную ошибку на границе и превращает её в редирект или 404. Клиентские хуки работают иначе: они читают URL и вызывают переходы уже после загрузки страницы.

### redirect()

Пользователь открыл страницу поста, которого нет, и его нужно отправить на вход. Вызов `redirect('/login')` завершает рендер и выбрасывает ошибку `NEXT_REDIRECT`; TypeScript знает, что функция возвращает `never`, поэтому `return` не нужен.

```tsx
import { redirect } from 'next/navigation'

export default async function PostPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const post = await getPost(id)

  if (!post) redirect('/login')
  return <article>{post.title}</article>
}
```

Ошибку `NEXT_REDIRECT` перехватывает любой `try/catch` на пути вызова, и редирект не срабатывает. Вызывай `redirect()` вне `try` или пропускай ошибку дальше через `unstable_rethrow()`. Второй аргумент задаёт тип перехода: `'replace'` по умолчанию заменяет запись в истории, `'push'` добавляет новую (он же используется по умолчанию в Server Actions); в Server Components аргумент не влияет ни на что.

В Server Action с JavaScript переход выполняется на клиенте, а при прогрессивном улучшении формы сервер отвечает 303. В остальных случаях `redirect()` отвечает 307, а `permanentRedirect()` отвечает 308. Функция работает при рендеринге в Server и Client Components, в Server Functions и Route Handlers, но не в клиентских обработчиках событий: там нужен `useRouter()`. Абсолютные URL разрешены, поэтому редирект может вести на внешний сайт.

### notFound()

Когда ресурса нет, пользователю нужен 404 и страница `not-found.tsx`. Функция `notFound()` выбрасывает `NEXT_HTTP_ERROR_FALLBACK;404`, рендерит ближайший файл `not-found.tsx` и добавляет `<meta name="robots" content="noindex" />`, чтобы поисковики не индексировали ответ.

```tsx
import { notFound } from 'next/navigation'

export default async function PostPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const post = await getPost(slug)

  if (!post) notFound()
  return <article>{post.title}</article>
}
```

Функция доступна в Server Components, Server Functions и Route Handlers; в Client Components её не вызывают. Как и у `redirect()`, общий `try/catch` подавляет выброшенную ошибку, и 404 не показывается. Тип `never` позволяет обойтись без `return` и сохраняет сужение `post` после проверки.

### useRouter()

В обработчике клика `redirect()` не работает: рендер уже завершён, бросать ошибку негде. Для перехода из события нужен `useRouter()` в Client Component.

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

Метод `push()` добавляет запись в историю, `replace()` заменяет текущую, `refresh()` заново запрашивает серверные компоненты текущего маршрута и очищает клиентский кэш, но не трогает серверный. `prefetch()` загружает маршрут заранее, `back()` и `forward()` ходят по истории. Опция `scroll: false` сохраняет позицию прокрутки, а по умолчанию переход прокручивает страницу наверх. Для обычных ссылок используй `<Link>`: он префетчит маршрут при появлении в зоне видимости и даёт семантичный якорь.

## next/cache

После сохранения поста данные изменились в базе, а страницы продолжают отдавать старый HTML и ответы `fetch` из кэша. Пакет `next/cache` даёт две функции для ручной инвалидации: одна работает по пути, другая по тегам данных. Обе вызываются только в Server Functions и Route Handlers.

### revalidatePath()

Сигнатура функции: `revalidatePath(path, type?)`. Без `type` аргумент задаёт конкретный URL, например `/blog/post-1`. С `type: 'page'` или `'layout'` путь указывает на файл маршрута внутри `app`, например `/blog/[slug]`; для динамических сегментов `type` обязателен, иначе вызов ничего не сделает. Если страница лежит в route group, группу включают в путь. При rewrites нужен destination path, а не адрес из адресной строки.

```ts
'use server'

import { revalidatePath } from 'next/cache'

export async function updatePost(id: string) {
  await savePost(id)
  revalidatePath(`/blog/${id}`)
}
```

В Server Function `revalidatePath` сразу обновляет UI, если пользователь открыт на этом пути. В Route Handler путь только помечается для ревалидации: данные пересчитаются при следующем посещении. Другие страницы, которые используют те же данные с тегом, останутся со старым кэшем, поэтому для них нужен `revalidateTag()`.

### revalidateTag()

Тег навешивают на данные при загрузке: `fetch(url, { next: { tags: ['posts'] } })`, а в функциях с директивой `'use cache'` через `cacheTag('posts')`. Инвалидация по тегу затрагивает все страницы, где эти данные используются, независимо от того, на каком маршруте они отрисованы.

В Next.js 16 второй аргумент `revalidateTag()` обязателен. Он задаёт окно, в течение которого можно отдавать устаревшие данные. Значение `'max'` включает stale-while-revalidate: первый запрос после инвалидации получает старый ответ и запускает фоновое обновление, свежие данные увидит следующий запрос. Объект `{ expire: 0 }` убирает это окно, и следующий запрос блокируется до пересчёта.

```ts
'use server'

import { revalidateTag } from 'next/cache'

export async function addPost() {
  await savePost()
  revalidateTag('posts', 'max')
}
```

Если вебхук вызывает Route Handler и данные нужны свежими немедленно, передавай `{ expire: 0 }`. В Server Action для немедленного истечения тега с обновлением клиентского UI есть `updateTag('posts')`: он не отдаёт stale-ответ. Одноаргументный вызов `revalidateTag('posts')` устарел и ведёт себя как `{ expire: 0 }`.

## Клиентские хуки

Во время клиентской навигации меняется URL, и компонентам в браузере нужно на это реагировать. Хуки `usePathname()` и `useSearchParams()` читают части адреса, а `useRouter()` меняет его программно. Все они требуют директивы `'use client'`; в Server Component путь и query хуками не читают, а `searchParams` там приходит пропом страницы.

### usePathname()

Компоненту навигации нужно подсветить активный пункт меню. `usePathname()` возвращает текущий путь без query string и обновляет компонент при каждом переходе.

```tsx
'use client'

import { usePathname } from 'next/navigation'

export function Breadcrumb() {
  const pathname = usePathname()
  return <p>Текущий путь: {pathname}</p>
}
```

Компонент загружается один раз и перерисовывается при переходах, повторного запроса к серверу не происходит. При rewrites путь в браузере может отличаться от пути пререндера, и тогда `usePathname()` даёт hydration mismatch; значение в таком случае читают после монтирования. С Cache Components и неизвестным динамическим параметром хуку может понадобиться `<Suspense>`.

### useSearchParams()

Строка поиска хранит запрос `?q=...`, и компоненту поиска нужно прочитать его на клиенте. `useSearchParams()` возвращает read-only `URLSearchParams` с методами `get()`, `getAll()`, `has()`, `keys()`, `values()`, `entries()`, `forEach()` и `toString()`.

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

## Лучшие практики

Ошибки обычно возникают на стыке границ: запись там, где разрешено только чтение, или перехват служебной ошибки общим `catch`. Несколько правил помогают не наткнуться на них.

### Не смешивать чтение и запись cookies

В Server Component читай `cookies()` и передавай значение в разметку. Переключатель или форма, которым нужно изменить cookie, вызывают Server Action либо Route Handler; там `cookieStore.set()` и `delete()` работают. Если от cookie зависят кэшированные данные, после изменения вызови `revalidatePath()` или `revalidateTag()`, иначе пользователь останется на старом рендере.

### Не ловить служебные ошибки навигации

Общий `try/catch` вокруг загрузки данных поймает и `NEXT_REDIRECT`, и `NEXT_HTTP_ERROR_FALLBACK;404`. Ограничь `try` только запросом и обработай ошибку загрузки, а решение о редиректе или 404 принимай после блока.

```tsx
import { redirect } from 'next/navigation'

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  let post: Post | null = null

  try {
    post = await fetchPost(id)
  } catch {
    return <p>Не удалось загрузить пост</p>
  }

  if (!post) redirect('/not-found')
  return <article>{post.title}</article>
}
```

`redirect()` вызывается вне `try`, поэтому его ошибка уходит наверх и превращается в редирект. Если без `try` не обойтись, первым действием в `catch` вызывай экспериментальную `unstable_rethrow(error)` или пропускай ошибку с `digest`, начинающимся с `NEXT_`, дальше.

### Согласовывать путь и тег после мутации

После обновления поста одной инвалидации мало, если данные показываются и в списке, и в карточке. `revalidatePath()` обновляет конкретную страницу, `revalidateTag()` помечает устаревшими все страницы с тем же тегом. В Server Action сочетание `revalidatePath('/blog')` и `revalidateTag('posts', 'max')` поддерживает и список, и карточки в согласованном состоянии.

## Динамический рендеринг

Без Cache Components маршрут становится динамическим, когда код читает данные, которых нет на этапе сборки: `headers()`, `cookies()`, `draftMode()` или проп `searchParams` в `page`. Next.js рендерит такой маршрут на каждый запрос и не кладёт готовый HTML в Full Route Cache. Функция `connection()` из `next/server` делает то же самое явно, если нужно дождаться входящего запроса.

С Cache Components приложение собирает оболочку заранее, а request-time API внутри `<Suspense>` стримят только своё поддерево на запросе. Вызов `headers()` или `cookies()` вне `<Suspense>` не даёт маршруту пререндериться и приводит к ошибке сборки. `usePathname()` и `useSearchParams()` работают в браузере и сами по себе не включают серверный динамический рендеринг. `useSearchParams()` требует `<Suspense>` при пререндеринге статической страницы, а `usePathname()` может попросить его с Cache Components на неизвестном динамическом параметре.

## Разбор вопросов с собеседований

### Почему редирект ломается внутри try/catch

Вопрос: «Страница вызывает `redirect()` внутри `try`, но пользователь остаётся на месте. Почему?»

Типичная ошибка: считать, что `redirect()` возвращает объект ответа или что помогает конструкция `return redirect()`. Функция ничего не возвращает: она бросает исключение `NEXT_REDIRECT`, которое нужно вывести за пределы `try`. Блок `catch` перехватывает его первым и превращает в обычную ошибку, поэтому Next.js не видит сигнал о редиректе. Вызывай `redirect()` после блока или используй `unstable_rethrow()` в начале `catch`.

### Почему нельзя записать cookie в Server Component

Вопрос: «Компонент делает `const store = await cookies(); store.set('theme', 'dark')` и падает. В чём причина и куда перенести код?»

Типичная ошибка: объяснять запрет только тем, что функция асинхронная, или советовать обернуть запись в `useEffect`. Запись меняет заголовок `Set-Cookie` ответа, а Server Component может рендериться после начала стриминга, когда заголовки уже отправлены. Чтение работает, потому что cookie приходят в запросе. Запись и удаление выполняют в Server Function или Route Handler, а затем при необходимости инвалидируют кэш через `revalidatePath()` или `revalidateTag()`.

### Почему revalidateTag не обновляет другую страницу

Вопрос: «После `revalidatePath('/blog')` карточка поста на `/dashboard` показывает старые данные. Что не так?»

Типичная ошибка: думать, что `revalidatePath` инвалидирует все данные, из которых построена страница, или что `revalidateTag` мгновенно обновляет всех пользователей. `revalidatePath` затрагивает только указанный путь, а `/dashboard` продолжает читать кэш своих `fetch` с тегом `posts`. `revalidateTag('posts', 'max')` помечает данные устаревшими, но ревалидация запускается при следующем запросе к ним, и первый посетитель ещё получает stale-ответ. Если нужна свежесть немедленно, выбирай `{ expire: 0 }` или `updateTag()` в Server Action.

## Ключевые тезисы для интервью

- `headers()` возвращает read-only Web Headers и вместе с `cookies()` и `draftMode()` читает данные запроса, переводя маршрут в динамический рендеринг.
- `cookies()` читается в Server Components, а `set()` и `delete()` работают только в Server Functions и Route Handlers, потому что меняют `Set-Cookie` ответа.
- `draftMode()` управляет cookie `__prerender_bypass`, значение которого меняется при каждом `next build`; в режиме черновика caching-директивы не сохраняют результат.
- `redirect()` и `notFound()` прерывают рендер специальными ошибками, поэтому их вызовы держат вне `try/catch`.
- `useRouter()` работает только в Client Components; `useSearchParams()` при пререндеринге требует `<Suspense>`, а `usePathname()` обычно обходится без него.
- `revalidatePath()` инвалидирует конкретный путь или layout, `revalidateTag()` помечает по тегу все зависимые страницы; профиль `'max'` даёт stale-while-revalidate, `{ expire: 0 }` требует свежие данные сразу.
- Без Cache Components `headers()`, `cookies()`, `draftMode()` и `searchParams` в `page` включают динамический рендеринг; с Cache Components их вызов должен находиться внутри `<Suspense>`.

## Заключение

`next/headers` даёт доступ к заголовкам, cookies и режиму черновика только на сервере; cookies читаются в Server Components, а меняются в Server Functions и Route Handlers. `redirect()` и `notFound()` прерывают рендер через исключения, поэтому их вызовы держат вне общего `try/catch`, а `useRouter()` закрывает навигацию из клиентских обработчиков. `revalidatePath()` обновляет выбранный путь, `revalidateTag()` помечает устаревшими все данные с тегом, и профиль определяет, получит ли пользователь stale-ответ или будет ждать свежие данные. Request-time API переводят маршрут в динамический рендеринг, а с Cache Components требуют `<Suspense>`, чтобы остальная часть страницы могла пререндериться.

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
