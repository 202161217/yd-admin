<script setup>
import MarkdownPreviewDemo from './demos/MarkdownPreviewDemo.vue'
import MarkdownReadonlyDemo from './demos/MarkdownReadonlyDemo.vue'
</script>

# Markdown 富文本

用于展示和编辑 Markdown 内容的组件，支持 GFM 语法和代码高亮。具备完整的工具栏功能，包括格式化、历史记录、同步滚动、全屏模式、查找替换、Emoji 表情、目录生成、导出打印和主题切换。

## 预览模式

只读展示 Markdown 内容，支持代码高亮和表格渲染。

<div class="demo-box">
  <MarkdownReadonlyDemo />
</div>

## 编辑模式

支持实时编辑和预览，分屏显示左侧编辑器和右侧预览。

<div class="demo-box">
  <MarkdownPreviewDemo />
</div>

## 属性

| 属性名        | 类型                                   | 默认值              | 说明                                                             |
| ------------- | -------------------------------------- | ------------------- | ---------------------------------------------------------------- |
| modelValue    | `string`                               | `''`                | v-model 绑定值                                                   |
| editable      | `boolean`                              | `false`             | 是否可编辑                                                       |
| showToolbar   | `boolean`                              | `true`              | 是否显示工具栏                                                   |
| size          | `"xs" \| "sm" \| "md" \| "lg" \| "xl"` | `-`                 | 尺寸                                                             |
| placeholder   | `string`                               | `'输入Markdown...'` | 占位符                                                           |
| highlight     | `boolean`                              | `true`              | 是否启用代码高亮                                                 |
| highlighter   | `'hljs' \| 'shiki'`                    | `'hljs'`            | 高亮引擎；`shiki` 为懒加载可选依赖（见下文）                     |
| codeBlock     | `boolean`                              | `false`             | 是否将渲染出的代码块接管为 `YdCodeBlock`（行号、复制、语言标签） |
| math          | `boolean`                              | `false`             | 是否渲染数学公式（懒加载 KaTeX，见下文）                         |
| height        | `string`                               | `'300px'`           | 编辑器高度                                                       |
| toolbars      | `string[]`                             | All                 | 工具栏按钮配置                                                   |
| fullscreen    | `boolean`                              | `false`             | 是否全屏显示                                                     |
| showStats     | `boolean`                              | `true`              | 是否显示字数统计                                                 |
| showToc       | `boolean`                              | `false`             | 是否显示目录                                                     |
| theme         | `"light" \| "dark" \| "auto"`          | `"auto"`            | 主题模式                                                         |
| onImageUpload | `(file: File) => Promise<string>`      | `-`                 | 图片上传回调函数                                                 |

## 工具栏按钮列表

| 名称          | 功能          | 默认快捷键   |
| ------------- | ------------- | ------------ |
| undo          | 撤销          | Ctrl+Z       |
| redo          | 重做          | Ctrl+Shift+Z |
| h1            | 一级标题      | -            |
| h2            | 二级标题      | -            |
| h3            | 三级标题      | -            |
| h4            | 四级标题      | -            |
| bold          | 粗体          | -            |
| italic        | 斜体          | -            |
| strikethrough | 删除线        | -            |
| code          | 行内代码      | -            |
| quote         | 引用          | -            |
| ul            | 无序列表      | -            |
| ol            | 有序列表      | -            |
| task          | 任务列表      | -            |
| link          | 链接          | -            |
| image         | 图片          | -            |
| table         | 表格          | -            |
| codeblock     | 代码块        | -            |
| hr            | 分割线        | -            |
| findReplace   | 查找替换      | Ctrl+F       |
| emoji         | Emoji 表情    | -            |
| toc           | 目录          | -            |
| export        | 导出 Markdown | -            |
| print         | 打印预览      | -            |
| theme         | 切换主题      | -            |

## 事件

| 事件名            | 参数               | 说明               |
| ----------------- | ------------------ | ------------------ |
| update:modelValue | `(value: string)`  | 值更新时触发       |
| change            | `(value: string)`  | 内容变化时触发     |
| update:fullscreen | `(value: boolean)` | 全屏状态变化时触发 |

## 方法

通过 ref 可以调用以下方法：

| 方法名           | 参数                              | 说明                                 |
| ---------------- | --------------------------------- | ------------------------------------ |
| insertText       | `(text: string)`                  | 插入文本                             |
| wrapSelection    | `(before: string, after: string)` | 包裹选中文本                         |
| undo             | `-`                               | 撤销操作                             |
| redo             | `-`                               | 重做操作                             |
| toggleFullscreen | `-`                               | 切换全屏状态                         |
| getValue         | `-`                               | 获取编辑器内容                       |
| setValue         | `(value: string)`                 | 设置编辑器内容                       |
| exportMd         | `-`                               | 导出为 Markdown 文件                 |
| printPreview     | `-`                               | 打开打印预览窗口                     |
| getStats         | `-`                               | 获取字数统计 `{chars, words, lines}` |

## 快捷键

| 快捷键       | 功能        |
| ------------ | ----------- |
| Ctrl+Z       | 撤销        |
| Ctrl+Shift+Z | 重做        |
| Ctrl+Y       | 重做        |
| Ctrl+F       | 查找        |
| Tab          | 插入2个空格 |
| ESC          | 退出全屏    |

## 功能特性

- **富文本工具栏**：支持粗体、斜体、删除线、代码、引用、列表、表格、链接、图片等格式化操作
- **历史记录**：支持撤销/重做，最多保存100步操作历史，快速输入自动合并
- **同步滚动**：分屏模式下编辑器与预览区域同步滚动
- **全屏模式**：支持全屏编辑，按 ESC 退出
- **任务列表**：支持 GFM 任务列表语法
- **代码高亮**：基于 highlight.js 的代码语法高亮
- **实时预览**：编辑模式下实时渲染 Markdown 内容
- **尺寸适配**：支持 xs/sm/md/lg/xl 五种尺寸
- **图片拖拽**：支持拖拽图片到编辑器，自动插入
- **字数统计**：实时显示字数、行数等统计信息
- **查找替换**：支持全文查找和替换
- **Emoji 表情**：内置 6 个分类共 192 个表情
- **目录生成**：自动从标题生成可点击的目录
- **导出打印**：支持导出为 .md 文件和打印预览
- **主题切换**：支持 light/dark/auto 三种主题模式
- **自定义工具栏**：可配置显示哪些工具按钮

## 代码块接管（YdCodeBlock）

开启 `codeBlock` 属性后，预览中的围栏代码块不再输出裸 `<pre><code>`，而是接管为 [YdCodeBlock](/components/code-block) 组件：

- 默认关闭，关闭时输出与旧版本完全一致（仅受 `highlight` 控制的高亮 HTML）。
- 接管后的代码块带行号、复制按钮与语言标签；高亮仍由 `highlight` 属性统一控制，关闭时接管块内也不高亮。
- ` ```mermaid ` 围栏不参与接管，仍走图表水合通道。
- 内容变化重新渲染时，旧接管实例先卸载再提交新 HTML，不会泄漏组件实例。

## Mermaid 图表自动接管

` ```mermaid ` 围栏块会自动渲染为图表（见 [YdMermaid](/components/mermaid)）：

- 先输出代码块占位，解析完成后异步水合为经 DOMPurify 消毒的 SVG；相同代码的渲染结果带模块级缓存（上限 50 条）。
- mermaid 未安装、语法错误或渲染中：保持代码块形态，不抛错。
- 编辑模式下重新渲染会重建占位并再次水合，旧批次异步结果按令牌作废，不会回填过期图。

## 数学公式渲染（KaTeX）

开启 `math` 属性后渲染行内与块级数学公式（流式渲染见 [YdStreamingMarkdown](/components/streaming-markdown)）：

- 定界符：行内 `$..$`、`\(..\)`；块级 `$$..$$`、`\[..\]`（要求定界符在行首）。
- katex 为可选 peer 依赖，仅在 `math` 开启时动态加载，默认路径零体积成本；katex 产物走独立 DOMPurify 白名单消毒。
- 渲染前公式保持 `$x^2$` 原文代码回退，不闪空；katex 未安装或渲染失败时保留回退文本。
- 结果按 `tex + display 模式`缓存（上限 100 条）；未闭合定界符（流式半截）不解析，闭合后自动水合。
- 定界符内侧留白不算公式（如货币文本 `$5 和 $6` 不误伤）；需要字面 `$` 用 `\$` 转义。

## Shiki 高亮引擎（可选）

`highlighter="shiki"` 把代码高亮引擎从 highlight.js 切换为 Shiki（TextMate 语法级精度，与 VS Code 同源）：

- 默认 `'hljs'`，关闭时输出与既有版本完全一致；`highlight: false` 时 shiki 也不生效。
- shiki 为可选 peer 依赖（需 `>=4`），仅在开启时按需加载 core、引擎、主题与所用语言的语法文件，默认路径零体积成本。
- 产物为双主题 CSS 变量（`--shiki-light` / `--shiki-dark`），随容器 `data-theme` 即时切换，无需重渲染。
- 渲染前代码块保持转义纯文本回退；shiki 未安装、语言未收录或渲染失败时保留回退，不抛错。内置 28 种高频语言（`js`/`ts`/`py` 等常见别名自动归一），未收录语言名保持纯文本。
- 产物走独立 DOMPurify 白名单（仅 `pre/code/span` + `class/style/tabindex`），不放宽组件主消毒配置。
- ` ```mermaid ` 围栏不走 shiki，仍走图表水合通道；与 `codeBlock` 同时开启时 shiki 优先。

## 安全

- 组件使用 **DOMPurify** 对渲染的 HTML 进行净化，防御 XSS 攻击。
- **v0.1.41 起**，净化配置中移除 `target` 属性：渲染的链接不再携带 `target="_blank"`，从而防御标签页劫持（tabnabbing / 反向劫持）。如确需在新窗口打开链接，请在内容中自行附加 `rel="noopener noreferrer"` 等安全属性。

## 无障碍

- 渲染失败时的错误条正文走语言包（键 `markdown.renderFailed`），不再写死英文。
- 错误条的关闭按钮唯一内容是装饰性 `×`，因此带 `aria-label`（键 `markdown.dismissError`），且 `×` 本身包在 `aria-hidden="true"` 的 `span` 里——否则读屏会念出「乘号」。

<style scoped>
.demo-box {
  padding: 20px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 8px;
  margin: 16px 0;
  background: var(--vp-c-bg-soft);
}
</style>
