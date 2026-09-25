# 安全模型：三层消毒 + 沙箱

AI 生成的富文本（Markdown / HTML / 图表 / 链接）**不可直接信任**。一句「把这段渲染给用户」里可能藏着 `<img onerror>`、`javascript:` 链接、或一段会读取父页面 cookie 的脚本。`yd-admin` 的渲染链路默认三层消毒，外加一层沙箱。

## 三层消毒

| 层                | 作用对象             | 手段                                                                                                                                    |
| ----------------- | -------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| ① HTML 净化       | Markdown 产出的 HTML | DOMPurify 白名单（`ALLOWED_TAGS` / `ALLOWED_ATTR`），剥离 `on*` 事件、`<script>`、危险协议                                              |
| ② 链接消毒        | `href` / `src`       | `safeHref` 拦截 `javascript:` / `vbscript:` / `data:`（SVG / HTML）等可编程载体；外链自动补 `target="_blank" rel="noopener noreferrer"` |
| ③ 图表 / 公式水合 | mermaid / KaTeX      | 解析阶段只产出**安全占位**（`<code>` 存原文），真正的渲染在水合阶段异步发生，失败回退为代码块而非裸执行                                 |

三层都遵循「**失败回退，不静默放行**」：mermaid / KaTeX 渲染失败时显示代码块，而不是把未校验的内容直接丢进 DOM。

## 一层沙箱

`YdArtifact` 的 `html` 类型通过 `<iframe sandbox="allow-scripts">` 隔离运行，**禁止 `allow-same-origin`**，防止越权访问父页面。

```vue
<!-- html 类型永远走沙箱，不要为了「能读到主题」而放开 allow-same-origin -->
<YdArtifact :artifact="htmlArtifact" />
```

## 你这一层要做什么

组件库已经把渲染消毒做掉了，但**注入点仍由你控制**：

1. **不要把用户 / 模型内容当 Vue 模板**：永远用 `{{ }}` 或 `v-html` 交给 `YdMarkdown`，不要 `new Function(...)` 或 `eval`。
2. **链接目的地你负责**：`safeHref` 拦的是协议，不拦「指向钓鱼站点的 https 链接」。需要白名单域名时自己在发送侧过滤。
3. **`dangerouslyUseHTMLString` 类开关不要开**：本库没有暴露绕过净化的开关；如果看到类似选项，不要启用。

## 看看被消毒后的渲染长什么样

下面的示例都是「模型可能吐出的富文本」经三层消毒后的安全结果：

:::demo

<MarkdownShikiDemo />
:::

:::demo

<MarkdownMermaidDemo />
:::

:::demo

<MarkdownKatexDemo />
:::

<script setup>
import MarkdownShikiDemo from "./demos/MarkdownShikiDemo.vue";
import MarkdownMermaidDemo from "./demos/MarkdownMermaidDemo.vue";
import MarkdownKatexDemo from "./demos/MarkdownKatexDemo.vue";
</script>
