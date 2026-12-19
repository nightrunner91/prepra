---
title: "Синтетические события в React"
section: react
description: "Как SyntheticEvent оборачивает нативные DOM-события: делегирование на root, удаление пула в React 17, приоритеты в React 18 и отличия от Vue."
order: 7
tags: ["synthetic-event", "event-delegation", "event-pooling", "concurrent-mode", "nativeevent"]
questions:
  - "Что такое SyntheticEvent и чем он отличается от нативного события"
  - "Как React делегирует обработчики событий и что изменилось в React 17"
  - "Почему в React 17 удалили пул событий"
  - "Зачем нужен e.nativeEvent и когда без него не обойтись"
  - "Какие приоритеты React 18 назначает событиям"
  - "Как события всплывают через React Portals"
  - "Чем обработка событий в React отличается от Vue"
answers:
  - "SyntheticEvent — экземпляр класса React, который оборачивает нативное событие и даёт единый API: target, currentTarget, preventDefault, stopPropagation. Оригинальное браузерное событие доступно в e.nativeEvent."
  - "React вешает слушатели на корень приложения и при событии находит Fiber целевого элемента, чтобы вызвать его обработчики. В React 16 слушали document, с React 17 слушают root-контейнер, поэтому вложенные React-деревья и встраивание в чужую страницу работают предсказуемее."
  - "Пул переиспользовал объекты событий для экономии аллокаций и обнулял SyntheticEvent после обработки, из-за чего асинхронный код видел e.target === null и требовал e.persist(). В React 17 пул удалили, потому что в современных браузерах выигрыш был незначительным, а поведение путало разработчиков."
  - "e.nativeEvent возвращает оригинальный MouseEvent или KeyboardEvent. Он нужен для stopImmediatePropagation, isTrusted, timeStamp и передачи события библиотекам, которые работают с нативным DOM."
  - "Discrete (высокий) получают click, keydown, keyup, input, change; Continuous (средний) — drag, pointermove, mousemove, scroll, wheel; Default (низкий) — остальные события. Обновление из обработчика наследует этот приоритет, поэтому React может прервать менее срочный рендер ради клика или ввода."
  - "Portals монтируют DOM-узел в другой контейнер, но компонент остаётся в React-дереве, и синтетическое событие всплывает по нему. Поэтому e.stopPropagation() в модалке останавливает обработчик родителя, хотя в DOM узлы не вложены."
  - "React передаёт обработчику SyntheticEvent и делегирует события на корень, а Vue вешает нативный слушатель на элемент и даёт модификаторы .stop, .prevent и .keyup.enter вместо ручных вызовов preventDefault и stopPropagation."
---

# Синтетические события в React

Синтетические события (Synthetic Events) — кросс-браузерная обёртка React над нативными DOM-событиями. `SyntheticEvent` даёт обработчикам единый API, а React получает возможность централизованно распределять события между компонентами.

Разбор охватывает механику делегирования и её изменение в React 17, удаление пула событий, приоритеты в React 18 и доступ к нативному событию. Отдельно разобраны Portals, прямой `addEventListener` и отличия от Vue.

## Содержание

1. [Что такое SyntheticEvent](#что-такое-syntheticevent)
2. [Как работает делегирование событий](#как-работает-делегирование-событий)
3. [Удаление пула событий в React 17](#удаление-пула-событий-в-react-17)
4. [Приоритеты событий в React 18](#приоритеты-событий-в-react-18)
5. [Доступ к нативному событию](#доступ-к-нативному-событию)
6. [Поддерживаемые события](#поддерживаемые-события)
7. [Portals и прямой DOM](#portals-и-прямой-dom)
8. [Отличия от Vue](#отличия-от-vue)
9. [Ключевые тезисы для интервью](#ключевые-тезисы-для-интервью)
10. [Заключение](#заключение)
11. [Полезные ссылки](#полезные-ссылки)

---

## Что такое SyntheticEvent

Каждый обработчик события в React получает экземпляр `SyntheticEvent` — обёртку над нативным браузерным событием. Она повторяет стандартный интерфейс `Event` и хранит ссылку на оригинал в `e.nativeEvent`.

```jsx
function Button() {
  const handleClick = (e) => {
    e.preventDefault();
    console.log(e.target);      // DOM-узел, по которому кликнули
    console.log(e.nativeEvent); // MouseEvent
  };

  return <button onClick={handleClick}>Click</button>;
}
```

В примере `e.preventDefault()` отменяет действие браузера по умолчанию, а `e.target` возвращает узел, на котором произошло событие. Исходный `MouseEvent` при этом лежит в `e.nativeEvent`.

| Свойство или метод | Что содержит |
|---|---|
| `e.nativeEvent` | Оригинальное событие браузера: `MouseEvent`, `KeyboardEvent`, `DragEvent` и т. п. |
| `e.target` | DOM-узел, на котором произошло событие |
| `e.currentTarget` | DOM-узел, к которому привязан текущий обработчик в React-дереве |
| `e.type` | Тип события: `click`, `change` и т. п. |
| `e.preventDefault()` | Отменяет действие браузера по умолчанию |
| `e.stopPropagation()` | Останавливает всплытие события по React-дереву |
| `e.isDefaultPrevented()`, `e.isPropagationStopped()` | Проверяют, вызывали ли соответствующие методы |

React также нормализует поведение некоторых событий: `onChange` у текстового поля срабатывает на каждое изменение значения, хотя нативный `change` в браузере приходит только при потере фокуса. Обновления внутри обработчика батчатся: несколько `setState` подряд дают один рендер, а в React 18 автоматический батчинг работает и за пределами обработчиков событий.

## Как работает делегирование событий

React не вызывает `addEventListener` для каждого элемента с пропом `onClick`. Он вешает на корневой контейнер общие слушатели по одному на каждый поддерживаемый тип события в capture- и bubble-фазе, а обработчики хранит в Fiber-узлах дерева.

Когда пользователь кликает по `<span>` внутри `<button onClick={handler}>`, нативное событие всплывает до корня. Там React находит Fiber ближайшего элемента, создаёт `SyntheticEvent` и обходит дерево компонентов: сначала запускает capture-обработчики сверху вниз, затем bubble-обработчики от цели к корню. В результате `e.target` остаётся `<span>`, а `e.currentTarget` меняется от обработчика к обработчику.

Слушатели на корне нужны и для событий, которые не всплывают в DOM, например `focus` или `scroll`: React получает их через capture-фазу на том же контейнере.

Точка, на которой висят слушатели, — корневой контейнер, переданный в `createRoot`:

```jsx
import { createRoot } from 'react-dom/client';

const root = createRoot(document.getElementById('root'));
root.render(<App />);
```

В React 16 и раньше слушатели висели на `document`. Это мешало вложенным React-деревьям: `e.stopPropagation()` во внутреннем дереве не останавливал обработчики внешнего, потому что оба дерева получали событие из одного места.

С React 17 слушатели переехали на контейнер конкретного приложения. Теперь можно рендерить одно React-дерево внутри другого, постепенно обновлять части приложения до новой версии и встраивать React в страницу на jQuery или другом фреймворке.

Поведение приблизилось к обычному DOM: `document.addEventListener('click', ...)` в bubble-фазе больше не получает событие, если React-обработчик вызвал `e.stopPropagation()`. Такой внешний слушатель нужно перевести в capture-фазу, чтобы он видел все клики.

## Удаление пула событий в React 17

В React 16 и раньше React переиспользовал объекты `SyntheticEvent`: после обработки события свойства обнулялись, а сам объект возвращался в пул. Оптимизация экономила аллокации, но делала объект недействительным для асинхронного кода.

```jsx
// React 16: после await событие уже вернулось в пул
const handleClick = async (e) => {
  await save();
  console.log(e.target); // null без e.persist()
};
```

Чтобы прочитать событие после `await`, в React 16 вызывали `e.persist()` прямо в начале обработчика: он исключал объект из пула. В React 17 пул удалили, потому что выигрыш в современных браузерах был незначительным, а подобные сюрпризы встречались постоянно.

Теперь `SyntheticEvent` — обычный объект, который живёт, пока на него есть ссылка, и тот же код с `await` читает `e.target` без `e.persist()`. Метод `persist()` в React DOM оставили, но он ничего не делает.

## Приоритеты событий в React 18

В React 18 с `createRoot` включён конкурентный рендеринг: React может прервать работу над одним обновлением, чтобы обработать более срочное. Отдельного переключателя Concurrent Mode нет: конкурентные возможности включены в `createRoot`, а тип события задаёт приоритет обновления из его обработчика.

Когда `onClick` вызывает `setState`, обновление получает приоритет `DiscreteEventPriority`. Если в этот момент выполняется менее срочный рендер, React прерывает его, применяет результат клика и возвращается к отложенной работе.

| Приоритет | События |
|---|---|
| Discrete (`DiscreteEventPriority`, высокий) | `click`, `keydown`, `keyup`, `input`, `change`, `submit` |
| Continuous (`ContinuousEventPriority`, средний) | `drag`, `dragover`, `pointermove`, `mousemove`, `scroll`, `wheel` |
| Default (`DefaultEventPriority`, низкий) | остальные события, например `message` или кастомные |

`input` и `change` попадают в Discrete, а движения указателя и прокрутка — в Continuous. Поэтому ввод в поле не откладывается, пока React доделывает тяжёлый рендер, запущенный прокруткой.

```jsx
function SearchInput() {
  const [query, setQuery] = useState('');

  const handleChange = (e) => {
    setQuery(e.target.value); // обновление Discrete-приоритета
  };

  return <input value={query} onChange={handleChange} />;
}
```

`setQuery` внутри `onChange` планирует обновление с приоритетом дискретного события. Если в этот момент идёт рендер с Continuous-приоритетом, ввод пользователя обработается раньше.

## Доступ к нативному событию

`SyntheticEvent` не копирует все свойства браузерного события: часть API доступна только через `e.nativeEvent`. Например, `stopImmediatePropagation()` останавливает оставшиеся нативные слушатели на том же узле, а `isTrusted` показывает, инициировал ли событие пользователь.

`e.nativeEvent` также передают во внешние библиотеки, которые принимают нативный `Event`.

```jsx
const handleClick = (e) => {
  console.log(e.nativeEvent.timeStamp, e.nativeEvent.isTrusted);
  someLibrary.process(e.nativeEvent);
  e.nativeEvent.stopImmediatePropagation();
};
```

Помни, что `e.nativeEvent` бывает не того типа, который подразумевает имя React-события. Например, `onMouseLeave` построен на нативном `mouseout`, а `onChange` для текстового поля использует `input`, поэтому `e.nativeEvent.type` может отличаться от `e.type`.

## Поддерживаемые события

React поддерживает большинство стандартных DOM-событий и называет их в camelCase с префиксом `on`. Для каждого события есть вариант в capture-фазе с суффиксом `Capture`: `onClickCapture`, `onKeyDownCapture`.

| Категория | Примеры |
|---|---|
| Мышь | `onClick`, `onDoubleClick`, `onContextMenu`, `onMouseDown`, `onMouseMove` |
| Клавиатура | `onKeyDown`, `onKeyUp` (`onKeyPress` устарел) |
| Фокус | `onFocus`, `onBlur` |
| Формы | `onChange`, `onInput`, `onSubmit`, `onReset` |
| Drag & Drop | `onDragStart`, `onDragOver`, `onDrop` |
| Touch и Pointer | `onTouchStart`, `onTouchMove`, `onPointerDown`, `onPointerMove` |
| Прокрутка и колесо | `onScroll`, `onWheel` |
| Медиа | `onPlay`, `onPause`, `onEnded`, `onVolumeChange` |

## Portals и прямой DOM

### Portals

`createPortal` рендерит DOM-узел в другой контейнер, например в `#modal-root`, но оставляет компонент в прежнем React-дереве. Синтетическое событие из портала всплывает по React-дереву через Fiber-предков, поэтому `e.stopPropagation()` в модалке останавливает обработчик родителя, хотя в DOM узлы лежат в разных контейнерах.

```jsx
import { createPortal } from 'react-dom';

function Modal() {
  return createPortal(
    <div className="modal" onClick={(e) => e.stopPropagation()}>
      ...
    </div>,
    document.getElementById('modal-root'),
  );
}
```

Клик по `.modal` не дойдёт до `onClick` родителя, который оборачивает `<Modal />`, потому что синтетическое событие всплывает по React-дереву. В нативном DOM событие всплывало бы по реальным предкам узла в `#modal-root`.

### Прямой DOM

Обработчики, повешенные через `addEventListener`, React не оборачивает: они получают нативный `MouseEvent` и работают по правилам DOM. Для интеграции с картами, редакторами и другими императивными библиотеками такой способ нормален.

```jsx
useEffect(() => {
  const node = containerRef.current;
  const onClick = (event) => console.log(event); // нативный MouseEvent
  node.addEventListener('click', onClick);
  return () => node.removeEventListener('click', onClick);
}, []);
```

Такой обработчик не участвует в делегировании и всплытии через React-дерево. Не забывай возвращать из `useEffect` функцию с `removeEventListener`, иначе после размонтирования останется висящий слушатель.

## Отличия от Vue

В Vue обработчик события получает нативный `Event`, а слушатель вешается через `addEventListener` прямо на элемент. Модификаторы в шаблоне сокращают вызовы `preventDefault()` и `stopPropagation()` и проверки клавиш.

| Аспект | React | Vue |
|---|---|---|
| Объект в обработчике | `SyntheticEvent` | Нативный `Event` |
| Где слушатель | Общие слушатели на корне приложения | `addEventListener` на конкретном элементе |
| Модификаторы | `e.stopPropagation()`, `e.preventDefault()` в коде | `.stop`, `.prevent`, `.keyup.enter` в шаблоне |
| Пул событий | Был в React 16, удалён в React 17 | Не было |

```vue
<button @click.stop="handleClick">Click</button>
<input @keyup.enter="submit" />
```

Компилятор Vue превращает `.stop` в `event.stopPropagation()`, а `.prevent` в `event.preventDefault()`. В React то же самое пишут в обработчике:

```jsx
<button onClick={(e) => { e.stopPropagation(); handleClick(); }}>Click</button>
<input onKeyUp={(e) => { if (e.key === 'Enter') submit(); }} />
```

Синтаксис Vue сокращает запись, а в React та же логика остаётся явной в функции компонента.

## Ключевые тезисы для интервью

- `SyntheticEvent` — обёртка React над нативным событием с тем же API (`target`, `currentTarget`, `preventDefault`, `stopPropagation`) и ссылкой на оригинал в `e.nativeEvent`.
- React делегирует события на корень: на каждый тип события слушает контейнер в capture- и bubble-фазе и вызывает обработчики по React-дереву, а не по DOM-дереву.
- В React 16 слушатели были на `document`, в React 17 переехали на root-контейнер; это позволило вкладывать React-деревья и встраивать React в не-React приложения.
- Пул событий из React 16 обнулял `SyntheticEvent` после обработки; в React 17 его удалили, поэтому `e.target` и `e.nativeEvent` доступны после `await` без `e.persist()`.
- `e.nativeEvent` нужен для `stopImmediatePropagation`, `isTrusted`, `timeStamp` и сторонних библиотек; тип `nativeEvent` может отличаться от `e.type` (например, `onMouseLeave` использует `mouseout`).
- Приоритет события задаёт срочность обновлений в React 18: `click`, `keydown`, `input`, `change` — Discrete, `drag`, `pointermove`, `scroll` — Continuous, остальные — Default.
- Portals: `e.stopPropagation()` останавливает React-всплытие через дерево компонентов, хотя DOM-узел находится в другом контейнере.

## Заключение

Синтетические события дают React единый интерфейс обработчиков и позволяют управлять делегированием и приоритетами обновлений из одного места. С React 17 система стала проще: слушатели живут на корне приложения, а пул событий и вызов `e.persist()` больше не нужны. Механика важна при работе с Portals, нативными слушателями и сторонними библиотеками.

## Полезные ссылки

- [React event object](https://react.dev/reference/react-dom/components/common#react-event-object)
- [Responding to Events](https://react.dev/learn/responding-to-events)
- [React 17: изменения делегирования и удаление пула событий](https://legacy.reactjs.org/blog/2020/08/10/react-v17-rc.html)
- [Vue: Event Handling](https://vuejs.org/guide/essentials/event-handling.html)
