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

## 无障碍

- 骨架屏带 `role="status"` 与 `aria-label`（语言包键 `mermaid.loading`）。`aria-label` 挂在**没有 `role` 的 `div` 上会被辅助技术忽略**，两个必须成对出现。
- 失败回退时渲染的是 `YdCodeBlock`，其复制按钮自带可访问名。

## 依赖

`mermaid` 为按需动态加载（可选 peerDependency），需在项目中安装：`npm i mermaid`。未安装时上述自动接管路径退化为普通代码块。
