---
title: ConfigProvider 全局配置
description: 提供全局配置能力，支持主题、语言、尺寸等设置
---

<script setup>
import YdConfigProvider from '../../src/components/config-provider/config-provider.vue'
import YdButton from '../../src/components/base/button/button.vue'
</script>

# ConfigProvider 全局配置

用于提供全局配置能力，可以通过它配置主题、语言、组件尺寸等。

## 基础用法

:::demo
<YdConfigProvider>
<YdButton>默认按钮</YdButton>
</YdConfigProvider>
:::

## API

### Props

| 属性          | 类型                                                        | 默认值             | 说明                                                 |
| ------------- | ----------------------------------------------------------- | ------------------ | ---------------------------------------------------- |
| theme         | `'light' \| 'dark' \| 'auto' \| 'corporate' \| ThemeTokens` | `'light'`          | 主题模式；也可传 `ThemeTokens` 对象做细粒度覆盖      |
| locale        | `string`                                                    | `'zh-CN'`          | 语言设置                                             |
| size          | `'mini' \| 'small' \| 'medium' \| 'large'`                  | `'medium'`         | 组件尺寸                                             |
| zIndex        | `number`                                                    | `1000`             | 弹层基础 z-index                                     |
| table         | `TableConfig`                                               | —                  | 表格全局默认配置                                     |
| textDirection | `'ltr' \| 'rtl'`                                            | `'ltr'`            | 书写方向（RTL 支持），见 [RTL 指南](../guide/rtl.md) |
| persist       | `boolean`                                                   | `false`            | 是否把当前主题持久化到 `localStorage`（刷新后恢复）  |
| storageKey    | `string`                                                    | `'yd-admin-theme'` | 持久化使用的 storage key（仅 `persist` 为真时生效）  |

> `textDirection` 会同时同步到 `<html dir>` —— 因为 `<Teleport to="body">` 出去的浮层
> 拿不到 Provider 的祖先关系，仅靠根元素 `dir` 会让浮层静默失效。详见
> [RTL 指南](../guide/rtl.md#为什么必须同步到-html)。

### 表格全局默认配置（`table`）

`table` 域为 `YdTable` 提供**默认值**：仅在对应 prop **未被显式传入**时生效；
显式传入的值一律优先（**包括显式传 `false`**，因此可以用 `:stripe="false"` 关掉全局的 `stripe: true`）。

```vue
<template>
  <YdConfigProvider :table="{ size: 'small', stripe: true, bordered: true, rowHeight: 40 }">
    <YdTable :data="rows" :columns="columns" />
  </YdConfigProvider>
</template>
```

| 字段                   | 类型            | 说明                     |
| ---------------------- | --------------- | ------------------------ |
| size                   | `ComponentSize` | 默认尺寸                 |
| rowHeight              | `number`        | 默认行高（虚拟滚动）     |
| autoRowHeight          | `boolean`       | 默认是否开启变高行       |
| overscan               | `number`        | 默认预渲染行数           |
| virtualScrollThreshold | `number`        | 默认虚拟滚动自动启用阈值 |
| emptyText              | `string`        | 默认空数据文案           |
| stripe                 | `boolean`       | 默认是否显示斑马纹       |
| bordered               | `boolean`       | 默认是否显示边框         |
| showOverflowTooltip    | `boolean`       | 默认是否启用溢出提示     |

### 主题

支持 `light`（亮色）、`dark`（暗色）和 `auto`（跟随系统）三种主题模式。

```vue
<template>
  <!-- 暗色主题 -->
  <YdConfigProvider theme="dark">
    <App />
  </YdConfigProvider>
</template>
```

### 尺寸

全局设置组件尺寸：

```vue
<template>
  <YdConfigProvider size="large">
    <App />
  </YdConfigProvider>
</template>
```

## Design Token 体系

yd-admin 采用三层 Design Token 架构（详见 [Design Token 指南](/guide/design-tokens)）：

- **Layer 1 - Primitive**: 原始色阶、间距、圆角 (`--yd-color-primary-500`, `--yd-spacing-base`)
- **Layer 2 - Semantic**: 语义化颜色、边框、文字 (`--yd-surface-default`, `--yd-text-default`)
- **Layer 3 - Component**: 组件级变量 (`--yd-color-btn-primary-bg`, `--yd-layout-sidebar-bg`)

### 覆盖 CSS 变量

配置主题后会自动应用对应的 CSS 变量：

```css
/* 亮色主题（使用新版语义化 Token 名称） */
:root,
[data-theme="light"] {
  --yd-color-bg: #ffffff;
  --yd-color-fg: #111827;
  --yd-color-border: #e5e7eb;
}

/* 暗色主题 */
[data-theme="dark"] {
  --yd-color-bg: #111827;
  --yd-color-fg: #f9fafb;
  --yd-color-border: #374151;
}

/* 企业主题 - 混合设计 */
[data-theme="corporate"] {
  --yd-layout-sidebar-bg: #0f1419;
  --yd-layout-sidebar-fg: #ffffff;
}
```

### 通过 ConfigProvider ThemeTokens 定制

ConfigProvider 接受对象形式的 `theme` 属性，支持细粒度覆盖：

```vue
<template>
  <YdConfigProvider
    :theme="{
      colorPrimary: '#6366f1',
      sidebarBg: '#0f1419',
      sidebarFg: '#ffffff',
      borderRadius: 8,
      scrollbarThumb: '#94a3b8',
      scrollbarThumbHover: '#64748b',
    }"
  >
    <App />
  </YdConfigProvider>
</template>
```

支持的 Token 列表（含滚动条字段 `scrollbarThumb` / `scrollbarThumbHover` / `scrollbarTrack` / `scrollbarWidth`）见 [Design Token 完整参考](/guide/design-tokens#完整-token-列表)。

> 数值型字段（`fontSize` / `lineHeight` / `borderRadius` / `scrollbarWidth`）的合法域含 `0`（如 `borderRadius: 0` 表示无圆角），会以 `value != null` 判定后正常写入；字符串色值仍按真值判断，空串视为未设置。
