<script setup>
import { ref } from 'vue'
import YdButton from '../../src/components/base/button/button.vue'
import YdCopilot from '../../src/components/base/copilot/copilot.vue'

const open = ref(false)
const popover = ref(false)
const slotOpen = ref(false)

const messages = [
  { id: 'm1', role: 'user', content: '帮我看看这个报错' },
  { id: 'm2', role: 'assistant', content: '把完整的堆栈贴出来，我先定位抛出点。' },
]

function onSend(content) {
  console.log('send:', content)
}
</script>

# Copilot AI 助手浮层

右下角悬浮球 + 展开面板，把 AI 助手挂到任意页面角落。

不传默认插槽时**内置「ChatPage + PromptInput」组合**——业务只需给数据，不用自己拼装；需要完全自定义时用默认插槽接管面板内容。

## 基本用法（零拼装）

不写插槽即为内置组合：面板里就是一个去掉侧边栏的 `YdChatPage`。

:::demo

<div>
  <YdButton variant="primary" @click="open = true">打开 Copilot</YdButton>
  <YdButton style="margin-left: 8px" @click="popover = true">打开 popover 变体</YdButton>
</div>

<YdCopilot
v-model="open"
title="AI 助手"
:messages="messages"
:show-trigger="false"
@send="onSend"
/>

<YdCopilot
v-model="popover"
variant="popover"
title="快捷问答"
:messages="messages"
:show-trigger="false"
@send="onSend"
/>

:::

## 插槽模式（完全接管）

只要提供了默认插槽，内置组合就不再渲染，面板内容与滚动行为完全由业务决定。此时标题栏（标题 + 关闭按钮）由 Copilot 自己渲染。

:::demo

<div>
  <YdButton @click="slotOpen = true">打开插槽模式</YdButton>
</div>

<YdCopilot v-model="slotOpen" title="自定义面板" :show-trigger="false">
  <div style="padding: 16px">
    <p style="margin: 0 0 12px">面板内容由默认插槽提供。</p>
    <YdButton size="small" @click="slotOpen = false">关闭</YdButton>
  </div>
</YdCopilot>

:::

## 属性

| 属性名           | 类型                   | 默认值     | 说明                                                             |
| ---------------- | ---------------------- | ---------- | ---------------------------------------------------------------- |
| modelValue       | `boolean`              | `false`    | 展开状态（`v-model`）                                            |
| title            | `string`               | `''`       | 标题（缺省取 `copilot.title` 文案）                              |
| variant          | `'panel' \| 'popover'` | `'panel'`  | 展开形态：右侧全高抽屉 / 右下角悬浮卡片                          |
| width            | `number`               | `420`      | `panel` 宽度、`popover` 最大宽度（px）。移动端（≤768px）一律全宽 |
| closeOnOverlay   | `boolean`              | `true`     | 点击遮罩（`panel`）或卡片外部（`popover`）关闭                   |
| closeOnEsc       | `boolean`              | `true`     | 按 `Esc` 关闭                                                    |
| showTrigger      | `boolean`              | `true`     | 是否渲染右下角悬浮触发球                                         |
| showHeader       | `boolean`              | `true`     | 是否渲染自带标题栏；**内置组合下强制不渲染**（见下）             |
| messages         | `ChatPageMessage[]`    | `[]`       | 会话消息（内置组合）                                             |
| streaming        | `boolean`              | `false`    | 流式态（内置组合）                                               |
| streamingContent | `string`               | `''`       | 流式正文（内置组合）                                             |
| placeholder      | `string`               | `''`       | 输入框占位（内置组合）                                           |
| disabled         | `boolean`              | `false`    | 禁用输入（内置组合）                                             |
| model            | `string`               | `''`       | 当前模型名（内置组合）                                           |
| models           | `string[]`             | `[]`       | 可选模型列表；**非空时**内置组合才显示模型选择器                 |
| size             | `ComponentSize`        | `'medium'` | 尺寸档位（内置组合，透传 `YdChatPage`）                          |

> `messages` 及以下的属性只在**未提供默认插槽**时生效。需要侧边栏、多选、Artifact 工作区等更强能力时，请改用默认插槽自行组合 `YdChatPage`。

### 关于标题栏

- **插槽模式**：Copilot 渲染自己的标题栏（标题 + 关闭按钮），`showHeader: false` 可关掉。
- **内置组合**：自带标题栏**一律不渲染**，标题与关闭按钮并入 `YdChatPage` 自己的头部（关闭按钮注入其 `header-right` 插槽），避免出现上下两条标题栏。

## 事件

| 事件名            | 参数                               | 说明                                      |
| ----------------- | ---------------------------------- | ----------------------------------------- |
| update:modelValue | `(open: boolean)`                  | 展开状态变化                              |
| open              | —                                  | 面板打开后触发                            |
| close             | —                                  | 面板关闭后触发                            |
| send              | `(content: string, files: File[])` | 内置组合的发送事件（转发自 `YdChatPage`） |
| stop              | —                                  | 内置组合的停止事件                        |
| regenerate        | `(messageId: string)`              | 内置组合的重新生成事件                    |
| select-model      | `(name: string)`                   | 内置组合的模型切换事件                    |

## 插槽

| 插槽名  | 说明                                                        |
| ------- | ----------------------------------------------------------- |
| default | 面板内容。**提供后不再渲染内置 ChatPage**，完全接管面板内容 |

## 暴露

| 名称       | 说明                             |
| ---------- | -------------------------------- |
| focusFirst | 聚焦面板内首个可聚焦元素（a11y） |
| open       | 打开面板                         |
| close      | 关闭面板                         |

## 无障碍

- 悬浮球：`aria-label`、`aria-haspopup="dialog"`，`aria-expanded` 随展开状态翻转。
- 面板：`role="dialog"` + `aria-modal="true"` + `aria-label`（取 `title`）。
- 焦点管理：打开时焦点移入面板内**首个可聚焦元素**（WAI-ARIA dialog pattern），关闭时**归还悬浮球**；`Tab` / `Shift+Tab` 在面板内圈闭（复用 `useFocusTrap`，与 `YdDrawer` / `YdModal` 同一实现）。
- `Esc` 关闭可通过 `closeOnEsc: false` 关闭。

## 主题与动效

- 悬浮球底色走 `--yd-ai-gradient`，投影光晕走 `--yd-ai-float-glow` / `--yd-ai-float-glow-strong`（呼吸动画的两个端点），不硬编码品牌色。
- 面板底色走 `--yd-color-bg-elevated`、遮罩走 `--yd-overlay-bg`，与 `YdDrawer` / `YdModal` 一致，深浅色主题自动跟随。
- 动效时长/缓动走 `--yd-motion-*` token，`prefers-reduced-motion` 下呼吸与滑入动画关闭。
