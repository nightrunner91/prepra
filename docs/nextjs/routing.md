---
title: "Роутинг в Next.js: App Router"
section: nextjs
description: "App Router в Next.js: файловая структура, динамические сегменты, route groups, параллельные и перехватывающие роуты, layout, ошибки и proxy."
order: 3
tags: ["app-router", "nextjs", "routing", "dynamic-routes", "route-groups", "intercepting-routes"]
questions:
  - "Как файловая структура в `app/` превращается в URL-маршруты"
  - "Чем `[slug]`, `[...slug]` и `[[...slug]]` отличаются и какой маршрут победит при конфликте"
  - "Для чего нужны Route Groups и влияют ли они на URL"
  - "Как параллельные роуты `@slot` изолируют loading и error UI на одной странице"
  - "Когда перехватывающий роут показывает модальное окно, а когда полную страницу"
  - "Чем `layout.tsx` отличается от `template.tsx` и почему `error.tsx` не ловит ошибки layout"
  - "Как работает proxy (бывший middleware) и как ограничить его действие matcher'ом"
answers:
  - "Каждая папка в `app/` задаёт сегмент URL, а маршрут открывает файл `page.tsx` или `route.ts`. Вложенность папок создаёт вложенные пути, а папка без такого файла URL не занимает."
  - "`[slug]` захватывает один сегмент, `[...slug]` — один и более, `[[...slug]]` — ноль и более. При конфликте статический сегмент выигрывает у динамического, а динамический — у catch-all, поэтому `/shop/new` обслуживает статическая страница."
  - "Route Groups в круглых скобках группируют маршруты для общего layout и не попадают в URL: `(marketing)/about/page.tsx` открывается как `/about`. Две группы не могут резолвиться в один и тот же путь."
  - "Слоты `@stats` и `@activity` рендерятся как отдельные props layout и могут иметь собственные `loading.tsx` и `error.tsx`, поэтому задержка или сбой одной секции не затрагивает остальные. Имя слота при этом не добавляется в URL."
  - "При клиентском переходе из ленты перехватывающий роут рендерит фото в слоте-модалке поверх текущей страницы, сохраняя контекст. Прямой заход по тому же URL или обновление страницы рендерит полную страницу, потому что сервер не знает о предыдущем клиентском состоянии."
  - "`layout.tsx` сохраняет состояние между переходами внутри сегмента, а `template.tsx` получает новый key и пересоздаёт дочерние клиентские компоненты при смене сегмента. `error.tsx` оборачивает дочерние сегменты, но не layout того же уровня; ошибки корневого layout ловит `global-error.tsx`."
  - "`proxy.ts` (до Next.js 16 — `middleware.ts`) выполняет код до рендера маршрута: проверяет cookies, редиректит, переписывает URL и меняет заголовки. `export const config = { matcher: ['/dashboard/:path*'] }` ограничивает его заданными путями; как единственную авторизацию proxy использовать нельзя."
---

# Роутинг в Next.js: App Router

URL в App Router задаёт дерево папок: сегменты пути складываются в маршрут, а специальные файлы добавляют интерфейс, загрузку и обработку ошибок. На этой основе строятся разные layout для секций, независимые слоты внутри одной страницы и модалки, открывающиеся по обычному URL. Примеры рассчитаны на Next.js 15+ с асинхронными `params`; в Next.js 16 middleware переименован в proxy.

## Содержание

1. [Основы App Router](#основы-app-router)
2. [Базовая маршрутизация](#базовая-маршрутизация)
3. [Динамические сегменты](#динамические-сегменты)
4. [Route Groups](#route-groups)
5. [Параллельные роуты](#параллельные-роуты)
6. [Перехватывающие роуты](#перехватывающие-роуты)
7. [Layouts, templates и границы ошибок](#layouts-templates-и-границы-ошибок)
8. [Route Handlers](#route-handlers)
9. [Навигация](#навигация)
10. [Proxy и middleware](#proxy-и-middleware)
11. [Разбор вопросов с собеседований](#разбор-вопросов-с-собеседований)
12. [Ключевые тезисы для интервью](#ключевые-тезисы-для-интервью)
13. [Заключение](#заключение)
14. [Полезные ссылки](#полезные-ссылки)

---

## Основы App Router

App Router появился в Next.js 13 и заменил маршрутизацию Pages Router файловым деревом в директории `app/`. Каждая папка внутри неё соответствует сегменту URL, а компоненты по умолчанию выполняются на сервере как React Server Components. Вложенные layout сохраняют общий интерфейс при переходах, а данные и разметка могут стримиться частями.

Минимальная структура проекта выглядит так:

```
app/
├── layout.tsx              # корневой layout, обязателен
├── page.tsx                # /
├── blog/
│   ├── layout.tsx          # общий UI для /blog/*
│   ├── page.tsx            # /blog
│   └── [slug]/page.tsx     # /blog/hello-world
└── api/users/route.ts      # /api/users
```

Корневой `layout.tsx` обязателен и должен содержать теги `<html>` и `<body>`. Остальные специальные файлы необязательны: `page.tsx` открывает страницу, `route.ts` создаёт HTTP-обработчик, а `loading.tsx`, `error.tsx`, `not-found.tsx` и `template.tsx` меняют поведение сегмента.

## Базовая маршрутизация

Имя папки становится статическим сегментом URL, а вложенность папок создаёт вложенный путь: `app/shop/cart/page.tsx` отвечает за `/shop/cart`. Маршрут становится публичным только при наличии `page.tsx` или `route.ts`; одна папка без такого файла URL не занимает.

Файл страницы экспортирует React-компонент. По умолчанию он серверный, поэтому может быть `async` и напрямую обращаться к данным:

```tsx
// app/blog/page.tsx → /blog
export default async function BlogPage() {
  const posts = await getPosts()
  return <ul>{posts.map((post) => <li key={post.id}>{post.title}</li>)}</ul>
}
```

Next.js рендерит этот компонент на сервере и отправляет клиенту разметку и RSC payload. Клиентский JavaScript для страницы добавляется только тогда, когда в дереве встречается компонент с директивой `'use client'`.

Компоненты, утилиты и CSS можно хранить рядом с маршрутом: файлы с неспециальными именами не становятся маршрутами. Для явного отделения внутренних файлов используют приватные папки с префиксом `_`, например `app/blog/_components/`. Общий код, который нужен нескольким секциям, чаще выносят в `components/` и `lib/` вне `app/`, но это вопрос организации проекта, а не требование роутера.

## Динамические сегменты

Когда часть пути неизвестна заранее, сегмент заключают в квадратные скобки. Папка `[slug]` захватывает ровно один сегмент URL и передаёт его странице в prop `params`:

```tsx
// app/blog/[slug]/page.tsx
export default async function BlogPost({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  const post = await getPost(slug)
  return <article>{post.content}</article>
}
```

В Next.js 15+ `params` и `searchParams` приходят промисами. В серверном компоненте их дожидаются через `await`; в клиентской странице, которая не может быть `async`, используют `use(params)` из React или хук `useParams` в дочерних клиентских компонентах. В Next.js 14 и раньше эти props были синхронными объектами. Функция `generateMetadata` получает тот же промис `params`, поэтому метаданные динамической страницы строят после его ожидания.

Catch-all сегмент `[...slug]` захватывает один и более сегментов и отдаёт массив строк. Optional catch-all `[[...slug]]` дополнительно совпадает с родительским путём без параметра:

| Файл | Пример URL | `params` после `await` |
|------|------------|------------------------|
| `app/blog/[slug]/page.tsx` | `/blog/hello` | `{ slug: 'hello' }` |
| `app/docs/[...slug]/page.tsx` | `/docs/a/b` | `{ slug: ['a', 'b'] }` |
| `app/shop/[[...slug]]/page.tsx` | `/shop` | `{ slug: undefined }` |
| `app/shop/[[...slug]]/page.tsx` | `/shop/a/b` | `{ slug: ['a', 'b'] }` |

Пример catch-all страницы:

```tsx
// app/docs/[...slug]/page.tsx
export default async function DocsPage({
  params,
}: {
  params: Promise<{ slug: string[] }>
}) {
  const { slug } = await params
  return <p>{slug.join(' / ')}</p>
}
```

Путь `/docs` для такого файла не совпадёт с маршрутом: ему нужен хотя бы один сегмент после `/docs`. Если нужен и сам `/docs`, сегмент делают optional через `[[...slug]]` и проверяют `slug` на `undefined`.

При конфликте маршрутов Next.js выбирает наиболее конкретный: статический сегмент важнее динамического `[param]`, а динамический важнее catch-all `[...slug]`. В дереве ниже запрос `/shop/new` обслуживает статическая страница, хотя рядом есть динамический и catch-all маршруты:

```
app/shop/
├── new/page.tsx           # /shop/new
├── [category]/page.tsx    # /shop/electronics
└── [...slug]/page.tsx     # /shop/a/b
```

Два маршрута с одинаковой специфичностью, например две Route Groups с одинаковым итоговым путём, не разрешаются по приоритету и приводят к ошибке сборки. Для динамических страниц, которые нужно собрать заранее, экспортируют `generateStaticParams`:

```tsx
export async function generateStaticParams() {
  const posts = await getPosts()
  return posts.map((post) => ({ slug: post.slug }))
}
```

Next.js собирает перечисленные значения заранее, на этапе сборки. Остальные slug обрабатываются по запросу, если сегмент не запрещает новые параметры через `dynamicParams = false`.

## Route Groups

Route Groups нужны, когда маршруты надо сгруппировать для общего layout или организации кода, не меняя URL. Папку заключают в круглые скобки, и она исчезает из пути:

```
app/
├── layout.tsx
├── (marketing)/
│   ├── layout.tsx
│   └── about/page.tsx       # /about
└── (dashboard)/
    ├── layout.tsx
    └── settings/page.tsx    # /settings
```

Группа `(marketing)` получает собственный layout, но URL остаётся `/about`. Внутри группы можно разместить `loading.tsx`, `error.tsx` и `not-found.tsx`, чтобы они действовали только на её маршруты. Две группы не должны резолвиться в один и тот же путь: `(marketing)/about` и `(shop)/about` одновременно создать нельзя.

Если убрать корневой `app/layout.tsx` и дать каждой группе свой layout с `<html>` и `<body>`, получится несколько корневых layout. Переход между ними выполняет полную загрузку страницы, потому что меняется корневой документ. При этом домашний маршрут `/` нужно определить внутри одной из групп.

## Параллельные роуты

Параллельные роуты делят одну страницу на независимые секции. Слоты объявляют папками с префиксом `@` и передают в общий layout как отдельные props. Например, dashboard может одновременно рендерить основную страницу, статистику и ленту активности:

```
app/dashboard/
├── layout.tsx
├── page.tsx
├── @stats/
│   ├── page.tsx
│   └── error.tsx
└── @activity/page.tsx
```

Layout принимает слоты по именам папок без символа `@`:

```tsx
// app/dashboard/layout.tsx
export default function DashboardLayout({
  children, stats, activity,
}: { children: React.ReactNode; stats: React.ReactNode; activity: React.ReactNode }) {
  return <main>{children}<aside>{stats}</aside><aside>{activity}</aside></main>
}
```

Каждый слот рендерится независимо и может стримиться своим потоком. Если внутри `@stats` лежит собственный `error.tsx`, ошибка загрузки статистики заменяет только этот слот, а основная страница и активность остаются на месте. Аналогично `loading.tsx` внутри слота даёт собственную заглушку.

Имя слота не попадает в URL: `@stats/page.tsx` участвует в `/dashboard`, а не в `/dashboard/stats`. При этом вложенная страница слота, например `@stats/details/page.tsx`, занимает путь `/dashboard/details`, потому что сама папка слота сегментом не считается. Вложенный `layout.tsx` внутри слота позволяет переключать вкладки внутри него, сохраняя остальные секции.

При полной загрузке или обновлении Next.js не может восстановить активную страницу каждого слота. Для такого случая слоту нужен `default.tsx`: он возвращает `null`, если секцию надо скрыть, или вызывает `notFound()`. Для именованных слотов, которые могут не совпасть с URL, отсутствие `default.tsx` приводит к ошибке сборки. Обычный `children` тоже считается неявным слотом, но без `default.tsx` при несовпадении отдаётся 404.

## Перехватывающие роуты

Перехватывающий роут загружает страницу из другой части приложения внутри текущего layout. Типичный сценарий — клик по фото в ленте открывает модалку поверх неё, а прямой заход по адресу фото показывает полноценную страницу. Синтаксис перехвата задаёт относительный уровень сегментов:

- `(.)` перехватывает маршрут на том же уровне;
- `(..)` — на один уровень выше;
- `(..)(..)` — на два уровня выше;
- `(...)` — от корня `app/`.

Уровни считаются по сегментам маршрута, а не по папкам файловой системы. Папки слотов `@modal` в этом подсчёте не участвуют. Рабочая схема модалки использует параллельный слот и обычную страницу фото:

```
app/
├── layout.tsx
├── feed/page.tsx
├── photo/[id]/page.tsx
└── @modal/
    ├── default.tsx
    └── (.)photo/[id]/page.tsx
```

Корневой layout рендерит основное содержимое и слот модалки:

```tsx
// app/layout.tsx
export default function RootLayout({
  children, modal,
}: { children: React.ReactNode; modal: React.ReactNode }) {
  return <html lang="ru"><body>{children}{modal}</body></html>
}
```

Перехваченная страница открывает фото внутри модального компонента:

```tsx
// app/@modal/(.)photo/[id]/page.tsx
export default async function PhotoModal({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  return <Modal><Photo id={id} /></Modal>
}
```

Когда пользователь кликает по ссылке `/photo/123` из ленты, Next.js выполняет клиентский переход и подставляет перехваченную страницу в слот `modal`. Лента остаётся в `children`, адрес в браузере меняется на `/photo/123`. Закрыть модалку можно через `router.back()` или ссылку на ленту.

При обновлении страницы или прямом переходе по `/photo/123` перехват не срабатывает. Next.js рендерит обычную страницу `app/photo/[id]/page.tsx` в `children`, а для слота `modal` берёт `default.tsx`, который возвращает `null`. Такое поведение нужно для шаринга ссылок: получатель открывает полноценную страницу без состояния ленты, а поисковики и скринридеры получают самостоятельный документ.

## Layouts, templates и границы ошибок

### layout.tsx

Layout оборачивает сегмент и все вложенные маршруты, получая их через обязательный prop `children`. При навигации между страницами внутри одного layout он не пересоздаётся, поэтому сохраняет состояние и не запускает повторные эффекты. Именно в layout размещают общую навигацию, сайдбары и провайдеры.

```tsx
// app/layout.tsx
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ru">
      <body>{children}</body>
    </html>
  )
}
```

Корневой layout обязателен и задаёт `<html>` и `<body>`. Layout не перерисовывается при смене query-параметров, поэтому актуальный `searchParams` читают в `page.tsx` или в клиентском компоненте через `useSearchParams`, а путь — через `usePathname`. Ошибку, возникшую в самом layout, его собственный `error.tsx` не перехватывает: boundary находится ниже.

### template.tsx

Template оборачивает сегмент так же, как layout, но получает уникальный key и пересоздаётся при смене сегмента, включая изменение динамического параметра. Клиентские компоненты внутри него теряют состояние, эффекты запускаются заново, DOM создаётся заново. Смена только query-параметров пересоздание не вызывает.

```tsx
// app/dashboard/template.tsx
export default function DashboardTemplate({ children }: { children: React.ReactNode }) {
  return <div className="animate-fade-in">{children}</div>
}
```

Template выбирают для анимаций входа, сброса формы при переходе на другой маршрут или повторной синхронизации `useEffect`. Layout при этом остаётся предпочтительным вариантом для постоянного интерфейса: template вкладывается между ним и дочерним содержимым и не заменяет его.

### loading.tsx

`loading.tsx` создаёт мгновенный fallback для сегмента. Next.js оборачивает в Suspense страницу и вложенные layout, но не layout, template и error того же уровня. Компонент не принимает props и по умолчанию является серверным.

```tsx
// app/blog/loading.tsx
export default function BlogLoading() {
  return <div className="skeleton">Загрузка списка…</div>
}
```

Пока сервер рендерит страницу, пользователь видит заглушку, а готовый HTML досылается потоком. Если медленные данные читаются в layout через `cookies()`, `headers()` или некэшированный `fetch`, этот fallback их не закроет: layout находится выше Suspense-границы. Такие данные переносят в страницу или оборачивают в отдельный `<Suspense>` внутри layout. Для независимых блоков одной страницы удобнее ручные `<Suspense>` вокруг каждого блока.

### error.tsx

`error.tsx` превращает сегмент в React error boundary. Файл обязан быть клиентским компонентом с директивой `'use client'`. Boundary ловит ошибки рендера в странице, `loading.tsx`, `not-found.tsx` и вложенных layout, но не в layout и template того же сегмента.

```tsx
// app/blog/error.tsx
'use client'

export default function BlogError({ retry }: { retry: () => void }) {
  return <button onClick={() => retry()}>Повторить загрузку</button>
}
```

В Next.js 16.3+ prop `retry` заново запрашивает и рендерит сегмент. В более ранних версиях доступен `reset`: он очищает состояние boundary и перерисовывает детей без повторной загрузки данных. Ошибки из серверных компонентов в production приходят клиенту с обезличенным сообщением и хешем `error.digest`, который помогает сопоставить их с серверными логами.

Для ошибок в корневом layout или template используют `app/global-error.tsx`. Он тоже клиентский, заменяет корневой layout при срабатывании и должен сам рендерить `<html>` и `<body>`. Локальный `error.tsx` создают, когда секции нужна своя логика восстановления или ссылки; общий boundary достаточен, если поведение одинаково.

### not-found.tsx

`not-found.tsx` показывает UI для ожидаемо отсутствующего ресурса. В серверном компоненте вызывают `notFound()` из `next/navigation`, и Next.js ищет ближайший `not-found.tsx` в текущем сегменте или выше; в Route Handler этот вызов возвращает ответ 404:

```tsx
// app/blog/[slug]/page.tsx
import { notFound } from 'next/navigation'

export default async function PostPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const post = await getPost(slug)
  if (!post) notFound()
  return <article>{post.content}</article>
}
```

Файл не принимает props и по умолчанию является серверным компонентом. Корневой `app/not-found.tsx` также обслуживает URL, которым не нашлось ни одного маршрута, поэтому его оформляют как общую страницу 404. Вложенный `not-found.tsx` полезен, когда вместо общего текста можно предложить популярные посты, похожие товары или поиск по разделу.

## Route Handlers

Route Handler создаёт HTTP-эндпоинт в файле `route.ts`. Он экспортирует функции с именами HTTP-методов: `GET`, `POST`, `PUT`, `PATCH`, `DELETE`, `HEAD` и `OPTIONS`. В одном сегменте нельзя одновременно разместить `page.tsx` и `route.ts`, потому что оба файла претендуют на один URL.

```ts
// app/api/users/route.ts
export async function GET() {
  const users = await db.user.findMany()
  return Response.json(users)
}
export async function POST(request: Request) {
  const data = await request.json()
  const user = await db.user.create({ data })
  return Response.json(user, { status: 201 })
}
```

Обработчик работает с Web API `Request` и `Response`; `NextRequest` и `NextResponse` из `next/server` добавляют удобный доступ к `nextUrl`, cookies и заголовкам. Query-параметры читают через `new URL(request.url).searchParams` или `request.nextUrl.searchParams`. В динамическом маршруте `app/api/users/[id]/route.ts` параметры приходят вторым аргументом как промис:

```ts
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params
  return Response.json({ id })
}
```

С Next.js 15 `GET`-обработчики по умолчанию не кэшируются, поэтому ответы вроде списка пользователей вычисляются на каждый запрос, если не включить кэш явно. Если `OPTIONS` не экспортирован, Next.js формирует его автоматически на основе остальных методов.

## Навигация

Компонент `Link` из `next/link` выполняет клиентский переход без полной перезагрузки документа: общие layout сохраняются, а Next.js загружает RSC payload нового маршрута. Ссылки, попавшие во viewport, предзагружаются в фоне. Статические маршруты предзагружаются целиком, динамические — частично, если у сегмента есть `loading.tsx`.

```tsx
import Link from 'next/link'

export default function Navigation() {
  return (
    <nav>
      <Link href="/blog">Блог</Link>
      <Link href={{ pathname: '/shop', query: { sort: 'price' } }}>Каталог</Link>
    </nav>
  )
}
```

`Link` рендерит обычный `<a>`, поэтому работает с клавиатурой, контекстным меню и открытием в новой вкладке. Для длинного списка ссылок предзагрузку можно отключить через `prefetch={false}`, чтобы не тратить ресурсы на маршруты, которые пользователь не откроет. Текущий путь в клиентском компоненте читают через `usePathname`.

Программная навигация в клиентском компоненте использует `useRouter` из `next/navigation`: методы `push` добавляют запись в историю, `replace` заменяет текущую, `back` возвращает назад, `refresh` заново запрашивает серверный рендер текущего маршрута. В серверном компоненте для редиректа вызывают `redirect('/login')`, а для 404 — `notFound()`. Обычные ссылки навигации остаются предпочтительнее `router.push`, потому что `Link` заранее предзагружает маршрут.

## Proxy и middleware

В Next.js 16 файл `middleware.ts` переименован в `proxy.ts`, а функция `middleware` — в `proxy`. Механика прежняя: код выполняется на сервере до рендера маршрута и может перенаправить запрос, переписать URL, изменить заголовки или cookies либо сразу вернуть ответ. Файл кладут в корень проекта или в `src/` на одном уровне с `app/`. В Next.js 16 proxy по умолчанию работает в Node.js runtime.

```ts
// proxy.ts
import { NextResponse, type NextRequest } from 'next/server'

export function proxy(request: NextRequest) {
  if (!request.cookies.has('session')) {
    return NextResponse.redirect(new URL('/login', request.url))
  }
  return NextResponse.next()
}
export const config = { matcher: ['/dashboard/:path*'] }
```

Без `matcher` proxy вызывается на каждом запросе, включая статику `_next/static`, оптимизацию изображений и файлы из `public/`. Шаблон `matcher` должен быть статической константой, чтобы Next.js мог проанализировать его на этапе сборки. Для исключения служебных путей обычно используют отрицательный lookahead, например `'/((?!api|_next/static|_next/image|favicon.ico).*)'`.

Proxy подходит для ранних редиректов по cookie, A/B-переписывания и общих заголовков. Проверку прав в приложении proxy не заменяет: Server Action вызывается POST-запросом на текущий маршрут и может не попасть под `matcher`, а медленные запросы к сессии в proxy увеличивают задержку каждого запроса. Аутентификацию и проверку ролей повторяют в Server Components, Server Actions и Route Handlers, особенно перед чтением или изменением данных.

## Разбор вопросов с собеседований

### Почему `error.tsx` не ловит ошибку в `layout.tsx` того же сегмента?

Типичный поверхностный ответ: «`error.tsx` оборачивает весь сегмент, значит, перехватывает всё». На деле React error boundary не может поймать ошибку компонента, внутри которого сам находится. В иерархии `layout` рендерит `template`, затем `error`, затем `loading` и страницу, поэтому ошибка layout всплывает выше его собственного boundary.

Правильное решение — перенести проблемный код из layout в страницу, обернуть часть layout в отдельный `<Suspense>` или error boundary либо добавить `global-error.tsx` для ошибок корневого layout. `global-error` рендерит собственный документ вместо корневого layout, поэтому в нём нужны свои `<html>` и `<body>`.

### Где размещать перехватывающий маршрут `(.)photo`?

Частая ошибка — отсчитывать уровни от файловой системы и ставить `(.)photo` внутрь `feed`, ожидая перехват соседнего `/photo`. В таком случае `(.)` означает тот же сегмент `feed`, и маршрут соответствует `/feed/photo`, а не `/photo`.

Считать нужно по сегментам URL. В официальной схеме с модалкой `@modal` не считается сегментом, поэтому `app/@modal/(.)photo/[id]` перехватывает `/photo/[id]` на одном уровне с корнем. Если обходиться без слота и перехватывать из `feed`, нужен переход на уровень выше: `app/feed/(..)photo/[id]`.

### Достаточно ли проверять сессию только в proxy или middleware?

Обычно отвечают, что «весь трафик проходит через middleware», и на этом ограничиваются. Это неверная модель безопасности: `matcher` может исключать часть путей, а Server Action нельзя считать отдельным маршрутом, который обязательно попадёт под проверку. Кроме того, ошибка в шаблоне `matcher` или перенос действия в другой маршрут незаметно снимает защиту.

Proxy используют для оптимистичного редиректа: быстро отправить пользователя без cookie на страницу входа. Окончательную проверку сессии и прав выполняют в слое доступа к данным или в каждом обработчике перед чтением и записью, а в proxy не делают тяжёлых запросов к базе.

## Ключевые тезисы для интервью

- Папки в `app/` задают сегменты URL, а публичный маршрут появляется при наличии `page.tsx` или `route.ts`; вложенность папок создаёт вложенные пути.
- `[slug]` захватывает один сегмент, `[...slug]` — один и более, `[[...slug]]` — ноль и более; статические сегменты приоритетнее динамических, а динамические — catch-all. В Next.js 15+ `params` и `searchParams` являются промисами.
- Route Groups `(group)` исключают папку из URL и дают отдельный layout; одинаковый итоговый путь из двух групп приводит к ошибке сборки.
- Параллельные роуты `@slot` передают секции как props layout, не добавляют имя слота в URL и изолируют loading/error; для несовпадающих слотов при полной загрузке нужен `default.tsx`.
- Перехватывающие роуты считают уровни по сегментам маршрута, а не по файловой системе; при клиентском переходе открывается перехваченный UI, при прямом заходе — обычная страница.
- `layout.tsx` сохраняет состояние между переходами, `template.tsx` пересоздаётся при смене сегмента, а `error.tsx` не перехватывает ошибки своего layout; для корня нужен `global-error.tsx`.
- В Next.js 16 `middleware.ts` переименован в `proxy.ts`; proxy служит для редиректов, переписывания и заголовков, а проверка доступа к данным остаётся в приложении.

## Заключение

App Router связывает URL с деревом папок `app/`, где специальные файлы добавляют layout, загрузку, обработку ошибок и API. Динамические сегменты и Route Groups задают структуру путей, а параллельные и перехватывающие роуты позволяют собирать сложные интерфейсы из независимых частей без потери URL-контекста. Границы `error.tsx`, `loading.tsx` и `not-found.tsx` работают на уровне сегментов, поэтому место файла определяет, какую часть страницы он защищает. Proxy остаётся инструментом для ранних редиректов и заголовков, а проверка данных и доступов живёт в серверном коде.

## Полезные ссылки

- [Project Structure – Next.js Docs](https://nextjs.org/docs/app/getting-started/project-structure)
- [Dynamic Route Segments – Next.js Docs](https://nextjs.org/docs/app/api-reference/file-conventions/dynamic-routes)
- [Route Groups – Next.js Docs](https://nextjs.org/docs/app/api-reference/file-conventions/route-groups)
- [Parallel Routes – Next.js Docs](https://nextjs.org/docs/app/api-reference/file-conventions/parallel-routes)
- [Intercepting Routes – Next.js Docs](https://nextjs.org/docs/app/api-reference/file-conventions/intercepting-routes)
- [Error Handling – Next.js Docs](https://nextjs.org/docs/app/getting-started/error-handling)
- [Route Handlers – Next.js Docs](https://nextjs.org/docs/app/api-reference/file-conventions/route)
- [Proxy – Next.js Docs](https://nextjs.org/docs/app/api-reference/file-conventions/proxy)
