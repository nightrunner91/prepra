---
title: "defaultProps и propTypes в React"
section: react
description: "Runtime-валидация пропсов через propTypes и значения по умолчанию через defaultProps: как они работают, что изменилось в React 19 и чем их заменили."
order: 15
tags: ["defaultprops", "proptypes", "prop-types", "typescript", "vue"]
questions:
  - "Как работает propTypes и какие валидаторы доступны"
  - "Что делает .isRequired при валидации пропсов"
  - "Почему propTypes отключены в production-сборке"
  - "Как работает порядок разрешения props: JSX → defaultProps → undefined"
  - "Почему React 19 убрал defaultProps для функциональных компонентов"
  - "Чем TypeScript лучше propTypes для типизации пропсов"
  - "Как во Vue объявляются типы, дефолты и валидация props"
answers:
  - "propTypes — статическое свойство компонента с валидаторами (string, number, func, node, element, oneOf, oneOfType, arrayOf, shape, exact). В React до 19 проверка выполняется в development-режиме и пишет предупреждение в консоль при несовпадении типа."
  - ".isRequired делает пропс обязательным: валидатор выдаёт предупреждение, если значение равно null или undefined, а без него пропс необязателен."
  - "В React до 19 проверки propTypes обёрнуты в условие NODE_ENV !== 'production', чтобы не тратить время в рантайме, и отключаются в production-сборке. В React 19 проверки удалены из пакета React и молча игнорируются даже в development."
  - "Сначала берётся значение из JSX, затем из defaultProps, затем undefined. defaultProps подставляется, когда пропс равен undefined, в том числе при явной передаче."
  - "React 19 убрал defaultProps у функциональных компонентов: стандартные параметры функции function Button({ size = 'md' }) решают ту же задачу без статического свойства. Для классовых компонентов defaultProps оставили, потому что там нет такого синтаксиса."
  - "TypeScript проверяет типы на этапе компиляции, даёт автодополнение в IDE и не требует рантайм-пакета prop-types. Он также поддерживает union types, generics и utility types, которых нет в наборе валидаторов PropTypes."
  - "В Vue 3 defineProps принимает объект с type, required, default и validator, а в TypeScript-режиме — дженерик defineProps<Props>() с withDefaults() для значений по умолчанию. Runtime-валидация встроена во Vue и работает только в development-режиме."
---

# defaultProps и propTypes в React

`propTypes` и `defaultProps` — статические свойства React-компонентов, которые задают проверку пропсов и значения по умолчанию. До распространения TypeScript это был основной способ описать контракт компонента, и они до сих пор встречаются в legacy-коде и классовых компонентах.

Разберём, как работают оба механизма и что изменилось в React 19. Затем сравним их с TypeScript и аналогичными механизмами Vue.

## Содержание

1. [propTypes](#proptypes)
2. [defaultProps](#defaultprops)
3. [Современная альтернатива: TypeScript](#современная-альтернатива-typescript)
4. [Сравнение с Vue](#сравнение-с-vue)
5. [Ключевые тезисы для интервью](#ключевые-тезисы-для-интервью)
6. [Заключение](#заключение)
7. [Полезные ссылки](#полезные-ссылки)

---

## propTypes

`propTypes` — статическое свойство компонента, в котором указывают типы пропсов и валидаторы. React проверяет их в рантайме при рендере компонента и пишет предупреждение в консоль, если значение не совпало с ожидаемым.

В примере ниже кнопка объявляет три пропса: обязательную строку `label`, функцию `onClick` и `size` из фиксированного набора значений.

```jsx
import PropTypes from 'prop-types';

function Button({ label, onClick, size }) {
  return <button onClick={onClick} className={size}>{label}</button>;
}

Button.propTypes = {
  label: PropTypes.string.isRequired,
  onClick: PropTypes.func,
  size: PropTypes.oneOf(['sm', 'md', 'lg']),
};
```

Если передать `size="xl"` или не передать `label`, React в development-режиме выведет предупреждение с именем компонента и пропса. Рендер при этом продолжится: валидатор только сообщает об ошибке и не бросает исключение.

### Встроенные валидаторы

Пакет `prop-types` экспортирует набор готовых валидаторов, которые комбинируются друг с другом.

| Валидатор | Описание |
|-----------|----------|
| `PropTypes.string` | Строка |
| `PropTypes.number` | Число |
| `PropTypes.bool` | Булевое значение |
| `PropTypes.func` | Функция |
| `PropTypes.object` | Объект |
| `PropTypes.array` | Массив |
| `PropTypes.node` | Любой рендеримый узел |
| `PropTypes.element` | React-элемент |
| `PropTypes.instanceOf(Class)` | Экземпляр класса |
| `PropTypes.oneOf(['a', 'b'])` | Одно из значений (enum) |
| `PropTypes.oneOfType([...])` | Значение, подходящее под один из валидаторов |
| `PropTypes.arrayOf(...)` | Массив определённого типа |
| `PropTypes.shape({...})` | Объект с описанными ключами, лишние разрешены |
| `PropTypes.exact({...})` | Объект с описанными ключами без лишних |

### `.isRequired`

Метод `.isRequired` доступен у любого валидатора и заставляет React предупредить, если пропс равен `null` или `undefined`. Без него пропс необязателен, но переданное значение всё равно проверяется по типу.

В React до 19 проверка `propTypes` выполняется после подстановки `defaultProps`, поэтому значение по умолчанию удовлетворяет `.isRequired`.

### Production и React 19

В React до версии 19 вызовы валидаторов обёрнуты в проверку `process.env.NODE_ENV !== 'production'`. В production-сборках эта ветка отключается, поэтому `propTypes` там не выполняются и не замедляют рендер.

В React 19 проверки `propTypes` удалены из пакета React. Свойство можно назначить, но React его молча проигнорирует даже в development; замена — TypeScript или другая проверка типов на этапе сборки.

---

## defaultProps

`defaultProps` — статическое свойство компонента с объектом значений по умолчанию. React подставляет оттуда значение, если соответствующий пропс равен `undefined`.

Так выглядел типичный функциональный компонент до React 19:

```jsx
function Button({ label, size, disabled }) {
  return <button disabled={disabled} className={size}>{label}</button>;
}

Button.defaultProps = {
  label: 'Click me',
  size: 'md',
  disabled: false,
};
```

При рендере `<Button />` пропсы получат значения из `defaultProps`. Явно переданный пропс, например `<Button size="lg" />`, перекроет значение по умолчанию.

### Порядок разрешения props

Для каждого пропса React действует в таком порядке:

1. Значение из JSX (`<Button label="Submit" />`).
2. Значение из `defaultProps`.
3. `undefined`, если значение не задано ни там, ни там.

На втором шаге проверяется именно `undefined`: явная передача `<Button size={undefined} />` тоже получит дефолт, а `null` останется `null`. То же правило работает для стандартных параметров функции в современном синтаксисе.

### Деструктуризация с дефолтами

В функциональных компонентах то же поведение выражается стандартными параметрами функции. `Greeting` ниже получит `Hello` и `World`, если родитель не передал `greeting` и `name`:

```jsx
function Greeting({ name = 'World', greeting = 'Hello' }) {
  return <h1>{greeting}, {name}!</h1>;
}
```

Такой синтаксис не создаёт статическое свойство и работает в React 19, где `defaultProps` у функциональных компонентов уже удалён.

### Классовые компоненты

В классовых компонентах `defaultProps` объявляют статическим полем. React подставляет значения до вызова `render`, поэтому в `this.props` они уже есть:

```jsx
class Button extends React.Component {
  static defaultProps = {
    size: 'md',
    disabled: false,
  };

  render() {
    const { size, disabled, label } = this.props;
    return <button disabled={disabled} className={size}>{label}</button>;
  }
}
```

Для классов `defaultProps` поддерживается и в React 19, потому что стандартных параметров функции у них нет.

### React 19

В React 19 `defaultProps` у функциональных компонентов удалён: React больше не применяет это свойство. Значения по умолчанию задают прямо в параметрах функции, как в `Greeting` выше, а `defaultProps` остался только у классов.

---

## Современная альтернатива: TypeScript

TypeScript описывает пропсы интерфейсом и проверяет типы на этапе компиляции. Для кнопки из примеров выше контракт выглядит так:

```tsx
interface ButtonProps {
  label: string;
  onClick?: () => void;
  size?: 'sm' | 'md' | 'lg';
}

function Button({ label, onClick, size = 'md' }: ButtonProps) {
  return <button onClick={onClick} className={size}>{label}</button>;
}
```

Знак `?` делает пропс необязательным, а union `'sm' | 'md' | 'lg'` ограничивает допустимые значения. Передать `size="xl"` или забыть `label` не получится скомпилировать, а значение по умолчанию задаётся в параметре функции.

TypeScript проверяет типы только при сборке: после компиляции типы стираются, и защиты от неверных пропсов из JS-кода или внешних данных не остаётся. Взамен в IDE появляется автодополнение пропсов, не нужен пакет `prop-types`, а система типов позволяет описывать union types, generics и utility types.

---

## Сравнение с Vue

Во Vue 3 пропсы объявляют внутри `<script setup>` через компиляторный макрос `defineProps`. Runtime-форма принимает объект с описанием типов, обязательности, значений по умолчанию и собственной проверки:

```vue
<script setup>
defineProps({
  label: {
    type: String,
    required: true,
  },
  size: {
    type: String,
    default: 'md',
    validator: (value) => ['sm', 'md', 'lg'].includes(value),
  },
  disabled: {
    type: Boolean,
    default: false,
  },
});
</script>
```

`required: true` даёт предупреждение, если пропс не передан, а `validator` возвращает `false` для недопустимого значения. Проверки выполняются только в development-режиме; в production Vue их отключает.

### TypeScript в Vue

Для типизированного варианта пропсы описывают через дженерик `defineProps<Props>()`. Дефолты в таком объявлении задаёт макрос `withDefaults`:

```vue
<script setup lang="ts">
interface Props {
  label: string;
  size?: 'sm' | 'md' | 'lg';
  disabled?: boolean;
}

withDefaults(defineProps<Props>(), {
  size: 'md',
  disabled: false,
});
</script>
```

Vue использует типы только на этапе компиляции, а `withDefaults` переносит значения по умолчанию в runtime-описание props.

### Таблица соответствий

| Концепция | React | Vue 3 |
|-----------|-------|-------|
| Объявление типов props | `Component.propTypes = {...}` | `defineProps({...})` или `defineProps<T>()` |
| Значения по умолчанию | `Component.defaultProps = {...}` или деструктуризация | `withDefaults()` или `default` в `defineProps` |
| Обязательные props | `PropTypes.string.isRequired` | `required: true` в `defineProps` |
| Валидация значений | `PropTypes.oneOf([...])` | `validator: (val) => ...` |
| Runtime-валидация | `prop-types` (отдельный пакет, dev-only до React 19) | Встроена во Vue (dev-only) |
| Compile-time проверка | TypeScript | TypeScript (`lang="ts"`) |
| Вложенная валидация | `PropTypes.shape({...})` | Нет встроенного валидатора, проверка вручную в `validator` |
| Массив определённого типа | `PropTypes.arrayOf(...)` | `type: Array` в runtime-опциях или `string[]` в TypeScript |

Контракт пропсов в Vue описан в одном месте внутри компонента: `type`, `required`, `default` и `validator` живут в одном объекте. В React до 19 типы и дефолты разделены между `propTypes` и `defaultProps`, а с TypeScript объявление типов находится в интерфейсе, дефолты — в параметрах функции. Ещё одно отличие — встроенная runtime-валидация Vue: в React для неё нужен отдельный пакет `prop-types`, и в React 19 этих проверок уже нет.

---

## Ключевые тезисы для интервью

- `propTypes` — runtime-валидация пропсов, которая в React до 19 работает только в development, а в React 19 полностью удалена из пакета.
- Валидатор с `.isRequired` предупреждает о `null` и `undefined`; проверка идёт после подстановки `defaultProps`.
- Порядок разрешения props: значение из JSX → `defaultProps` → `undefined`; дефолты срабатывают только на `undefined`.
- React 19 убрал `defaultProps` у функциональных компонентов; стандартные параметры функции заменили его, а для классов `defaultProps` остался.
- TypeScript проверяет типы на этапе компиляции, не оставляет runtime-проверок и не требует пакета `prop-types`.
- Во Vue объявление типов, `required`, `default` и `validator` находятся в `defineProps` и встроены во фреймворк; `withDefaults` задаёт дефолты для типизированного варианта.

## Заключение

В новом коде контракт компонента описывают типами TypeScript, а значения по умолчанию задают в параметрах функции. `propTypes` и `defaultProps` остаются нужны для чтения и поддержки legacy-компонентов, особенно классовых.

## Полезные ссылки

- [TypeScript with React](https://react.dev/learn/typescript)
- [React 19 upgrade guide](https://react.dev/blog/2024/04/25/react-19-upgrade-guide)
- [prop-types (npm)](https://www.npmjs.com/package/prop-types)
- [Vue defineProps and defineEmits](https://vuejs.org/api/sfc-script-setup.html#defineprops-defineemits)
- [Vue withDefaults](https://vuejs.org/api/sfc-script-setup.html#default-props-values-when-using-type-declaration)
