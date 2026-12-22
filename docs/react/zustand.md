---
title: "Zustand: хранилище без бойлерплейта, селекторы, middleware"
section: react
stacks: ["react"]
description: "Zustand хранит клиентское состояние без провайдеров: create, селекторы, persist, Immer и граница с TanStack Query."
order: 19
tags: ["zustand", "state-management", "selectors", "persist", "middleware"]
questions:
  - "Как create возвращает хук без провайдера и чем такое хранилище отличается от Context и Redux"
  - "Почему useStore(state => state.field) перерисовывает компонент только при изменении поля и когда нужен useShallow"
  - "Что делает set с объектом состояния и почему прямая мутация через getState() не обновляет компоненты"
  - "Как persist с partialize сохраняет только часть состояния и что происходит при гидратации"
  - "Как Immer middleware меняет обновление вложенного состояния и чем это отличается от Redux Toolkit"
  - "Когда разделять хранилище на слайсы и несколько хранилищ и почему серверные данные не хранят в Zustand"
answers:
  - "create((set, get) => ({...})) создаёт хранилище вне дерева React и возвращает хук, который читает его через useSyncExternalStore без <Provider>. В отличие от Context, где новое значение перерисовывает всех потребителей, и Redux с единым хранилищем и провайдером, каждое хранилище Zustand независимо, а его состояние доступно через useStore.getState()."
  - "По умолчанию Zustand сравнивает результат селектора через Object.is, поэтому подписка на примитив или стабильную ссылку перерисовывает компонент только при изменении выбранного значения. Если селектор создаёт новый объект или массив на каждом вызове, нужен useShallow из zustand/react/shallow, иначе Object.is увидит новую ссылку и ре-рендер случится на каждом обновлении."
  - "set поверхностно сливает переданные поля с текущим состоянием или принимает функцию state => patch и уведомляет подписчиков только при изменении ссылки на состояние; прямая мутация массива в getState() оставляет ссылку прежней, поэтому подписчики не узнают об изменении. Для вложенных объектов возвращают новый объект на каждом уровне или подключают Immer."
  - "persist сериализует выбранное состояние в localStorage или другое хранилище и при старте синхронизирует его обратно; partialize ограничивает запись нужными полями, например только token. Гидратация асинхронна для асинхронных хранилищ, поэтому её завершение отслеживают через onRehydrateStorage."
  - "Immer middleware даёт set(state => { state.user.settings.notifications = enabled }) с черновиком, из которого получается иммутабельный снимок. Redux Toolkit встраивает Immer в createSlice и добавляет глобальное хранилище, actions, Provider и configureStore; Zustand оборачивает middleware только конкретное хранилище и не требует ни Provider, ни action-типов."
  - "Несколько независимых хранилищ вроде useAuthStore и useUIStore изолируют домены: изменение корзины не задевает подписчиков темы, а тестировать и удалять такое хранилище проще. Слайсы нужны, когда части большого хранилища связаны общими действиями и должны жить в одном объекте; серверные данные остаются в TanStack Query, потому что им нужны кэш, инвалидация и дедупликация."
---

# Zustand: хранилище без бойлерплейта, селекторы, middleware

Zustand — библиотека для управления общим состоянием React-приложения. Она хранит данные, которые нужны нескольким компонентам: открытые панели, черновики форм, корзину, настройки. Состояние живёт в отдельном объекте — хранилище, — которое создаётся функцией `create` один раз на уровне модуля. Компоненты подключаются к нему через готовый хук и сами выбирают нужные поля, поэтому оборачивать приложение в провайдер не нужно. Серверные данные, которым нужны кэш и обновление после запросов, обычно держат в [TanStack Query](./tanstack-query.md).

Дальше разбираем, как устроены `create`, `set` и `get`, как селекторы сравнивают значения через `Object.is` и зачем нужен `useShallow` для составных значений. Middleware `persist`, `devtools` и `immer`, перенос с Redux и разделение хранилищ по доменам показывают, как это применяется в приложении.

## Содержание

1. [Что такое Zustand](#что-такое-zustand)
2. [Какую проблему решает Zustand](#какую-проблему-решает-zustand)
3. [Ключевые понятия](#ключевые-понятия)
4. [Базовое использование](#базовое-использование)
5. [Сценарии применения](#сценарии-применения)
6. [Продвинутые возможности](#продвинутые-возможности)
7. [Zustand vs TanStack Query](#zustand-vs-tanstack-query)
8. [Миграция с Redux](#миграция-с-redux)
9. [Лучшие практики](#лучшие-практики)
10. [Антипаттерны](#антипаттерны)
11. [Шпаргалка: Zustand ↔ Pinia](#шпаргалка-zustand--pinia)
12. [Ключевые тезисы для интервью](#ключевые-тезисы-для-интервью)
13. [Заключение](#заключение)
14. [Полезные ссылки](#полезные-ссылки)

---

## Что такое Zustand

Zustand — небольшой менеджер состояния с API из одного хука. Хранилище живёт в замыкании `create` и не привязано к дереву компонентов, поэтому его можно читать из обработчиков событий, утилит и других хранилищ.

```jsx
import { create } from "zustand";

const useCounterStore = create((set) => ({
  count: 0,
  increment: () => set((state) => ({ count: state.count + 1 })),
  decrement: () => set((state) => ({ count: state.count - 1 })),
}));

function Counter() {
  const count = useCounterStore((state) => state.count);
  const increment = useCounterStore((state) => state.increment);
  return <button onClick={increment}>Count: {count}</button>;
}
```

`create` возвращает хук `useCounterStore`, которому передают селектор. Компонент перерисовывается, когда меняется выбранное селектором значение, а не весь объект состояния. Название библиотеки происходит от немецкого Zustand — «состояние»; размер сборки около 1 КБ в gzip.

## Какую проблему решает Zustand

### Prop drilling

Если состояние живёт в `App`, тему или пользователя приходится передавать через каждый промежуточный компонент. Хранилище решает это тем, что любой компонент импортирует хук и берёт нужное поле, а пропсы остаются для локальных данных.

### Бойлерплейт Redux

Классический Redux требует констант, action creators, reducer со `switch` и обёртки `<Provider>`. Redux Toolkit сокращает шаблон через `createSlice`, но оставляет глобальное хранилище, провайдер и модель экшенов. В Zustand действие — обычная функция в объекте состояния, которая вызывает `set`, поэтому для счётчика хватает нескольких строк.

### Context и частые обновления

`Context` сравнивает значение по ссылке и уведомляет всех потребителей, поэтому объект `{ count, setCount }`, созданный в `App`, перерисовывает и `Counter`, и `AnotherComponent`. Zustand подписывает каждый компонент на свой селектор и сравнивает результат через `Object.is`.

```jsx
const useCounterStore = create((set) => ({
  count: 0,
  name: "Counter",
  increment: () => set((state) => ({ count: state.count + 1 })),
}));

function Counter() {
  const count = useCounterStore((state) => state.count);
  return <div>{count}</div>;
}
```

`Counter` перерисуется при изменении `count`, но не при изменении `name`. Подписка `useCounterStore()` без селектора вернёт весь объект и подпишет компонент на любое обновление.

## Ключевые понятия

### Хранилище, `set` и `get`

`create` принимает функцию `(set, get) => state`. `set` поверхностно сливает переданные поля с текущим состоянием, а если передать функцию — получает актуальный state и использует возвращённый объект как патч. `get` читает состояние в момент вызова действия и не создаёт подписку.

```jsx
const useStore = create((set, get) => ({
  user: null,
  theme: "light",
  setUser: (user) => set({ user }),
  resetUser: () => {
    const previous = get().user;
    console.log("Reset user:", previous?.name);
    set({ user: null });
  },
}));
```

`setUser` заменяет только поле `user`, остальные свойства сохраняются. `resetUser` читает текущее значение через `get`, логирует его и сбрасывает поле; компоненты при этом не подписываются на `get`.

### Селекторы и сравнение

Селектор — функция `state => value`, результат которой сравнивается с предыдущим через `Object.is`. Примитивы и стабильные ссылки работают без лишних рендеров; если селектор каждый раз собирает новый объект, `Object.is` видит новую ссылку на каждом обновлении. Для выбора нескольких полей есть `useShallow` из `zustand/react/shallow`, который сравнивает результат поверхностно.

```jsx
import { useShallow } from "zustand/react/shallow";

function AccountSummary() {
  const { user, theme } = useStore(
    useShallow((state) => ({ user: state.user, theme: state.theme }))
  );
  return <div>{user?.name ?? "Гость"} · {theme}</div>;
}
```

`useShallow` перерисует компонент только когда изменится хотя бы одно из выбранных полей. Два отдельных хука `useStore((state) => state.user)` и `useStore((state) => state.theme)` дают тот же эффект без обёртки.

### Иммутабельность и Immer

Zustand сравнивает состояние и результат селектора по ссылке, поэтому обновление должно создавать новые объекты и массивы. `set` не отслеживает мутации: если изменить `state.items.push(item)` и не вернуть новый массив, подписчики не увидят изменения. Immer middleware превращает запись в черновик в иммутабельное обновление.

```jsx
import { immer } from "zustand/middleware/immer";

const useProfileStore = create(
  immer((set) => ({
    user: { profile: { settings: { notifications: true } } },
    setNotifications: (enabled) =>
      set((state) => {
        state.user.profile.settings.notifications = enabled;
      }),
  }))
);
```

Внутри `set` можно присваивать значения вложенным полям: Immer записывает изменения в черновик и возвращает новый снимок с сохранёнными ссылками на неизменённые ветки. Без Immer то же обновление выглядит как цепочка спредов на каждом уровне.

### Middleware

Middleware оборачивает функцию-инициализатор хранилища и меняет `set`, `get` или добавляет служебные методы. `persist` сохраняет состояние в хранилище браузера, `devtools` подключает Redux DevTools, `immer` включает мутации черновика, `subscribeWithSelector` расширяет `subscribe` селектором. `combine` соединяет готовый объект начального состояния с функцией, возвращающей действия.

Каждый middleware применяется к конкретному хранилищу, а не ко всему приложению. Порядок обёрток важен, потому что внешний middleware видит вызовы внутреннего.

## Базовое использование

### Хранилище и компоненты

Хранилище аутентификации хранит пользователя и токен, а `login` вызывает API и одним `set` обновляет связанные поля. Компонент подписывается на нужные селекторы.

```jsx
import { create } from "zustand";

const useAuthStore = create((set) => ({
  user: null,
  token: null,
  isAuthenticated: false,
  login: async (credentials) => {
    const { user, token } = await api.login(credentials);
    set({ user, token, isAuthenticated: true });
  },
  logout: () => set({ user: null, token: null, isAuthenticated: false }),
}));

function LoginPage() {
  const login = useAuthStore((state) => state.login);
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  if (isAuthenticated) return <Redirect to="/dashboard" />;
  return <button onClick={() => login(credentials)}>Войти</button>;
}
```

`login` остаётся обычной async-функцией: Zustand не требует обёрток вроде thunk. Пока промис не завершился, состояние не меняется, а после ответа один `set` обновляет `user`, `token` и `isAuthenticated`.

### Доступ вне React

У хранилища есть методы `getState`, `setState` и `subscribe` для кода вне компонентов. Они работают с тем же состоянием, что и хук, поэтому токен можно прочитать в interceptor, а подписку использовать в утилите.

```jsx
import { useAuthStore } from "./stores/auth";

axios.interceptors.request.use((config) => {
  const token = useAuthStore.getState().token;
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

const unsubscribe = useAuthStore.subscribe((state) => {
  console.log("auth changed", state.isAuthenticated);
});
```

`getState` возвращает снимок без подписки, `setState` обновляет состояние напрямую, а `subscribe` вызывает колбэк при каждом изменении и возвращает функцию отписки. Для чтения в React Server Components глобальное хранилище не используют: модульное состояние на сервере разделяется между запросами.

## Сценарии применения

### UI-состояние

Модалки, боковая панель и уведомления нужны разным частям интерфейса. Их держат в одном хранилище, но компоненты подписываются на отдельные поля и не перерисовываются от чужих изменений.

```jsx
const useUIStore = create((set) => ({
  modals: { login: false, settings: false },
  sidebarOpen: false,
  openModal: (name) => set((state) => ({
    modals: { ...state.modals, [name]: true },
  })),
  toggleSidebar: () => set((state) => ({
    sidebarOpen: !state.sidebarOpen,
  })),
}));

function Header() {
  const sidebarOpen = useUIStore((state) => state.sidebarOpen);
  const toggleSidebar = useUIStore((state) => state.toggleSidebar);
  return <button onClick={toggleSidebar}>{sidebarOpen ? "Закрыть" : "Открыть"}</button>;
}
```

`openModal` создаёт новый объект `modals`, чтобы подписчики на `modals` увидели изменение. `Header` зависит только от `sidebarOpen`, поэтому открытие модалки его не перерисовывает.

### Корзина

Корзина хранит товары и обновляет их иммутабельно: поиск существующей позиции, `map` с новым количеством и `filter` при удалении.

```jsx
const useCartStore = create((set) => ({
  items: [],
  addItem: (product) => set((state) => {
    const existing = state.items.find((item) => item.id === product.id);
    if (existing) {
      return {
        items: state.items.map((item) =>
          item.id === product.id
            ? { ...item, quantity: item.quantity + 1 }
            : item
        ),
      };
    }
    return { items: [...state.items, { ...product, quantity: 1 }] };
  }),
  clearCart: () => set({ items: [] }),
}));
```

Каждое действие возвращает новый массив `items`, поэтому селектор `state.items` замечает изменение. Общую сумму считают в компоненте или через `useMemo` по `items`, не сохраняя производное значение в хранилище.

### Настройки и persist

Тема и язык переживают перезагрузку, если хранилище обёрнуто в `persist`. Middleware читает ключ `name` из `localStorage` и при инициализации подставляет сохранённые поля.

```jsx
const useSettingsStore = create(
  persist(
    (set) => ({
      theme: "light",
      language: "ru",
      setTheme: (theme) => set({ theme }),
      setLanguage: (language) => set({ language }),
    }),
    { name: "settings-storage" }
  )
);
```

Для синхронного хранилища вроде `localStorage` сохранённые значения восстанавливаются до первого рендера, а каждое действие `set` обновляет запись. Для асинхронного хранилища восстановление завершается позже, и до этого момента состояние отличается от сохранённого; его окончание отслеживают через `onRehydrateStorage`. В SSR восстановление выполняется в браузере, потому что `localStorage` на сервере недоступен.

## Продвинутые возможности

### Слайсы

Большое хранилище удобно собирать из фабрик-слайсов, каждая из которых получает `set` и `get` и возвращает свою часть состояния. Общий `create` объединяет результаты через спред.

```jsx
const createUserSlice = (set) => ({
  user: null,
  setUser: (user) => set({ user }),
});

const createCartSlice = (set) => ({
  cart: [],
  addToCart: (item) => set((state) => ({ cart: [...state.cart, item] })),
});

const useStore = create((...args) => ({
  ...createUserSlice(...args),
  ...createCartSlice(...args),
}));
```

Слайсы делят один объект состояния и могут вызывать действия друг друга через `get`. Если домены не зависят друг от друга, проще создать отдельные хранилища через независимые вызовы `create`.

### Асинхронные действия

Асинхронное действие само управляет флагами загрузки и ошибки и вызывает `set` до и после запроса. Для одного простого запроса этого достаточно.

```jsx
const useDataStore = create((set) => ({
  data: null,
  loading: false,
  error: null,
  fetchData: async (id) => {
    set({ loading: true, error: null });
    try {
      const data = await api.get(`/data/${id}`);
      set({ data, loading: false });
    } catch (error) {
      set({ error: error.message, loading: false });
    }
  },
}));
```

Два `set` переводят компонент из загрузки в результат или ошибку. Повторные запросы, кэш и отмена в таком коде появляются вручную, поэтому для серверных данных используют [TanStack Query](./tanstack-query.md).

### Persist с partialize

`partialize` оставляет в хранилище только выбранные поля, а `onRehydrateStorage` позволяет дождаться окончания гидратации. Это полезно для токена и пользовательских предпочтений.

```jsx
const useAuthStore = create(
  persist(
    (set) => ({
      user: null,
      token: null,
      setSession: (user, token) => set({ user, token }),
      logout: () => set({ user: null, token: null }),
    }),
    {
      name: "auth-storage",
      partialize: (state) => ({ token: state.token }),
      onRehydrateStorage: () => (state, error) => {
        if (error) console.error("Hydration failed", error);
      },
    }
  )
);
```

В `localStorage` попадёт только `token`, а `user` останется в памяти и будет загружен заново после перезагрузки. Колбэк, возвращённый `onRehydrateStorage`, вызывается после чтения хранилища и получает восстановленное состояние или ошибку.

### Devtools

`devtools` отправляет каждое изменение в расширение Redux DevTools. В опциях задают имя хранилища и включают middleware только в разработке.

```jsx
const useStore = create(
  devtools(
    (set) => ({
      count: 0,
      increment: () => set((state) => ({ count: state.count + 1 })),
    }),
    { name: "CounterStore", enabled: process.env.NODE_ENV === "development" }
  )
);
```

В DevTools видны действия `setState` с дифом состояния; третий аргумент `set` позволяет задать имя действия, например `"counter/increment"`. Для корректной типизации `devtools` в TypeScript подключают типы `@redux-devtools/extension`.

### TypeScript

Тип хранилища описывают интерфейсом и передают дженериком в `create<State>()`. Куррированная форма нужна, чтобы корректно выводились типы при обёртке middleware.

```tsx
interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  login: (credentials: Credentials) => Promise<void>;
  logout: () => void;
}

const useAuthStore = create<AuthState>()((set) => ({
  user: null,
  isAuthenticated: false,
  login: async (credentials) => {
    const user = await api.login(credentials);
    set({ user, isAuthenticated: true });
  },
  logout: () => set({ user: null, isAuthenticated: false }),
}));
```

Селектор `state => state.user` получает тип `User | null` автоматически. Тип `set` проверяет, что патч содержит только поля `AuthState`, поэтому опечатка в имени поля станет ошибкой компиляции.

## Zustand vs TanStack Query

Zustand хранит состояние, которое создаёт и меняет сам браузер: открытые панели, черновики, настройки, корзину. [TanStack Query](./tanstack-query.md) управляет серверным состоянием: кэширует ответы по `queryKey`, дедуплицирует запросы, инвалидирует их после мутаций и повторяет неудачные.

| Характеристика | Zustand | TanStack Query |
|---|---|---|
| Что хранит | клиентское UI-состояние | серверные данные |
| Источник истины | код приложения | сервер |
| Кэш и инвалидация | вручную | встроены |
| Мутации | вручную | `useMutation`, `onMutate`/`onError` |
| Размер | ~1 KB | ~15 KB |

В одном приложении их разделяют: `useQuery` отдаёт список пользователей, Zustand хранит выбранный фильтр или открытую панель.

```jsx
function UserList() {
  const { data: users, isPending } = useQuery({
    queryKey: ["users"],
    queryFn: fetchUsers,
  });
  const sidebarOpen = useUIStore((state) => state.sidebarOpen);

  return (
    <div>
      {sidebarOpen && <Sidebar />}
      {isPending ? <Spinner /> : <UserGrid users={users} />}
    </div>
  );
}
```

Серверный список приходит из кэша [TanStack Query](./tanstack-query.md), а Zustand отвечает только за видимость панели. Если скопировать `users` в Zustand и синхронизировать вручную, копия разойдётся с кэшем после мутации или фонового обновления.

## Миграция с Redux

Redux Toolkit уже использует Immer и `createSlice`, поэтому перенос сводится к замене слайса на хранилище и удалению провайдера. Экшен `increment` становится методом состояния, а `dispatch(increment())` — прямым вызовом `increment()`.

```jsx
const counterSlice = createSlice({
  name: "counter",
  initialState: { value: 0 },
  reducers: {
    increment: (state) => { state.value += 1; },
  },
});

export const { increment } = counterSlice.actions;
export const store = configureStore({ reducer: { counter: counterSlice.reducer } });
```

В компоненте Redux Toolkit читает значение через `useSelector` и меняет через `useDispatch`.

```jsx
const useCounterStore = create((set) => ({
  count: 0,
  increment: () => set((state) => ({ count: state.count + 1 })),
}));

function Counter() {
  const count = useCounterStore((state) => state.count);
  const increment = useCounterStore((state) => state.increment);
  return <button onClick={increment}>{count}</button>;
}
```

После переноса `<Provider>` и `configureStore` больше не нужны, а тест вызывает `useCounterStore.getState().increment()` без React. Селекторы `useSelector` заменяются селекторами Zustand, причём каждый хук подписывается только на своё поле. Классический Redux с константами, `switch` и `createStore` переносится так же, но экономия кода заметнее.

## Лучшие практики

1. Подписывайся на минимальные поля через селектор. `useStore()` без аргумента возвращает весь объект и перерисовывает компонент на каждое изменение; для нескольких полей используй `useShallow`.
2. Разделяй хранилища по доменам. `useAuthStore`, `useCartStore` и `useUIStore` меняются независимо, и подписчик темы не реагирует на корзину.
3. Создавай хранилище на уровне модуля. Вызов `create` внутри компонента создаёт новое хранилище на каждый рендер и теряет состояние.
4. Держи в `persist` только нужные поля. `partialize` не даёт сохранить в `localStorage` производные данные и большие списки.
5. Не дублируй серверные данные. Список с API живёт в [TanStack Query](./tanstack-query.md), а в Zustand остаётся выбранный элемент или фильтр.
6. Тестируй хранилище без React.

```jsx
import { useCounterStore } from "./stores/counter";

test("increment updates count", () => {
  useCounterStore.setState({ count: 0 });
  useCounterStore.getState().increment();
  expect(useCounterStore.getState().count).toBe(1);
});
```

Прямой вызов `getState()` и действие не требуют рендера, поэтому проверка занимает несколько строк. Сброс `setState` перед тестом изолирует его от предыдущих проверок.

## Антипаттерны

1. Подписка на всё хранилище. `useStore()` без селектора перерисовывает компонент при любом изменении, даже если он читает одно поле.
2. Создание хранилища внутри компонента. Хук создаётся заново на каждом рендере, состояние теряется, а подписки накапливаются.
3. Мутация состояния напрямую. Изменение массива на месте не меняет ссылку, и подписчики не узнают о нём.

```jsx
// Плохо: push меняет массив на месте
addItem: (item) => {
  useCartStore.getState().items.push(item);
},

// Хорошо: новый массив и set
addItem: (item) => set((state) => ({
  items: [...state.items, item],
})),
```

В первом случае ссылка на `items` не меняется, поэтому подписчики не уведомляются. Во втором `set` получает новый массив и вызывает подписчиков.

4. Серверные данные в хранилище. Ручные `loading`, `error` и повторные запросы проигрывают кэшу [TanStack Query](./tanstack-query.md) и расходятся с сервером после фонового обновления.
5. Лишние middleware. Каждый middleware добавляет слой к `set` и усложняет отладку; `persist` или `devtools` подключают только там, где они нужны.

## Шпаргалка: Zustand ↔ Pinia

Zustand и Pinia решают одну задачу в разных экосистемах: Zustand заменяет Redux в React, Pinia — Vuex во Vue. Обе библиотеки убирают провайдеры и бойлерплейт официальных стейт-менеджеров, но опираются на разные модели реактивности: React сравнивает ссылки вручную, Vue отслеживает мутации через Proxy. Таблица сопоставляет их API на случай перехода между React и Vue.

| Концепт | Zustand | Pinia |
|---|---|---|
| Создание хранилища | `create((set, get) => ({...}))` | `defineStore('id', { state, getters, actions })` |
| Чтение состояния | `useStore((s) => s.field)` | `store.field` |
| Изменение состояния | `set({ field: newValue })` | `this.field = newValue` |
| Иммутабельность | обязательна, Immer опционально | не нужна, нативная реактивность |
| Асинхронные действия | `async () => { set(...) }` | `async action() { this.x = ... }` |
| Текущее состояние | `get()` | `this` |
| Доступ вне компонентов | `useStore.getState()` | `useStore().$state` |
| Расширения | middleware на уровне хранилища | плагины глобально |
| Персистентность | `persist` middleware | `pinia-plugin-persistedstate` |
| Несколько хранилищ | несколько `create()` | несколько `defineStore()` |
| Провайдер | не требуется | `createPinia()` + `app.use()` |
| Размер | ~1 KB | ~2 KB |

В React нет встроенной реактивности Vue, поэтому Zustand сравнивает результаты селекторов по ссылке и требует новых объектов при обновлении. В Pinia мутация через Proxy сама отслеживает изменение свойства, поэтому селекторы и Immer там не нужны.

## Ключевые тезисы для интервью

- `create((set, get) => state)` создаёт хранилище вне React и возвращает хук; `<Provider>` не нужен, состояние доступно через `useStore.getState()`, `setState()` и `subscribe()`.
- Селектор подписывает компонент на выбранное значение и сравнивает результат через `Object.is`; для объектов и массивов используют `useShallow`, иначе новая ссылка вызывает лишние рендеры.
- `set` поверхностно сливает патч с состоянием; обновление должно быть иммутабельным, иначе ссылка не меняется и подписчики не реагируют. Immer middleware позволяет писать мутации черновика.
- `persist` сохраняет выбранные `partialize` поля в `localStorage` или другое хранилище и восстанавливает их при гидратации; `onRehydrateStorage` сообщает о завершении.
- Хранилища разделяют по доменам или собирают большое хранилище из слайсов; слайсы делят один объект состояния, независимые хранилища не влияют друг на друга.
- Zustand отвечает за клиентское UI-состояние, [TanStack Query](./tanstack-query.md) — за серверные данные; в Redux Toolkit Immer встроен в `createSlice`, но Zustand не требует Provider, экшенов и `configureStore`.

## Заключение

Zustand хранит клиентское состояние в хранилищах, создаваемых `create`, и подключает компоненты через селекторы без провайдеров. Для серверных данных остаётся [TanStack Query](./tanstack-query.md), а для сложных обновлений вложенных объектов достаточно Immer middleware или явных иммутабельных патчей.

## Полезные ссылки

- [Zustand: документация](https://zustand.docs.pmnd.rs/)
- [Zustand: GitHub](https://github.com/pmndrs/zustand)
- [Immutable state and merging](https://zustand.docs.pmnd.rs/learn/guides/immutable-state-and-merging)
- [Prevent rerenders with useShallow](https://zustand.docs.pmnd.rs/learn/guides/prevent-rerenders-with-use-shallow)
- [Slices pattern](https://zustand.docs.pmnd.rs/learn/guides/slices-pattern)
- [Persisting store data](https://zustand.docs.pmnd.rs/reference/integrations/persisting-store-data)
- [Testing](https://zustand.docs.pmnd.rs/learn/guides/testing)
- [Comparison with other libraries](https://zustand.docs.pmnd.rs/learn/getting-started/comparison)
