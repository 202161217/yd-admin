---
title: Design Token 设计令牌
description: yd-admin 的 Design Token 体系使用指南
---

# Design Token 设计令牌

yd-admin 采用三层 Design Token 架构，使主题定制灵活且一致。

## 架构概览

```
┌─────────────────────────────────┐
│  Layer 3: Component Tokens      │ ← 按钮、Tag、布局等组件级变量
│  ──yd-color-btn-primary-bg      │
│  ──yd-layout-sidebar-bg         │
├─────────────────────────────────┤
│  Layer 2: Semantic Tokens       │ ← 描述用途（表面色、文字色、边框色）
│  ──yd-surface-default           │
│  ──yd-text-default              │
│  ──yd-border-default            │
├─────────────────────────────────┤
│  Layer 1: Primitive Tokens      │ ← 原始色阶、间距、圆角等
│  ──yd-color-primary-500         │
│  ──yd-spacing-base              │
│  ──yd-radius-md                 │
└─────────────────────────────────┘
```

## 快速开始

### 通过 ConfigProvider 定制

```vue
<template>
  <YdConfigProvider
    :theme="{
      colorPrimary: '#6366f1',
      colorSuccess: '#10b981',
      sidebarBg: '#0f1419',
      sidebarFg: '#ffffff',
      borderRadius: 8,
    }"
  >
    <App />
  </YdConfigProvider>
</template>
```

### 通过 CSS 变量覆盖

```css
/* 覆盖全局主题色 */
:root {
  --yd-color-primary-500: #6366f1;
  --yd-color-primary-600: #4f46e5;
}

/* 覆盖侧边栏样式 */
[data-theme="custom-dark"] {
  --yd-layout-sidebar-bg: #0a0a0a;
  --yd-layout-sidebar-fg: #e5e5e5;
}
```

## Layer 1: Primitive Tokens（原始层）

原始层定义基础设计变量，组件应避免直接引用。

### 颜色系统

| Token                    | 值        | 说明          |
| ------------------------ | --------- | ------------- |
| `--yd-color-primary-50`  | `#eff6ff` | 主色 - 最浅   |
| `--yd-color-primary-100` | `#dbeafe` | 主色 - 浅色   |
| `--yd-color-primary-500` | `#3b82f6` | 主色 - 默认   |
| `--yd-color-primary-900` | `#1e3a8a` | 主色 - 最深   |
| `--yd-color-neutral-50`  | `#f9fafb` | 中性色 - 最浅 |
| `--yd-color-neutral-500` | `#6b7280` | 中性色 - 默认 |
| `--yd-color-neutral-900` | `#111827` | 中性色 - 最深 |
| `--yd-color-success`     | `#22c55e` | 成功色        |
| `--yd-color-warning`     | `#f59e0b` | 警告色        |
| `--yd-color-error`       | `#ef4444` | 错误色        |
| `--yd-color-info`        | `#3b82f6` | 信息色        |

### 间距系统

| Token               | 值     | 说明       |
| ------------------- | ------ | ---------- |
| `--yd-spacing-2xs`  | `1px`  | 微小间距   |
| `--yd-spacing-xs`   | `2px`  | 极小间距   |
| `--yd-spacing-sm`   | `4px`  | 小间距     |
| `--yd-spacing-md`   | `8px`  | 中间距     |
| `--yd-spacing-base` | `12px` | 基准间距   |
| `--yd-spacing-lg`   | `16px` | 大间距     |
| `--yd-spacing-xl`   | `20px` | 极大间距   |
| `--yd-spacing-2xl`  | `24px` | 超大间距   |
| `--yd-spacing-3xl`  | `32px` | 特大间距   |
| `--yd-spacing-4xl`  | `40px` | 超特大间距 |

### Teleported 组件注意事项

::: warning Teleported 组件与 CSS 变量覆盖
yd-admin 部分组件使用 `<Teleport to="body">` 将 dropdown、context menu 等浮层渲染到 `<body>` 下，脱离了组件根元素的 DOM 树。此时，基于祖先选择器的尺寸限定规则（如 `.yd-menu--medium .yd-menu__dropdown-item`）会失效。

**受影响的组件**：

- **Menu**：`image-category` 变体的 dropdown 在 Teleport 后，原本基于 `.yd-menu--medium` 的尺寸限定规则不匹配
- **Table**：右键菜单（context menu）在 Teleport 后，原本基于 `.yd-table-wrapper--{size}` 的尺寸限定规则不匹配

**如果你覆盖了 `--yd-spacing-*` 变量**，这些 Teleported 组件的间距可能与预期不一致，因为它们使用了固定值（hardcoded）而非 CSS 变量来确保 Teleport 后的正确渲染。

**建议**：

1. 如需自定义间距，优先通过 ConfigProvider 的 `theme` 属性统一覆盖
2. 如需覆盖 `--yd-spacing-*`，注意上述组件的 dropdown/context-menu 区域可能不受影响（使用固定值）
3. 如需调整这些组件的浮层尺寸，请参考各组件文档中的具体说明
:::

### 圆角系统

| Token              | 值       | 说明     |
| ------------------ | -------- | -------- |
| `--yd-radius-sm`   | `4px`    | 小圆角   |
| `--yd-radius-base` | `6px`    | 基准圆角 |
| `--yd-radius-md`   | `8px`    | 中圆角   |
| `--yd-radius-lg`   | `12px`   | 大圆角   |
| `--yd-radius-xl`   | `16px`   | 特大圆角 |
| `--yd-radius-full` | `9999px` | 完全圆角 |

### 字体系统

| Token                 | 值                               | 说明       |
| --------------------- | -------------------------------- | ---------- |
| `--yd-font-sans`      | `DM Sans, system-ui, sans-serif` | 无衬线字体 |
| `--yd-font-mono`      | `JetBrains Mono, monospace`      | 等宽字体   |
| `--yd-font-size-xs`   | `12px`                           | 极小字号   |
| `--yd-font-size-sm`   | `14px`                           | 小字号     |
| `--yd-font-size-base` | `16px`                           | 基准字号   |
| `--yd-font-size-lg`   | `18px`                           | 大字号     |
| `--yd-font-size-xl`   | `20px`                           | 极大字号   |

### 阴影系统

| Token              | 值       | 说明     |
| ------------------ | -------- | -------- |
| `--yd-shadow-sm`   | 小型阴影 | 卡片悬浮 |
| `--yd-shadow-base` | 基准阴影 | 下拉面板 |
| `--yd-shadow-md`   | 中型阴影 | 模态框   |
| `--yd-shadow-lg`   | 大型阴影 | 通知     |

### z-index 层级

| Token                   | 值     | 说明     |
| ----------------------- | ------ | -------- |
| `--yd-z-index-dropdown` | `1000` | 下拉菜单 |
| `--yd-z-index-sticky`   | `1020` | 粘性定位 |
| `--yd-z-index-modal`    | `1050` | 模态框   |
| `--yd-z-index-popover`  | `1060` | 弹出框   |
| `--yd-z-index-tooltip`  | `1070` | 文字提示 |
| `--yd-z-index-overlay`  | `2000` | 遮罩层   |

### 动效时长与缓动（R9）

交互类过渡用 `--yd-motion-duration-*` 四档 + `--yd-motion-easing-*` 三曲线（时长/缓动分离，可自由组合）；循环类动画（spinner、光标闪烁、shimmer）不占交互档位，用 `--yd-ai-spin-duration` 等专用 token。

| Token                           | 值                               | 说明                   |
| ------------------------------- | -------------------------------- | ---------------------- |
| `--yd-motion-duration-fast`     | `150ms`                          | hover/颜色反馈         |
| `--yd-motion-duration-standard` | `200ms`                          | 常规展开/折叠过渡      |
| `--yd-motion-duration-emphasis` | `300ms`                          | 强调型大位移           |
| `--yd-motion-duration-spring`   | `450ms`                          | 弹性入场               |
| `--yd-motion-easing-standard`   | `cubic-bezier(0.4,0,0.2,1)`      | 标准曲线               |
| `--yd-motion-easing-emphasis`   | `cubic-bezier(0.2,0,0,1)`        | 强调曲线               |
| `--yd-motion-easing-spring`     | `cubic-bezier(0.34,1.56,0.64,1)` | 回弹曲线               |
| `--yd-duration-pulse`           | `1400ms`                         | pulse/shimmer 循环周期 |
| `--yd-ai-breathing-duration`    | `3s`                             | 呼吸辉光周期           |
| `--yd-ai-spin-duration`         | `1s`                             | 旋转指示器周期         |
| `--yd-ai-blink-duration`        | `1s`                             | 流式光标闪烁周期       |
| `--yd-ai-flow-duration`         | `1.6s`                           | 状态条流光周期         |

折叠展开统一走全局 `<Transition name="yd-expand">`（`grid-template-rows: 0fr→1fr` 测高方案，内层挂 `.yd-expand-inner` 承担 padding/overflow），组件不再自写测高逻辑。全库在 `prefers-reduced-motion: reduce` 下由 `animation.css` 全局兜底 + 各 AI 组件 css 自带块双重降级为无动效。

## Layer 2: Semantic Tokens（语义层）

语义层描述变量的**用途**而非具体值，组件应优先使用。

| Token                   | 引用                           | 说明       |
| ----------------------- | ------------------------------ | ---------- |
| `--yd-surface-default`  | `var(--yd-color-bg)`           | 默认表面色 |
| `--yd-surface-elevated` | `var(--yd-color-bg-elevated)`  | 抬高表面色 |
| `--yd-text-default`     | `var(--yd-color-fg)`           | 默认文字色 |
| `--yd-text-muted`       | `var(--yd-color-muted-fg)`     | 弱化文字色 |
| `--yd-text-subtle`      | `var(--yd-color-fg-subtle)`    | 极弱文字色 |
| `--yd-text-inverse`     | `var(--yd-color-neutral-50)`   | 反色文字   |
| `--yd-border-default`   | `var(--yd-color-border)`       | 默认边框色 |
| `--yd-border-muted`     | `var(--yd-color-border-muted)` | 弱化边框色 |
| `--yd-accent-default`   | `var(--yd-color-primary-500)`  | 强调色     |
| `--yd-accent-hover`     | `var(--yd-color-primary-600)`  | 强调色悬停 |

## Layer 3: Component Tokens（组件层）

组件级 token 通常不需要手动覆盖，除非需要精细化调整。

### 按钮

| Token                             | 默认值                        | 说明       |
| --------------------------------- | ----------------------------- | ---------- |
| `--yd-color-btn-primary-bg`       | `var(--yd-color-primary-500)` | 主按钮背景 |
| `--yd-color-btn-primary-bg-hover` | `var(--yd-color-primary-600)` | 主按钮悬停 |
| `--yd-color-btn-primary-color`    | `var(--yd-text-inverse)`      | 主按钮文字 |
| `--yd-button-radius`              | `var(--yd-radius-base)`       | 按钮圆角   |

### 布局

| Token                       | 默认值                      | 说明                       |
| --------------------------- | --------------------------- | -------------------------- |
| `--yd-layout-header-height` | `40px`                      | 头部高度                   |
| `--yd-layout-sidebar-width` | `240px`                     | 侧边栏有效宽度（含折叠态） |
| `--yd-layout-sidebar-bg`    | `var(--yd-surface-default)` | 侧边栏背景                 |
| `--yd-layout-sidebar-fg`    | `var(--yd-text-default)`    | 侧边栏文字                 |

### 滚动条

统一库内滚动容器的细滚动条样式；引用语义色，暗色主题自动翻转。

| Token                        | 默认值                     | 说明         |
| ---------------------------- | -------------------------- | ------------ |
| `--yd-scrollbar-width`       | `6px`                      | 滚动条宽度   |
| `--yd-scrollbar-thumb`       | `var(--yd-color-border)`   | 滑块颜色     |
| `--yd-scrollbar-thumb-hover` | `var(--yd-color-muted-fg)` | 滑块悬停颜色 |
| `--yd-scrollbar-track`       | `transparent`              | 轨道颜色     |

配套工具类（见 [theme-customization](./theme-customization) 的滚动条配方）：
`.yd-scrollbar`（细滚动条）、`.yd-scrollbar--none`（隐藏滚动条保留滚动）、
`.yd-ellipsis`（单行省略）、`.yd-line-clamp`（多行截断）。

### 标签 (Tag)

| Token                    | 默认值                        | 说明         |
| ------------------------ | ----------------------------- | ------------ |
| `--yd-tag-success-muted` | `var(--yd-color-success-50)`  | 成功标签背景 |
| `--yd-tag-success-color` | `var(--yd-color-success-600)` | 成功标签文字 |
| `--yd-tag-warning-muted` | `var(--yd-color-warning-50)`  | 警告标签背景 |

## 主题切换

### 内置主题

yd-admin 内置多套主题，通过 `data-theme` 属性切换：

```html
<!-- 亮色主题（默认） -->
<div data-theme="light">
  <!-- 内容 -->
</div>

<!-- 暗色主题 -->
<div data-theme="dark">
  <!-- 内容 -->
</div>

<!-- 企业主题（侧边栏深色 + 内容区域亮色） -->
<div data-theme="corporate">
  <!-- 内容 -->
</div>
```

### 自定义主题

通过 ConfigProvider 的 `theme` 属性传入对象即可创建自定义主题：

```vue
<template>
  <YdConfigProvider
    :theme="{
      colorPrimary: '#8b5cf6', // 紫色主色调
      colorSuccess: '#10b981', // 绿色成功
      sidebarBg: '#0f172a', // 深色侧边栏
      sidebarFg: '#e2e8f0', // 浅色侧边栏文字
      borderRadius: 4, // 小圆角风格
    }"
  >
    <App />
  </YdConfigProvider>
</template>
```

### 完整 Token 列表

所有支持通过 ConfigProvider 覆盖的 token：

| 属性名                | CSS 变量                        | 类型               |
| --------------------- | ------------------------------- | ------------------ |
| `colorPrimary`        | `--yd-color-primary`            | `string`           |
| `colorSuccess`        | `--yd-color-success`            | `string`           |
| `colorWarning`        | `--yd-color-warning`            | `string`           |
| `colorError`          | `--yd-color-error`              | `string`           |
| `colorInfo`           | `--yd-color-info`               | `string`           |
| `colorBg`             | `--yd-color-bg`                 | `string`           |
| `colorBorder`         | `--yd-color-border`             | `string`           |
| `colorFg`             | `--yd-color-fg`                 | `string`           |
| `sidebarBg`           | `--yd-layout-sidebar-bg`        | `string`           |
| `sidebarFg`           | `--yd-layout-sidebar-fg`        | `string`           |
| `sidebarHoverBg`      | `--yd-layout-sidebar-hover-bg`  | `string`           |
| `sidebarActiveBg`     | `--yd-layout-sidebar-active-bg` | `string`           |
| `headerBg`            | `--yd-layout-header-bg`         | `string`           |
| `headerBorder`        | `--yd-layout-header-border`     | `string`           |
| `fontSize`            | `--yd-font-size-base`           | `string \| number` |
| `borderRadius`        | `--yd-radius-base`              | `string \| number` |
| `scrollbarThumb`      | `--yd-scrollbar-thumb`          | `string`           |
| `scrollbarThumbHover` | `--yd-scrollbar-thumb-hover`    | `string`           |
| `scrollbarTrack`      | `--yd-scrollbar-track`          | `string`           |
| `scrollbarWidth`      | `--yd-scrollbar-width`          | `string \| number` |

此外，任何以 `--` 开头的自定义属性名也会被透传为 CSS 变量。

## 暗色模式适配

### 跟随系统

ConfigProvider 支持 `theme="auto"`，自动跟随系统偏好：

```vue
<YdConfigProvider theme="auto">
  <App />
</YdConfigProvider>
```

### 自行检测

通过 `window.matchMedia('(prefers-color-scheme: dark)')` 检测后动态设置 `data-theme` 属性。

### 原生部件跟随主题

主题层（`themes.css`）同时声明了 `color-scheme`（light 块 `light`，dark / OS 级暗色块 `dark`），因此**原生滚动条与 UA 默认控件**（select 弹层、checkbox 等）在暗色子树内自动切换为暗色外观，无需额外配置。

⚠️ `data-theme` 属性渲染在 `YdConfigProvider` 根元素上而非 `<html>`，页面级视口滚动条跟随的是 `:root` 的 `color-scheme: light`；如需整页（含视口滚动条）暗色，请在 `<html>` 上自行设置 `data-theme="dark"` 或 `color-scheme: dark`。

## 主题定制三路径

1. **CSS 变量覆盖**（推荐）：在应用样式里覆盖语义层令牌

```css
:root {
  --yd-color-primary-500: #6366f1; /* 品牌色替换 */
  --yd-radius-base: 8px;
}
```

2. **ThemeTokens 内联注入**：通过 `YdConfigProvider` 的 `theme` prop 传入 `ThemeTokens` 对象（高级能力，见 §9.10.1）。

3. **企业主题扩展**：在 `themes.css` 中新增 `[data-theme="your-brand"]` 块，参照内置 `corporate` 主题（侧边栏深蓝 + 浅色头部）。

> 组件级联路径：`--yd-[component]-[property]` 组件层令牌优先级最高（如 `--yd-button-primary-bg`），适合单组件微调。
