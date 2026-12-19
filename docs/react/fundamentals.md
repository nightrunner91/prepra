---
title: "Основы React: компоненты, JSX, props, state"
section: react
description: "База React: JSX, компоненты, props, state и виртуальный DOM. На примерах разобраны события, списки и подъём состояния."
order: 1
tags: ["react-basics", "jsx", "components", "props", "state", "virtual-dom"]
questions:
  - "Как декларативный подход React решает проблемы ручного управления DOM по сравнению с vanilla JavaScript"
  - "Как JSX преобразуется в вызовы React.createElement и чем отличается от HTML"
  - "Как виртуальный DOM и reconciliation минимизируют обновление реального DOM при изменении состояния"
  - "Чем props отличаются от state и как однонаправленный поток данных определяет архитектуру компонентов"
  - "Почему state нужно обновлять иммутабельно и когда использовать функциональное обновление"
  - "Как работает lifting state up и когда нужно поднимать состояние в общего родителя"
answers:
  - "Вместо описания «как» обновить DOM (querySelector, createElement, appendChild) ты описываешь «что» видеть при каждом состоянии — React сам вычисляет разницу между предыдущим и текущим состоянием и применяет только изменения."
  - "JSX компилируется в вызовы createElement (в современном React — в jsx из react/jsx-runtime), где атрибуты становятся пропсами. От HTML JSX отличается className вместо class, htmlFor, camelCase-атрибутами, обязательным закрытием тегов и стилями как объектом."
  - "React строит лёгкое JS-представление реального DOM, сравнивает новое дерево с предыдущим через reconciliation и в commit-фазе обновляет только изменившиеся узлы реального DOM — например, только текстовый узел <p> при изменении count."
  - "Props — read-only данные, которыми управляет родитель и передаёт сверху вниз, а state — локальные данные самого компонента; дочерний компонент меняет данные только через callback-пропсы, что делает поток данных предсказуемым."
  - "React сравнивает старое и новое значение через Object.is, поэтому мутация объекта не вызовет ререндер — новый объект создают через spread. Если новое состояние зависит от предыдущего, используют функциональное обновление: три вызова setCount(count + 1) в одном обработчике дадут 1, а setCount(prev => prev + 1) — 3."
  - "Когда нескольким компонентам нужны одни и те же данные, state поднимается в общего родителя, передаётся детям через props, а изменения возвращаются через callback-функции — например, TemperatureInput и TemperatureDisplay получают temperature из Parent."
---

# Основы React: компоненты, JSX, props, state

React — JavaScript-библиотека для построения пользовательских интерфейсов, которую Facebook выпустила в 2013 году. Вместо ручного обновления DOM компоненты описывают, что должно быть на экране при текущих данных, а React сам применяет изменения.

Статья охватывает JSX, виртуальный DOM, компоненты, props и state. Отдельно разобраны обработка событий, условный рендеринг, списки и подъём состояния.

## Содержание

1. [Что такое React и зачем он нужен](#что-такое-react-и-зачем-он-нужен)
2. [Создание проекта](#создание-проекта)
3. [JSX — синтаксис разметки в JavaScript](#jsx--синтаксис-разметки-в-javascript)
4. [Виртуальный DOM](#виртуальный-dom)
5. [Компоненты](#компоненты)
6. [Props — передача данных в компоненты](#props--передача-данных-в-компоненты)
7. [State — локальное состояние компонента](#state--локальное-состояние-компонента)
8. [Обработка событий](#обработка-событий)
9. [Условный рендеринг](#условный-рендеринг)
10. [Рендеринг списков](#рендеринг-списков)
11. [Lifting State Up — подъём состояния](#lifting-state-up--подъём-состояния)
12. [Ключевые тезисы для интервью](#ключевые-тезисы-для-интервью)
13. [Заключение](#заключение)
14. [Полезные ссылки](#полезные-ссылки)

---

## Что такое React и зачем он нужен

### Ручное управление DOM

В vanilla JavaScript за обновление интерфейса отвечает код, который находит элементы через `querySelector`, создаёт и удаляет узлы через `createElement`, `appendChild`, `removeChild` и вручную синхронизирует их с данными. Чем больше элементов зависит от одного состояния, тем больше мест нужно обновить и тем легче данным и DOM разойтись.

Например, добавление задачи в список должно вставить новый `<li>`, пересчитать счётчик и, если список фильтруется, скрыть или показать строки.

```js
function addTodo(text) {
  const li = document.createElement('li');
  li.textContent = text;
  document.querySelector('#todo-list').appendChild(li);
  document.querySelector('#counter').textContent =
    `Total: ${document.querySelectorAll('.todo-item').length}`;
}
```

Функция обновляет сразу два места в DOM и полагается на то, что структура страницы не изменилась.

### Декларативный подход

В React ты описываешь, что должно быть на экране при каждом состоянии, а не последовательность DOM-операций. После изменения данных React сам сравнивает новое описание с предыдущим и применяет к DOM минимальные изменения.

```jsx
function TodoApp() {
  const [todos, setTodos] = useState([]);
  const addTodo = (text) => setTodos([...todos, { id: Date.now(), text }]);

  return (
    <div>
      <p>Total: {todos.length}</p>
      <ul>{todos.map(todo => <li key={todo.id}>{todo.text}</li>)}</ul>
      <button onClick={() => addTodo('New task')}>Add</button>
    </div>
  );
}
```

Пользователь в обоих случаях добавляет задачу, но React-компонент меняет только массив `todos`. Счётчик и список перерисовываются из нового состояния без ручного поиска узлов.

На этом подходе держатся три свойства React: интерфейс собирается из компонентов, данные идут сверху вниз через props, а обновлениями реального DOM управляет виртуальный DOM.

---

## Создание проекта

Для нового проекта используют Vite: он даёт быстрый dev-сервер, сборку и шаблон с TypeScript.

```bash
npm create vite@latest my-app -- --template react-ts
cd my-app
npm install
npm run dev
```

Create React App устарел, но встречается в старых проектах:

```bash
npx create-react-app my-app --template typescript
cd my-app
npm start
```

Шаблон Vite с React и TypeScript содержит такую структуру:

```
my-app/
├── index.html
├── package.json
├── tsconfig.json
├── vite.config.ts
└── src/
    ├── App.css
    ├── App.tsx
    ├── index.css
    └── main.tsx
```

Точка входа `src/main.tsx` монтирует компонент `App` в `index.html`, а `vite.config.ts` хранит настройки сборки.

---

## JSX — синтаксис разметки в JavaScript

### Что такое JSX

JSX — синтаксическое расширение JavaScript, в котором разметка записывается прямо в коде компонента. Выражение `<h1>Hello, {name}!</h1>` выглядит как HTML, но компилятор превращает его в вызов функции.

```jsx
function Greeting() {
  const name = 'Alice';
  return <h1>Hello, {name}!</h1>;
}
```

Фигурные скобки вычисляют JavaScript-выражение и подставляют результат как дочерний элемент.

Раньше JSX раскрывался в `React.createElement`, и такая трансформация до сих пор встречается в документации и старых проектах:

```jsx
// JSX
<h1 className="title">Hello</h1>

// Преобразуется в:
React.createElement('h1', { className: 'title' }, 'Hello')
```

Начиная с React 17, по умолчанию работает автоматический JSX-рантайм: тот же JSX компилируется в `jsx` из `react/jsx-runtime`, поэтому импортировать `React` в каждом файле больше не нужно. Модель остаётся прежней: тег, объект пропсов и дети.

### Встраивание JavaScript в JSX

В фигурных скобках допустимо любое выражение: переменная, арифметика, вызов функции или тернарный оператор.

```jsx
function UserCard({ user }) {
  const isAdmin = user.role === 'admin';
  return (
    <div>
      <h2>{user.name}</h2>
      <p>Role: {isAdmin ? 'Administrator' : 'User'}</p>
      <p>Score: {user.score * 10}%</p>
    </div>
  );
}
```

Выражения вычисляются при каждом рендере, а React вставляет полученные значения в разметку.

### Отличия JSX от HTML

- `className` вместо `class` и `htmlFor` вместо `for`.
- Стили задаются объектом с camelCase-свойствами, а не строкой.
- Все теги закрываются, включая `<img />` и `<input />`.
- Атрибуты записываются в camelCase: `onClick`, `tabIndex`, `readOnly`.

```jsx
<label htmlFor="email" className="field">Email</label>
<input id="email" type="email" style={{ fontSize: '16px' }} />
```

В HTML тот же фрагмент использовал бы `for`, `class`, `style="font-size: 16px"` и не требовал закрывающего слэша у `<input>`.

### Фрагменты

Компонент возвращает один корневой элемент. Чтобы вернуть несколько соседних элементов без лишнего `<div>`, используют фрагмент:

```jsx
function List() {
  return (
    <>
      <h1>Title</h1>
      <p>Content</p>
    </>
  );
}
```

Фрагмент не создаёт DOM-узел: в DOM останутся только `<h1>` и `<p>`. Явная запись `<Fragment>` нужна, когда фрагменту передают `key`.

---

## Виртуальный DOM

### Что такое DOM

DOM (Document Object Model) — дерево объектов, которое браузер строит из HTML. Изменение узла может запустить пересчёт стилей, layout и перерисовку, но главная сложность ручной работы с ним — синхронизация DOM с данными приложения.

Прямые операции через `querySelector`, `appendChild` и `removeChild` требуют помнить, какие узлы зависят от каждого куска состояния.

### Как работает виртуальный DOM

Виртуальный DOM — лёгкое JavaScript-описание того, что должно быть в реальном DOM. Упрощённо JSX-элемент после компиляции выглядит так:

```jsx
const element = <h1 className="title">Hello</h1>;

// Упрощённое представление объекта элемента:
const virtualNode = {
  type: 'h1',
  props: { className: 'title', children: 'Hello' }
};
```

Настоящий элемент React содержит дополнительные служебные поля вроде `$$typeof` и `key`, но это тоже обычный объект, а не DOM-узел.

При обновлении состояния React проходит три шага:

1. **Render-фаза:** вызывает компоненты и строит новое дерево элементов.
2. **Reconciliation:** сравнивает новое дерево с предыдущим и определяет, какие узлы изменились, добавились или удалились.
3. **Commit-фаза:** применяет найденные изменения к реальному DOM.

```jsx
function Counter() {
  const [count, setCount] = useState(0);
  return (
    <div>
      <p>Count: {count}</p>
      <button onClick={() => setCount(prev => prev + 1)}>Increment</button>
    </div>
  );
}
```

После клика `count` становится 1, React строит новое дерево и видит, что `<p>` остался тем же, изменился только его текст. В DOM обновляется текстовый узел, а `<div>` и `<button>` не пересоздаются.

Reconciliation опирается на тип элемента и `key`: при совпадении типа React переиспользует DOM-узел и обновляет только изменившиеся атрибуты и детей. Виртуальный DOM не гарантирует, что код всегда быстрее ручного обновления; его ценность в том, что синхронизацию берёт на себя библиотека, а компоненты остаются чистыми функциями от props и state.

---

## Компоненты

### Что такое компонент

Компонент — функция, которая получает props и возвращает JSX. Имя компонента начинается с заглавной буквы: `<welcome />` React трактует как HTML-тег `welcome`, а `<Welcome />` — как обращение к функции `Welcome`.

```jsx
function Welcome() {
  return <h1>Hello, World!</h1>;
}

function App() {
  return (
    <div>
      <Welcome />
      <Welcome />
    </div>
  );
}
```

`App` дважды вызывает `Welcome` и получает два независимых экземпляра разметки.

### Функциональные компоненты

Функциональный компонент — обычная функция, которая принимает props. Параметры можно деструктурировать и задавать значения по умолчанию:

```jsx
function Button({ text = 'Click me', variant = 'primary', onClick }) {
  return (
    <button className={`btn btn-${variant}`} onClick={onClick}>
      {text}
    </button>
  );
}
```

Деструктуризация заменяет `props.text` на `text` и подставляет значения, если проп не передан.

### Классовые компоненты

До появления хуков в React 16.8 компоненты писались как классы с методом `render`:

```jsx
import { Component } from 'react';

class Greeting extends Component {
  render() {
    return <h1>Hello, {this.props.name}!</h1>;
  }
}
```

Классовые компоненты встречаются в старых кодовых базах и нужны для error boundaries: в функциональных компонентах пока нет аналога `componentDidCatch`. В остальных случаях используют функции.

### Композиция компонентов

Компоненты вкладывают друг в друга так же, как функции вызывают другие функции:

```jsx
function App() {
  return (
    <div className="app">
      <Header />
      <div className="layout">
        <Sidebar />
        <MainContent />
      </div>
    </div>
  );
}
```

`App` отвечает только за раскладку, а `Header`, `Sidebar` и `MainContent` собирают собственную разметку. Дерево компонентов повторяет структуру интерфейса.

---

## Props — передача данных в компоненты

### Что такое props

Props — данные, которые родитель передаёт дочернему компоненту. Внутри компонента это обычный объект, доступный только для чтения: дочерний компонент не должен изменять полученные значения.

```jsx
function App() {
  return (
    <div>
      <UserCard name="Alice" age={25} />
      <UserCard name="Bob" age={30} />
    </div>
  );
}

function UserCard({ name, age }) {
  return (
    <div>
      <h2>{name}</h2>
      <p>Age: {age}</p>
    </div>
  );
}
```

`UserCard` получает один набор пропсов дважды с разными значениями и рендерит две карточки. Деструктуризация в параметрах сразу достаёт нужные поля из объекта props.

### Типы props

В props можно передать строку, число, boolean, массив, объект, функцию и `children`. Строки пишут в кавычках, остальные значения — в фигурных скобках:

```jsx
<Example
  text="Hello"
  count={42}
  isActive
  items={['a', 'b']}
  user={{ name: 'Alice' }}
  onClick={() => console.log('clicked')}
>
  <p>Дочерний элемент</p>
</Example>
```

`text` попадёт в props как строка, `count`, `items` и `user` — как соответствующие JavaScript-значения, а содержимое между тегами окажется в `children`. Запись `isActive` без значения эквивалентна `isActive={true}`.

### Значения по умолчанию

Значения по умолчанию задают прямо в деструктуризации параметров, как в примере с `Button` выше. Свойство `defaultProps` для функциональных компонентов считается устаревшим.

### Props vs атрибуты HTML

Для DOM-элементов props превращаются в HTML-атрибуты, но для собственных компонентов это просто поля входного объекта. Поэтому `<UserCard name="Alice" />` передаёт строку в проп `name`, а не создаёт HTML-атрибут. Для булевых пропсов `<Button disabled />` эквивалентно `disabled={true}`, а `disabled={false}` не передаёт истинное значение.

### Children

`children` — проп с содержимым между открывающим и закрывающим тегами. Это позволяет оборачивать произвольную разметку в общий контейнер:

```jsx
function Card({ title, children }) {
  return (
    <div className="card">
      <h2>{title}</h2>
      <div className="card-content">{children}</div>
    </div>
  );
}

<Card title="My Card">
  <p>Содержимое карточки</p>
</Card>
```

`Card` не знает заранее, что окажется внутри, но получает переданные элементы через `children` и вставляет их в разметку.

### Однонаправленный поток данных

Props передаются только сверху вниз. Если ребёнку нужно изменить данные в родителе, он вызывает функцию, которую родитель передал в props:

```jsx
function Parent() {
  const [count, setCount] = useState(0);
  return (
    <div>
      <p>Count: {count}</p>
      <Child onIncrement={() => setCount(prev => prev + 1)} />
    </div>
  );
}

function Child({ onIncrement }) {
  return <button onClick={onIncrement}>Increment</button>;
}
```

Кнопка находится в `Child`, но меняет состояние `Parent` через переданный callback. Источник истины остаётся в родителе, а дочерний компонент только сообщает о действии.

---

## State — локальное состояние компонента

### Что такое state

State — данные, которые компонент хранит и меняет сам. Изменение state запускает ререндер компонента, и в разметке появляется новое значение.

### useState

`useState` принимает начальное значение и возвращает пару: текущее значение и функцию обновления.

```jsx
import { useState } from 'react';

function Counter() {
  const [count, setCount] = useState(0);
  return (
    <div>
      <p>Count: {count}</p>
      <button onClick={() => setCount(count + 1)}>Increment</button>
    </div>
  );
}
```

При первом рендере `useState(0)` возвращает `0`. После вызова `setCount(1)` React запоминает новое значение, перерисовывает компонент и при следующем рендере возвращает уже `1`. Начальное значение используется только при первом рендере.

### Обновление объектов и массивов

React сравнивает старое и новое состояние через `Object.is`. Если изменить существующий объект на месте и передать его же в сеттер, ссылка останется прежней, и React может пропустить ререндер. Поэтому объекты обновляют иммутабельно:

```jsx
function UserForm() {
  const [user, setUser] = useState({ name: 'Alice', age: 25 });
  const updateName = (name) => setUser({ ...user, name });

  return (
    <div>
      <p>Name: {user.name}</p>
      <button onClick={() => updateName('Bob')}>Change Name</button>
    </div>
  );
}
```

Spread копирует старые поля и заменяет `name`, поэтому `age` сохраняется, а ссылка на объект меняется.

Для массивов тот же принцип: добавление через spread, удаление через `filter`, изменение элемента через `map` и новый объект.

```jsx
function TodoList() {
  const [todos, setTodos] = useState([{ id: 1, text: 'Learn React', done: false }]);
  const add = (text) => setTodos([...todos, { id: Date.now(), text, done: false }]);
  const toggle = (id) => setTodos(todos.map(todo =>
    todo.id === id ? { ...todo, done: !todo.done } : todo
  ));
  const remove = (id) => setTodos(todos.filter(todo => todo.id !== id));

  return (
    <ul>
      {todos.map(todo => (
        <li key={todo.id}>
          <span onClick={() => toggle(todo.id)}>{todo.text}</span>
          <button onClick={() => remove(todo.id)}>Remove</button>
        </li>
      ))}
    </ul>
  );
}
```

Каждая операция возвращает новый массив, а `key={todo.id}` сохраняет соответствие элементов при удалении.

### Функциональное обновление

Если новое состояние вычисляется из предыдущего, сеттеру передают функцию `prev => next`. React ставит такие обновления в очередь и применяет их по порядку, поэтому три вызова `setCount(prev => prev + 1)` в одном обработчике дают прибавку 3.

```jsx
function Counter() {
  const [count, setCount] = useState(0);
  const incrementThree = () => {
    setCount(prev => prev + 1);
    setCount(prev => prev + 1);
    setCount(prev => prev + 1);
  };

  return <button onClick={incrementThree}>{count}</button>;
}
```

Если передать готовое значение `setCount(count + 1)` три раза, все вызовы используют одно и то же `count` из замыкания, и результат будет `count + 1`.

### Props vs State

| | Props | State |
|---|---|---|
| **Кто управляет** | Родительский компонент | Сам компонент |
| **Изменение** | Read-only, меняет только родитель | Через сеттер из `useState` |
| **Назначение** | Передача данных вниз | Данные, меняющиеся внутри компонента |
| **Ререндер** | Новый рендер родителя обновляет дочерний | Сеттер запускает рендер компонента |

---

## Обработка событий

### Базовый обработчик

В React обработчики записываются в camelCase: `onClick`, `onChange`, `onSubmit`. Им передают функцию, а не строку:

```jsx
function Button() {
  const handleClick = () => console.log('Button clicked!');
  return <button onClick={handleClick}>Click me</button>;
}
```

React вызывает `handleClick` при клике; синтаксис `onClick="handleClick()"` из HTML здесь не используется.

### Передача аргументов

Чтобы передать в обработчик аргумент, вызов оборачивают в стрелочную функцию. Если написать `onClick={handleDelete(id)}`, функция выполнится сразу при рендере, а в `onClick` попадёт её результат.

```jsx
<ul>
  {items.map(item => (
    <button key={item.id} onClick={() => handleDelete(item.id)}>
      Delete {item.id}
    </button>
  ))}
</ul>
```

Стрелочная функция создаётся на каждый рендер и вызывает `handleDelete` уже во время клика с нужным `id`.

### Объект события

Обработчик получает `SyntheticEvent` — обёртку React над нативным событием с тем же API: `target`, `preventDefault`, `stopPropagation`. Например, форма отменяет стандартную отправку, читает значение поля через `e.target` и обрабатывает `change`:

```jsx
function Form() {
  const handleSubmit = (e) => {
    e.preventDefault();
    const name = new FormData(e.target).get('name');
    console.log('Name:', name);
  };

  return (
    <form onSubmit={handleSubmit}>
      <input name="name" onChange={(e) => console.log(e.target.value)} />
      <button type="submit">Submit</button>
    </form>
  );
}
```

`preventDefault` отменяет перезагрузку страницы при отправке, а `FormData` собирает значения полей по атрибуту `name`. Для ссылок тот же вызов отменяет переход по `href`.

---

## Условный рендеринг

Разные ветки интерфейса возвращают разный JSX в зависимости от props или state. Выбор способа зависит от того, насколько велики ветки.

### Тернарный оператор

Тернарный оператор удобен, когда есть два варианта разметки:

```jsx
function Greeting({ isLoggedIn }) {
  return (
    <div>
      {isLoggedIn ? <h1>Welcome back!</h1> : <h1>Please sign in</h1>}
    </div>
  );
}
```

`isLoggedIn` выбирает один из двух заголовков, остальная разметка остаётся общей.

### Логический оператор &&

Когда элемент нужно показать только при истинном условии, используют `&&`:

```jsx
function Notification({ count }) {
  return (
    <div>
      <h1>Messages</h1>
      {count > 0 && <p>You have {count} new messages</p>}
    </div>
  );
}
```

Если `count` равен 0, условие ложно и абзац не рендерится. Не передавай в `&&` само число: `{count && <p>...</p>}` при `count = 0` выведет `0` на экран, поэтому сравнивай `count > 0`.

### if/else и ранний возврат

Для нескольких веток или когда вся разметка зависит от условия, пишут `if` с ранним возвратом:

```jsx
function Dashboard({ user }) {
  if (!user) return <h1>Please log in</h1>;
  if (user.isAdmin) return <AdminPanel user={user} />;
  return <UserDashboard user={user} />;
}
```

Если пользователя нет, компонент сразу возвращает форму входа и не доходит до проверки роли. В конце возвращается один из двух дашбордов.

### Переменная с JSX

Когда класс или элемент вычисляется по нескольким условиям, результат сохраняют в переменную до `return`:

```jsx
function Button({ variant = 'primary' }) {
  let className = 'btn';
  if (variant === 'primary') className += ' btn-primary';
  if (variant === 'secondary') className += ' btn-secondary';
  return <button className={className}>Click me</button>;
}
```

Переменная `className` вычисляется при рендере, а JSX остаётся одним и тем же независимо от ветки.

---

## Рендеринг списков

### Базовый рендеринг

Списки строят через `map`, возвращая JSX для каждого элемента:

```jsx
function TodoList() {
  const todos = [
    { id: 1, text: 'Learn React' },
    { id: 2, text: 'Build an app' },
    { id: 3, text: 'Deploy to production' }
  ];

  return (
    <ul>
      {todos.map(todo => <li key={todo.id}>{todo.text}</li>)}
    </ul>
  );
}
```

Каждый элемент получает `key` из уникального `id`, чтобы React мог сопоставить строки между рендерами. Без `key` React выведет предупреждение в консоль.

### Зачем нужен key

`key` сообщает React, какой DOM-узел соответствует элементу списка. Если список только отображается и не меняет порядок, можно обойтись индексом, но при добавлении, удалении и сортировке индекс смещает соответствие.

```jsx
// Плохо: при удалении элемента состояние строки сдвинется
items.map((item, index) => <Row key={index} item={item} />)

// Хорошо: key привязан к элементу
items.map(item => <Row key={item.id} item={item} />)
```

После удаления элемента B из списка [A, B, C] при `key={index}` строка с индексом 1 получит текст C, но сохранит DOM-узел и локальное состояние от B. С `key={id}` React удалит узел B и не тронет A и C.

### Фильтрация и сортировка

Фильтрация не меняет исходный массив: `filter` возвращает новый, который затем рендерят через `map`. `key` при этом остаётся прежним `id`, чтобы React правильно сопоставил отфильтрованные строки.

```jsx
function TodoList() {
  const [todos] = useState([
    { id: 1, text: 'Learn React', done: false },
    { id: 2, text: 'Build an app', done: true }
  ]);
  const [filter, setFilter] = useState('all');
  const visible = todos.filter(todo =>
    filter === 'all' ? true : todo.done === (filter === 'completed')
  );
  return (
    <div>
      {['all', 'active', 'completed'].map(name => (
        <button key={name} onClick={() => setFilter(name)}>{name}</button>
      ))}
      <ul>{visible.map(todo => <li key={todo.id}>{todo.text}</li>)}</ul>
    </div>
  );
}
```

Кнопки меняют `filter`, компонент перерисовывается, и в списке остаются только подходящие задачи. Исходный `todos` при этом не мутируется.

---

## Lifting State Up — подъём состояния

### Проблема общего состояния

Если двум компонентам нужны одни и те же данные, хранить их внутри одного из них нельзя: второй компонент не увидит изменения. Подъём состояния переносит state в ближайшего общего родителя.

### Пример

`Parent` хранит `temperature`, передаёт значение обоим дочерним компонентам и даёт `TemperatureInput` функцию обновления:

```jsx
function Parent() {
  const [temperature, setTemperature] = useState(20);
  return (
    <>
      <TemperatureInput temperature={temperature} onTemperatureChange={setTemperature} />
      <TemperatureDisplay temperature={temperature} />
    </>
  );
}
function TemperatureInput({ temperature, onTemperatureChange }) {
  return (
    <input value={temperature}
      onChange={(e) => onTemperatureChange(Number(e.target.value))} />
  );
}
function TemperatureDisplay({ temperature }) {
  return <p>Temperature: {temperature}°C</p>;
}
```

Ввод в поле вызывает `onTemperatureChange`, то есть `setTemperature` из родителя. `Parent` перерисовывается, передаёт новое значение обоим детям, и текст в `TemperatureDisplay` обновляется вместе с полем.

### Направление данных

State живёт в `Parent`, поэтому у данных один источник истины. Значение идёт вниз через props, а событие изменения поднимается вверх через callback; это и есть однонаправленный поток данных.

---

## Ключевые тезисы для интервью

- React описывает интерфейс как функцию от состояния: вместо ручных DOM-операций ты пишешь, что видеть при текущих данных, а библиотека сама находит и применяет различия.
- JSX компилируется в вызовы функций создания элементов; в современном React используется автоматический рантайм `react/jsx-runtime`. От HTML JSX отличают `className`, `htmlFor`, camelCase-атрибуты, объектные стили и обязательное закрытие тегов.
- Виртуальный DOM — JS-дерево описаний; reconciliation сравнивает его с предыдущим и передаёт в commit-фазу только изменившиеся узлы для обновления реального DOM.
- Компонент — функция, возвращающая JSX; props приходят от родителя и доступны только для чтения, state хранится внутри компонента и меняется через сеттер `useState`.
- State обновляют иммутабельно: вместо мутации создают новые объекты и массивы. Когда новое значение зависит от предыдущего, сеттеру передают функцию `prev => next`, чтобы React применил обновления по очереди.
- Lifting state up переносит общие данные в ближайшего общего родителя: потомки получают их через props и меняют через callback-пропсы.

---

## Заключение

Освоить React дальше проще, когда компоненты, props, state и списки уже понятны. Собери небольшой проект на Vite и перенеси общее состояние в родителя, чтобы закрепить однонаправленный поток данных.

---

## Полезные ссылки

- [React Documentation](https://react.dev/) — официальная документация React
- [React Tutorial](https://react.dev/learn) — интерактивный туториал
- [Create React App](https://create-react-app.dev/) — инструмент для создания React-приложений (устарел, для новых проектов нужен Vite)
- [Vite](https://vite.dev/) — быстрый сборщик для современных проектов
- [React DevTools](https://react.dev/learn/react-developer-tools) — расширение для браузера для отладки React-приложений
