---
title: "Redux Toolkit: слайсы, Immer, RTK Query"
section: react
stacks: ["react"]
description: "Redux Toolkit убирает бойлерплейт Redux: createSlice, Immer, createAsyncThunk, middleware и RTK Query с кэшем и инвалидацией."
order: 20
tags: ["redux", "redux-toolkit", "rtk", "rtk-query", "state-management", "flux"]
questions:
  - "Как архитектура Flux в Redux (единый стор, чистые reducers, однонаправленный поток) обеспечивает предсказуемость и работу DevTools"
  - "Как createSlice устраняет бойлерплейт классического Redux и почему в reducers можно писать «мутации» благодаря Immer"
  - "Как createAsyncThunk обрабатывает асинхронные операции и чем отличается от RTK Query для работы с серверными данными"
  - "Как middleware в Redux формирует цепочку между dispatch и reducer и что configureStore включает по умолчанию"
  - "Как RTK Query организует кэширование, инвалидацию через теги и автогенерацию хуков для запросов"
  - "Когда состояние должно оставаться в useState, а когда выносится в Redux — какие данные действительно нуждаются в глобальном сторе"
answers:
  - "Каждое изменение проходит через dispatch(action) в чистый reducer, который без побочных эффектов вычисляет новый state из текущего; однонаправленный поток и единый стор дают полную историю изменений, на которой работают DevTools — time travel, diff состояния и экспорт/импорт снимка."
  - "createSlice генерирует action creators и reducer из одного объекта (тип = `name/reducerName`), убирая константы, switch/case и ручные spread-обновления; Immer превращает запись `state.value += 1` в иммутабельное обновление, отслеживая мутации черновика."
  - "createAsyncThunk генерирует три action-типа (pending/fulfilled/rejected), обрабатываемые в extraReducers, и даёт доступ к dispatch, getState, rejectWithValue и signal для отмены; но это низкоуровневый механизм без кэша, поэтому для серверных данных с инвалидацией и ретраями нужен RTK Query."
  - "Middleware — это цепочка обработчиков `(store) => (next) => (action)`, через которую dispatch проходит перед reducer и которая используется для логирования и side effects; configureStore по умолчанию включает redux-thunk, serializableCheck и immutableCheck."
  - "RTK Query генерирует хуки useGetXQuery/useUpdateXMutation из endpoints и кэширует результат по ключу запроса; мутация через invalidatesTags сбрасывает кэш запросов, помеченных providesTags, а неиспользуемый кэш очищается через keepUnusedDataFor после отписки последнего компонента."
  - "В useState остаётся состояние одного компонента (значение input, открыто ли меню) — если оно нужно только ему, в Redux его не тащат; в глобальный стор выносится то, что разделяют несколько компонентов: аутентификация, корзина, глобальное UI-состояние."
---

# Redux Toolkit: слайсы, Immer, RTK Query

Redux хранит состояние приложения в одном сторе и меняет его только через action и чистый reducer. Такой поток даёт единый источник истины и историю изменений для DevTools, но классический Redux требовал констант, action creators, switch/case и ручного копирования объектов.

Redux Toolkit (RTK) сокращает этот код через `createSlice` и встроенный Immer, а `configureStore` подключает middleware и проверки. Ядро RTK составляют слайсы, асинхронные thunks, middleware и RTK Query; отдельно рассматриваются миграция с классического Redux и отличия от Zustand.

## Содержание

1. [Что такое Redux](#что-такое-redux)
2. [Какую проблему решает Redux](#какую-проблему-решает-redux)
3. [Ключевые понятия](#ключевые-понятия)
4. [Базовое использование](#базовое-использование)
5. [Сценарии применения](#сценарии-применения)
6. [Продвинутые возможности](#продвинутые-возможности)
7. [RTK Query](#rtk-query)
8. [Redux vs Zustand](#redux-vs-zustand)
9. [Миграция с классического Redux](#миграция-с-классического-redux)
10. [Лучшие практики](#лучшие-практики)
11. [Антипаттерны](#антипаттерны)
12. [Ключевые тезисы для интервью](#ключевые-тезисы-для-интервью)
13. [Заключение](#заключение)
14. [Полезные ссылки](#полезные-ссылки)

---

## Что такое Redux

Redux — предсказуемый контейнер состояния для JavaScript-приложений, построенный на архитектуре Flux. Компонент диспатчит action, reducer вычисляет новое состояние, а подписчики через `react-redux` получают обновление. Однонаправленный поток отделяет изменение данных от их отображения и упрощает отладку.

Redux Toolkit — официальная надстройка, которую документация Redux рекомендует с 2020 года. `createSlice` генерирует action creators и reducer из одного объекта, Immer позволяет в reducer писать код как с мутациями, а `configureStore` подключает DevTools и набор middleware.

```jsx
import { createSlice, configureStore } from '@reduxjs/toolkit'
import { useSelector, useDispatch } from 'react-redux'

const counterSlice = createSlice({
  name: 'counter',
  initialState: { value: 0 },
  reducers: {
    increment: (state) => { state.value += 1 },
  },
})

const store = configureStore({ reducer: { counter: counterSlice.reducer } })

function Counter() {
  const value = useSelector((state) => state.counter.value)
  const dispatch = useDispatch()
  return <button onClick={() => dispatch(counterSlice.actions.increment())}>
    Count: {value}
  </button>
}
```

В примере один слайс заменяет файл типов, action creators и reducer. `increment()` создаёт action с типом `counter/increment`, Immer превращает `state.value += 1` в новый иммутабельный объект, а `useSelector` подписывает компонент только на `state.counter.value`. Стор подключается к приложению через `<Provider store={store}>` в точке входа.

Основные части RTK:

- `createSlice` — reducer и actions из одного объекта.
- `configureStore` — сращивает слайсы и включает DevTools, thunk и dev-проверки.
- `createAsyncThunk` — асинхронные действия с lifecycle-экшенами.
- RTK Query — кэш и загрузка серверных данных.
- TypeScript — типы выводятся из `initialState` и `PayloadAction`.

## Какую проблему решает Redux

### Prop drilling и разрозненное состояние

Когда пользователь, корзина и уведомления живут в `App`, каждый промежуточный компонент получает их пропсами. Компоненту, которому нужен только счётчик корзины, приходится пробрасывать обновление всего набора.

```jsx
// Без Redux состояние передаётся через каждый уровень пропсами
<Layout user={user} setUser={setUser} cart={cart} setCart={setCart} />

// С Redux компонент сам читает нужный срез стора
const user = useSelector((state) => state.auth.user)
const cartCount = useSelector((state) => state.cart.items.length)
```

Стор хранит общие данные в одном месте, а компоненты подписываются на нужные им части через `useSelector`. Пропсы остаются для локальных данных.

### Непонятные изменения состояния

Обычный `setState` может вызваться из любого обработчика, и по багу трудно понять источник изменения. В Redux изменение оформляется как action с типом и payload: `dispatch(userRoleChanged({ userId: 1, role: 'admin' }))`. Redux DevTools записывают последовательность действий, показывают diff состояния и стек вызовов; time travel воспроизводит состояние на любом шаге.

### Бойлерплейт классического Redux

Классический Redux требовал писать константы типов, action creators, reducer со `switch/case` и вручную копировать объекты при каждом обновлении. Redux Toolkit генерирует это из описания слайса, а остальные ручные шаги берёт на себя.

| Проблема классического Redux | Решение Redux Toolkit |
|---|---|
| Константы для типов actions | Тип генерируется из `name/reducerName` |
| Отдельные action creators | Генерируются из `reducers` |
| switch/case в reducer | Ключи объекта `reducers` |
| Ручной spread для иммутабельности | Immer в `createSlice` |
| Ручная настройка DevTools и middleware | `configureStore` включает всё по умолчанию |
| Callback hell в асинхронных действиях | `createAsyncThunk` с lifecycle-экшенами |

Сравнение классического кода и эквивалента на RTK — в разделе [Миграция с классического Redux](#миграция-с-классического-redux).

## Ключевые понятия

### Store

Store — единственное хранилище состояния приложения. `configureStore` автоматически подключает DevTools, `redux-thunk` и middleware-проверки мутаций и сериализуемости.

```jsx
import { configureStore } from '@reduxjs/toolkit'
import authReducer from './slices/authSlice'
import cartReducer from './slices/cartSlice'

export const store = configureStore({
  reducer: {
    auth: authReducer,
    cart: cartReducer,
  },
})
```

У стора три метода: `getState()` возвращает текущее состояние, `dispatch(action)` отправляет action, `subscribe(listener)` подписывается на изменения. Последний обычно вызывает `react-redux`.

### Actions

Action — простой объект с обязательным полем `type` и опциональным `payload`. В RTK action creators появляются автоматически из `createSlice`.

```jsx
counterSlice.actions.increment()
// → { type: 'counter/increment' }

counterSlice.actions.incrementBy(5)
// → { type: 'counter/incrementBy', payload: 5 }
```

Тип строится по шаблону `имя_слайса/имя_reducer`, поэтому он уникален в приложении и легко ищется в DevTools.

### Reducers

Reducer — чистая функция `(state, action) => newState`. В классическом Redux нужно возвращать новый объект, а в `createSlice` Immer создаёт черновик состояния: записи в него выглядят как мутации, но наружу возвращается новый иммутабельный объект.

```jsx
const cartSlice = createSlice({
  name: 'cart',
  initialState: { items: [] },
  reducers: {
    itemAdded: (state, action) => {
      state.items.push(action.payload)
    },
    itemRemoved: (state, action) => {
      state.items = state.items.filter((i) => i.id !== action.payload)
    },
    quantityChanged: (state, action) => {
      const { id, quantity } = action.payload
      const item = state.items.find((i) => i.id === id)
      if (item) item.quantity = quantity
    },
  },
})
```

Правила reducer:

- Без побочных эффектов: никаких API-запросов, таймеров и `Math.random`.
- Только `state` и `action`, без чтения внешних переменных.
- Возвращать новое состояние или мутировать черновик Immer, но не оба способа сразу.

### Dispatch

`dispatch` — единственный способ изменить состояние. Он передаёт action через цепочку middleware к reducer.

```jsx
const dispatch = useDispatch()

dispatch(increment())
dispatch(incrementBy(5))
dispatch(fetchUser(1)) // thunk-функция тоже поддерживается
```

Thunk — функция `(dispatch, getState) => ...`, которую `redux-thunk` перехватывает до reducer. `createAsyncThunk` строит такой thunk и дополнительно диспатчит `pending`, `fulfilled` и `rejected`.

### Selectors

Selector — функция `(state) => value`, которая извлекает часть состояния. `useSelector` подписывает компонент на результат селектора и перерисовывает его при изменении выбранного значения по ссылке.

```jsx
const user = useSelector((state) => state.auth.user)
const cartCount = useSelector((state) => state.cart.items.length)
```

Если селектор вычисляет производные данные и возвращает новый массив или объект, его мемоизируют через `createSelector` из RTK: иначе компонент получит новую ссылку на каждом обновлении стора. Подробный пример — в разделе [createSelector](#createselector).

### Middleware

Middleware — обработчик `(store) => (next) => (action)`, через который проходит каждый `dispatch` до попадания в reducer. На этом слое делают логирование, асинхронные действия и побочные эффекты.

```jsx
import { configureStore } from '@reduxjs/toolkit'

const loggerMiddleware = (store) => (next) => (action) => {
  console.log('dispatching', action)
  const result = next(action)
  console.log('next state', store.getState())
  return result
}

export const store = configureStore({
  reducer: rootReducer,
  middleware: (getDefault) => getDefault().concat(loggerMiddleware),
})
```

`loggerMiddleware` логирует действие до и после вызова `next`, который передаёт action следующему обработчику, а затем в reducer. `configureStore` по умолчанию включает `redux-thunk`, `immutableCheck` и `serializableCheck`.

## Базовое использование

### Установка

```bash
npm install @reduxjs/toolkit react-redux
```

### Настройка стора и Provider

Слайсы комбинируются в `reducer` как поля объекта, а `Provider` делает стор доступным хукам вложенных компонентов.

```jsx
// app/store.js
import { configureStore } from '@reduxjs/toolkit'
import authReducer from '@/features/auth/authSlice'
import cartReducer from '@/features/cart/cartSlice'

export const store = configureStore({
  reducer: { auth: authReducer, cart: cartReducer },
})

// main.jsx
import { Provider } from 'react-redux'
createRoot(document.getElementById('root')).render(
  <Provider store={store}>
    <App />
  </Provider>
)
```

Ключ объекта (`auth`, `cart`) становится срезом состояния: `state.counter.value` в первом примере и `state.auth.user` здесь. Слайс создаётся через `createSlice` с `name`, `initialState` и `reducers`.

### Типизированные хуки

Обычные `useSelector` и `useDispatch` не знают о типах стора. Стандартный паттерн — завести обёртки один раз и использовать их в компонентах.

```ts
// app/hooks.ts
import { useDispatch, useSelector, type TypedUseSelectorHook } from 'react-redux'
import type { RootState, AppDispatch } from './store'

export const useAppDispatch: () => AppDispatch = useDispatch
export const useAppSelector: TypedUseSelectorHook<RootState> = useSelector
```

```tsx
const value = useAppSelector((state) => state.counter.value)
const dispatch = useAppDispatch()
```

`RootState` получают как `ReturnType<typeof store.getState>`, а `AppDispatch` — как `typeof store.dispatch`. После этого состояние и thunks проверяются типами без ручных аннотаций в каждом компоненте.

### Доступ вне React

Стор можно читать и обновлять из axios-интерцепторов, утилит и других модулей без хуков.

```jsx
import { store } from '@/app/store'
import { logout } from '@/features/auth/authSlice'

axios.interceptors.request.use((config) => {
  const token = store.getState().auth.token
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

store.dispatch(logout())
```

`store.getState()` возвращает текущий снимок состояния на момент вызова, а `store.dispatch()` запускает обычный поток обновления. В отличие от Zustand, Redux предполагает один корневой стор на приложение.

## Сценарии применения

### Аутентификация

Асинхронный логин оформляется через `createAsyncThunk`: побочный эффект (`api.post`, `localStorage`) живёт в thunk, а состояние обновляет reducer в `extraReducers`.

```jsx
export const login = createAsyncThunk(
  'auth/login',
  async (credentials, { rejectWithValue }) => {
    try {
      const { data } = await api.post('/auth/login', credentials)
      localStorage.setItem('token', data.token)
      return data
    } catch (err) {
      return rejectWithValue(err.response?.data?.message ?? 'Login failed')
    }
  }
)
```

`rejectWithValue` кладёт сообщение об ошибке в `action.payload` отклонённого экшена, а выброшенная ошибка попала бы в `action.error`. В слайсе три lifecycle-экшена меняют статус и данные пользователя.

```jsx
const authSlice = createSlice({
  name: 'auth',
  initialState: { user: null, token: null, status: 'idle', error: null },
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(login.pending, (state) => { state.status = 'loading' })
      .addCase(login.fulfilled, (state, { payload }) => {
        state.status = 'succeeded'
        state.user = payload.user
        state.token = payload.token
      })
      .addCase(login.rejected, (state, { payload }) => {
        state.status = 'failed'
        state.error = payload
      })
  },
})
```

Reducer `logout` обнуляет `user` и `token`, а селекторы вроде `selectIsAuthenticated = (state) => !!state.auth.token` скрывают структуру стора от компонентов. Токен можно хранить в `localStorage`, но сам слайс остаётся сериализуемым.

### Корзина

Корзина показывает типичный reducer с поиском существующего элемента и обновлением вложенного объекта через черновик Immer.

```jsx
const cartSlice = createSlice({
  name: 'cart',
  initialState: { items: [] },
  reducers: {
    itemAdded: (state, action) => {
      const existing = state.items.find((i) => i.id === action.payload.id)
      if (existing) existing.quantity += 1
      else state.items.push({ ...action.payload, quantity: 1 })
    },
    itemRemoved: (state, action) => {
      state.items = state.items.filter((i) => i.id !== action.payload)
    },
    quantityChanged: (state, action) => {
      const item = state.items.find((i) => i.id === action.payload.id)
      if (item) item.quantity = action.payload.quantity
    },
  },
})
```

Сумма и количество элементов — производные данные. Их считают через `createSelector`, чтобы массив `items` не вызывал лишних перерисовок.

### Глобальное UI-состояние

Общие модалки, сайдбар и уведомления хранят в отдельном `ui`-слайсе. Модификатор `prepare` удобен, когда payload нужно дополнить сгенерированным id и временем до вызова reducer.

```jsx
const uiSlice = createSlice({
  name: 'ui',
  initialState: { modals: { login: false }, notifications: [] },
  reducers: {
    modalToggled: (state, action) => {
      state.modals[action.payload] = !state.modals[action.payload]
    },
    notificationAdded: {
      reducer: (state, action) => { state.notifications.push(action.payload) },
      prepare: (message, type = 'info') => ({
        payload: { id: nanoid(), message, type, createdAt: Date.now() },
      }),
    },
  },
})
```

`notificationAdded('Saved')` вызывает `prepare` и передаёт в reducer готовый объект с id. `nanoid` импортируется из `@reduxjs/toolkit`.

### Нормализованные списки

Для коллекций сущностей есть `createEntityAdapter`. Он хранит данные как `{ ids: [...], entities: { [id]: entity } }`, даёт CRUD-редьюсеры и готовые селекторы с доступом по id за O(1).

```jsx
const postsAdapter = createEntityAdapter({
  sortComparer: (a, b) => b.createdAt - a.createdAt,
})

const postsSlice = createSlice({
  name: 'posts',
  initialState: postsAdapter.getInitialState(),
  reducers: {
    postAdded: postsAdapter.addOne,
    postRemoved: postsAdapter.removeOne,
    postsReceived: postsAdapter.setAll,
  },
})

export const { selectAll: selectAllPosts, selectById: selectPostById } =
  postsAdapter.getSelectors((state) => state.posts)
```

Добавление, удаление и полная замена списка сводятся к готовым reducer-функциям. Адаптер сам поддерживает порядок из `sortComparer` при выборе `selectAllPosts`.

## Продвинутые возможности

### createAsyncThunk

`createAsyncThunk` описывает асинхронное действие и сам генерирует три action-типа: `pending`, `fulfilled` и `rejected`. Их обрабатывают в `extraReducers` слайса, который хранит результат.

```jsx
export const fetchUsers = createAsyncThunk('users/fetchAll', async (_, { signal }) => {
  const { data } = await api.get('/users', { signal })
  return data
})

const usersSlice = createSlice({
  name: 'users',
  initialState: { list: [], status: 'idle' },
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchUsers.pending, (state) => { state.status = 'loading' })
      .addCase(fetchUsers.fulfilled, (state, { payload }) => {
        state.status = 'succeeded'
        state.list = payload
      })
      .addCase(fetchUsers.rejected, (state) => { state.status = 'failed' })
  },
})
```

Thunk API передаёт `dispatch`, `getState`, `rejectWithValue`, `signal` для отмены и `extra` для внедрённых зависимостей. Возвращённое значение попадает в `action.payload` у `fulfilled`; `rejectWithValue(error)` делает то же для `rejected`, а выброшенное исключение сохраняется в `action.error`. Внутри thunk можно вызвать `getState()`, проверить данные и задиспатчить другой экшен, например `dispatch(cartCleared())` после создания заказа.

`createAsyncThunk` не кэширует ответы, не дедуплицирует запросы и не умеет инвалидировать данные. Для серверного состояния с повторными запросами, тегами и пагинацией используют [RTK Query](#rtk-query) или [TanStack Query](./tanstack-query.md).

### Listener Middleware

Listener Middleware реагирует на конкретные actions и запускает побочные эффекты после их обработки. Это замена `redux-saga` для типичных цепочек вроде «после логина подгрузить настройки».

```jsx
const listenerMiddleware = createListenerMiddleware()

listenerMiddleware.startListening({
  actionCreator: login.fulfilled,
  effect: async (action, { dispatch }) => {
    dispatch(fetchUserSettings())
    dispatch(fetchNotifications())
  },
})

export const store = configureStore({
  reducer: rootReducer,
  middleware: (getDefault) =>
    getDefault().prepend(listenerMiddleware.middleware),
})
```

`effect` получает action и listener API с `dispatch`, `getState` и `cancelActiveListeners`. В отличие от thunk, который запускается компонентом, listener подписывается на action и срабатывает на любой его диспатч.

### createSelector

`createSelector` из RTK (переэкспорт Reselect) мемоизирует результат: функция-вычислитель перезапускается только при изменении входных селекторов.

```jsx
const selectProducts = (state) => state.products.list
const selectFilter = (state) => state.products.filter

export const selectFilteredProducts = createSelector(
  [selectProducts, selectFilter],
  (products, filter) => {
    if (filter === 'all') return products
    return products.filter((p) => p.category === filter)
  }
)
```

Без мемоизации `filter` возвращал бы новый массив на каждом вызове, и `useSelector` перерисовывал бы компонент при любом изменении стора. `createSelector` сравнивает входы `selectProducts` и `selectFilter` по ссылке и возвращает кэшированный массив, пока они не изменились.

### Redux Persist

`redux-persist` сохраняет выбранные слайсы в `localStorage` или `sessionStorage` и восстанавливает их при старте приложения.

```jsx
import { persistStore, persistReducer } from 'redux-persist'
import storage from 'redux-persist/lib/storage'

const persistedReducer = persistReducer(
  { key: 'root', storage, whitelist: ['auth', 'settings'] },
  rootReducer
)

export const store = configureStore({
  reducer: persistedReducer,
  middleware: (getDefault) => getDefault({
    serializableCheck: { ignoredActions: ['persist/PERSIST', 'persist/REHYDRATE'] },
  }),
})
export const persistor = persistStore(store)
```

`whitelist` ограничивает персистенцию нужными слайсами, а `ignoredActions` отключает проверку сериализуемости для служебных экшенов библиотеки. В дереве компонентов стор оборачивают в `<PersistGate loading={<Spinner />} persistor={persistor}>`, чтобы отложить рендер до восстановления состояния.

### TypeScript

Типы в slice выводятся из `initialState`, а `PayloadAction<T>` типизирует `action.payload`. Для объединений строк в поле статуса нужен явный тип начального состояния.

```ts
interface AuthState {
  user: User | null
  token: string | null
  status: 'idle' | 'loading' | 'succeeded' | 'failed'
}

const authSlice = createSlice({
  name: 'auth',
  initialState: { user: null, token: null, status: 'idle' } as AuthState,
  reducers: {
    userSet: (state, action: PayloadAction<User>) => {
      state.user = action.payload
    },
  },
})
```

Без явного типа TypeScript выведет `status` из объекта как `string`, а не объединение литералов. Приведение `as AuthState` фиксирует допустимые значения статуса, а `PayloadAction<User>` проверяет аргумент `userSet`.

### DevTools

Redux DevTools подключаются через `configureStore` без дополнительного кода. Они показывают последовательность actions, diff состояния, время работы reducer и позволяют перейти к любому шагу истории. Экспортированный снимок истории можно приложить к баг-репорту и импортировать в другой вкладке, а последовательность actions — превратить в тест.

## RTK Query

RTK Query — встроенный в RTK слой для запросов к API. Он кэширует ответы, дедуплицирует одинаковые запросы, следит за подписками компонентов и сбрасывает кэш по тегам после мутаций.

```jsx
import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react'

export const pokemonApi = createApi({
  reducerPath: 'pokemonApi',
  baseQuery: fetchBaseQuery({ baseUrl: 'https://pokeapi.co/api/v2/' }),
  tagTypes: ['Pokemon'],
  endpoints: (builder) => ({
    getPokemonByName: builder.query({
      query: (name) => `pokemon/${name}`,
      providesTags: (result, error, name) => [{ type: 'Pokemon', id: name }],
    }),
    updatePokemon: builder.mutation({
      query: ({ name, ...patch }) => ({ url: `pokemon/${name}`, method: 'PATCH', body: patch }),
      invalidatesTags: (result, error, { name }) => [{ type: 'Pokemon', id: name }],
    }),
  }),
})

export const { useGetPokemonByNameQuery, useUpdatePokemonMutation } = pokemonApi
```

Query помечает закэшированный ответ тегом `{ type: 'Pokemon', id: name }`, а мутация после успеха инвалидирует тот же тег. Это заставляет RTK Query перезапросить только зависящие от него данные. Хуки `useGetPokemonByNameQuery` и `useUpdatePokemonMutation` генерируются по именам endpoints.

```jsx
// app/store.js
export const store = configureStore({
  reducer: {
    [pokemonApi.reducerPath]: pokemonApi.reducer,
  },
  middleware: (getDefault) => getDefault().concat(pokemonApi.middleware),
})
```

Reducer API кладётся в стор под именем `reducerPath`, а `pokemonApi.middleware` включает подписки, кэш и инвалидацию. Без этого middleware запросы не будут видеть подписки компонентов.

```jsx
function Pokemon({ name }) {
  const { data, isLoading, error, refetch } = useGetPokemonByNameQuery(name)

  if (isLoading) return <Spinner />
  if (error) return <ErrorMessage error={error} />
  return <div>{data.name} — {data.height}m</div>
}
```

Первый вызов хука запускает запрос, а повторный с тем же аргументом получает закэшированный результат. Если отписался последний компонент, кэш живёт ещё `keepUnusedDataFor` секунд (по умолчанию 60), затем удаляется.

RTK Query также даёт polling (`pollingInterval`), обновление при фокусе и переподключении (`refetchOnFocus`, `refetchOnReconnect`), оптимистичные обновления через `onQueryStarted` и `updateQueryData`, а также `transformResponse` для нормализации ответа сервера. [TanStack Query](./tanstack-query.md) не привязана к Redux и поддерживает infinite queries, Suspense и SSR-гидратацию из коробки; RTK Query выбирают, когда приложение уже использует Redux и нужен один слой данных.

## Redux vs Zustand

Redux Toolkit и [Zustand](./zustand.md) решают задачу глобального состояния в React, но с разной степенью строгости. Redux даёт единый поток действий, middleware и DevTools; Zustand — минимальный API без провайдера.

| Характеристика | Redux Toolkit | Zustand |
|---|---|---|
| Модель | Строгий поток Flux | Минимализм и гибкость |
| Создание стора | `createSlice` + `configureStore` | `create((set, get) => ({...}))` |
| Провайдер | Обязателен `<Provider store={store}>` | Не требуется |
| Число сторов | Обычно один, `combineReducers` | Несколько независимых |
| Изменение состояния | `dispatch(action)` через reducer | Прямой вызов `set()` |
| Мутации | Разрешены в reducers (Immer) | Нужна иммутабельность или Immer middleware |
| Асинхронность | `createAsyncThunk` + `extraReducers` | `async`-функция внутри стора |
| Кэш API | RTK Query | Нет, используют TanStack Query |
| Селекторы | `useSelector(select)` | `useStore(state => state.field)` |
| DevTools | Авто через `configureStore` | Через middleware `devtools` |
| Мемоизация | `createSelector` | Вручную или `useShallow` |
| Middleware | thunk, listener, RTK Query | Тонкие обёртки стора |
| Персистентность | `redux-persist` | `persist` middleware |
| TypeScript | `PayloadAction<T>`, вывод из `initialState` | Дженерик `create<State>()` |
| Бойлерплейт | Умеренный | Минимальный |
| Кривая обучения | Средняя | Пологая |

### Когда выбирать Redux Toolkit

- Большое приложение с множеством связанных доменов и сложных сценариев.
- Нужна история действий, time travel и предсказуемая отладка через DevTools.
- Есть существующий код на Redux и миграция дорого стоит: RTK с ним совместим.
- Нужен единый слой запросов на RTK Query без отдельной зависимости TanStack Query.

### Когда выбирать Zustand

- Небольшое или среднее приложение, где полный Redux-стек избыточен.
- Нужно глобальное UI-состояние без провайдера и бойлерплейта.
- Серверные данные уже живут в TanStack Query, а стор нужен только для клиентского UI.
- Команда предпочитает несколько независимых сторов вместо одного корневого.

## Миграция с классического Redux

Совместимость RTK с классическим Redux позволяет мигрировать постепенно: старые reducers и новые слайсы живут в одном `configureStore` и `combineReducers`.

```jsx
// actions.js
export const addTodo = (text) => ({
  type: 'todos/added',
  payload: { id: Date.now(), text, done: false },
})

// reducer.js
export default function todosReducer(state = { items: [] }, action) {
  switch (action.type) {
    case 'todos/added':
      return { ...state, items: [...state.items, action.payload] }
    case 'todos/toggled':
      return { ...state, items: state.items.map((t) =>
        t.id === action.payload ? { ...t, done: !t.done } : t) }
    default:
      return state
  }
}
```

В классической схеме стор создавался через `createStore` с `applyMiddleware(thunk)` и `composeWithDevTools`. Эквивалент на RTK объединяет reducer и `prepare` в одном слайсе.

```jsx
const todosSlice = createSlice({
  name: 'todos',
  initialState: { items: [] },
  reducers: {
    added: {
      reducer: (state, action) => { state.items.push(action.payload) },
      prepare: (text) => ({ payload: { id: nanoid(), text, done: false } }),
    },
    toggled: (state, action) => {
      const todo = state.items.find((t) => t.id === action.payload)
      if (todo) todo.done = !todo.done
    },
  },
})

export const { added: todoAdded, toggled: todoToggled } = todosSlice.actions
```

Store собирается одной строкой: `configureStore({ reducer: { todos: todosSlice.reducer } })`; DevTools и thunk подключаются автоматически. `added` с `prepare` заменяет `addTodo`, а имя `todos/added` строится из `name: 'todos'` и ключа `added`. Хуки `useSelector` и `useDispatch` заменяют пары `mapStateToProps` / `mapDispatchToProps`.

## Лучшие практики

1. Используй `configureStore` вместо устаревшего `createStore`. Он добавляет DevTools, thunk и dev-проверки сериализуемости и мутаций; `createStore` из Redux 5 вообще помечен deprecated.
2. Называй actions по произошедшему событию, а не по полю, которое они меняют.

```jsx
// Плохо: actions как сеттеры
setUser: (state, action) => { state.user = action.payload }

// Хорошо: действие описывает событие
userLoggedIn: (state, action) => {
  state.user = action.payload.user
  state.token = action.payload.token
  state.error = null
}
```

3. Подписывайся через селекторы и мемоизируй производные данные через `createSelector`. Селектор `state => state.items.filter(...)` возвращает новый массив на каждом вызове и перерисовывает компонент при любом изменении стора.
4. Раскладывай код по фичам: `features/auth/authSlice.js`, рядом компоненты и `selectors.js`. Это проще сопровождать, чем каталоги `actions/`, `reducers/`, `selectors/`.
5. Держи состояние JSON-сериализуемым. Вместо `new Date()` храни `Date.now()`, вместо функции или промиса — его результат; `serializableCheck` предупредит о нарушениях.
6. Тестируй reducers как чистые функции, а thunks — через стор с мок-API.

```jsx
test('login updates state', async () => {
  const store = configureStore({ reducer: { auth: authReducer } })
  await store.dispatch(login({ email: 'a@b.c', password: 'pass' }))
  expect(store.getState().auth.status).toBe('succeeded')
})
```

Reducer можно проверить без стора: `counterReducer({ value: 0 }, increment())` возвращает `{ value: 1 }`, потому что нет зависимостей от React и глобального состояния.

## Антипаттерны

1. Хранить локальное состояние в Redux. Значение input, открытый dropdown и ховер нужны одному компоненту — держи их в `useState`.
2. Кэшировать серверные данные вручную через thunks. Самописный `if (cached) return cached` не даёт TTL, инвалидации и дедупликации; для этого есть RTK Query.
3. Мутировать состояние вне `createSlice` и `extraReducers`. Immer работает только в reducer-черновике, поэтому `store.getState().cart.items.push(item)` меняет массив в обход подписок и не перерисовывает компоненты.
4. Класть несериализуемые значения в state или actions: функции, классы, промисы, DOM-элементы, `Date`. Это ломает DevTools, персистентность и SSR, а `serializableCheck` предупреждает об этом.
5. Подписываться на весь стор через `useSelector((s) => s)`. Компонент будет рендериться на каждое действие, даже если читает одно поле.
6. Делать один гигантский слайс на всё приложение. Разделение по доменам (`auth`, `cart`, `ui`) сохраняет модульность и упрощает тесты.
7. Писать классический Redux в новом проекте. Ручные константы, `switch/case` и `mapStateToProps` — устаревший стиль; официально рекомендованный API — RTK.

## Ключевые тезисы для интервью

- Redux — единый стор и однонаправленный поток: action → чистый reducer → новый state → подписчики. Redux Toolkit добавляет `createSlice`, `configureStore`, Immer, `createAsyncThunk` и RTK Query.
- `createSlice` генерирует action creators и reducer из одного объекта (`name/reducerName`); Immer позволяет писать мутации черновика, но снаружи возвращает новый иммутабельный объект.
- Middleware — цепочка `(store) => (next) => (action)` между `dispatch` и reducer; `configureStore` включает `redux-thunk`, `immutableCheck` и `serializableCheck`.
- `createAsyncThunk` генерирует действия `pending` / `fulfilled` / `rejected`, обрабатываемые в `extraReducers`, и даёт `dispatch`, `getState`, `rejectWithValue` и `signal`. Кэша и инвалидации в нём нет.
- RTK Query кэширует запросы по ключу, генерирует хуки из endpoints, связывает мутации и запросы тегами `providesTags` / `invalidatesTags` и очищает неиспользуемый кэш через `keepUnusedDataFor`.
- `createSelector` мемоизирует производные данные, чтобы новые массивы не вызывали лишних рендеров. Локальное состояние компонента остаётся в `useState`, а в стор выносится только общее для нескольких компонентов.

## Заключение

Redux Toolkit сохраняет однонаправленный поток, историю действий и DevTools, но сокращает шаблонный код через `createSlice`, Immer и `createAsyncThunk`. Для серверных данных RTK Query даёт готовый кэш и инвалидацию без ручных thunks, а для небольшого приложения с UI-состоянием достаточно Zustand и TanStack Query.

## Полезные ссылки

- [Redux Toolkit: документация](https://redux-toolkit.js.org/)
- [Redux: документация](https://redux.js.org/)
- [Redux Essentials: обзор и концепции](https://redux.js.org/tutorials/essentials/part-1-overview-concepts)
- [RTK Query: обзор](https://redux-toolkit.js.org/rtk-query/overview)
- [Immer: документация](https://immerjs.github.io/immer/)
- [React Redux: документация](https://react-redux.js.org/)
- [Redux DevTools](https://github.com/reduxjs/redux-devtools)
