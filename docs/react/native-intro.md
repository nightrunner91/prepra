---
title: "React Native для React-разработчиков"
section: react
description: "React Native для React-разработчика: нативные компоненты, JSI и Fabric, StyleSheet, Expo Router, нативные модули, Expo и EAS."
order: 17
tags: ["react-native", "expo", "fabric", "turbomodules", "expo-router"]
questions:
  - "Как React Native рендерит UI и почему это не WebView"
  - "Чем старая архитектура с Bridge отличается от JSI, Fabric и TurboModules"
  - "Какие концепции React работают без изменений, а какие примитивы и события меняются"
  - "Чем StyleSheet и Flexbox в React Native отличаются от CSS"
  - "Как устроена файловая маршрутизация Expo Router и чем она отличается от React Navigation"
  - "Когда выбирать Expo, а когда Bare CLI, и что дают EAS Build и EAS Update"
  - "В каких сценариях React Native не подходит"
answers:
  - "React Native рендерит интерфейс в настоящие нативные виджеты платформы: `UIView` и `UILabel` на iOS, `ViewGroup` и `TextView` на Android. WebView и HTML/CSS в этом не участвуют, поэтому жесты и отрисовка остаются нативными, а JavaScript-поток выполняет React-логику."
  - "Старый Bridge передавал обновления UI и вызовы нативных модулей асинхронной очередью сериализованных сообщений. JSI даёт JavaScript прямые синхронные ссылки на C++-объекты, Fabric убирает сериализацию из рендеринга и открывает синхронный layout, а TurboModules лениво загружают нативные модули."
  - "Без изменений работают компоненты, JSX, хуки, Context, Zustand и TanStack Query. Меняются UI-примитивы (`div` → `View`, `span` → `Text`), события (`onClick` → `onPress`), стили, навигация и доступ к платформе: DOM-API и `localStorage` заменяются нативными аналогами."
  - "`StyleSheet.create` возвращает JS-объект со стилями в camelCase; числа задаются в dp/pt, каскада и селекторов нет. Flexbox устроен как в CSS, но `flexDirection` по умолчанию `column`, `flexShrink` равен 0, `display: grid` и `float` отсутствуют, а CSS-шорткат вроде `margin: 10px 20px` не поддерживается."
  - "Expo Router — файловый роутер поверх React Navigation: файлы в `app/` задают URL, а `_layout.tsx` описывает вложенные стеки и табы. React Navigation настраивается вручную через `NavigationContainer`, `Stack.Navigator` и `Stack.Screen` с именами и компонентами."
  - "Expo — рекомендуемая стартовая точка: Expo Go и development build для запуска, config plugins для нативных модулей, EAS Build собирает подписанные бинарники в облаке, а EAS Update доставляет JS и ассеты по воздуху. Bare CLI выбирают, когда нужен ручной контроль над `ios/` и `android/` и прямая работа с нативными проектами."
  - "React Native уступает в тяжёлых 3D-играх, AR/VR и задачах, где почти вся логика завязана на камеру, Bluetooth или IoT: там проще работать с нативными SDK или Unity. Если приложение нужно только для одной платформы, нативная разработка даёт более короткий путь к её API."
---

# React Native для React-разработчиков

React Native позволяет писать приложение для iOS и Android на React и TypeScript, но отрисовывает интерфейс силами платформы: в дереве оказываются настоящие `UIView` и `android.view.View`, а HTML из WebView не используется. Для React-разработчика модель компонентов и хуков остаётся прежней; меняется слой под ней — примитивы, стили, навигация и доступ к возможностям устройства.

Разбор идёт от рантайма: старый Bridge, JSI, Fabric и TurboModules; затем компоненты, `StyleSheet`, навигация Expo Router и работа с данными. В финале — выбор между Expo и Bare CLI, EAS Build с EAS Update, отладка и случаи, когда React Native уступает нативной разработке.

## Содержание

1. [Что такое React Native](#что-такое-react-native)
2. [Как работает React Native](#как-работает-react-native)
3. [React Native vs React](#react-native-vs-react)
4. [Новая архитектура (Fabric + TurboModules)](#новая-архитектура-fabric--turbomodules)
5. [Основные компоненты](#основные-компоненты)
6. [Стилизация](#стилизация)
7. [Навигация](#навигация)
8. [Состояние и данные](#состояние-и-данные)
9. [Нативные модули](#нативные-модули)
10. [Expo vs Bare CLI](#expo-vs-bare-cli)
11. [Отладка](#отладка)
12. [Сборка и публикация](#сборка-и-публикация)
13. [Когда не выбирать React Native](#когда-не-выбирать-react-native)
14. [Ключевые тезисы для интервью](#ключевые-тезисы-для-интервью)
15. [Заключение](#заключение)
16. [Полезные ссылки](#полезные-ссылки)

---

## Что такое React Native

React Native — фреймворк для мобильных приложений на JavaScript или TypeScript с React-моделью компонентов. Вместо браузерного DOM он создаёт нативные виджеты платформы: `UIView` и `UILabel` на iOS, `android.view.View` и `TextView` на Android. React-код описывает, что показать, а рендерер React Native применяет это к виджетам через платформенные API.

Общий код покрывает бизнес-логику и большую часть интерфейса, но различия платформ остаются: разрешения, жесты, навигационные паттерны и часть компонентов устроены по-разному. Условные файлы `.ios.tsx` и `.android.tsx`, `Platform.select` и нативные модули помогают развести такие места, когда одного JavaScript недостаточно.

## Как работает React Native

JavaScript выполняет React-компоненты и бизнес-логику в отдельном JS-потоке, а отрисовку и обработку жестов ведёт UI-поток. Связь между ними определяет задержку обновлений; в старой архитектуре её обеспечивал асинхронный Bridge, в новой — JSI.

### Старый Bridge

В архитектуре Paper рендерер в JS-потоке вычислял изменения дерева и отправлял нативной стороне пакеты команд через Bridge. Эти пакеты сериализовались и проходили через асинхронную очередь, поэтому JS не мог дождаться ответа нативного модуля или синхронно измерить размер компонента.

Для обычных экранов задержка незаметна, но частые обновления layout и анимации в кадре упираются в пропускную способность очереди. Синхронные вызовы нативного кода и чтение layout без раунда через Bridge были недоступны, что ограничивало сложные жесты и конкурентный рендеринг.

### JSI

JSI (JavaScript Interface) — слой на C++, который позволяет JS-движку держать ссылку на C++-объект и вызывать его методы напрямую. Сериализация и очередь Bridge не нужны: вызов синхронный, а буферы вроде `ArrayBuffer` и ссылки на нативные объекты можно разделять без копирования.

JSI — только прослойка между JS и C++. Поверх неё работают рендерер Fabric и нативные модули TurboModules.

## React Native vs React

React-часть переносится почти целиком: компоненты, JSX, хуки, Context, TypeScript, Zustand и TanStack Query не зависят от того, где рендерится дерево. Меняется слой под ними: вместо `react-dom` работает собственный рендерер React Native, вместо DOM-элементов используются нативные компоненты, а браузерных API вроде `window`, `document` и `localStorage` нет.

| Аспект | React (Web) | React Native |
|---|---|---|
| Рендеринг | DOM и `react-dom` | нативные UI-компоненты через Fabric |
| Примитивы | `div`, `span`, `button` | `View`, `Text`, `Pressable` |
| Стили | CSS и каскад | JS-объекты `StyleSheet`, без каскада |
| События | `onClick`, `onChange` | `onPress`, `onChangeText` |
| Списки | `map` и DOM-скролл | `FlatList` с виртуализацией |
| Навигация | React Router и другие | Expo Router или React Navigation |
| Деплой | хостинг и CDN | App Store и Google Play, сборка EAS |
| Отладка | браузерные DevTools | React Native DevTools и Metro |

Тот же счётчик выглядит в React Native так:

```jsx
import { useState } from "react";
import { View, Text, Pressable, StyleSheet } from "react-native";

export function Counter() {
  const [count, setCount] = useState(0);

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Count: {count}</Text>
      <Pressable onPress={() => setCount((c) => c + 1)}>
        <Text>Increment</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: "center", alignItems: "center" },
  title: { fontSize: 24, fontWeight: "bold" },
});
```

Логика `useState` и обработчика не изменилась. `View` заменяет `div`, `Text` обязателен для любой строки, а `Pressable` принимает `onPress`; стили передаются пропом `style` вместо `className`.

## Новая архитектура (Fabric + TurboModules)

Новая архитектура включена по умолчанию с React Native 0.76 и заменяет и рендерер, и способ вызова нативного кода. Старый Bridge остаётся только для миграции несовместимых библиотек.

### Fabric

Fabric — общий для iOS и Android рендерер на C++. Он строит теневые узлы (shadow tree), считает layout через Yoga и монтирует нативные view, а React-код общается с ним через JSI. Синхронный доступ к layout позволяет измерять компоненты без асинхронного `onLayout`, а конкурентные возможности React (приоритеты обновлений, `startTransition`, Suspense) работают в React Native так же, как в вебе.

### TurboModules

TurboModules заменяют старые нативные модули: загружаются лениво при первом обращении и вызываются через JSI, без сериализации на каждом вызове. Типы методов описываются в TypeScript или Flow-спеке, а CodeGen на этапе сборки генерирует C++-привязки и платформенные интерфейсы для Objective-C++ и Java.

Спека для модуля геолокации выглядит так:

```ts
// specs/NativeGeolocation.ts
import type { TurboModule } from "react-native";
import { TurboModuleRegistry } from "react-native";

export interface Spec extends TurboModule {
  getCurrentPosition(): Promise<{ latitude: number; longitude: number }>;
}

export default TurboModuleRegistry.getEnforcing<Spec>("Geolocation");
```

`getEnforcing` находит нативную реализацию `Geolocation` при загрузке модуля и выбрасывает ошибку, если её нет в сборке. Реализацию пишут на Swift или Kotlin, а CodeGen создаёт связку между ней и JS-спекой, так что несовпадение сигнатур ловится на этапе сборки.

### Hermes

JavaScript выполняется на Hermes — движке, который компилирует байт-код на этапе сборки и рассчитан на быстрый старт и низкое потребление памяти на мобильных устройствах. Hermes используется по умолчанию на iOS и Android.

## Основные компоненты

Набор примитивов меньше, чем в DOM: интерфейс собирают из `View`, `Text`, `TextInput`, `Image`, `Pressable` и списков. Каждый примитив отображается в нативный виджет платформы, поэтому HTML-атрибутов и CSS-классов у них нет.

### Базовые примитивы

`View` — прямоугольный контейнер для flexbox-вёрстки, аналог `div`; он не скроллится и не принимает текст непосредственно внутри себя. Любую строку оборачивают в `Text`: только этот компонент умеет показывать текст, наследовать шрифтовые стили внутри вложенных `Text` и ограничивать строки через `numberOfLines`. `Pressable` обрабатывает нажатия и передаёт в `style` или `children` состояние `pressed`; `Button` рисует системную кнопку, но почти не настраивается по стилям, а `TouchableOpacity` остаётся альтернативой для простого затемнения при нажатии.

`TextInput` — контролируемое поле ввода: значение приходит через `value`, а текст в обработчик передаёт `onChangeText` (в `onChange` лежит событие с `nativeEvent.text`). Для клавиатуры и режима ввода есть `keyboardType`, `secureTextEntry`, `multiline`, но HTML-формы и нативной валидации нет: отправку и проверку делаешь в JavaScript.

### Списки и прокрутка

`ScrollView` рендерит все дочерние элементы сразу и подходит для коротких форм и экранов. `FlatList` виртуализирует строки: держит в памяти окно рядом с видимой областью и переиспользует элементы при прокрутке. Вкладывать `FlatList` в `ScrollView` с той же ориентацией нельзя, иначе виртуализация перестаёт работать и все строки рендерятся сразу.

Список с обновлением жестом и подгрузкой при прокрутке:

```jsx
function UserList({ users, isRefreshing, onRefresh, onLoadMore }) {
  return (
    <FlatList
      data={users}
      keyExtractor={(item) => item.id}
      renderItem={({ item }) => (
        <View style={styles.row}>
          <Text>{item.name}</Text>
          <Text>{item.email}</Text>
        </View>
      )}
      refreshing={isRefreshing}
      onRefresh={onRefresh}
      onEndReached={onLoadMore}
      onEndReachedThreshold={0.5}
    />
  );
}
```

`keyExtractor` возвращает стабильный идентификатор, чтобы строки переиспользовались без потери состояния. `onRefresh` включает pull-to-refresh и показывает индикатор, пока `refreshing` равен `true`, а `onEndReached` срабатывает, когда до конца списка остаётся меньше половины экрана; `SectionList` добавляет секции, а FlashList от Shopify ускоряет очень длинные списки за счёт переиспользования ячеек.

### Изображения и безопасные зоны

`Image` принимает локальный файл через `require("./assets/logo.png")` — его размеры известны Metro-бандлеру — или удалённый `source={{ uri }}`, для которого нужно явно задать `width` и `height`. Проп `resizeMode` управляет вписыванием (`cover`, `contain`), а кэширование и приоритеты загрузки удобнее настраивать через `expo-image`.

Встроенный `SafeAreaView` из `react-native` устарел; используй `SafeAreaProvider` и `SafeAreaView` или `useSafeAreaInsets` из `react-native-safe-area-context`, чтобы контент не заезжал под вырез, статус-бар и домашний индикатор. `StatusBar` управляет цветом системной строки состояния, а `KeyboardAvoidingView` помогает не перекрывать поля ввода клавиатурой.

## Стилизация

Стили в React Native — JavaScript-объекты с camelCase-ключами; `StyleSheet.create` группирует их и возвращает обычный объект, без CSS-парсера. Числа задаются в независимых от плотности единицах (points на iOS и dp на Android), а строки с процентами принимают свойства размеров и отступов. CSS-каскада, селекторов и наследования от `View` к дочерним элементам нет: стиль `Text` на родителе не покрасит `Text` внутри `View`, а проп `style` принимает объект или массив объектов, где последний элемент перекрывает предыдущие.

Платформенные различия удобно собрать через `Platform.select`: тень на iOS задаётся несколькими пропсами, на Android — высотой `elevation`.

```jsx
const styles = StyleSheet.create({
  card: {
    padding: 16,
    borderRadius: 8,
    backgroundColor: "#fff",
    ...Platform.select({
      ios: {
        shadowColor: "#000",
        shadowOpacity: 0.1,
        shadowOffset: { width: 0, height: 2 },
        shadowRadius: 4,
      },
      android: { elevation: 3 },
    }),
  },
});
```

Один и тот же `styles.card` на iOS содержит параметры тени, а на Android — только `elevation`. Остальные свойства общие, поэтому компонент использует один стиль без платформенных веток в разметке.

### Flexbox и отличия от CSS

Flexbox в React Native считается движком Yoga и во многом повторяет CSS, но значения по умолчанию и набор свойств другие.

- `flexDirection` по умолчанию равен `column`, а `alignItems` — `stretch`; горизонтальную строку задают явно.
- `flex` принимает число и разворачивается в `flexGrow`, `flexShrink: 1` и `flexBasis: 0`; строковая запись вроде `flex: "1 1 auto"` не работает. `flexShrink` по умолчанию равен 0, поэтому без `flex` или явного `flexShrink` дочерние элементы не сжимаются и вылезают за контейнер.
- `display` поддерживает только `flex`, `none` и `contents`: `display: grid`, `float` и строчных раскладок нет.
- `position` по умолчанию `relative` со смещениями от обычного места; также доступны `absolute` (относительно родителя) и `static`.
- CSS-шорткат `margin: "10px 20px"` не работает: `margin` и `padding` принимают одно значение, а парные отступы задают через `marginHorizontal` и `marginVertical`. Для рамок и шрифтов тоже нужны отдельные пропсы вроде `borderWidth`, `borderColor`, `fontSize` и `fontWeight`.
- Каскада, селекторов и псевдоклассов нет: состояние нажатия приходит из `Pressable` в `style={({ pressed }) => ...}` вместо псевдокласса `:active`.

### Адаптивность и альтернативы

`useWindowDimensions` пересчитывает компонент при повороте и изменении размера окна, тогда как `Dimensions.get("window")` возвращает снимок на момент вызова. Тёмную тему и платформу определяют через `useColorScheme` и `Platform.OS`.

Помимо `StyleSheet`, применяют `styled-components/native` с шаблонными строками и NativeWind, который переносит Tailwind-классы в `className` компонентов. Оба варианта всё равно собирают объекты стилей React Native, поэтому ограничения Flexbox действуют и там.

## Навигация

Мобильная навигация состоит из стека экранов, вкладок, модальных окон и системного жеста «назад». В React Native есть библиотека React Navigation с готовыми навигаторами (native stack, bottom tabs, drawer) и файловый роутер Expo Router, который работает поверх неё и автоматически связывает экраны с URL и глубокими ссылками.

### Expo Router

Expo Router строит маршруты из файлов в каталоге `app/`: `index.tsx` соответствует `/`, папка `(tabs)` задаёт группу маршрутов без сегмента в URL, а `[id].tsx` — динамический параметр. Файл `_layout.tsx` описывает layout и навигатор для всех вложенных файлов.

```tsx
// app/(tabs)/_layout.tsx
import { Tabs } from "expo-router";

export default function TabLayout() {
  return (
    <Tabs>
      <Tabs.Screen name="index" options={{ title: "Home" }} />
      <Tabs.Screen name="profile" options={{ title: "Profile" }} />
    </Tabs>
  );
}
```

Этот layout оборачивает `index.tsx` и `profile.tsx` из той же папки и показывает нижние вкладки. Переходы выполняются через `<Link href="/profile">` или `router.push("/profile")`, параметры читаются хуком `useLocalSearchParams`, а группа `(tabs)` не попадает в URL и позволяет раскладывать файлы по смыслу.

### React Navigation

React Navigation настраивается вручную: корневой `NavigationContainer` содержит `Stack.Navigator`, внутри которого объявляют `Stack.Screen` с именем и компонентом. Экран получает проп `navigation` и переходит вызовом `navigation.navigate("Details", { id })`; параметры типизируются через список маршрутов.

```jsx
<NavigationContainer>
  <Stack.Navigator>
    <Stack.Screen name="Home" component={HomeScreen} />
    <Stack.Screen name="Details" component={DetailsScreen} />
  </Stack.Navigator>
</NavigationContainer>
```

Здесь `Stack` создан через `createNativeStackNavigator()` выше по файлу. Нативные переходы и жесты работают через native stack, а вложенные навигаторы комбинируют вкладки и стеки, как в Expo Router; разница в том, что структура задаётся кодом, без файловой конвенции.

Expo Router удобнее в Expo-проекте: он сам генерирует глубокие ссылки, поддерживает веб и типизированные маршруты. React Navigation напрямую выбирают, когда нужен ручной контроль над навигаторами или проект не использует Expo Router; смешивать оба роутера в одном приложении стоит только на этапе постепенной миграции.

## Состояние и данные

Хуки состояния и работы с сервером переносятся без изменений, а хранилище и жизненный цикл приложения отличаются: в мобильном приложении нет `localStorage`, а сеть и фон работают иначе, чем во вкладке браузера.

Для локального состояния хватает `useState`, `useReducer` и `useRef`; Zustand, Jotai и Redux ведут себя как в вебе. Zustand не требует настройки, пока стор живёт в памяти, а для сохранения на диск нужен асинхронный адаптер. Стор с `persist` поверх `AsyncStorage` выглядит так:

```tsx
import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

export const useAuthStore = create(
  persist(
    (set) => ({
      user: null,
      login: (user) => set({ user }),
      logout: () => set({ user: null }),
    }),
    { name: "auth", storage: createJSONStorage(() => AsyncStorage) },
  ),
);
```

Хранилище создаётся как в вебе, но `persist` получает адаптер над `AsyncStorage`: middleware сам сериализует состояние в JSON и восстанавливает его при старте. Восстановление асинхронное, поэтому экран, которому нужен пользователь из стора, показывают только после гидратации — `useAuthStore.persist.hasHydrated()`.

`AsyncStorage` — асинхронный key-value стор, который хранит только строки: объекты прогоняй через `JSON.stringify` и `JSON.parse`, а методы возвращают Promise. Запросов, транзакций и индексов у него нет, поэтому большие списки и офлайн-кэш лучше держать в `expo-sqlite` или MMKV, а токены — в `expo-secure-store` поверх Keychain и Keystore.

TanStack Query работает с теми же `useQuery`, `useMutation`, кэшем и инвалидацией, что и на вебе; в React Native добавляют две интеграции. `onlineManager` подключают к `@react-native-community/netinfo`, чтобы запросы не уходили без сети, а `focusManager` — к `AppState`, чтобы возврат приложения в foreground считался фокусом и обновлял устаревшие данные.

## Нативные модули

Камера, геолокация, push-уведомления и Bluetooth доступны через нативные модули: код на Swift, Kotlin или C++ открывает API устройства в JavaScript. В Expo-проекте берут пакеты `expo-*` на Expo Modules API и библиотеки сообщества; и в том и в другом случае нужны разрешения и записи в `Info.plist` или `AndroidManifest.xml`, которые config plugin добавляет при prebuild.

Модуль `expo-image-picker` запрашивает доступ к камере и возвращает URI снимка:

```jsx
import * as ImagePicker from "expo-image-picker";

async function takePhoto() {
  const permission = await ImagePicker.requestCameraPermissionsAsync();
  if (!permission.granted) return null;

  const result = await ImagePicker.launchCameraAsync({
    mediaTypes: ["images"],
    quality: 0.8,
  });

  return result.canceled ? null : result.assets[0].uri;
}
```

Сначала запрашивается разрешение на камеру, без него `launchCameraAsync` не откроется. При отмене возвращается `canceled: true`, иначе URI лежит в `result.assets[0].uri`; его можно показать через `Image` или отправить на сервер.

Push-уведомления через `expo-notifications` требуют разрешения и токена устройства, который отправляется на бэкенд; на Android дополнительно создают канал уведомлений, а на iOS загружают ключ APNs в EAS. `expo-location` сначала запрашивает доступ к геолокации в foreground, а для фоновой геолокации нужны отдельные разрешения и пояснение в манифесте.

## Expo vs Bare CLI

Expo поверх React Native даёт SDK, CLI и набор конвенций: проект создаётся через `create-expo-app`, а каталоги `ios/` и `android/` не хранятся в репозитории, пока не понадобятся. Их генерирует `npx expo prebuild` по `app.json` и config plugins, поэтому разрешения, шрифты и нативные зависимости описываются декларативно; сгенерированные проекты можно закоммитить и дальше править вручную.

| | Expo | Bare CLI |
|---|---|---|
| Старт | `npx create-expo-app@latest` | `npx @react-native-community/cli@latest init` |
| Нативные проекты | генерируются `expo prebuild` из конфига и config plugins | `ios/` и `android/` лежат в репозитории |
| Запуск | Expo Go для JS и встроенных модулей, development build для своих модулей | локальные Xcode и Android Studio для сборки |
| Нативные модули | Expo SDK, готовые библиотеки, config plugins, Expo Modules API | любые модули с ручной настройкой CocoaPods и Gradle |
| Сборка и обновления | EAS Build в облаке, EAS Update по воздуху | локальная сборка или своя CI, OTA настраивается отдельно |

Expo Go запускает JS-код с фиксированным набором встроенных модулей и подходит для прототипа. Сторонняя библиотека с нативным кодом или свой модуль требуют development build: его собирают локально через `npx expo run:ios` или `npx expo run:android`, либо в облаке через EAS Build, а `expo start` подключает клиент к Metro.

Bare CLI создаёт обычный проект с `ios/` и `android/` в репозитории и не накладывает конвенций Expo. Его выбирают, когда нативные проекты правят вручную, нужен нестандартный код вне config plugins или команда уже живёт на собственном нативном пайплайне; локальная сборка iOS требует macOS и Xcode, Android — Android Studio.

## Отладка

Основной инструмент — React Native DevTools: он открывается клавишей `j` в терминале `expo start` или React Native CLI и работает с Hermes. Внутри есть Console, Sources с брейкпоинтами, Network, Memory, а также React Components и Profiler для просмотра пропсов и профилирования рендеров.

`console.log` дублируется в терминал Metro и в Console, а предупреждения и ошибки в dev-режиме показывает LogBox поверх приложения. Fast Refresh применяет правки JavaScript без перезапуска и сохраняет состояние компонентов; изменения нативного кода, зависимостей и config plugins требуют пересборки.

Для отладки нативного кода и падений смотрят Xcode Console и Android Logcat (`adb logcat`), а для инспекции нативных view — Layout Inspector в Android Studio и View Debugger в Xcode. Flipper исключили из стандартного шаблона React Native; его задачи закрывают React Native DevTools и платформенные инструменты.

## Сборка и публикация

Для App Store и Google Play нужен подписанный нативный бинарник. В Expo-проекте его собирает EAS Build в облаке: iOS-сборка не требует локального Mac, сертификаты и provisioning profiles хранятся в Expo или загружаются из App Store Connect. Профили в `eas.json` обычно делят сборки на `development` с dev client, `preview` для внутренних тестеров и `production` для стора; номер сборки можно поднимать автоматически через `autoIncrement`.

После `eas init` и настройки профилей цикл выглядит так:

```bash
eas build --platform ios --profile production
eas submit --platform ios --latest
```

`eas build` собирает артефакт в облаке и возвращает ссылку на него; для Android тот же профиль `production` собирает пакет для Google Play. `eas submit` отправляет последнюю сборку в App Store Connect или Google Play с учётом настроек submit-профиля.

EAS Update публикует JavaScript-бандл и ассеты в ветку обновлений:

```bash
eas update --branch production --message "Fix login"
```

Установленное приложение с соответствующим каналом забирает обновление при следующей проверке, не проходя ревью стора. Это работает, пока нативный код не изменился и `runtimeVersion` совпадает; добавление нативного модуля или разрешения требует новой сборки через EAS Build. Правила App Store и Google Play разрешают такие обновления для исправлений и контента, но запрещают подменять основную функциональность приложения.

В bare-проекте бинарники собирают локально через Xcode и Gradle или в собственной CI.

## Когда не выбирать React Native

React Native закрывает большинство бизнес-приложений, но есть сценарии, где нативный стек или игровой движок обходятся дешевле.

- Для тяжёлых 3D-игр и графики нужен Unity или Unreal: готовый рендер-пайплайн важнее единого кода с бизнес-логикой.
- Для AR и VR нативные ARKit, ARCore и visionOS SDK дают прямой доступ к трекингу и камере без обёрток на JavaScript.
- Глубокая работа с Bluetooth, IoT, камерой и фоновыми сервисами возможна через нативные модули, но тогда значительная часть приложения пишется и отлаживается на Swift или Kotlin.
- Если приложение нужно только для iOS или только для Android, нативный стек быстрее ведёт к платформенным API и не тянет JS-рантайм.
- При жёстких лимитах по памяти и времени старта нативная оболочка остаётся легче, хотя Fabric и Hermes сократили разрыв.

## Ключевые тезисы для интервью

- React Native отрисовывает интерфейс нативными виджетами (`UIView`, `android.view.View`) через собственный рендерер; ReactDOM и WebView в этой схеме не участвуют.
- Старая архитектура передавала команды через асинхронный Bridge с сериализацией, новая заменила его прямым JSI и построенными на нём Fabric и TurboModules с CodeGen.
- React-логика (JSX, хуки, Context, Zustand, TanStack Query, TypeScript) переносится без изменений; заменяются UI-примитивы, события, стили, навигация и браузерные API.
- `StyleSheet` — JS-объекты в dp/pt без каскада: `flexDirection` по умолчанию `column`, `flexShrink` равен 0, `display: grid` и `float` отсутствуют, CSS-шорткат из двух значений для `margin` не работает.
- `FlatList` виртуализирует строки и подходит для длинных списков, а `ScrollView` рендерит всё содержимое сразу.
- Expo Router строит маршруты из файлов `app/` поверх React Navigation; Expo остаётся рекомендуемой стартовой точкой с development builds и config plugins, а Bare CLI выбирают ради ручного контроля над нативными проектами.
- EAS Build даёт облачные нативные сборки и подпись, EAS Update — OTA-обновления JS и ассетов при неизменном нативном коде; игры, AR/VR и сложная работа с железом остаются территорией нативных SDK и движков.

## Заключение

В React Native меняется слой под React: нативные примитивы вместо DOM, `StyleSheet` вместо CSS, файловая или ручная навигация и платформенные модули с разрешениями. Новая архитектура снимает ограничения Bridge: JSI даёт синхронные вызовы, Fabric — общий C++-рендерер, TurboModules — ленивые модули с кодогенерацией. Новый проект рационально начинать с Expo и EAS, а к нативным SDK или движку переходить, когда задача упирается в графику, AR/VR или железо.

## Полезные ссылки

- [React Native — Official Docs](https://reactnative.dev/docs/getting-started)
- [New Architecture Overview](https://reactnative.dev/architecture/landing-page)
- [Fabric Renderer](https://reactnative.dev/architecture/fabric-renderer)
- [Using Codegen](https://reactnative.dev/docs/the-new-architecture/using-codegen)
- [React Native DevTools](https://reactnative.dev/docs/react-native-devtools)
- [Expo Documentation](https://docs.expo.dev/)
- [Expo Router](https://docs.expo.dev/router/introduction/)
- [React Navigation](https://reactnavigation.org/)
- [EAS Build](https://docs.expo.dev/build/introduction/)
- [EAS Update](https://docs.expo.dev/eas-update/introduction/)
- [react-native-reanimated](https://docs.swmansion.com/react-native-reanimated/)
- [NativeWind](https://www.nativewind.dev/)
