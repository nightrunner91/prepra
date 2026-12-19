---
title: "useImperativeHandle: императивный API компонента через ref"
section: react
description: "useImperativeHandle задаёт методы компонента, доступные через ref: зависимости, forwardRef, ref как проп в React 19, TypeScript и аналог в Vue."
order: 14
tags: ["useimperativehandle", "forwardref", "ref", "defineexpose", "react-hooks"]
questions:
  - "Для каких задач нужен useImperativeHandle и почему его используют редко"
  - "Как устроена связка useImperativeHandle и forwardRef до React 19"
  - "Что происходит с handle без массива зависимостей и с пустым массивом"
  - "Что меняется в React 19 при передаче ref как пропа"
  - "Как типизировать handle, forwardRef и ref в TypeScript"
  - "Чем defineExpose из Vue отличается от useImperativeHandle"
  - "Когда императивный handle не нужен и чем его заменить"
answers:
  - "Он нужен для редких случаев, когда родителю требуется управлять дочерним компонентом императивно: поставить фокус, прокрутить, вызвать play или pause, запустить анимацию. Декларативных props и состояния для этого недостаточно."
  - "forwardRef передаёт ref из родителя вторым аргументом в функцию компонента, а useImperativeHandle записывает в этот ref объект с выбранными методами. Внутренний DOM-узел остаётся скрытым."
  - "Без третьего аргумента createHandle вызывается на каждом рендере, и в ref попадает новый объект. Пустой массив создаёт handle один раз, поэтому чтение пропсов внутри него зафиксирует начальные значения, если пропсы не перечислены явно."
  - "Функциональный компонент получает ref обычным пропом, поэтому обёртка forwardRef больше не обязательна. Старый синтаксис с forwardRef продолжает работать, но React называет проп ref предпочтительным способом."
  - "Handle описывают интерфейсом и передают его первым дженериком forwardRef<InputHandle, Props>, а ref в родителе типизируют как useRef<InputHandle>(null). В React 19 ref входит в тип пропсов через Ref<InputHandle>."
  - "Оба механизма задают публичный API компонента через ref; в Vue это делает макрос defineExpose в script setup, а в React до 19 нужен forwardRef. В React 19 обёртка больше не нужна."
  - "Он не нужен, когда данные идут вниз через props, а события вверх через callback-пропсы; также не стоит заменять им state management. Если родителю нужен только DOM-узел, пробрось ref напрямую."
---

# useImperativeHandle: императивный API компонента через ref

`useImperativeHandle` задаёт объект, который родитель получает через `ref` дочернего компонента. В нём перечислены только те методы и свойства, которые компонент готов показать наружу; остальная реализация и DOM-узлы остаются скрытыми. Хук нужен в узких случаях, когда декларативной передачи props недостаточно.

Способ проброса `ref` зависит от версии: до React 19 нужен `forwardRef`, в React 19 `ref` приходит обычным пропом. Разбор покрывает массив зависимостей handle, типизацию и отличие от `defineExpose` во Vue.

## Содержание

1. [Когда нужен](#когда-нужен)
2. [Синтаксис](#синтаксис)
3. [Базовый пример](#базовый-пример)
4. [Зависимости](#зависимости)
5. [React 19: ref как проп](#react-19-ref-как-проп)
6. [TypeScript](#typescript)
7. [Аналогия с Vue](#аналогия-с-vue)
8. [Когда НЕ использовать](#когда-не-использовать)
9. [Ограничения и подводные камни](#ограничения-и-подводные-камни)
10. [Ключевые тезисы для интервью](#ключевые-тезисы-для-интервью)
11. [Заключение](#заключение)
12. [Полезные ссылки](#полезные-ссылки)

---

## Когда нужен

React не даёт родителю напрямую управлять внутренним состоянием и DOM-узлами дочернего компонента. Это ограничение намеренное: данные идут вниз через props, а события возвращаются наверх через callback-пропсы. Императивный доступ нужен, когда действие запускает родитель, а результат нельзя выразить пропом состояния.

Типичные сценарии:

- Поставить фокус, прокрутить контейнер, выделить текст.
- Управлять воспроизведением: `play`, `pause`, `seek`.
- Запустить или откатить анимацию (например, через GSAP).
- Подключить императивную библиотеку: карту, видеоплеер, редактор.

Если родителю нужен сам DOM-узел, например для измерения или нативного метода, проще пробросить `ref` на нужный элемент. `useImperativeHandle` пригодится, когда наружу выставляют собственный набор методов вместо всего DOM-узла.

## Синтаксис

```jsx
useImperativeHandle(ref, createHandle, deps);
```

`ref` — объект, полученный компонентом из `forwardRef` или пропа `ref`. `createHandle` — функция без аргументов, которая возвращает объект с публичными методами; React вызывает её при монтировании и при изменении зависимостей. `deps` — необязательный массив зависимостей, элементы которого сравниваются через `Object.is`.

Хук не возвращает значение и ничего не хранит в состоянии: его задача — записать результат `createHandle` в `ref.current`. Родитель видит ровно этот объект; экземпляр компонента и его DOM-узлы ему недоступны.

## Базовый пример

В примере `CustomInput` скрывает `<input>` и открывает только методы `focus` и `getValue`. Импорты `forwardRef` и `useImperativeHandle` опущены.

```jsx
const CustomInput = forwardRef((props, ref) => {
  const inputRef = useRef(null);

  useImperativeHandle(ref, () => ({
    focus: () => inputRef.current?.focus(),
    getValue: () => inputRef.current?.value ?? '',
  }), []);

  return <input ref={inputRef} {...props} />;
});

function Form() {
  const inputRef = useRef(null);
  return (
    <>
      <CustomInput ref={inputRef} />
      <button onClick={() => inputRef.current?.focus()}>Focus</button>
    </>
  );
}
```

В `Form` вызов `inputRef.current?.focus()` уходит внутрь компонента и вызывает `focus` у настоящего `<input>`. Доступа к узлу целиком через handle нет: в `inputRef.current` лежат только `focus` и `getValue`. До монтирования и после размонтирования `inputRef.current` равен `null`, поэтому методы вызывают из обработчиков событий или эффектов, а не во время рендера.

## Зависимости

Третий аргумент управляет временем жизни объекта handle, как зависимости в `useEffect`. Если `createHandle` читает проп или состояние, перечисли их, иначе метод запомнит значение из замыкания, в котором был создан.

```jsx
useImperativeHandle(ref, () => ({
  greet: () => alert(`Hello, ${name}`),
}), [name]);
```

Здесь React пересоздаёт handle только при изменении `name`. Пустой массив `[]` создал бы handle один раз, и `greet` всегда использовал бы начальное имя. Без третьего аргумента handle пересоздавался бы на каждом рендере, и родитель, который следит за идентичностью `ref.current`, видел бы новый объект.

## React 19: ref как проп

В React 19 функциональный компонент принимает `ref` как обычный проп и обходится без `forwardRef`. Это убирает лишнюю обёртку и упрощает типизацию: `ref` виден в списке пропсов и пробрасывается так же, как остальные значения.

```jsx
function CustomInput({ label, ref }) {
  const inputRef = useRef(null);

  useImperativeHandle(ref, () => ({
    focus: () => inputRef.current?.focus(),
  }), []);

  return (
    <label>
      {label}
      <input ref={inputRef} />
    </label>
  );
}
```

`ref` в параметрах — внешний ref от родителя, в него `useImperativeHandle` записывает handle. Внутренний `inputRef` остаётся локальным и нужен только для вызова `focus` у DOM-узла. Старый вариант с `forwardRef` в React 19 продолжает работать, но документация предлагает передавать `ref` пропом и даёт codemod для миграции.

## TypeScript

Handle описывают отдельным интерфейсом, чтобы контракт компонента был явным. Первым дженериком `forwardRef` идёт тип handle, вторым — тип пропсов; тогда `useImperativeHandle` проверяет возвращаемый объект на совпадение с интерфейсом. Импорты `forwardRef`, `useImperativeHandle` и `useRef` опущены.

```tsx
interface InputHandle {
  focus: () => void;
  getValue: () => string;
}

const CustomInput = forwardRef<InputHandle, { placeholder?: string }>(
  ({ placeholder }, ref) => {
    const inputRef = useRef<HTMLInputElement>(null);

    useImperativeHandle(ref, () => ({
      focus: () => inputRef.current?.focus(),
      getValue: () => inputRef.current?.value ?? '',
    }), []);

    return <input ref={inputRef} placeholder={placeholder} />;
  }
);
```

В родителе ref типизируют как `useRef<InputHandle>(null)`, после чего вызов `inputRef.current?.focus()` проверяется компилятором. В React 19 тип пропа `ref` описывают как `ref?: Ref<InputHandle>` и передают в `useImperativeHandle` без `forwardRef`.

## Аналогия с Vue

В Vue 3 компонент на `<script setup>` по умолчанию закрыт: то, что не попало в `defineExpose`, родитель через template ref не увидит. Макрос задаёт тот же публичный контракт, что и `useImperativeHandle` в React.

```vue
<script setup>
import { ref } from 'vue';
const inputRef = ref();

defineExpose({
  focus: () => inputRef.value?.focus(),
  getValue: () => inputRef.value?.value,
});
</script>

<template><input ref="inputRef" /></template>
```

Родитель в Vue обращается к методам через `childRef.value?.focus()`, в React — через `inputRef.current?.focus()`. Разница в обвязке: `defineExpose` не требует `forwardRef`, а в React до 19 без него ref не доходит до функционального компонента.

## Когда НЕ использовать

- Данные вниз передают через props; если компонент показывает значение, handle для этого не нужен.
- События наверх отправляют callback-пропсами; для этого не нужен вызов родительского метода через ref.
- Состояние приложения не держат в дочернем компоненте ради доступа через ref: это размазывает источник правды.
- Если нужен только DOM-узел, пробрасывают `ref` напрямую, не оборачивая элементы в собственный API.

## Ограничения и подводные камни

- `ref.current` заполняется во время коммита, поэтому в первом рендере родителя он равен `null`. Методы вызывают в эффектах и обработчиках событий.
- Handle не реактивен: изменение состояния внутри дочернего компонента не обновляет объект и не вызывает рендер родителя. Данные, от которых зависит UI родителя, передают через props и callback.
- Пустой массив зависимостей замораживает замыкание `createHandle`. Все пропсы и состояние, которые он читает, перечисляют в `deps`.
- До React 19 без `forwardRef` функциональный компонент не получает ref и выдаёт предупреждение.

## Ключевые тезисы для интервью

- `useImperativeHandle(ref, createHandle, deps)` записывает в ref объект с публичными методами и скрывает DOM и внутреннее состояние.
- До React 19 ref пробрасывают через `forwardRef`; в React 19 ref передаётся обычным пропом, и обёртка не нужна.
- `deps` работают как в `useEffect`: `createHandle` пересоздаётся при изменении зависимостей, пустой массив фиксирует начальные замыкания, отсутствие массива пересоздаёт handle на каждом рендере.
- Handle доступен только после коммита: до монтирования `ref.current` равен `null`, а изменения внутри компонента не вызывают рендер родителя.
- В TypeScript тип handle задают первым дженериком `forwardRef<Handle, Props>`, а ref у родителя — как `useRef<Handle>(null)`.
- Vue-аналог `defineExpose` в `<script setup>` задаёт публичный API компонента без обёртки.
- Императивный API применяют для фокуса, прокрутки, плеера и анимаций; данные и события передают через props и callback-пропсы.

## Заключение

`useImperativeHandle` стоит держать маленьким и явным: один-два метода, которые действительно нельзя выразить пропсами. Когда родителю нужен только DOM-узел, пробрасывай `ref` напрямую, а для данных и событий оставляй props и callback-пропсы.

## Полезные ссылки

- [useImperativeHandle](https://react.dev/reference/react/useImperativeHandle)
- [forwardRef](https://react.dev/reference/react/forwardRef)
- [ref as a prop (React 19)](https://react.dev/blog/2024/12/05/react-19#ref-as-a-prop)
- [defineExpose](https://vuejs.org/api/sfc-script-setup#defineexpose)
