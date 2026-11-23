# useConfig 全局配置读取

`useConfig` 是**只读**的配置消费组合式函数：读取最近的 `<YdConfigProvider>` 提供的主题、尺寸、语言、层级、书写方向与表格默认配置。没有 Provider 时返回一组内置默认值。

> 组件库内部几乎所有组件都通过它取值，业务代码一般不需要直接调用 —— 需要改配置请传 `YdConfigProvider` 的 prop；需要在运行时切主题，用返回的 `setTheme` / `getTheme`。

## 类型定义

```typescript
import { useConfig } from "yd-admin";
import type { ConfigContext } from "yd-admin";

function useConfig(): ConfigContext;

interface ConfigContext {
  theme: Ref<string | ThemeTokens>;
  tokens?: Ref<Partial<ThemeTokens> | undefined>;
  locale: Ref<string>;
  size: Ref<ComponentSize>;
  zIndex: Ref<number>;
  textDirection?: Ref<TextDirection>;
  table?: Ref<TableConfig | undefined>;
  setTheme?: (theme: "light" | "dark" | "auto" | "corporate" | ThemeTokens) => void;
  getTheme?: () => string | ThemeTokens;
}
```

| 字段            | 说明                                                                                                   |
| --------------- | ------------------------------------------------------------------------------------------------------ |
| `theme`         | 当前生效主题。`"auto"` 已在 Provider 内解析为 `"light"` / `"dark"`；自定义 token 对象解析为 `"custom"` |
| `tokens`        | 主题 token 合并结果（仅当 Provider 的 `theme` 是 token 对象时有值）                                    |
| `locale`        | 当前语言                                                                                               |
| `size`          | 当前组件尺寸                                                                                           |
| `zIndex`        | 浮层基准层级                                                                                           |
| `textDirection` | 书写方向 `"ltr"` / `"rtl"`                                                                             |
| `table`         | 表格全局默认配置                                                                                       |
| `setTheme`      | 运行时切换主题（写 Provider 的内部状态并触发持久化）                                                   |
| `getTheme`      | 读取 Provider 内部原始主题值（未经 `"auto"` 解析）                                                     |

## 基本用法

```vue
<script setup lang="ts">
import { useConfig } from "yd-admin";

const { theme, size, setTheme } = useConfig();
</script>

<template>
  <p>当前主题：{{ theme }}，尺寸：{{ size }}</p>
  <button @click="setTheme('dark')">切到暗色</button>
</template>
```

## 无 Provider 时的默认值

在 `<YdConfigProvider>` 之外调用不会报错，返回一组独立的默认值：

| 字段            | 默认值      |
| --------------- | ----------- |
| `theme`         | `'light'`   |
| `locale`        | `'zh-CN'`   |
| `size`          | `'medium'`  |
| `zIndex`        | `1000`      |
| `textDirection` | `'ltr'`     |
| `tokens`        | `undefined` |
| `table`         | `undefined` |
| `setTheme`      | `undefined` |
| `getTheme`      | `undefined` |

⚠️ `setTheme` / `getTheme` **只在 Provider 子树内存在**。组件树外层没有主题状态可写，调用前请判空。

## 与 YdConfigProvider 的关系

`useConfig` 本身不保存状态，只做 `inject`：

- 在 `<YdConfigProvider>` 子树内调用 → 读取该 Provider 提供的值（响应式，Provider 的 prop 变化会传导）。
- 在子树外调用 → 返回上表默认值，各次调用互相独立。

运行时切换主题的推荐路径是 Provider 的 `setTheme`（经 `useConfig()` 取得），而不是修改 prop —— 它是 Provider 内唯一的状态源，并负责 `persist` 的 localStorage 写入。

```vue
<YdConfigProvider persist storage-key="my-theme">
  <MyApp />
</YdConfigProvider>
```

## 相关

- [ConfigProvider 全局配置](./config-provider)
- [RTL 支持](../guide/rtl.md)
- [Design Tokens](../guide/design-tokens.md)
