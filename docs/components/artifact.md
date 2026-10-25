# YdArtifactsPanel / YdArtifact

生成式画布（Artifacts）：在独立面板中渲染 AI 生成的代码 / 文档 / 图表 / HTML，支持多产物标签切换、编辑-预览分屏、全屏、复制与下载。对标 Claude Artifacts / ChatGPT Canvas。

## 用法

```vue
<YdArtifactsPanel :artifacts="artifacts" v-model="activeId" />
```

```ts
import type { ArtifactItem } from "yd-admin";

const artifacts: ArtifactItem[] = [
  { id: "a1", title: "Counter.vue", type: "code", language: "vue", content: "..." },
  { id: "m1", title: "README", type: "markdown", content: "# hi" },
  { id: "h1", title: "Preview", type: "html", content: "<h1>preview</h1>" },
];
```

## YdArtifactsPanel Props

| 属性       | 类型             | 说明                  |
| ---------- | ---------------- | --------------------- |
| artifacts  | `ArtifactItem[]` | 产物列表              |
| modelValue | `string`         | 当前激活 id           |
| split      | `boolean`        | 默认分屏（编辑+预览） |

## YdArtifact Props

| 属性     | 类型           | 说明                    |
| -------- | -------------- | ----------------------- |
| artifact | `ArtifactItem` | 单个产物                |
| editable | `boolean`      | 是否可编辑（默认 true） |
| split    | `boolean`      | 编辑/预览分屏           |

## 类型

`ArtifactType = "code" | "markdown" | "chart" | "html"`。

## 安全

`html` 类型通过 `<iframe sandbox="allow-scripts">` 隔离运行，禁止 `allow-same-origin`，防止越权访问父页面。`<iframe>` 的 `title` 走语言包（键 `artifact.previewFrame`）——框架名会被读屏当作该框架的可访问名念出来。

## 无障碍

- 工具栏按钮是纯图标，均带 `aria-label`（同时保留 `title` 供鼠标悬停提示）；`分屏` / `对比` 两个开关额外带 `aria-pressed`。
- 全屏浮层是 `role="dialog"` + `aria-modal="true"`，可访问名取当前产物标题（无标题时回落「全屏」）：
  - 打开后聚焦浮层内第一个可聚焦元素；
  - `Tab` / `Shift+Tab` 圈闭在浮层内；
  - `Esc` 关闭，并把焦点归还给「全屏」按钮；
  - 打开期间锁定 `body` 滚动（与 `YdModal` / `YdDrawer` 共用同一个全局引用计数锁，见 `use-body-scroll-lock`）。

## 事件

| 事件           | 参数              | 说明                                   |
| -------------- | ----------------- | -------------------------------------- |
| update:content | `(value: string)` | 编辑器内容变化（v-model:content 通道） |
