---
title: 主题定制实战指南
description: yd-admin 主题定制从入门到进阶的完整指南
---

# 主题定制实战指南

本文档提供 yd-admin 主题定制的完整实战指南，涵盖从基础品牌色替换到企业级多主题方案的常见场景。

## 快速开始：5 分钟替换品牌色

### 步骤 1：确定品牌色值

假设你的品牌主色为 `#6366f1`（Indigo），成功色为 `#10b981`（Emerald）。

### 步骤 2：通过 ConfigProvider 注入

```vue
<template>
  <YdConfigProvider
    :theme="{
      colorPrimary: '#6366f1',
      colorSuccess: '#10b981',
      colorWarning: '#f59e0b',
      colorError: '#ef4444',
    }"
  >
    <App />
  </YdConfigProvider>
</template>
```

### 步骤 3：验证效果

刷新页面后，所有使用主色的组件（按钮、链接、选中态）将自动应用新品牌色。无需修改任何组件代码。

::: tip 提示
ConfigProvider 的 `theme` 属性支持运行时动态更新，可用于实现用户自定义主题功能。
:::

## 场景一：单品牌全站定制

适用于企业内部系统，统一品牌视觉。

### 方案 A：CSS 变量覆盖（推荐）

在应用入口样式文件（如 `src/styles/theme.css`）中覆盖语义层 token：

```css
/* src/styles/theme.css */
:root {
  /* 品牌主色及其色阶 */
  --yd-color-primary-50: #eef2ff;
  --yd-color-primary-100: #e0e7ff;
  --yd-color-primary-500: #6366f1; /* 核心主色 */
  --yd-color-primary-600: #4f46e5;
  --yd-color-primary-700: #4338ca;

  /* 辅助色 */
  --yd-color-success: #10b981;
  --yd-color-warning: #f59e0b;
  --yd-color-error: #ef4444;

  /* 圆角风格 */
  --yd-radius-base: 8px;
  --yd-radius-md: 12px;
}
```

然后在 `main.ts` 中引入：

```ts
import "./styles/theme.css";
```

### 方案 B：ConfigProvider + CSS 混合

对于需要运行时切换的场景，结合两者优势：

```vue
<template>
  <YdConfigProvider :theme="currentTheme">
    <App />
  </YdConfigProvider>
</template>

<script setup>
import { ref } from "vue";

const currentTheme = ref({
  colorPrimary: "#6366f1",
  borderRadius: 8,
});
</script>
```

```css
/* 固定不变的部分仍用 CSS 覆盖 */
:root {
  --yd-font-size-base: 14px;
  --yd-spacing-base: 12px;
}
```

## 场景二：企业级多主题切换

适用于 SaaS 平台，支持租户级主题定制或用户偏好切换。

### 架构设计

```
┌─────────────────────────────────────┐
│        ThemeManager (composable)    │
│  - 读取用户偏好 / 租户配置           │
│  - 持久化到 localStorage            │
│  - 响应式更新 ConfigProvider theme  │
└──────────────┬──────────────────────┘
               │
       ┌───────▼────────┐
       │ ConfigProvider │
       │  :theme=theme  │
       └───────┬────────┘
               │
       ┌───────▼────────┐
       │   App Content  │
       └────────────────┘
```

### 实现示例

```ts
// composables/use-theme.ts
import { ref, computed } from "vue";
import type { ThemeTokens } from "../components/config-provider/types";

interface ThemePreset {
  name: string;
  label: string;
  tokens: ThemeTokens;
}

const presets: ThemePreset[] = [
  {
    name: "default",
    label: "默认蓝",
    tokens: {
      colorPrimary: "#3b82f6",
      colorSuccess: "#22c55e",
    },
  },
  {
    name: "corporate",
    label: "企业紫",
    tokens: {
      colorPrimary: "#8b5cf6",
      colorSuccess: "#10b981",
      sidebarBg: "#0f172a",
      sidebarFg: "#e2e8f0",
    },
  },
  {
    name: "warm",
    label: "暖橙",
    tokens: {
      colorPrimary: "#f97316",
      colorSuccess: "#22c55e",
      borderRadius: 12,
    },
  },
];

export function useTheme() {
  const currentPreset = ref(localStorage.getItem("theme-preset") || "default");

  const theme = computed(() => {
    const preset = presets.find((p) => p.name === currentPreset.value);
    return preset?.tokens || presets[0].tokens;
  });

  function setPreset(name: string) {
    currentPreset.value = name;
    localStorage.setItem("theme-preset", name);
  }

  return {
    theme,
    currentPreset,
    presets,
    setPreset,
  };
}
```

```vue
<!-- App.vue -->
<template>
  <YdConfigProvider :theme="theme">
    <RouterView />
  </YdConfigProvider>
</template>

<script setup>
import { useTheme } from "./composables/use-theme";

const { theme } = useTheme();
</script>
```

```vue
<!-- ThemeSwitcher.vue（设置面板） -->
<template>
  <div class="theme-switcher">
    <h3>选择主题</h3>
    <div class="preset-list">
      <button
        v-for="preset in presets"
        :key="preset.name"
        :class="['preset-btn', { active: currentPreset === preset.name }]"
        @click="setPreset(preset.name)"
      >
        <span class="color-dot" :style="{ backgroundColor: preset.tokens.colorPrimary }" />
        {{ preset.label }}
      </button>
    </div>
  </div>
</template>

<script setup>
import { useTheme } from "../composables/use-theme";

const { presets, currentPreset, setPreset } = useTheme();
</script>
```

## 场景三：暗色模式适配

### 自动跟随系统

```vue
<template>
  <YdConfigProvider theme="auto">
    <App />
  </YdConfigProvider>
</template>
```

### 手动切换亮/暗

```vue
<template>
  <YdConfigProvider :theme="userTheme">
    <button @click="toggleTheme">
      {{ userTheme === "dark" ? "切换到亮色" : "切换到暗色" }}
    </button>
    <App />
  </YdConfigProvider>
</template>

<script setup>
import { ref } from "vue";

const userTheme = ref(localStorage.getItem("user-theme") || "light");

function toggleTheme() {
  userTheme.value = userTheme.value === "dark" ? "light" : "dark";
  localStorage.setItem("user-theme", userTheme.value);
}
</script>
```

### 暗色模式注意事项

1. **对比度检查**：确保文字与背景对比度 ≥ 4.5:1（WCAG AA 标准）
2. **图片适配**：深色背景下图标/图片可能需要反色或降低亮度
3. **阴影弱化**：暗色模式下阴影效果减弱，建议改用边框区分层级

```css
/* 暗色模式下的阴影降级为边框 */
[data-theme="dark"] .yd-card {
  box-shadow: none;
  border: 1px solid var(--yd-color-border);
}
```

## 场景四：滚动条统一定制

库内滚动容器（下拉、弹层、表格体、聊天流等）默认使用统一的细滚动条，
颜色绑定在 4 个滚动条语义 token 上，暗色主题自动翻转。

### 全局调整颜色 / 宽度

```vue
<script setup>
// ThemeTokens 滚动条字段（等价于覆盖对应 CSS 变量）
const theme = {
  scrollbarThumb: "#94a3b8",
  scrollbarThumbHover: "#64748b",
  scrollbarWidth: "8px", // 数字按 px 处理
};
</script>

<template>
  <YdConfigProvider :theme="theme">
    <App />
  </YdConfigProvider>
</template>
```

### 应用自有滚动区域

给业务侧的滚动容器挂工具类即可获得与组件库一致的滚动条：

```html
<!-- 细滚动条（与库内滚动容器同款） -->
<div class="my-list yd-scrollbar">…</div>

<!-- 隐藏滚动条但保留滚动（横向工具条等收窄场景） -->
<div class="my-tabs yd-scrollbar--none">…</div>

<!-- 文本省略 -->
<span class="yd-ellipsis">超长文本…</span>
<div class="yd-line-clamp">多行截断（默认 2 行）…</div>
```

### 单独覆盖某个 token

```css
/* 只调本应用的滚动条颜色，其他保持库默认 */
:root {
  --yd-scrollbar-thumb: #cbd5e1;
  --yd-scrollbar-thumb-hover: #94a3b8;
}
```

> 原生部件（含滚动条）会随主题的 `color-scheme` 自动切换亮暗外观；
> 页面级视口滚动条跟随 `<html>`，需整页暗色时在 html 上设置
> `data-theme="dark"` 或 `color-scheme: dark`。

## Token 覆盖优先级

yd-admin 的 CSS 变量遵循以下优先级（从高到低）：

```
1. 组件内联 style（最高）
2. 组件级 token（--yd-button-primary-bg）
3. ConfigProvider 注入的 token
4. 语义层 token（--yd-surface-default）
5. 原始层 token（--yd-color-primary-500）
6. 浏览器默认样式（最低）
```

### 调试技巧

在浏览器开发者工具中查看实际生效的 token：

```js
// 控制台执行
getComputedStyle(document.documentElement).getPropertyValue("--yd-color-primary-500");
```

## 常见问题

### Q1: 为什么覆盖了 `--yd-color-primary-500` 但某些组件没变化？

**A**: 该组件可能使用了组件级 token（如 `--yd-button-primary-bg`）。优先通过 ConfigProvider 的 `theme` 属性覆盖，或检查组件文档确认支持的 token。

### Q2: Teleported 组件（Dropdown、Modal）的样式不跟随主题？

**A**: Teleported 组件渲染在 `<body>` 下，不受局部 CSS 变量影响。必须通过 ConfigProvider 的 `theme` 属性或全局 `:root` 覆盖。

### Q3: 如何为特定页面应用独立主题？

**A**: 在该页面的根元素上设置 `data-theme` 属性：

```vue
<template>
  <div data-theme="corporate">
    <!-- 此区域内所有组件应用企业主题 -->
    <YdButton>企业风格按钮</YdButton>
  </div>
</template>
```

### Q4: 自定义 token 是否会被未来版本破坏？

**A**: Layer 1（原始层）和 Layer 2（语义层）token 保持稳定，Layer 3（组件层）token 可能在 major 版本调整。建议优先覆盖语义层 token。

## 最佳实践总结

| 场景           | 推荐方式                      | 原因                           |
| -------------- | ----------------------------- | ------------------------------ |
| 单品牌全站统一 | CSS 变量覆盖                  | 简单、构建时确定、无运行时开销 |
| 用户可切换主题 | ConfigProvider + localStorage | 响应式、支持运行时切换         |
| 租户级主题     | ConfigProvider + 后端配置     | 动态加载、隔离性强             |
| 暗色模式       | `theme="auto"` 或手动切换     | 兼顾系统偏好和用户选择         |
| 微调单个组件   | 组件级 token                  | 精准控制、不影响全局           |

## 延伸阅读

- [Design Token 体系详解](/guide/design-tokens) — 完整的 token 列表和分层架构
- [ConfigProvider API](/components/config-provider) — 全局配置组件的详细文档
- [无障碍指南](/analysis/a11y-audit) — 主题定制中的对比度和可访问性要求
