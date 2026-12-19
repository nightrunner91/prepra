---
title: "Error Boundary в React"
section: react
description: "Как устроен Error Boundary в React: какие ошибки он ловит, нативная реализация через класс, библиотека react-error-boundary и паттерны изоляции."
order: 6
tags: ["error-boundary", "react-error-boundary", "fallback", "getderivedstatefromerror", "componentdidcatch"]
questions:
  - "Какую проблему решает Error Boundary и что происходит без него"
  - "Зачем Error Boundary нужны два метода жизненного цикла"
  - "Почему Error Boundary нельзя реализовать через хук"
  - "Какие ошибки ловит Error Boundary, а какие — нет"
  - "Как работает react-error-boundary и что делают resetErrorBoundary и resetKeys"
  - "Как передать в Error Boundary ошибку из обработчика событий или async-кода"
  - "Почему Error Boundary оборачивают вокруг Suspense"
answers:
  - "Без перехвата исключение в рендере размонтирует всё дерево React и оставляет пользователя с белым экраном; Error Boundary изолирует сбой на уровне поддерева и показывает fallback вместо него."
  - "getDerivedStateFromError вызывается во время рендера, чтобы обновить state и показать fallback, а componentDidCatch — в фазе коммита, для логирования; getDerivedStateFromError при этом остаётся чистым."
  - "React ищет классового предка с методами getDerivedStateFromError или componentDidCatch, чтобы обновить его state и перерисовать fallback; хук выполняется внутри рендера своего компонента и такого контракта не даёт."
  - "Ловит исключения рендера, конструкторов, методов жизненного цикла и синхронные ошибки эффектов дочерних компонентов; обработчики событий, асинхронный код (setTimeout, промисы), SSR и ошибки самого boundary остаются вне перехвата."
  - "Библиотека даёт готовый ErrorBoundary с FallbackComponent и onError; fallback получает resetErrorBoundary, который сбрасывает state границы и пробует отрендерить детей снова. resetKeys делает то же автоматически при изменении любого ключа, например при смене userId."
  - "Для функций из startTransition в React 19 достаточно выбросить исключение — его поймает ближайшая граница. В остальных случаях useErrorBoundary возвращает showBoundary, через который ошибку из try/catch отправляют в ближайший boundary."
  - "Suspense отвечает за состояние загрузки, а Error Boundary — за отклонённый промис и ошибку рендера; внешняя граница ловит и сбой содержимого, и ошибку fallback-компонента загрузки."
---

# Error Boundary в React

Error Boundary — компонент, который перехватывает ошибки JavaScript в поддереве, логирует их и показывает запасной интерфейс (fallback) вместо упавшей части страницы. Без такого перехвата исключение во время рендера размонтирует всё дерево React, и пользователь остаётся с белым экраном.

## Содержание

1. [Зачем нужны Error Boundaries](#зачем-нужны-error-boundaries)
2. [Нативный способ через класс](#нативный-способ-через-класс)
3. [Библиотека react-error-boundary](#библиотека-react-error-boundary)
4. [Что ловит и что не ловит](#что-ловит-и-что-не-ловит)
5. [Обработчики событий и async-код](#обработчики-событий-и-async-код)
6. [Практические паттерны](#практические-паттерны)
7. [TypeScript](#typescript)
8. [Лучшие практики](#лучшие-практики)
9. [Ключевые тезисы для интервью](#ключевые-тезисы-для-интервью)
10. [Заключение](#заключение)
11. [Полезные ссылки](#полезные-ссылки)

---

## Зачем нужны Error Boundaries

По умолчанию исключение в рендере всплывает до корня приложения: React размонтирует всё дерево, и пользователь видит белый экран. Error Boundary перехватывает исключение на границе поддерева и показывает fallback вместо него, а остальная страница продолжает работать.

Корневую границу ставят для защиты всего приложения, дополнительные — вокруг независимых блоков вроде сайдбара, ленты или виджетов. В `componentDidCatch` или `onError` ошибку отправляют в Sentry и другие сервисы вместе с компонентным стеком.

## Нативный способ через класс

Error Boundary — классовый компонент, который определяет два метода жизненного цикла. `static getDerivedStateFromError` React вызывает во время рендера, когда потомок бросил исключение: метод возвращает новый state, и следующий рендер показывает fallback. `componentDidCatch` вызывается позже, в фазе коммита, и предназначен для побочных эффектов вроде логирования.

```jsx
class ErrorBoundary extends React.Component {
  state = { error: null };

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    logError(error, info.componentStack);
  }

  render() {
    if (this.state.error) {
      return <FallbackUI error={this.state.error} />;
    }
    return this.props.children;
  }
}
```

Когда дочерний компонент бросает исключение, React вызывает `getDerivedStateFromError`, обновляет state и рендерит `FallbackUI` вместо всего поддерева. Логирование уходит в `componentDidCatch`, потому что `getDerivedStateFromError` должен оставаться чистым и не выполнять побочных действий.

### Почему не хук

React ищет ближайшего классового предка с `getDerivedStateFromError` или `componentDidCatch`, чтобы обновить его state и перерисовать поддерево с fallback. Хук выполняется внутри рендера своего компонента и такого контракта не даёт: если рендер потомка прервался исключением, вызывать хуки родителя заново React не станет.

`useErrorBoundary` из `react-error-boundary` границей не является. Хук только передаёт исключение ближайшему классовому `ErrorBoundary`, который эту ошибку отрисует.

## Библиотека react-error-boundary

Пакет `react-error-boundary` содержит готовый классовый `ErrorBoundary` и прячет state с методами жизненного цикла. Fallback задаётся через `FallbackComponent`, `fallbackRender` или готовый элемент `fallback`, а логирование — через `onError`, который получает ошибку и `info` с `componentStack`.

```jsx
import { ErrorBoundary } from 'react-error-boundary';

function ErrorFallback({ error, resetErrorBoundary }) {
  return (
    <div role="alert">
      <p>Что-то пошло не так:</p>
      <pre>{error.message}</pre>
      <button onClick={resetErrorBoundary}>Попробовать снова</button>
    </div>
  );
}

<ErrorBoundary
  FallbackComponent={ErrorFallback}
  onError={(error, info) => Sentry.captureException(error, { extra: info })}
  onReset={() => queryClient.resetQueries()}
>
  <MyComponent />
</ErrorBoundary>
```

`FallbackComponent` получает `error` и `resetErrorBoundary`; `onError` срабатывает в момент перехвата. `resetErrorBoundary` сбрасывает state границы и заново рендерит детей, а `onReset` нужен, чтобы очистить внешнее состояние, из-за которого компонент упал: сбросить кэш запросов или поле поиска.

### Сброс ошибки

Если ошибка связана с маршрутом или пользователем, кнопка в fallback не нужна: `resetKeys` перезапускает границу автоматически, когда меняется любой элемент массива.

```jsx
<ErrorBoundary
  FallbackComponent={ErrorFallback}
  resetKeys={[userId]}
>
  <UserProfile userId={userId} />
</ErrorBoundary>
```

При переходе на другого пользователя `resetKeys` сбрасывает state границы, `UserProfile` получает новый `userId` и рендерится заново. Перед повторным рендером библиотека также вызывает `onReset`, чтобы очистить связанные данные.

## Что ловит и что не ловит

| Ловит | Не ловит |
|---|---|
| Исключения в рендере дочерних компонентов | Обработчики событий (`onClick`, `onChange`) |
| Ошибки конструкторов дочерних компонентов | Асинхронный код: `setTimeout`, промисы, ответы сети |
| Ошибки методов жизненного цикла дочерних компонентов | Серверный рендеринг (SSR) |
| Синхронные ошибки в `useEffect` и `useLayoutEffect` | Ошибки внутри самого Error Boundary и его fallback |

Исключение из обработчика клика или таймера не проходит через рендер, поэтому React о нём не знает и boundary не ищет. Синхронный `throw` внутри эффекта перехватывается, а отклонённый промис внутри эффекта уже нет: его обработку нужно передать явно или выполнить в transition. Ошибку из собственного `componentDidCatch` или fallback поймает только родительская граница.

## Обработчики событий и async-код

### Через useErrorBoundary

`useErrorBoundary` из `react-error-boundary` работает внутри поддерева `ErrorBoundary` и возвращает `showBoundary`, `resetBoundary` и текущую `error`. В обработчике события или `catch` асинхронного кода вызови `showBoundary(error)`, чтобы передать исключение ближайшей границе.

```jsx
function SaveButton() {
  const { showBoundary } = useErrorBoundary();

  async function handleClick() {
    try {
      await saveProfile();
    } catch (error) {
      showBoundary(error);
    }
  }

  return <button onClick={handleClick}>Сохранить</button>;
}
```

`showBoundary` переводит ближайший `ErrorBoundary` в состояние ошибки, и тот рендерит fallback вместо формы. Без этого `try/catch` оставил бы ошибку внутри обработчика, а пользователь не увидел бы никакого сообщения.

### Через useTransition в React 19

В React 19 исключение, выброшенное из функции, переданной в `startTransition`, в том числе после `await`, ловит ближайший Error Boundary. Тогда ручной `try/catch` с `showBoundary` не нужен.

```jsx
function AddComment() {
  const [isPending, startTransition] = useTransition();

  return (
    <button
      disabled={isPending}
      onClick={() => startTransition(async () => addComment())}
    >
      Добавить
    </button>
  );
}
```

Если `addComment` отклонится, ошибка всплывёт в ближайший boundary, и промис не останется необработанным. Флаг `isPending` держит кнопку недоступной, пока transition не завершится.

## Практические паттерны

### Вложенные boundaries

Границы ищут себя снизу вверх: исключение получает ближайший предок, умеющий его перехватить. Поэтому корневую границу ставят один раз на приложение, а страницу разбивают вложенными границами вокруг самостоятельных блоков.

```jsx
<ErrorBoundary FallbackComponent={AppError}>
  <Header />
  <ErrorBoundary FallbackComponent={WidgetError}>
    <ExpensiveWidget />
  </ErrorBoundary>
  <ErrorBoundary FallbackComponent={WidgetError}>
    <ReviewsWidget />
  </ErrorBoundary>
</ErrorBoundary>
```

Если падает `ReviewsWidget`, fallback заменяет только его карточку: шапка и `ExpensiveWidget` остаются на месте. Ошибка, вышедшая за пределы внутренней границы (например, из её собственного fallback), поднимается к внешней `AppError`.

### Boundary и Suspense

`Suspense` показывает fallback, пока компонент ждёт данные или код; Error Boundary срабатывает, когда промис отклонён или рендер бросил исключение. Оборачивай `Suspense` в `ErrorBoundary`, чтобы загрузка и ошибка находились в одном регионе.

```jsx
<ErrorBoundary FallbackComponent={DataError}>
  <Suspense fallback={<Spinner />}>
    <UserData />
  </Suspense>
</ErrorBoundary>
```

Пока `UserData` загружается, пользователь видит `<Spinner />`. Если промис отклонён, внешняя граница заменяет весь регион на `DataError` и попутно ловит возможные ошибки самого `Spinner`.

## TypeScript

Классовый boundary обычно пишут один раз и переиспользуют; в TypeScript его props и state описывают так:

```tsx
import { Component, type ErrorInfo, type ReactNode } from 'react';

type Props = { children: ReactNode; fallback: ReactNode };

class ErrorBoundary extends Component<Props, { hasError: boolean }> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('ErrorBoundary caught:', error, info.componentStack);
  }

  render() {
    return this.state.hasError ? this.props.fallback : this.props.children;
  }
}
```

`getDerivedStateFromError` возвращает state класса, а `fallback` — готовый узел, поэтому текст ошибки и кнопку повтора передаёт вызывающий код. Для приложения удобнее взять `ErrorBoundary` из `react-error-boundary`: его пропсы уже типизированы.

## Лучшие практики

В `onError` или `componentDidCatch` ошибку отправляют в Sentry вместе с `componentStack`. В fallback дают кнопку, которая вызывает `resetErrorBoundary`, чтобы пользователь мог повторить попытку после исправления причины.

Error Boundary не заменяет валидацию форм, обработку HTTP-ошибок и состояния загрузки: в него попадает уже сломанный рендер. Чтобы убедиться в работе границы, напиши тест: компонент внутри намеренно бросает ошибку, а проверка ждёт появления fallback и сохранности соседнего блока.

## Ключевые тезисы для интервью

- Error Boundary ловит ошибки рендера, конструкторов, методов жизненного цикла и синхронные ошибки эффектов дочерних компонентов; обработчики событий, промисы и SSR остаются за пределами перехвата.
- Границу собирают из классового компонента: `static getDerivedStateFromError` обновляет state для fallback, а `componentDidCatch` логирует ошибку после коммита.
- Функциональный компонент с хуком не может быть границей: хуки не дают React метода, которым можно обновить state упавшего поддерева и отрисовать fallback.
- `react-error-boundary` скрывает шаблонный класс и даёт `FallbackComponent`, `onError`, `resetKeys`; хук `useErrorBoundary` передаёт в границу ошибки из обработчиков событий.
- `Suspense` отвечает за загрузку, Error Boundary — за отклонённый промис и ошибку рендера; внешняя граница вокруг `Suspense` ловит и сбой содержимого, и ошибку fallback-компонента загрузки.
- Вложенные границы ищутся снизу вверх: ближайшая перехватывает ошибку и заменяет fallback'ом только своё поддерево.

## Заключение

Error Boundary изолирует сбой рендера на уровне поддерева и показывает fallback вместо белого экрана. Корневая граница на приложении, вложенные границы вокруг независимых секций и логирование ошибок закрывают основную часть рисков; для асинхронных сценариев остаются `showBoundary` и переходы React 19.

## Полезные ссылки

- [Error Boundaries](https://react.dev/reference/react/Component#catching-rendering-errors-with-an-error-boundary)
- [react-error-boundary: документация](https://react-error-boundary-lib.vercel.app/)
- [react-error-boundary на GitHub](https://github.com/bvaughn/react-error-boundary)
