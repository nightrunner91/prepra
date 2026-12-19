---
title: "useContext: контекст без prop drilling"
section: react
description: "Хук useContext: Provider, перерендеры потребителей, разделение state и dispatch, useReducer, сравнение с Zustand, Redux и use() из React 19."
order: 4
tags: ["usecontext", "context", "createcontext", "prop-drilling", "provider"]
questions:
  - "Какую задачу решает useContext и почему prop drilling усложняет рефакторинг"
  - "Что происходит с потребителями контекста, когда Provider получает новое value"
  - "Почему новый объект в value вызывает лишние перерендеры и как помогает useMemo"
  - "Зачем разделять контексты состояния и dispatch"
  - "Какие ограничения у связки useReducer и useContext по сравнению с Zustand"
  - "Чем Context отличается от Zustand и Redux по механизму обновлений"
  - "Что меняет use(context) в React 19 по сравнению с useContext"
answers:
  - "useContext позволяет компоненту прочитать значение из ближайшего Provider, не пробрасывая пропсы через промежуточные уровни. Без контекста изменение формы данных ломает сигнатуры всех компонентов на пути prop drilling."
  - "React сравнивает старое и новое value через Object.is; если ссылка изменилась, все потребители этого контекста перерендериваются, даже когда читают одно поле. При той же ссылке уведомления о контексте не происходит."
  - "Объект-значение, созданный в рендере Provider, получает новую ссылку при каждом его рендере, поэтому потребители перерендериваются без изменения данных. useMemo возвращает прежний объект, пока не изменились его зависимости."
  - "Потребители, которым нужен только dispatch, подписаны на второй контекст со стабильной ссылкой и не уведомляются об изменении state. Читатели state в свою очередь не зависят от dispatch."
  - "Связка даёт reducer без зависимостей, но без middleware, DevTools и селекторов: любой потребитель state перерендеривается при любом изменении состояния. Для крупного состояния и точечных подписок нужен Zustand или Redux."
  - "Context хранит значение в дереве и уведомляет всех подписчиков контекста по новой ссылке value. Zustand хранит состояние вне React и подписывает компонент только на выбранный селектором срез; Redux Toolkit добавляет reducer-контракт, middleware и DevTools."
  - "use(Context) читает контекст так же, как useContext, но его можно вызывать внутри условий, циклов и после раннего return. useContext остаётся доступным и требует соблюдения правил хуков."
---

# useContext: контекст без prop drilling

`useContext` читает значение из `Context` в любом месте дерева компонентов, не передавая его через промежуточные пропсы. Такой механизм убирает prop drilling и позволяет держать в контексте тему, локаль, авторизацию и другие данные, общие для поддерева.

Разбор начинается с `createContext` и `Provider`, затем объясняет, почему обновление `value` перерендеривает всех потребителей и как уменьшить эти перерендеры. Дальше разобраны связка с `useReducer`, сравнение с Zustand и Redux, Vue-аналог `provide`/`inject` и чтение контекста через `use()` в React 19.

## Содержание

1. [Что такое useContext](#что-такое-usecontext)
2. [Какую проблему решает](#какую-проблему-решает)
3. [Базовое использование](#базовое-использование)
4. [Оптимизация рендеров](#оптимизация-рендеров)
5. [useReducer и useContext](#usereducer-и-usecontext)
6. [use() в React 19](#use-в-react-19)
7. [Сравнение с Zustand и Redux](#сравнение-с-zustand-и-redux)
8. [Vue: provide и inject](#vue-provide-и-inject)
9. [Практики и ошибки](#практики-и-ошибки)
10. [Ключевые тезисы для интервью](#ключевые-тезисы-для-интервью)
11. [Заключение](#заключение)
12. [Полезные ссылки](#полезные-ссылки)

---

## Что такое useContext

`useContext` — встроенный хук React, который возвращает текущее значение контекста из ближайшего `Provider` выше по дереву. Контекст создаётся через `createContext`, а провайдер оборачивает поддерево и передаёт ему значение.

```jsx
import { createContext, useContext } from "react";

const ThemeContext = createContext("light");

function Button() {
  const theme = useContext(ThemeContext);
  return <button className={`btn btn--${theme}`}>Click me</button>;
}
```

`createContext` возвращает объект-идентификатор. Его рендер с пропом `value` предоставляет значение всем потомкам, и `useContext` находит ближайший такой объект, независимо от глубины вложенности.

В React 19 контекст можно рендерить напрямую как `<ThemeContext value={...}>`. В React 18 и раньше использовали `<ThemeContext.Provider value={...}>`; дальше в примерах применяется синтаксис React 19.

## Какую проблему решает

### Prop drilling

Без контекста `ThemeToggle` получает тему и её сеттер через каждый промежуточный компонент, хотя `Layout`, `Header` и `Nav` эти данные не используют. Изменение набора передаваемых полей заставляет править сигнатуры всех уровней.

```jsx
function App() {
  const [theme, setTheme] = useState("light");
  return <Layout theme={theme} setTheme={setTheme} />;
}

function Layout({ theme, setTheme }) {
  return <Header theme={theme} setTheme={setTheme} />;
}

function Header({ theme, setTheme }) {
  return <Nav theme={theme} setTheme={setTheme} />;
}
```

Промежуточные компоненты знают о чужих данных, а лишний проп легко потерять при рефакторинге.

### Контекст вместо цепочки пропсов

`Provider` передаёт `theme` и `setTheme` сразу на нужный уровень. `Layout`, `Header` и `Nav` снова рендерят детей без пропсов, а `ThemeToggle` читает пару из контекста:

```jsx
const ThemeContext = createContext(null);

function App() {
  const [theme, setTheme] = useState("light");
  return (
    <ThemeContext value={{ theme, setTheme }}>
      <Layout />
    </ThemeContext>
  );
}

function ThemeToggle() {
  const { theme, setTheme } = useContext(ThemeContext);
  return <button onClick={() => setTheme(theme === "light" ? "dark" : "light")}>{theme}</button>;
}
```

Промежуточным компонентам больше не нужно передавать тему. Но `ThemeToggle` всё равно зависит от структуры значения из `Provider`, поэтому контракт объекта-значения стоит держать явным.

## Базовое использование

`createContext(defaultValue)` принимает значение по умолчанию. Оно используется, когда компонент читает контекст без подходящего `Provider` выше по дереву. `Provider` предоставляет своё `value`, а `useContext` возвращает ближайшее из них.

```jsx
const ThemeContext = createContext(null);

function ThemeProvider({ children }) {
  const [theme, setTheme] = useState("light");
  return (
    <ThemeContext value={{ theme, setTheme }}>
      {children}
    </ThemeContext>
  );
}

function ThemeBadge() {
  const { theme } = useContext(ThemeContext);
  return <span>{theme}</span>;
}
```

Здесь `ThemeProvider` держит состояние темы и отдаёт вниз объект с `theme` и `setTheme`. `ThemeBadge` рендерится внутри провайдера и получает актуальную тему.

## Оптимизация рендеров

React сравнивает старое и новое `value` через `Object.is`. Если ссылка изменилась, все потребители этого контекста перерендериваются, даже когда читают только одно поле. Поэтому любой рендер `ThemeProvider` с новым объектом `{ theme, setTheme }` уведомляет всех подписчиков, даже если тема не менялась.

### Мемоизация value

Для объекта-значения `useMemo` сохраняет прежнюю ссылку, пока не изменились её зависимости:

```jsx
function ThemeProvider({ children }) {
  const [theme, setTheme] = useState("light");
  const value = useMemo(() => ({ theme, setTheme }), [theme]);

  return <ThemeContext value={value}>{children}</ThemeContext>;
}
```

`setTheme` из `useState` имеет стабильную ссылку, поэтому `value` меняется только вместе с `theme`. Потребители не перерендериваются при рендере `ThemeProvider` по другой причине. `React.memo` в этой ситуации не поможет: он сравнивает пропсы и не блокирует обновления контекста.

### Разделение state и dispatch

Если `value` содержит и состояние, и функцию изменения, при смене состояния перерендериваются все потребители, включая те, которым нужен только сеттер. Два контекста разделяют подписки:

```jsx
const ThemeContext = createContext("light");
const ThemeDispatchContext = createContext(null);

function ThemeProvider({ children }) {
  const [theme, setTheme] = useState("light");
  return (
    <ThemeContext value={theme}>
      <ThemeDispatchContext value={setTheme}>
        {children}
      </ThemeDispatchContext>
    </ThemeContext>
  );
}

function ThemeToggle() {
  const setTheme = useContext(ThemeDispatchContext);
  return <button onClick={() => setTheme("dark")}>Toggle</button>;
}
```

`ThemeDisplay` читает `ThemeContext` и перерендерится только при смене темы. `ThemeToggle` подписан на `ThemeDispatchContext`, где ссылка на `setTheme` стабильна, поэтому изменение темы его не затрагивает. Тот же приём работает с `dispatch` из `useReducer`.

## useReducer и useContext

`useReducer` обновляет состояние чистой функцией `(state, action) => nextState`, а два контекста разносят состояние и `dispatch` по дереву. Получается минимальный аналог Redux без зависимостей:

```jsx
const CounterContext = createContext(null);
const CounterDispatchContext = createContext(null);

function counterReducer(state, action) {
  switch (action.type) {
    case "increment": return { count: state.count + 1 };
    case "decrement": return { count: state.count - 1 };
    case "reset": return { count: 0 };
    default: return state;
  }
}

function CounterProvider({ children }) {
  const [state, dispatch] = useReducer(counterReducer, { count: 0 });
  return (
    <CounterContext value={state}>
      <CounterDispatchContext value={dispatch}>{children}</CounterDispatchContext>
    </CounterContext>
  );
}
```

`dispatch` из `useReducer` стабилен, поэтому кнопки не перерендериваются при изменении счётчика. Читатели состояния подписаны на отдельный контекст:

```jsx
function CounterDisplay() {
  const state = useContext(CounterContext);
  return <span>Count: {state.count}</span>;
}

function CounterButtons() {
  const dispatch = useContext(CounterDispatchContext);
  return <button onClick={() => dispatch({ type: "increment" })}>+</button>;
}
```

Reducer можно тестировать без React, а логика обновлений остаётся предсказуемой. Ограничения связки: нет middleware, DevTools и селекторов, поэтому при любом изменении `state` перерендериваются все его потребители. Для крупного состояния или асинхронных сценариев используют [Zustand](./zustand.md) или Redux Toolkit.

## use() в React 19

В React 19 появился хук `use(context)`, который читает контекст так же, как `useContext`. `useContext` не удалён, но `use()` разрешает вызов внутри условий, циклов и после раннего `return`:

```jsx
function Header({ variant }) {
  if (variant === "minimal") {
    return <MinimalHeader />;
  }

  const theme = use(ThemeContext);
  return <FullHeader theme={theme} />;
}
```

`use()` не хранит состояние между рендерами и только читает внешний источник, поэтому ему не нужна фиксированная позиция в списке хуков. Оба хука вызывают только во время рендера компонента или внутри собственного хука; в обработчиках событий и эффектах их не вызывают.

| | `useContext()` | `use()` |
|---|---|---|
| Условный вызов | Нет | Да |
| В циклах | Нет | Да |
| После раннего `return` | Нет | Да |
| Аргумент | Объект контекста | Объект контекста или Promise |
| Совместимость | React 16.8+ | React 19+ |

`use()` также разворачивает Promise совместно с `Suspense`; подробности в статье [React `use()` — Полное руководство](./use.md).

## Сравнение с Zustand и Redux

| Характеристика | Context | Zustand |
|---|---|---|
| Назначение | Передача данных через дерево | Глобальное управление состоянием |
| Обновление подписчиков | Все потребители при новой ссылке `value` | Только компоненты с изменившимся селектором |
| Provider | Нужен для значения, отличного от дефолтного | Не нужен |
| Доступ вне React | Нет | Да, через `store.getState()` |
| Middleware и DevTools | Нет встроенных | `persist`, `devtools`, `immer` |

Context подходит для редко меняющихся данных: темы, локали, авторизации, конфигурации. Zustand выбирают для высокочастотных обновлений, точечных подписок через селекторы, доступа к состоянию вне React и middleware.

Redux Toolkit хранит состояние в отдельном store с reducer-контрактом, middleware и Redux DevTools. `react-redux` передаёт store через Context, но компоненты подписываются на изменения через `store.subscribe` и селекторы, поэтому обновление store не перерендеривает всех потребителей контекста. Redux оправдан в крупных приложениях с жёсткими требованиями к предсказуемости обновлений и отладке; для большинства новых проектов Zustand проще.

## Vue: provide и inject

В Vue аналог контекста — `provide` и `inject`. Родительский компонент регистрирует значение под ключом, а любой потомок читает его по тому же ключу:

```js
import { provide, inject, ref } from "vue";

function setupParent() {
  const theme = ref("light");
  provide("theme", theme);
}

function setupChild() {
  const theme = inject("theme");
  theme.value = "dark";
}
```

В Vue нет отдельного объекта контекста: ключом служит строка или `Symbol`. Если передать через `provide` `ref` или `reactive`, мутация автоматически обновит всех, кто прочитал это значение через `inject`.

| | React | Vue |
|---|---|---|
| Идентификатор | Объект из `createContext` | Ключ: строка или `Symbol` |
| Предоставление | `<Context value={...}>` | `provide(key, value)` |
| Чтение | `useContext(Context)` | `inject(key)` |
| Значение по умолчанию | `createContext(defaultValue)` | Второй аргумент `inject(key, defaultValue)` |
| Обновление | Новое `value` уведомляет потребителей | Мутация `ref`/`reactive` обновляет читателей |

В React `Provider` заново передаёт значение при обновлении состояния, и потребители сравнивают ссылку. В Vue реактивность встроена в сам `ref`, поэтому повторный `provide` при изменении значения не нужен.

## Практики и ошибки

### Где размещать Provider

`Provider` ставят на уровне общего предка всех потребителей. Для глобальных данных это корень приложения, для локального блока — граница этого блока. Чем ниже провайдер, тем меньше поддерево, которое затрагивает его состояние.

### Забытый Provider

Если `Provider` не обёрнут вокруг потребителя, `useContext` молча вернёт значение по умолчанию из `createContext`. Дефолт `null` вместе с проверкой превращает такую ошибку в явное исключение:

```jsx
const ThemeContext = createContext(null);

function useTheme() {
  const value = useContext(ThemeContext);
  if (!value) {
    throw new Error("useTheme must be used within ThemeProvider");
  }
  return value;
}
```

Проверку выносят в собственный хук, чтобы не повторять её в каждом компоненте. Если отсутствие провайдера допустимо, значение по умолчанию становится осознанным fallback-поведением.

### Один контекст на всё приложение

Контекст с пользователем, корзиной, темой и локалью сразу перерендеривает всех потребителей при изменении любого поля. Разделяй такие данные на контексты по домену и частоте изменений либо переноси общее состояние в стор.

## Ключевые тезисы для интервью

- `useContext` читает значение ближайшего `Provider` выше по дереву и убирает prop drilling.
- `Provider` уведомляет потребителей, когда новое `value` не равно старому по `Object.is`; новый объект-значение перерендеривает всех подписчиков.
- `useMemo` стабилизирует объект `value`, а разделение state и dispatch изолирует компоненты, которым нужен только сеттер или `dispatch`.
- `React.memo` не блокирует обновления контекста: он сравнивает пропсы, а изменение контекста приходит мимо них.
- `useReducer` вместе с `useContext` даёт reducer без зависимостей, но без middleware, DevTools и селекторов.
- Context подходит для редко меняющихся данных; Zustand и Redux дают точечные подписки, доступ вне React и экосистему.
- `use(Context)` в React 19 разрешает условный и циклический вызов; `useContext` не удалён и подчиняется правилам хуков.

## Заключение

`useContext` передаёт данные через дерево без prop drilling, но при смене ссылки `value` уведомляет всех потребителей. Для редких данных достаточно контекста с мемоизацией и разделением состояния и действий; для высокочастотных обновлений и крупного состояния подходят Zustand или Redux. В React 19 контекст можно читать через `use()`, если нужен условный вызов.

## Полезные ссылки

- [useContext](https://react.dev/reference/react/useContext)
- [use()](https://react.dev/reference/react/use)
- [createContext](https://react.dev/reference/react/createContext)
- [Passing Data Deeply with Context](https://react.dev/learn/passing-data-deeply-with-context)
- [Vue: Provide / Inject](https://vuejs.org/guide/components/provide-inject)
