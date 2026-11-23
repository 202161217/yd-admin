# PromptInput AI 提示词输入框

用于输入 AI 提示词的组件，支持流式输出的停止按钮、附件拖拽/粘贴上传，以及斜杠命令菜单。

## 结构

组件为**两行式**布局，所有按钮统一收敛在底部一行：

```
┌──────────────────────────────────────────┐
│  文本域（独占整行，自动增高）             │
│                                          │
│  [📎] [slot: toolbar 业务工具]      [↑]  │  ← 底部操作栏
└──────────────────────────────────────────┘
```

- **上行**：文本域独占全宽，拖动/粘贴/点击回形针均可添加附件；已添加的附件 chip 显示在文本域上方、输入卡内部。
- **下行**：左侧依次是**附件按钮**与 `toolbar` 插槽（可放模型选择、权限、用量等业务控件）；右侧是发送 / 停止按钮。
- 附件按钮与工具栏**同一尺度（28px）**；发送/停止为 32px 的圆形主操作。
- **容器本身没有任何聚焦特效**（无主色描边、无外扩 ring）；键盘可达性由文本域自身的 `:focus-visible` 描边承担，鼠标点击不出现。

### 视觉规范

| 项           | 取值               | 说明                                                           |
| ------------ | ------------------ | -------------------------------------------------------------- |
| 容器圆角     | `12px`             | `--yd-prompt-input-radius`，对齐 AI 标尺「大容器/输入框」档    |
| 内部控件圆角 | `6px`              | `--yd-prompt-input-radius-inner`，比容器更小一档成体系         |
| 文本域高度   | `min-height: 40px` | 约两行呼吸感，不是"刚好一行"的细缝                             |
| 单行总高     | 约 `90px`          | 4 + 40(文本域) + 4 + 32(按钮行) + 4 + 2(描边)                  |
| 聚焦表现     | **无**             | 容器不响应 `:focus-within`；仅文本域 `:focus-visible` 有细描边 |
| 文字选中     | 主色 20% 底        | `::selection`，替代各端不一致的系统蓝                          |
| 光标         | 主色               | `caret-color`                                                  |

> 附件 chip 渲染在输入卡**内部**（文本域上方，比容器深一档的底色），
> 不是与输入卡并列的另一张卡 —— 与 ChatGPT / Claude 的作曲卡一致。

### 工具栏内放 ModelSelector

`toolbar` 插槽里的控件需与附件按钮同为 **28px**。`YdModelSelector` 传 `size="small"`
即对齐这一尺度；同时建议关掉信息区（`show-info` 默认 `false`），
否则模型说明卡会把底栏撑高。

```vue
<YdPromptInput v-model="text">
  <template #toolbar>
    <YdModelSelector v-model="model" :options="models" size="small" />
  </template>
</YdPromptInput>
```

## 基本用法

:::demo

<div style="max-width: 500px;">
  <YdPromptInput @submit="handleSubmit" />
</div>
:::

## 流式输出与停止

流式输出时传入 `streaming`，组件会在发送按钮位置显示停止按钮（点击触发 `stop` 事件）。

:::demo

<div style="max-width: 500px;">
  <YdPromptInput streaming :files="[]" @stop="onStop" />
</div>
:::

## 斜杠命令

传入 `commands` 后，在输入框内输入 `/` 会弹出命令菜单，支持方向键/回车/ Tab 选中、Esc 关闭；选中后插入 `/{key} ` 并触发 `command` 事件。

:::demo

<div style="max-width: 500px;">
  <YdPromptInput
    :commands="commands"
    @submit="handleSubmit"
    @command="handleCommand"
  />
</div>
:::

## 上下文引用（@ 引用）

传入 `contextItems` 后启用 @ 引用：输入框内输入 `@`（或点击工具行的引用按钮）弹出候选项菜单，键盘选中后该词从输入文本中移除、以 chip 形态固定在输入区顶部，并触发 `update:context` / `select-context`。chip 可单独移除，选中与移除都会同步给父组件 —— 这是把「要发给模型的知识」从自由文本里结构化出来的通道。

:::demo

<div style="max-width: 500px;">
  <YdPromptInput
    v-model:context="selectedContext"
    :context-items="contextItems"
    :context-length="128"
    placeholder="输入 @ 引用文件，或 / 使用命令"
    :commands="commands"
    @submit="handleSubmit"
  />
</div>
:::

`contextLength`（千 token，与 `ModelMeta.context_length` 同单位）传入后，底部控件行会显示 [YdTokenCounter](/components/token-counter) 上下文占用条 —— token 数随输入文本与已选引用实时估算，占用率超 75% / 90% 时自动转警示色。

## 附件上传

`files` / `update:files` 双向绑定附件列表，支持点击回形针选择、拖拽文件和粘贴图片（剪贴板无文本时作为附件追加）。

:::demo

<div style="max-width: 500px;">
  <YdPromptInput v-model:files="files" @submit="handleSubmit" />
</div>
:::

<script setup>
import { ref } from 'vue'
import YdPromptInput from '../../src/components/base/prompt-input/prompt-input.vue'

const files = ref([])
const selectedContext = ref([])

const commands = [
  { key: 'summarize', label: '总结对话', description: 'Summarize the conversation' },
  { key: 'translate', label: '翻译文本', description: 'Translate text' },
  { key: 'extract', label: '提取要点', description: 'Extract key points' },
]

const contextItems = [
  { key: 'report.md', label: 'report.md', description: '季度报告', icon: 'doc-file' },
  { key: 'data.csv', label: 'data.csv', description: '销售数据', icon: 'spreadsheet-file' },
  { key: 'spec.pdf', label: 'spec.pdf', description: '产品规格', icon: 'pdf-file' },
  { key: 'architecture.png', label: 'architecture.png', description: '架构图', icon: 'image-file' },
]

function handleSubmit(value, submittedFiles = files.value) {
  console.log('提交:', value, submittedFiles)
}

function handleCommand(command) {
  console.log('选中命令:', command.key)
}

function onStop() {
  console.log('停止生成')
}
</script>

## 属性

| 属性名             | 类型                  | 默认值                           | 说明                                         |
| ------------------ | --------------------- | -------------------------------- | -------------------------------------------- |
| modelValue         | `string`              | `''`                             | 输入内容（v-model）                          |
| files              | `File[]`              | `[]`                             | 附件列表（v-model:files，真实 File 对象）    |
| size               | `ComponentSize`       | `config.size`                    | 尺寸                                         |
| placeholder        | `string`              | `''`                             | 占位符                                       |
| disabled           | `boolean`             | `false`                          | 是否禁用                                     |
| streaming          | `boolean`             | `false`                          | 是否流式输出中（显示停止按钮）               |
| allowAttachments   | `boolean`             | `true`                           | 是否允许附件                                 |
| allowMultipleFiles | `boolean`             | `true`                           | 是否允许多选文件                             |
| fileTypes          | `string`              | `'image/*,.pdf,.doc,.docx,.txt'` | 接受的文件类型                               |
| submitOnEnter      | `boolean`             | `true`                           | 是否按 Enter 提交                            |
| autoResize         | `boolean`             | `true`                           | 是否自动增高                                 |
| maxRows            | `number`              | `6`                              | 最大行数                                     |
| showStop           | `boolean`             | `true`                           | 流式输出时是否显示停止按钮                   |
| stopLabel          | `string`              | `''`                             | 停止按钮的 aria-label/title                  |
| commands           | `PromptCommand[]`     | `[]`                             | 斜杠命令（传入后启用菜单）                   |
| commandTrigger     | `string`              | `'/'`                            | 命令触发前缀                                 |
| contextItems       | `PromptContextItem[]` | `[]`                             | @ 引用候选项（传入后启用 @ 引用）            |
| contextTrigger     | `string`              | `'@'`                            | 引用触发前缀                                 |
| context            | `PromptContextItem[]` | `-`                              | 已选引用（v-model:context）                  |
| contextLength      | `number`              | `-`                              | 模型上下文窗口（千 token），传入后显示占用条 |

`PromptCommand` 结构：

```ts
interface PromptCommand {
  key: string; // 命令标识（不含前缀，如 "summarize"）
  label: string; // 显示名称
  description?: string; // 描述
  icon?: string; // 可选图标名
}
```

`PromptContextItem` 结构：

```ts
interface PromptContextItem {
  key: string; // 引用标识（不含前缀，如 "report.md"）
  label: string; // 显示名称
  description?: string; // 描述（类型 / 路径等）
  icon?: string; // 可选图标名
}
```

## 事件

| 事件名            | 参数                             | 说明         |
| ----------------- | -------------------------------- | ------------ |
| update:modelValue | `(value: string)`                | 输入变化     |
| update:files      | `(files: File[])`                | 附件变化     |
| submit            | `(value: string, files: File[])` | 提交         |
| stop              | `()`                             | 点击停止生成 |
| focus             | `(event: FocusEvent)`            | 聚焦         |
| blur              | `(event: FocusEvent)`            | 失焦         |
| command           | `(command: PromptCommand)`       | 选中斜杠命令 |
| update:context    | `(items: PromptContextItem[])`   | 已选引用变化 |
| select-context    | `(item: PromptContextItem)`      | 选中一条引用 |

## 插槽

| 插槽名  | 说明                                   |
| ------- | -------------------------------------- |
| toolbar | 输入框下方的工具栏区域（发送按钮左侧） |
