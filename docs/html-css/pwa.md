---
title: "Progressive Web App: офлайн, установка и push-уведомления"
section: html-css
stacks: []
description: "PWA без привязки к фреймворку: Web App Manifest, Service Worker, стратегии кэширования, offline, push, Background Sync и ограничения iOS."
order: 19
tags: ["pwa", "service-worker", "web-app-manifest", "workbox", "next-pwa"]
questions:
  - "Из каких трёх обязательных частей состоит PWA"
  - "Что описывает Web App Manifest и зачем нужен `purpose: maskable`"
  - "Как работает жизненный цикл Service Worker и что делают `skipWaiting` и `clients.claim`"
  - "Чем отличаются стратегии Cache First, Network First и Stale While Revalidate"
  - "Как реализовать offline-страницу и индикатор офлайн-статуса в React"
  - "Как подписаться на push-уведомления и обработать их в Service Worker"
  - "Что делает Background Sync и когда он полезен"
  - "Как подключить PWA к Next.js в App Router и чем Serwist отличается от устаревшего next-pwa"
  - "Какие ограничения у PWA на iOS и Android"
answers:
  - "PWA = HTTPS + Web App Manifest + Service Worker: HTTPS гарантирует целостность сервис-воркера и безопасность push, manifest описывает приложение для браузера, а Service Worker перехватывает сетевые запросы и даёт офлайн, push и фоновую синхронизацию."
  - "Manifest описывает имя, иконки, display (standalone/fullscreen/minimal-ui/browser), start_url и scope — границы навигации PWA. purpose: maskable нужен для адаптивных иконок Android: система обрезает иконку по маске, поэтому по краям нужны отступы."
  - "Жизненный цикл SW: register → installing → installed → waiting → activating → activated; при обновлении новый SW ждёт, пока все вкладки со старым закроются. skipWaiting() активирует новый SW немедленно, а clients.claim() заставляет его сразу контролировать все вкладки."
  - "Cache First сначала отдаёт ответ из кэша и пишет туда при промахе — для статики (JS, CSS, шрифты); Network First пробует сеть и падает на кэш при ошибке — для API; Stale While Revalidate мгновенно отдаёт кэш и в фоне обновляет его из сети — для контента с фоновым обновлением."
  - "Offline-страница — отдельный offline.html, который SW отдаёт при провале fetch с request.mode === navigate. Индикатор статуса — хук useOnlineStatus, читающий navigator.onLine и слушающий события online/offline для показа банера."
  - "Сначала Notification.requestPermission(), затем registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: VAPID-ключ }) и отправка subscription на сервер. В SW обработчик push вызывает self.registration.showNotification, а notificationclick открывает окно через clients.openWindow."
  - "Background Sync через registration.sync.register(tag) откладывает действие и выполняет его в обработчике sync в SW после восстановления соединения. Полезен для отправки сообщений, аналитики и синхронизации данных, отправленных в офлайне."
  - "Manifest в App Router объявляется файлом app/manifest.ts, возвращающим MetadataRoute.Manifest. Service Worker собирает @serwist/next — поддерживаемый форк Workbox: в next.config задаются swSrc/swDest, а в воркере precacheEntries подключает self.__SW_MANIFEST, runtimeCaching задаёт стратегии. Оригинальный next-pwa не обновляется с 2022 года и не работает со сборкой на Turbopack."
  - "iOS: push только с 16.4+ и после установки на экран «Домой», нет beforeinstallprompt (установка через Share → Add to Home Screen), нет Background Sync. Android: push работает через FCM и требует Google Play Services, поэтому на устройствах без них (Huawei) не приходит."
---

# Progressive Web App: офлайн, установка и push-уведомления

Вы открываете сайт в метро, а на экране белый лист и ошибка сети. Иконка приложения уже лежит на домашнем экране, но без интернета от неё нет толку: ни списка задач, ни последних новостей, ни черновика, начатого утром. PWA начинается с попытки это исправить — страница один раз загружается, складывает нужное в кэш и при следующем запуске обходится без сети.

Приёмы, о которых пойдёт речь, не принадлежат ни React, ни Next.js, ни какому-либо другому фреймворку. Это возможности браузера: Web App Manifest, Service Worker, Push API. Фреймворки добавляют к ним обёртки и генераторы, поэтому основная часть статьи — про платформу, а React и Next.js появляются в примерах и в отдельном разделе в конце.

## Содержание

1. [Мини-словарь](#мини-словарь)
2. [Что делает приложение прогрессивным](#что-делает-приложение-прогрессивным)
3. [Три столпа PWA](#три-столпа-pwa)
4. [Web App Manifest](#web-app-manifest)
5. [Service Workers](#service-workers)
6. [Стратегии кэширования](#стратегии-кэширования)
7. [Workbox: библиотека поверх Service Worker](#workbox-библиотека-поверх-service-worker)
8. [Offline-режим](#offline-режим)
9. [Push-уведомления](#push-уведомления)
10. [Background Sync](#background-sync)
11. [PWA во фреймворках: React и Next.js](#pwa-во-фреймворках-react-и-nextjs)
12. [Установка на устройство](#установка-на-устройство)
13. [Тестирование PWA](#тестирование-pwa)
14. [Лучшие практики](#лучшие-практики)
15. [Ловушки на собеседовании](#ловушки-на-собеседовании)
16. [Ограничения PWA](#ограничения-pwa)
17. [Ключевые тезисы для интервью](#ключевые-тезисы-для-интервью)
18. [Заключение](#заключение)
19. [Полезные ссылки](#полезные-ссылки)

---

## Мини-словарь

Дальше эти слова будут встречаться постоянно, без пересказа.

- **PWA (Progressive Web App)** — обычный сайт, который браузер умеет устанавливать и который продолжает работать без сети.
- **Web App Manifest** — JSON-файл с именем, иконками и режимом отображения приложения.
- **Service Worker** — фоновый скрипт между страницей и сетью, который перехватывает запросы.
- **Precache** — список файлов, которые кладутся в кэш заранее, при установке Service Worker.
- **Scope** — адресный префикс, внутри которого Service Worker управляет страницами.
- **Cache Storage** — хранилище браузера для пар «запрос → ответ», доступное из Service Worker.
- **VAPID-ключи** — пара ключей, которой сервер подписывает push-сообщение, а браузер проверяет подпись.
- **Push subscription** — запись о подписке конкретного браузера, которую сервер использует для отправки уведомлений.
- **Background Sync** — механизм, который повторяет сетевой запрос после возвращения связи.

## Что делает приложение прогрессивным

Слово «progressive» здесь означает постепенное улучшение: сайт работает в любом браузере, а в поддерживающем получает установку, офлайн и уведомления. Пользователь с обычной вкладкой не замечает разницы, пользователь с установленным приложением получает иконку, отдельное окно и работу без сети.

Отдельной технологии PWA не существует. Это набор браузерных API и соглашений, которые складываются в один сценарий:

```
PWA = HTTPS + Web App Manifest + Service Worker
```

Формула полезна как чек-лист: уберите любую часть — и установка либо не предложится, либо приложение перестанет открываться без сети.

Что это даёт на практике:

- установка из браузера, без App Store и Google Play;
- обновление вместе с сайтом, без ревью и повторной загрузки;
- работа офлайн за счёт закэшированных файлов и данных;
- push-уведомления и фоновая синхронизация там, где браузер их поддерживает;
- меньший размер, чем у нативного приложения: несколько мегабайт против сотен.

## Три столпа PWA

### 1. HTTPS

Без HTTPS Service Worker не зарегистрируется, кроме `localhost` и `127.0.0.1` для разработки. Причина не в формальности: воркер перехватывает все запросы вкладки, и подмена этого скрипта по пути означала бы подмену всего приложения. Шифрование канала гарантирует, что браузер получил именно ваш код, а push-сообщения нельзя прочитать по дороге.

### 2. Web App Manifest

JSON-файл, который описывает приложение браузеру и операционной системе. Именно из него берутся название под иконкой, цвет splash screen и решение открывать ссылки в отдельном окне без адресной строки.

```json
// public/manifest.json
{
  "name": "My React App",
  "short_name": "MyApp",
  "description": "A progressive web app built with React",
  "start_url": "/",
  "display": "standalone",
  "background_color": "#ffffff",
  "theme_color": "#3b82f6",
  "orientation": "portrait",
  "icons": [
    {
      "src": "/icons/icon-192.png",
      "sizes": "192x192",
      "type": "image/png"
    },
    {
      "src": "/icons/icon-512.png",
      "sizes": "512x512",
      "type": "image/png"
    },
    {
      "src": "/icons/icon-512-maskable.png",
      "sizes": "512x512",
      "type": "image/png",
      "purpose": "maskable"
    }
  ],
  "categories": ["productivity", "utilities"],
  "screenshots": [
    {
      "src": "/screenshots/home.png",
      "sizes": "1280x720",
      "type": "image/png"
    }
  ]
}
```

Подключается манифест одной строкой в `<head>`:

```html
<!-- index.html -->
<link rel="manifest" href="/manifest.json" />
<meta name="theme-color" content="#3b82f6" />
<link rel="apple-touch-icon" href="/icons/icon-192.png" />
```

`apple-touch-icon` нужен отдельно: Safari на iOS исторически не берёт иконку из манифеста и требует свою ссылку.

### 3. Service Worker

JavaScript-скрипт, который браузер запускает вне вкладки. У него нет доступа к DOM, зато есть доступ к сетевому слою: каждое событие `fetch` страницы проходит через него.

```
┌──────────────┐     ┌──────────────┐     ┌──────────────┐
│   Browser    │     │   Service    │     │   Network    │
│   Tab        │◄───►│   Worker     │◄───►│   / Cache    │
│              │     │              │     │              │
└──────────────┘     └──────────────┘     └──────────────┘
```

Из этой позиции следуют все его возможности: отдать файл из кэша вместо сети, положить ответ в кэш на будущее, показать уведомление по push, повторить неудавшийся запрос позже. По сути Service Worker — программируемый прокси, который живёт в браузере пользователя.

## Web App Manifest

### Display modes

Режим отображения решает, сколько интерфейса браузера останется на экране после установки.

| Mode | Описание | Когда использовать |
|---|---|---|
| `standalone` | Выглядит как нативное приложение (без адресной строки) | Большинство PWA |
| `fullscreen` | Полноэкранный режим | Игры, медиа |
| `minimal-ui` | Минимальный UI (кнопки навигации) | Когда нужен контроль, но с навигацией |
| `browser` | Обычная вкладка браузера | Fallback |

`standalone` — разумный выбор по умолчанию: пользователь получает своё окно, но сохраняет системные жесты и переключение приложений.

### Icons

Иконки проверяют по трём размерам:

- **192x192** — минимум для установки на Android;
- **512x512** — для splash screen и списка приложений;
- **maskable** — отдельный файл для адаптивных иконок Android.

```json
"icons": [
  {
    "src": "/icons/icon-192.png",
    "sizes": "192x192",
    "type": "image/png"
  },
  {
    "src": "/icons/icon-512.png",
    "sizes": "512x512",
    "type": "image/png",
    "purpose": "any"
  },
  {
    "src": "/icons/icon-512-maskable.png",
    "sizes": "512x512",
    "type": "image/png",
    "purpose": "maskable"
  }
]
```

`purpose: maskable` — про обрезку. Android рисует иконку в маске: круг, squircle или что-то ещё в зависимости от лаунчера, и всё, что выходит за безопасную зону, срезается. Работает как аватарка в круглой рамке: лицо должно быть в центре, а не у края. Поэтому maskable-иконку делают с отступами — важен центральный круг примерно в 80% площади.

### Scope и start_url

```json
{
  "start_url": "/dashboard",
  "scope": "/"
}
```

`start_url` — страница, которая открывается при запуске с иконки. `scope` — граница приложения: ссылки внутри неё открываются в окне PWA, ссылки наружу уходят в браузер. Если поставить `"scope": "/app/"`, то переход на `/blog/article` откроет обычную вкладку, и пользователь выпадет из установленного приложения.

## Service Workers

### Регистрация

Service Worker не подключается тегом. Его регистрируют из кода страницы, и браузер сам скачивает, устанавливает и обновляет скрипт.

```jsx
// app.tsx или index.tsx
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker
      .register("/sw.js")
      .then((registration) => {
        console.log("SW registered:", registration.scope);
      })
      .catch((error) => {
        console.log("SW registration failed:", error);
      });
  });
}
```

Ждать `load` стоит не из вежливости: регистрация запускает скачивание и разбор воркера, и на медленном соединении это конкурирует с загрузкой самой страницы. Проверка `"serviceWorker" in navigator` закрывает старые браузеры и режимы без поддержки.

### Базовый Service Worker

Ниже — минимальный воркер: кэширует статику при установке, чистит старые кэши при активации и отвечает из кэша на запросы.

```js
// public/sw.js
const CACHE_NAME = "my-app-v1";
const urlsToCache = [
  "/",
  "/index.html",
  "/static/js/main.js",
  "/static/css/main.css",
  "/manifest.json",
];

// Install — кэширование ресурсов
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(urlsToCache);
    })
  );
});

// Activate — очистка старых кэшей
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames
          .filter((name) => name !== CACHE_NAME)
          .map((name) => caches.delete(name))
      );
    })
  );
});

// Fetch — обслуживание запросов из кэша
self.addEventListener("fetch", (event) => {
  event.respondWith(
    caches.match(event.request).then((response) => {
      return response || fetch(event.request);
    })
  );
});
```

`event.waitUntil` продлевает жизнь событию: без него браузер может усыпить воркер раньше, чем закончится кэширование. `respondWith` подменяет сетевой ответ своим — это и есть точка, где решается судьба каждого запроса.

### Жизненный цикл Service Worker

```
1. Register → Installing → Installed → Waiting → Activating → Activated
                                          ↑
                               (старый SW всё ещё активен)

2. При обновлении: новый SW устанавливается, но ждёт, пока все вкладки
   со старым SW не будут закрыты. Затем активируется.

3. skipWaiting() — активировать новый SW немедленно
4. clients.claim() — новый SW сразу контролирует все вкладки
```

Состояние `waiting` — источник классической проблемы: вы задеплоили новую версию, пользователь обновил страницу, а видит старую, потому что старый воркер продолжает обслуживать вкладки.

```js
// sw.js — немедленная активация
self.addEventListener("install", (event) => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(clients.claim());
});
```

Без `skipWaiting()` новый воркер ждёт закрытия всех вкладок, без `clients.claim()` он не берёт под контроль уже открытые. Обе функции ускоряют обновление, но у них есть цена: новая версия может начать отдавать новые JS-чанки старой странице, которая их не ждёт. Для приложения с код-сплиттингом аккуратнее показать баннер «Доступна новая версия» и перезагрузить страницу по клику.

## Стратегии кэширования

У Service Worker нет одной правильной политики. Решение принимают для каждого типа ресурса: шрифт не меняется годами, а список заказов устаревает за минуту.

| Стратегия | Что делает | Для чего |
|---|---|---|
| Cache First | Отдаёт кэш, при промахе идёт в сеть и кэширует | Статика, шрифты, версионированные файлы |
| Network First | Идёт в сеть, при ошибке отдаёт кэш | API, свежие данные |
| Stale While Revalidate | Отдаёт кэш сразу, обновляет его в фоне | Контент, где важна скорость |
| Cache Only | Отдаёт только кэш | Предзагруженные ресурсы без сети |

### Cache First (кэш первый)

```js
self.addEventListener("fetch", (event) => {
  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) return cached;
      return fetch(event.request).then((response) => {
        if (response.ok) {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
        }
        return response;
      });
    })
  );
});
```

**Когда использовать:** статические ресурсы — JS, CSS, шрифты, изображения. Ответ из кэша отдаётся за микросекунды, сеть вообще не участвует. Условие — имя файла содержит хэш (`main.8f3a.js`), иначе пользователь застрянет на старой версии. `response.clone()` нужен потому, что тело ответа можно прочитать один раз: один экземпляр уходит в кэш, второй — в страницу.

### Network First (сеть первая)

```js
self.addEventListener("fetch", (event) => {
  event.respondWith(
    fetch(event.request)
      .then((response) => {
        if (response.ok) {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
        }
        return response;
      })
      .catch(() => {
        return caches.match(event.request);
      })
  );
});
```

**Когда использовать:** API-запросы и динамический контент, где важна свежесть. Цена — задержка сети на каждом запросе и риск отдать устаревший ответ при падении сервера.

### Stale While Revalidate

```js
self.addEventListener("fetch", (event) => {
  event.respondWith(
    caches.match(event.request).then((cached) => {
      const fetchPromise = fetch(event.request).then((response) => {
        if (response.ok) {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
        }
        return response;
      });

      return cached || fetchPromise;
    })
  );
});
```

**Когда использовать:** контент, который должен появляться мгновенно, но может обновиться на следующем визите, — лента, аватарки, справочники. Работает как доска объявлений у подъезда: вы читаете то, что повесили вчера, а дворник обновляет её, пока вы идёте домой.

### Cache Only

```js
self.addEventListener("fetch", (event) => {
  event.respondWith(caches.match(event.request));
});
```

**Когда использовать:** ресурсы, которые никогда не меняются и точно лежат в precache — версионированные бандлы, иконки, splash screen. Промах здесь означает ошибку конфигурации, а не отсутствие сети.

## Workbox: библиотека поверх Service Worker

Ручной воркер из прошлых разделов повторяет одну и ту же работу: выбрать стратегию по URL, склонировать ответ, не закэшировать ошибку 500, удалить старые кэши, посчитать ревизии файлов. На двух десятках маршрутов это превращается в свой мини-фреймворк, который никто не тестировал. Workbox — набор библиотек команды Chrome, который закрывает эту рутину: вы описываете правила, он выполняет их в воркере.

### Два уровня

Workbox состоит из двух независимых частей. Первая — runtime-модули, которые попадают в сам воркер: `workbox-routing` сопоставляет запрос с обработчиком, `workbox-strategies` реализует Cache First, Network First и остальные, `workbox-precaching` ведёт список предзагруженных файлов, `workbox-expiration` ограничивает кэш по размеру и возрасту. Вторая — инструменты сборки: `workbox-build`, `workbox-cli` и плагины для бандлеров. Они читают папку со сборкой, считают ревизии файлов и подставляют список в воркер.

### Runtime: маршруты и стратегии

Подключать модули по одному удобно, когда воркер пишется вручную: в бандле остаётся только использованный код.

```js
import { registerRoute } from "workbox-routing";
import { CacheFirst, NetworkFirst } from "workbox-strategies";
import { ExpirationPlugin } from "workbox-expiration";

registerRoute(
  ({ url }) => url.pathname.startsWith("/api/"),
  new NetworkFirst({
    cacheName: "api",
    networkTimeoutSeconds: 3,
  })
);

registerRoute(
  ({ request }) => request.destination === "font",
  new CacheFirst({
    cacheName: "fonts",
    plugins: [
      new ExpirationPlugin({
        maxEntries: 20,
        maxAgeSeconds: 365 * 24 * 60 * 60,
      }),
    ],
  })
);
```

`registerRoute` принимает предикат и стратегию: Workbox сам решает, какой обработчик вызвать для запроса, и берёт на себя клонирование ответа, проверку `response.ok` и запись в Cache Storage. `networkTimeoutSeconds` добавляет к Network First таймаут: через три секунды ответ берётся из кэша, даже если сеть ещё не ответила.

### Сборка: generateSW и injectManifest

`generateSW` собирает воркер целиком из конфигурации — своего кода там не будет.

```js
// workbox-config.js
module.exports = {
  globDirectory: "dist/",
  globPatterns: ["**/*.{js,css,html,png,svg,woff2}"],
  swDest: "dist/sw.js",
  clientsClaim: true,
  skipWaiting: true,
  runtimeCaching: [
    {
      urlPattern: /\/api\//,
      handler: "NetworkFirst",
      options: { cacheName: "api", networkTimeoutSeconds: 3 },
    },
  ],
};
```

```bash
npx workbox generateSW workbox-config.js
```

Конфиг читает файлы из `dist/`, считает хэши, кладёт список в precache и добавляет правила для runtime-запросов. Для сборки нужен Node.js 20+.

`injectManifest` работает наоборот: воркер пишете вы, а сборщик подставляет в него список файлов вместо `self.__WB_MANIFEST`. Такой режим нужен, когда есть своя логика — push, очереди, кастомные обработчики, — и когда не хочется тащить в бандл весь сгенерированный код.

```js
// src/sw.js
import { precacheAndRoute } from "workbox-precaching";
import { registerRoute } from "workbox-routing";
import { StaleWhileRevalidate } from "workbox-strategies";

precacheAndRoute(self.__WB_MANIFEST);

registerRoute(
  ({ url }) => url.pathname.startsWith("/api/"),
  new StaleWhileRevalidate({ cacheName: "api" })
);
```

`self.__WB_MANIFEST` заменяется на массив записей вида `{ url, revision }` во время сборки. Ручная правка этого списка бессмысленна: он перезаписывается каждый билд.

### Что даёт из коробки

- **Precache с ревизиями.** Каждый файл получает хэш, при обновлении меняются только изменённые записи, а `cleanupOutdatedCaches()` убирает кэш прошлой версии.
- **Стратегии с краевыми случаями.** Обработка `response.clone()`, проверка статуса ответа перед записью, настройка кэшируемых кодов через `CacheableResponsePlugin`, отдельный модуль `workbox-range-requests` для частичных ответов (видео и аудио).
- **Плагины кэша.** `ExpirationPlugin` задаёт лимиты, `CacheableResponsePlugin` пропускает только нужные статусы, `BroadcastUpdatePlugin` сообщает странице об обновлении.
- **Navigation preload.** Запрос навигации уходит в сеть параллельно с запуском воркера, а не после него.
- **Очередь фоновой синхронизации.** `Queue` из `workbox-background-sync` повторяет неудавшиеся POST, когда связь вернётся.
- **Готовые рецепты.** `workbox-recipes` собирает типовые наборы: `offlineFallback`, `pageCache`, `imageCache`, `googleFontsCache`.
- **`workbox-window`.** Регистрация воркера и события обновления на стороне страницы, без ручного разбора `statechange`.

### Плюсы и минусы

- **Готовые примитивы.** Клонирование ответа, проверка статуса, таймауты, лимиты кэша и очистка старых записей уже написаны и покрыты тестами — их не нужно повторять в каждом проекте.
- **Precache с ревизиями.** Сборка сама считает хэши файлов, обновляет только изменившиеся записи и убирает кэш прошлой версии.
- **Один словарь.** Cache First, Network First и Stale While Revalidate называются одинаково в документации, конфиге и обсуждении с коллегами.

Минусы начинаются там, где абстракция не совпадает с задачей.

- **Workbox 7 в режиме поддержки.** API заморожен, новые возможности не появляются — только исправления. Активно развивается форк Serwist, который используется для Next.js и Vite; Workbox остаётся стабильной базой, но не местом, где стоит ждать новинок.
- **Сгенерированный воркер непрозрачен.** При отладке `generateSW` вы читаете минифицированный чужой код и гадаете, какое правило сработало. `injectManifest` решает это ценой собственной сборки.
- **Зависимость и вес.** Несколько модулей вместе заметно больше сорока строк ручного воркера. Для одной offline-страницы Workbox — лишний слой.
- **Политика кэша остаётся на вас.** Широкий matcher закэширует ответы с `Authorization` и данные прошлого аккаунта. Библиотека не знает, что запрос персональный.
- **Это только Service Worker.** Манифест, установка, push-уведомления и разрешения остаются вашей задачей.

Практическое правило простое: один офлайн-экран и десяток статических файлов — пишите воркер руками, это быстрее отладить. Несколько типов ресурсов, лимиты кэша, очередь синхронизации и сборка на CI — берите Workbox или Serwist.

## Offline-режим

Офлайн начинается с навигации. Пользователь заходит на `/orders/42`, связи нет, и браузер должен получить хоть какую-то страницу вместо ошибки.

```js
const STATIC_CACHE = "static-v1";
const PAGES_CACHE = "pages-v1";

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(STATIC_CACHE).then((cache) => {
      return cache.addAll([
        "/offline.html",
        "/static/js/main.js",
        "/static/css/main.css",
      ]);
    })
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.mode === "navigate") {
    event.respondWith(
      fetch(event.request).catch(() => {
        return caches.match("/offline.html");
      })
    );
    return;
  }

  event.respondWith(
    caches.match(event.request).then((cached) => {
      return cached || fetch(event.request);
    })
  );
});
```

`request.mode === "navigate"` отделяет переход по ссылке от запроса картинки или скрипта: у навигации нужен HTML, и подсунуть ей CSS нельзя. Если сеть упала, воркер отдаёт заранее закэшированную страницу.

```html
<!-- public/offline.html -->
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <title>Offline</title>
  <style>
    body { font-family: system-ui; text-align: center; padding: 50px; }
    h1 { font-size: 24px; }
    p { color: #666; }
  </style>
</head>
<body>
  <h1>You are offline</h1>
  <p>Please check your internet connection and try again.</p>
  <button onclick="location.reload()">Retry</button>
</body>
</html>
```

Страница должна быть самостоятельной: без внешних стилей, шрифтов и скриптов, иначе офлайн она не отрисуется.

Полезно и показать состояние в интерфейсе. В React это занимает один хук.

```jsx
function useOnlineStatus() {
  const [isOnline, setIsOnline] = useState(navigator.onLine);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  return isOnline;
}

function OfflineBanner() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div style={{
      position: "fixed",
      top: 0,
      left: 0,
      right: 0,
      padding: "8px",
      backgroundColor: "#f59e0b",
      color: "white",
      textAlign: "center",
      zIndex: 9999,
    }}>
      You are offline. Some features may not work.
    </div>
  );
}
```

`navigator.onLine` знает только про наличие сетевого интерфейса. `true` не значит, что сервер отвечает: Wi-Fi в кафе с экраном авторизации даёт именно `true`. Поэтому индикатор — подсказка для пользователя, а не условие для бизнес-логики; окончательное решение принимает запрос.

## Push-уведомления

Push работает в четыре шага: пользователь даёт разрешение, браузер создаёт подписку, сервер отправляет сообщение на push-сервис, Service Worker показывает уведомление.

### Запрос разрешения

```jsx
async function requestNotificationPermission() {
  if (!("Notification" in window)) {
    console.log("Notifications not supported");
    return;
  }

  const permission = await Notification.requestPermission();

  if (permission === "granted") {
    console.log("Permission granted");
    await subscribeToPush();
  } else if (permission === "denied") {
    console.log("Permission denied");
  }
}
```

Спрашивать разрешение сразу при загрузке — плохая идея: браузеры блокируют такие запросы, а пользователь отвечает «нет» рефлекторно. Вызывайте функцию из обработчика кнопки, когда понятно, зачем уведомления нужны.

### Подписка на push

```jsx
async function subscribeToPush() {
  const registration = await navigator.serviceWorker.ready;

  const subscription = await registration.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: urlBase64ToUint8Array(
      "YOUR_VAPID_PUBLIC_KEY"
    ),
  });

  // Отправить subscription на сервер
  await fetch("/api/push/subscribe", {
    method: "POST",
    body: JSON.stringify(subscription),
  });
}

function urlBase64ToUint8Array(base64String) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  return new Uint8Array([...rawData].map((char) => char.charCodeAt(0)));
}
```

`userVisibleOnly: true` — обещание браузеру, что на каждый push появится уведомление, а не тихая синхронизация в фоне. `applicationServerKey` — публичная половина VAPID-пары; приватной сервер подписывает сообщение, браузер проверяет подпись и убеждается, что push пришёл от владельца приложения.

### Обработка push в Service Worker

```js
// sw.js
self.addEventListener("push", (event) => {
  const data = event.data?.json();
  const title = data.title || "New notification";
  const options = {
    body: data.body,
    icon: "/icons/icon-192.png",
    badge: "/icons/badge-72.png",
    data: data.url,
    actions: [
      { action: "open", title: "Open" },
      { action: "close", title: "Close" },
    ],
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();

  if (event.action === "open" || !event.action) {
    event.waitUntil(
      clients.openWindow(event.notification.data || "/")
    );
  }
});
```

`event.data.json()` может бросить исключение, если отправитель прислал не JSON, — в продакшене это оборачивают в try/catch с текстом по умолчанию. В `notificationclick` перед `openWindow` проверяют, не открыта ли уже вкладка приложения: `clients.matchAll({ type: "window" })` и `client.focus()` дают переход в существующее окно вместо второго.

## Background Sync

Пользователь отправил сообщение в лифте, связи нет. Терять текст из-за пропавшего Wi-Fi глупо, поэтому запрос откладывают до восстановления сети.

```jsx
// Регистрация синхронизации
async function scheduleSync() {
  const registration = await navigator.serviceWorker.ready;

  try {
    await registration.sync.register("sync-messages");
    console.log("Sync registered");
  } catch {
    console.log("Background sync not supported");
  }
}

// В форме
async function sendMessage(message) {
  if (navigator.onLine) {
    await api.sendMessage(message);
  } else {
    await saveToOutbox(message);
    await scheduleSync();
  }
}
```

Сообщение сохраняется в локальное хранилище и уходит в очередь. Дальше браузер сам решает, когда сеть вернётся.

```js
// sw.js
self.addEventListener("sync", (event) => {
  if (event.tag === "sync-messages") {
    event.waitUntil(syncMessages());
  }
});

async function syncMessages() {
  const messages = await getOutbox();
  for (const message of messages) {
    await fetch("/api/messages", {
      method: "POST",
      body: JSON.stringify(message),
    });
    await removeFromOutbox(message.id);
  }
}
```

Background Sync поддерживают Chromium-браузеры; Safari и Firefox его не реализовали. Для прогрессивного улучшения это нормально: там, где API нет, отправляйте сразу при следующем открытии приложения.

## PWA во фреймворках: React и Next.js

Всё перечисленное выше работает в любом стеке, потому что живёт в браузере. Фреймворк влияет на три вещи: где лежит файл воркера, кто его собирает и как объявляется манифест.

В React и SPA на Vite или webpack воркер обычно кладут в `public/`, а регистрацию делают в точке входа. Отдельной интеграции не нужно: `navigator.serviceWorker.register()` одинаков для всех.

В Next.js есть своя конвенция для манифеста.

```tsx
// app/manifest.ts
import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "My Next.js App",
    short_name: "MyApp",
    description: "A PWA built with Next.js",
    start_url: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#3b82f6",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
```

Next.js сам отдаёт этот файл по адресу `/manifest.webmanifest` и добавляет ссылку в `<head>`. С Service Worker фреймворк не помогает: встроенной сборки воркера нет.

Исторический совет «поставьте `next-pwa`» устарел. Оригинальный пакет не обновлялся с 2022 года, его форк `@ducanh2912/next-pwa` — с 2024-го, оба завязаны на webpack и не работают со сборкой на Turbopack, которая стала умолчанием в Next.js 16. Актуальный путь — Serwist, поддерживаемый форк Workbox.

```ts
// next.config.ts
import withSerwistInit from "@serwist/next";

const withSerwist = withSerwistInit({
  swSrc: "app/sw.ts",
  swDest: "public/sw.js",
  disable: process.env.NODE_ENV === "development",
});

export default withSerwist({
  // ваша конфигурация Next.js
});
```

Воркер пишется на TypeScript и собирается вместе с приложением, поэтому импорты Workbox-подобных модулей в нём работают.

```ts
// app/sw.ts
import { defaultCache } from "@serwist/next/worker";
import { Serwist } from "serwist";

const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  skipWaiting: true,
  clientsClaim: true,
  runtimeCaching: [
    {
      matcher: /^https:\/\/fonts\.(googleapis|gstatic)\.com/,
      handler: "CacheFirst",
      options: {
        cacheName: "google-fonts",
        expiration: { maxAgeSeconds: 60 * 60 * 24 * 30 },
      },
    },
    ...defaultCache,
  ],
});

serwist.addEventListeners();
```

`self.__SW_MANIFEST` подставляет сборщик: в него попадают все файлы из `/_next/static`, поэтому перечислять бандлы руками не нужно. `defaultCache` уже содержит стратегии для типичных ресурсов Next.js, а свои правила добавляются рядом.

Если воркер написан на чистом Workbox, важна деталь: файл с `import { precacheAndRoute } from "workbox-precaching"` нельзя просто положить в `public/`. Браузер не разрешит импорт из `node_modules`, поэтому такой воркер тоже собирают бандлером — Workbox CLI или плагином.

## Установка на устройство

Chrome и другие Chromium-браузеры дают приложению повод показать установку через событие `beforeinstallprompt`. Его перехватывают, сохраняют и вызывают по клику пользователя.

```jsx
function InstallButton() {
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [isInstalled, setIsInstalled] = useState(false);

  useEffect(() => {
    const handler = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };

    window.addEventListener("beforeinstallprompt", handler);

    if (window.matchMedia("(display-mode: standalone)").matches) {
      setIsInstalled(true);
    }

    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);

  const handleInstall = async () => {
    if (!deferredPrompt) return;

    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;

    if (outcome === "accepted") {
      setIsInstalled(true);
    }

    setDeferredPrompt(null);
  };

  if (isInstalled) return null;
  if (!deferredPrompt) return null;

  return <button onClick={handleInstall}>Install App</button>;
}
```

Событие появляется не всегда. Chrome проверяет критерии установки: HTTPS, манифест с `name`, `start_url`, `display` и иконками 192 и 512, зарегистрированный Service Worker. `e.preventDefault()` отменяет встроенный мини-баннер, чтобы показать свою кнопку в удобном месте.

### iOS (Safari)

iOS не поддерживает `beforeinstallprompt`. Пользователь устанавливает приложение вручную: открывает «Поделиться» (Share) и выбирает «На экран Домой» (Add to Home Screen). Приложение может только подсказать путь.

```jsx
function IOSInstallGuide() {
  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
  const isStandalone = window.matchMedia("(display-mode: standalone)").matches;
  const [showGuide, setShowGuide] = useState(false);

  if (!isIOS || isStandalone) return null;

  return (
    <div>
      <button onClick={() => setShowGuide(true)}>Install App</button>
      {showGuide && (
        <div className="modal">
          <p>Tap the Share button and select "Add to Home Screen"</p>
          <button onClick={() => setShowGuide(false)}>Close</button>
        </div>
      )}
    </div>
  );
}
```

## Тестирование PWA

### Lighthouse

```bash
# Chrome DevTools → Lighthouse → Generate report
# Или через CLI
npx lighthouse https://myapp.com --view
```

Отчёт проверяет производительность, соответствие PWA-требованиям (манифест, Service Worker, HTTPS), доступность, лучшие практики и SEO. Запускать стоит по HTTPS или на `localhost`: без защищённого контекста часть проверок не имеет смысла.

### Chrome DevTools → Application

- **Manifest** — как браузер разобрал манифест и какие иконки видит;
- **Service Workers** — регистрация, обновление, отладка, кнопки Update и Unregister;
- **Cache Storage** — содержимое кэшей и удаление записей;
- **Background Services** — push, sync, notifications.

Для отладки полезны два переключателя: **Update on reload** активирует новый воркер при каждой перезагрузке, **Bypass for network** пропускает воркер и показывает, как страница ведёт себя без него.

### Workbox CLI

```bash
npm install -g workbox-cli

workbox wizard
workbox generateSW workbox-config.js
```

`workbox wizard` создаёт конфигурацию для готовой папки сборки, `generateSW` собирает воркер с precache и указанными стратегиями.

## Лучшие практики

### 1. Версионирование кэша

```js
const CACHE_VERSION = "v2";
const CACHE_NAME = `my-app-${CACHE_VERSION}`;

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((names) => {
      return Promise.all(
        names
          .filter((name) => name.startsWith("my-app-") && name !== CACHE_NAME)
          .map((name) => caches.delete(name))
      );
    })
  );
});
```

Новое имя кэша — единственный способ гарантированно избавиться от старых ответов. Фильтр по префиксу защищает кэши других приложений на том же origin.

### 2. Кэширование по размеру

```js
import { ExpirationPlugin } from "workbox-expiration";

registerRoute(
  ({ request }) => request.destination === "image",
  new CacheFirst({
    cacheName: "images",
    plugins: [
      new ExpirationPlugin({
        maxEntries: 100,
        maxAgeSeconds: 30 * 24 * 60 * 60,
      }),
    ],
  })
);
```

Кэш без лимита растёт до квоты браузера, после чего записи начинают вытесняться случайно. `ExpirationPlugin` задаёт потолок по количеству и возрасту.

### 3. Обновление Service Worker

```jsx
// Проверка обновлений
navigator.serviceWorker.register("/sw.js").then((registration) => {
  setInterval(() => {
    registration.update();
  }, 60 * 60 * 1000);

  registration.addEventListener("updatefound", () => {
    const newWorker = registration.installing;
    newWorker.addEventListener("statechange", () => {
      if (newWorker.state === "installed" && navigator.serviceWorker.controller) {
        showUpdateNotification();
      }
    });
  });
});

function showUpdateNotification() {
  if (confirm("New version available. Reload?")) {
    window.location.reload();
  }
}
```

Проверка раз в час закрывает случай, когда вкладка живёт неделю. Условие `navigator.serviceWorker.controller` отличает обновление от первой установки: при первой установке показывать баннер незачем.

## Ловушки на собеседовании

**«Service Worker — это ведь кэш, да?»** Нет, это слой между страницей и сетью, а кэш — лишь одно из хранилищ, к которым он обращается. Воркер может вообще ничего не кэшировать: обрабатывать push, повторять запросы, подменять заголовки. Ответ «кэш» выдаёт заученную формулировку без понимания модели.

**«Поставим Cache First на всё — будет быстро».** На статике это работает, на API ломается: пользователь увидит цены недельной давности, а после logout — данные прошлого аккаунта из кэша. Персональные и авторизованные ответы либо не кэшируют, либо помечают `Cache-Control: private` и используют Network Only.

**«PWA — это фреймворк, как Next.js».** Фреймворк генерирует файлы и оборачивает регистрацию, но работает всё на браузерных API. Поэтому PWA собирается и на чистом HTML, и на Nuxt, и на SvelteKit: набор требований один и тот же.

## Ограничения PWA

### iOS ограничения

- Push-уведомления — только с iOS 16.4+ и после установки на экран «Домой»; в обычной вкладке Safari их нет.
- `beforeinstallprompt` не поддерживается, установка только вручную через Share.
- Background Sync и Periodic Background Sync не реализованы.
- Нет доступа к Bluetooth, NFC, контактам, WebUSB.
- Хранилище может очищаться: Safari удаляет данные сайтов, которыми не пользовались неделю, у установленных приложений шансов больше, но гарантий нет.
- Badging API работает только у приложений с домашнего экрана и только при выданном разрешении на уведомления.

### Android ограничения

- Push идёт через FCM, поэтому требует Google Play Services: на устройствах Huawei без них уведомления не придут.
- Часть API (геолокация, камера) по-прежнему требует HTTPS.
- Разрешения на уведомления, геолокацию и камеру пользователь выдаёт отдельно, и отказ блокирует соответствующую функцию.

### Когда PWA не подходит

- Нужен App Store и его монетизация.
- Требуется глубокая интеграция с ОС: виджеты, Siri, Live Activities.
- Нужны тяжёлые вычисления и 3D без ограничений мобильного браузера.
- Нужны ARKit, ARCore и другие нативные SDK.

## Ключевые тезисы для интервью

- PWA складывается из трёх частей: HTTPS, Web App Manifest и Service Worker — без любой из них установка или офлайн не заработают.
- Manifest описывает имя, иконки, `display`, `start_url` и `scope`; `purpose: maskable` нужен для адаптивных иконок Android, где система обрезает иконку по маске.
- Service Worker живёт вне вкладки и перехватывает `fetch`, `push` и `sync`; кэш — лишь одно из хранилищ, к которым он обращается. Жизненный цикл идёт install → installed → waiting → activating, а `skipWaiting` и `clients.claim` снимают ожидание ценой возможного рассинхрона с открытыми вкладками.
- Cache First — статика, Network First — API, Stale While Revalidate — быстрый отклик с фоновым обновлением, Cache Only — версионированные файлы; Workbox и его форк Serwist дают эти стратегии, precache с ревизиями и лимиты кэша из коробки, но политику кэширования всё равно выбирает разработчик.
- Офлайн строится на fallback для навигационных запросов; `navigator.onLine` и события `online`/`offline` дают индикатор, но не гарантию доступности сети.
- Push требует VAPID-ключей, `pushManager.subscribe` и обработчика `push` в Service Worker; Background Sync откладывает запрос до появления связи и поддерживается только в Chromium.
- В Next.js манифест объявляется через `app/manifest.ts`, воркер собирает Serwist, а `next-pwa` устарел и несовместим с Turbopack; iOS ограничивает PWA сильнее всех: push только с 16.4+ и после установки на домашний экран, без Background Sync и `beforeinstallprompt`.

## Заключение

PWA закрывает разрыв между вебом и нативом там, где не нужен доступ к специфичным возможностям ОС: приложение устанавливается, работает офлайн и получает push без публикации в сторах. Основную работу делает Service Worker — фоновый слой между страницей и сетью, который решает судьбу каждого запроса. Главное проектное решение здесь — выбор стратегии кэширования под тип ресурса: статика, API и картинки требуют разного поведения, и одна универсальная политика обязательно что-то сломает.

Фреймворки меняют немного: Next.js даёт `app/manifest.ts` и требует внешней сборки воркера (сегодня это Serwist), React и остальные стеки обходятся регистрацией в точке входа. Ограничения платформ, особенно iOS, стоит проверить до того, как обещать пользователям push и офлайн. Проверка — Lighthouse и Chrome DevTools → Application, а не вера в статью из интернета.

## Полезные ссылки

- [MDN — Progressive Web Apps](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps)
- [Web App Manifest — W3C](https://www.w3.org/TR/appmanifest/)
- [Service Worker API — MDN](https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API)
- [Workbox — Google](https://developer.chrome.com/docs/workbox)
- [Serwist — документация](https://serwist.pages.dev/)
- [Next.js — PWA guide](https://nextjs.org/docs/app/guides/progressive-web-apps)
- [Next.js Manifest File](https://nextjs.org/docs/app/api-reference/file-conventions/metadata/manifest)
- [web.dev — Learn PWA](https://web.dev/learn/pwa/)
