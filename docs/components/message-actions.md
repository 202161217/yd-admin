# MessageActions 消息操作

AI 消息旁的操作按钮组，提供复制、重新生成、编辑三项操作；可选开启反馈入口（点赞 / 点踩 + 反馈浮层）。

## 基本用法

:::demo

<div style="max-width: 200px;">
  <YdMessageActions
    content="需要复制的正文内容"
    showEdit
    @copy="onCopy"
    @regenerate="onRegenerate"
    @edit="onEdit"
  />
  <div v-if="action" style="margin-top: 12px; color: #2563eb;">触发：{{ action }}</div>
</div>
:::

## 带反馈入口

`showFeedback` 默认关闭，开启后追加点赞 / 点踩按钮，点踩会展开反馈浮层。

:::demo

<div style="max-width: 260px;">
  <YdMessageActions
    content="需要复制的正文内容"
    show-feedback
    @like="onLike"
    @dislike="onDislike"
    @feedback="onFeedback"
  />
  <div v-if="action" style="margin-top: 12px; color: #2563eb;">触发：{{ action }}</div>
</div>
:::

<script setup>
import { ref } from 'vue'
import YdMessageActions from '../../src/components/base/message-actions/message-actions.vue'

const action = ref('')
function onCopy(content) {
  action.value = `copy: ${content}`
}
function onRegenerate() {
  action.value = 'regenerate'
}
function onEdit() {
  action.value = 'edit'
}
function onLike(value) {
  action.value = `like: ${value}`
}
function onDislike() {
  action.value = 'dislike'
}
function onFeedback(text) {
  action.value = `feedback: ${text}`
}
</script>

## 属性

| 属性名           | 类型              | 默认值  | 说明                                                            |
| ---------------- | ----------------- | ------- | --------------------------------------------------------------- |
| content          | `string`          | `''`    | 待复制/操作的正文内容                                           |
| showCopy         | `boolean`         | `true`  | 显示复制按钮                                                    |
| showRegenerate   | `boolean`         | `true`  | 显示重新生成按钮                                                |
| showEdit         | `boolean`         | `false` | 显示编辑按钮                                                    |
| showFeedback     | `boolean`         | `false` | 显示反馈入口（点赞 / 点踩 + 反馈浮层），默认关闭                |
| liked            | `boolean \| null` | `null`  | 是否已点赞（受控，仅在 `showFeedback` 时生效；`null` 为未表态） |
| versionCount     | `number`          | `1`     | 版本总数（R15）。> 1 时渲染 `< 2/3 >` 切换器                    |
| versionIndex     | `number`          | `0`     | 当前活动版本下标（0 起，越界/非数会被夹取）                     |
| versionsDisabled | `boolean`         | `false` | 禁用版本切换。**流式进行中必须置 `true`**                       |

## 事件

| 事件名         | 参数                       | 说明                            |
| -------------- | -------------------------- | ------------------------------- |
| copy           | `(content: string)`        | 复制成功                        |
| regenerate     | `-`                        | 重新生成                        |
| edit           | `-`                        | 编辑                            |
| like           | `(value: boolean \| null)` | 点赞（`null` 表示取消）         |
| dislike        | `-`                        | 点踩（同时展开反馈浮层）        |
| feedback       | `(text: string)`           | 提交反馈                        |
| version-change | `(index: number)`          | 切换版本（R15），参数为目标下标 |

## 多版本切换器（R15）

`versionCount > 1` 时，操作区末尾会多出一组 `< 2/3 >`：左箭头 / 计数 / 右箭头。
计数用等宽字体 + 定宽渲染，`9/10 → 10/10` 时不会顶动两侧按钮。

- **首版禁用「上一版」、末版禁用「下一版」**，不会派发越界下标；
- 分组带 `aria-label`（含当前 / 总数），计数区 `aria-live="polite"`；
- ⚠️ **流式进行中必须传 `versionsDisabled`**：此时切换会让后续增量写进刚切过去的
  旧版本，把那一版的内容污染掉。`useChat().switchVersion` 在流式期间也会直接拒绝。

## 无障碍

每个按钮具备 `aria-label`/`title`（复制状态会切换为“已复制”文案）；图标默认 `aria-hidden`。
点赞 / 点踩按钮为切换语义，输出 `aria-pressed`；点踩按钮另以 `aria-controls` / `aria-expanded`
关联反馈浮层。一次性动作按钮（复制 / 重新生成 / 编辑）**不输出** `aria-pressed`。

## 内部实现

按钮与反馈浮层由库内部共享基件 `YdAiActionButton`（图标按钮）与 `YdAiFeedbackPanel`
（反馈浮层）渲染，与 `YdFeedbackButtons` 共用同一份实现；复制逻辑由组合式
`useCopyAction` 承担。两个基件均不对外导出。本组件传入的几何为尺寸令牌
`--yd-ai-control`(32px) 盒 / `--yd-ai-icon`(16px) 图标 / `--yd-ai-radius-sm` 圆角，
与 `YdFeedbackButtons` 的 `large` 档**完全一致**（其余档位更小，随 `size` 收缩），
渲染结构完全一致。
