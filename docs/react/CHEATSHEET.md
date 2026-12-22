# Шпаргалка: React

## Основы и рендеринг

- **React:** декларативный UI, `UI = f(state)`, virtual DOM, reconciliation
- **JSX:** `react/jsx-runtime`, `className`, `htmlFor`, camelCase, объектные стили
- **Props / state:** read-only / локальное, `Object.is`, иммутабельно, `prev => next`
- **Lifting state up:** общий родитель, props вниз, callback вверх
- **Фазы:** render (прерываемая, чистая) → commit (синхронная) → paint
- **Порядок:** родитель → дети · эффекты дети → родитель · батчинг `setState`
- **Fiber:** прерываемые единицы, child / sibling / return, `memoizedState`, lanes
- **События:** `SyntheticEvent`, делегирование на root, `nativeEvent`, приоритеты

## Хуки и эффекты

- **Правила хуков:** верхний уровень, только компоненты / хуки, фиксированный порядок
- **useState / useReducer:** иммутабельно, `prev => next`, reducer, стабильный `dispatch`
- **useRef:** `.current` между рендерами, без ререндера
- **useEffect:** после commit, deps (`Object.is`), cleanup, stale closure
- **useLayoutEffect:** до paint, измерения, без мигания
- **useContext:** ближайший Provider, `Object.is`, новый объект → все подписчики
- **use():** Promise / Context в рендере, условно, Suspense / Error Boundary

## Мемоизация и приоритеты

- **useMemo / useCallback:** значение / ссылка на функцию, deps, `React.memo`
- **React.memo:** shallow compare props · inline объекты / функции → лишний ререндер
- **React Compiler:** автоматическая мемоизация · Profiler до оптимизации
- **Приоритеты:** lanes, `useTransition` (`[isPending, startTransition]`), прерываемый рендер
- **useDeferredValue:** отложенная копия, `value !== deferredValue`

## Загрузка и ошибки

- **Suspense:** `fallback`, throw Promise, `lazy()`, render-as-you-fetch, вложенные границы
- **Error Boundary:** класс, `getDerivedStateFromError`, `componentDidCatch`
- **Перехват:** рендер, конструктор, lifecycle, sync эффекты · не события / async / SSR
- **Связка:** Error Boundary снаружи Suspense · rejected Promise → Error Boundary
- **react-error-boundary:** `FallbackComponent`, `onError`, `resetKeys`, `useErrorBoundary`

## Паттерны и API

- **HOC:** компонент → компонент, без мутации, `displayName`, композиция
- **HOC vs хуки:** прозрачность, плоская композиция · HOC в render — антипаттерн
- **useImperativeHandle:** `ref`, `createHandle`, deps, `forwardRef` до 19 / prop в 19
- **defaultProps / propTypes:** `undefined`, dev-only · React 19: удаление · TS compile-time

## Состояние и данные

- **TanStack Query:** серверное состояние, `queryKey`, `staleTime` / `gcTime`, кэш
- **Мутации:** `useMutation`, `onMutate` оптимистично, `onError` откат, `onSettled`
- **Zustand:** `create(set, get)`, без Provider, селекторы, `persist` / `partialize`
- **Redux Toolkit:** `createSlice`, Immer, `configureStore`, `createAsyncThunk`
- **RTK Query:** endpoints → хуки, `providesTags` / `invalidatesTags`, кэш
- **Выбор:** UI-состояние → Zustand / Redux, серверное → TanStack Query

## Платформа и альтернативы

- **Preact:** ~3–4 kB, без Fiber и Concurrent, нативные события, `preact/compat`
- **Signals:** точечное обновление DOM, вне компонентов, `@preact/signals-react`
- **React Native:** нативные виджеты, JSI / Fabric / TurboModules вместо Bridge
- **RN UI:** View / Text, `StyleSheet`, Flexbox `column`, `flexShrink: 0`
- **RN маршруты:** Expo Router (`app/`, `_layout.tsx`), React Navigation, EAS
