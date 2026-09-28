# YdMermaid

将 LLM 输出的 mermaid 文本渲染为图。使用动态 `import("mermaid")`（不进入主包），`securityLevel: "strict"` 防止 XSS；产出的 SVG 再经 DOMPurify（`USE_PROFILES: { html, svg, svgFilters }`）消毒后才写入 DOM；渲染失败时优雅回退为代码块，并提供「查看源码」切换。

## 用法

```vue
<YdMermaid code="graph TD; A-->B" />
```

## Props

| 属性             | 类型      | 默认值 | 说明                 |
| ---------------- | --------- | ------ | -------------------- |
| code             | `string`  | —      | mermaid 文本         |
| fallback         | `boolean` | `true` | 失败时回退代码块     |
| showSourceToggle | `boolean` | `true` | 显示「查看源码」切换 |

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

`.yd-mermaid__svg svg`（及 `YdMarkdown` 内对应选择器）带 `max-width: 100%` + `max-height: 560px`。根因已在渲染层修掉，这一层是**纵深防御**：任何异常产物都不会把消息流撑爆，超限部分由容器 `overflow: auto` 接管滚动。

## 无障碍

- 骨架屏带 `role="status"` 与 `aria-label`（语言包键 `mermaid.loading`）。`aria-label` 挂在**没有 `role` 的 `div` 上会被辅助技术忽略**，两个必须成对出现。
- 失败回退时渲染的是 `YdCodeBlock`，其复制按钮自带可访问名。

## 依赖

`mermaid` 为按需动态加载（可选 peerDependency），需在项目中安装：`npm i mermaid`。未安装时上述自动接管路径退化为普通代码块。
