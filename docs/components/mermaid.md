# YdMermaid

<script setup>
import YdMermaid from '../../src/components/base/mermaid/mermaid.vue'

const flowCode = `graph LR
  A[用户提问] --> B{需要工具?}
  B -- 是 --> C[调用工具]
  C --> D[整合结果]
  B -- 否 --> D
  D --> E[流式回复]`

const sequenceCode = `sequenceDiagram
  participant U as 用户
  participant C as 客户端
  participant S as 服务端
  U->>C: 输入消息
  C->>S: POST /chat
  S-->>C: SSE 分片
  C-->>U: 流式渲染`

const pieCode = `pie showData
  title 消息类型分布
  "文本" : 62
  "代码块" : 18
  "图表" : 12
  "图片" : 8`
</script>

将 LLM 输出的 mermaid 文本渲染为图。使用动态 `import("mermaid")`（不进入主包），`securityLevel: "strict"` 防止 XSS；产出的 SVG 再经 DOMPurify（`USE_PROFILES: { html, svg, svgFilters }`）消毒后才写入 DOM；渲染失败时优雅回退为代码块，并提供「查看源码」切换。

## 用法

```vue
<YdMermaid code="graph TD; A-->B" />
```

## 实时预览

:::demo
<YdMermaid :code="flowCode" />
:::

### 时序图

:::demo
<YdMermaid :code="sequenceCode" />
:::

### 饼图

:::demo
<YdMermaid :code="pieCode" />
:::

## Props

| 属性             | 类型      | 默认值 | 说明                         |
| ---------------- | --------- | ------ | ---------------------------- |
| code             | `string`  | —      | mermaid 文本                 |
| fallback         | `boolean` | `true` | 失败时回退代码块             |
| showSourceToggle | `boolean` | `true` | 显示「查看源码」切换         |
| zoomable         | `boolean` | `true` | 显示「放大」按钮（全屏查看） |

## 行为说明

- **防抖与竞态**：`code` 变化后 300ms 才触发渲染（流式追加场景合并高频更新）；内部以渲染序号做竞态保护，过期结果不会覆盖新图。
- **自动接管**：`YdMarkdown` / `YdStreamingMarkdown` 遇到 ` ```mermaid ` 围栏块会自动改用本组件渲染——`YdMarkdown` 先输出代码块占位、挂载后水合为消毒 SVG；`YdStreamingMarkdown` 仅在围栏闭合且所在块提交后接管，流式期间照常显示代码。
- **失败回退**：mermaid 未安装、语法错误等均保留代码块形态，不抛错、不闪空。
- **主题联动**：mermaid 的主题色是**烘焙进 SVG 内联 `<style>` 的硬编码颜色**（节点填充 `#ECECFF`、文字 `#333` 等），CSS（含 `[data-theme]`）覆盖不到。因此本组件会读取最近的 `[data-theme]` 祖先（无祖先则看系统 `prefers-color-scheme`），在 `dark` / `default` 之间切换并重新渲染；结果缓存键也带主题，避免切主题后拿到旧配色的图。
- **标签为 SVG `<text>`**：渲染统一使用 `htmlLabels: false`。

  ⚠️ 这不是可选项。mermaid 默认（`htmlLabels: true`）把节点文字放进 `<foreignObject>` 并用 `div.getBoundingClientRect()` 量尺寸，但渲染期间 SVG 挂在**无 `width`/`height`、无 `viewBox`** 的临时容器里，Chromium 会把该 `foreignObject` 解析成 SVG 默认视口 **2000×2000** → 每个节点被测成 ~2042×2043 → dagre 布局据此把节点间距放大到数千 px，一个 4 节点流程图会产出 `viewBox` 高 4281 的竖直长条，容器被撑爆。

  关掉后 mermaid 改走 `text.getBBox()`，布局恢复正常（实测同一张图 `viewBox` 从 `2062×4281` 回到 `130×342`）。

  **代价**：节点标签不再走 HTML 渲染，`<br>` / 富文本换行不生效，仅纯文本标签。这是换取正确布局的必然取舍。

## 尺寸约束

> ⚠️⚠️ **根因说明（v0.4.2）—— mermaid 的 `viewBox` 偏小，会硬切内容**。
> 真机实测（mermaid 11.17.2，`htmlLabels: false`）：
> `graph LR` 3 节点声明 `viewBox` 右边 `332`，内容实际到 `421`（漏 **89**）；
> `graph TD` 声明右边 `75.5`、内容到 `102`（漏 **26.5**）。**与回边、方向无关，是普遍行为**。
> 后果：组件按这个「小了」的 viewBox 等比缩放，**任何尺寸下右侧都被切掉** ——
> 观感是「图显示不全」，但问题不在尺寸，在 viewBox。
> 修法：渲染后把 SVG 挂进隐藏但有尺寸约束的容器，量 `getBBox()`，与声明 viewBox
> **取并集**后写回（`normalizeSvgViewBox` / `expandViewBox`）。并集语义保证
> 时序图 / 饼图这类**计算正确的图是 no-op**（实测逐字节不变）。

> ⚠️ **根因说明（v0.4.2）**：mermaid 产出的每个 `<svg>` 都带内联 `style="max-width: Npx;"`。
> 内联样式优先级高于样式表，组件里写的任何 `width` / `min-width` / `max-width` 都**失效** ——
> SVG 宽度被钉死在固有宽度上（实测 108px 的图放进 720px 容器，利用率仅 0.14）。
> 且 `useMaxWidth` 配置在 mermaid 11.x flowchart 里已不生效（true/false/不传输出相同）。
> 故由渲染层统一处理：`stripMermaidInlineMaxWidth` 剥掉内联 `max-width`，
> `resolvePresentSize` 从 `viewBox` 读原始尺寸按宽高比等比缩放，写死 `width`/`height` 属性，
> **保证永不裁切**。默认 `maxWidth: 640 / maxHeight: 600`，窄图（宽高比 < 0.6）放宽到 260px。

> ⚠️ **窄高图的约束是高度，不是宽度**（v0.4.2 补充）。对宽高比 ~0.38 的竖直图，
> `maxWidth` 传 260 / 640 / 802 **结果完全相同**（宽度上限根本没参与计算）——
> 是 `maxHeight` 在定尺寸，抬高它才能同时变宽变高。
> 所以「图太小 / 两侧留白太多」的正解有两条：**① 抬 `maxHeight`；② 把 `graph TD`
> 改成 `graph LR`** —— 源码形状直接决定图形状（实测 `TD` 竖排 108×366、`LR` 横排 426×102）。
> 组件侧无法替用户改代码方向，但 `zoomable` 全屏兜底始终可用。

::: tip 容器侧前置条件
除组件自身限制外，**内容列必须是弹性伸展的**。`YdMarkdown` 的 `.yd-markdown__content`
曾误写 `flex: 0 1 auto`（缺 `flex: 1`），在 860px 容器里只撑到固有宽度 490px，
图表列最多只能到 458px —— **连 640px 的呈现上限都够不着**。
若你在自定义布局里包 `YdMarkdown` / `YdMermaid`，请确保祖先链上的 flex 子项有 `flex: 1`（或显式宽度），
否则图表会被外层容器二次压缩。
:::

容器保留 `max-height: 70vh` + `overflow: auto` 作**纵深防御**：任何异常产物都不会把消息流撑爆。

## 放大层

图表右上角有「放大」按钮（`zoomable` 可控）。点击后图表 **Teleport 到 `body`** 全屏查看，
脱离消息流的宽度约束 —— 这是窄图 / 高图「分割太开」的兜底解法。
支持 ESC 退出、右上角退出按钮，并共用 `useBodyScrollLock` 滚动锁（含卸载时自动解锁）。
切到「查看源码」视图会自动退出放大，避免「图没了遮罩还在」。

## 无障碍

- 骨架屏带 `role="status"` 与 `aria-label`（语言包键 `mermaid.loading`）。`aria-label` 挂在**没有 `role` 的 `div` 上会被辅助技术忽略**，两个必须成对出现。
- 失败回退时渲染的是 `YdCodeBlock`，其复制按钮自带可访问名。

## 依赖

`mermaid` 为按需动态加载（可选 peerDependency），需在项目中安装：`npm i mermaid`。未安装时上述自动接管路径退化为普通代码块。
