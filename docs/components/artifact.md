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

`html` 类型通过 `<iframe sandbox="allow-scripts">` 隔离运行，禁止 `allow-same-origin`，防止越权访问父页面。
