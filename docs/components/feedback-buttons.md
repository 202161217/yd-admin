# FeedbackButtons 反馈按钮

AI 消息底部的反馈操作条，提供点赞/点踩（含反馈表单）、复制、分享、收藏、重新生成等操作按钮。

## 基本用法

:::demo

<div style="max-width: 320px;">
  <YdFeedbackButtons
    :liked="liked"
    content="这是一段示例内容"
    showShare
    showBookmark
    showRegenerate
    showFeedbackForm
    @like="onLike"
  />
</div>
:::

<script setup>
import { ref } from 'vue'
import YdFeedbackButtons from '../../src/components/base/feedback-buttons/feedback-buttons.vue'

const liked = ref(null)
function onLike(value) {
  liked.value = value
}
</script>

## 属性

| 属性名           | 类型              | 默认值  | 说明                     |
| ---------------- | ----------------- | ------- | ------------------------ |
| liked            | `boolean \| null` | `null`  | 是否已点赞               |
| bookmarked       | `boolean`         | `false` | 是否已收藏               |
| showLike         | `boolean`         | `true`  | 显示点赞按钮             |
| showDislike      | `boolean`         | `true`  | 显示点踩按钮             |
| showCopy         | `boolean`         | `true`  | 显示复制按钮             |
| showShare        | `boolean`         | `false` | 显示分享按钮             |
| showBookmark     | `boolean`         | `false` | 显示收藏按钮             |
| showRegenerate   | `boolean`         | `false` | 显示重新生成按钮         |
| showDivider      | `boolean`         | `true`  | 显示分隔线               |
| showFeedbackForm | `boolean`         | `false` | 点踩后显示反馈表单       |
| content          | `string`          | `''`    | 复制按钮要复制的内容     |
| size             | `ComponentSize`   | config  | 尺寸（默认取自全局配置） |

### 尺寸档位

`size` 决定按钮盒与图标尺寸（R11-2 起该映射由组件内 `SIZE_GEOMETRY` 表给出，
不再是 CSS 规则）：

| size   | 按钮盒 | 图标 |
| ------ | ------ | ---- |
| mini   | 24px   | 12px |
| small  | 26px   | 14px |
| medium | 28px   | 14px |
| large  | 32px   | 16px |

## 事件

| 事件名     | 参数                       | 说明         |
| ---------- | -------------------------- | ------------ |
| like       | `(value: boolean \| null)` | 点赞状态变化 |
| dislike    | `-`                        | 点踩         |
| copy       | `(content: string)`        | 复制内容     |
| share      | `-`                        | 分享         |
| bookmark   | `(value: boolean)`         | 收藏状态变化 |
| regenerate | `-`                        | 重新生成     |
| feedback   | `(text: string)`           | 提交反馈文本 |

## 无障碍

每个按钮具备 `aria-label`/`title` 与 `aria-pressed`（点赞/收藏）；点踩按钮通过 `aria-controls`/`aria-expanded` 与反馈面板关联；反馈面板为 `role="dialog"`。

## 内部实现

本组件的按钮与反馈浮层由两个**库内部共享基件**渲染，二者不对外导出：

- `YdAiActionButton` —— 图标按钮（模板 + hover/active/focus/disabled 样式 + 几何参数）。
  盒尺寸 / 图标尺寸 / 圆角由 prop 传入，且取值是**尺寸令牌**而非 px 数字
  （`--yd-ai-control-*` / `--yd-ai-icon-*` / `--yd-ai-radius-sm`），主题与密度切换时有得改。
  本组件按 `size` 档位取几何（mini/small/medium/large → 见 `SIZE_GEOMETRY`），
  其中 `large` 档与 `YdMessageActions` 的几何**完全一致**（32px 盒 / 16px 图标 /
  `--yd-ai-radius-sm` 圆角）——两处不再各写一份数值、靠注释互相提醒。
  `aria-pressed` 为「不传即不输出」语义：复制 / 重新生成这类一次性动作
  按钮不会被渲染成切换按钮。
- `YdAiFeedbackPanel` —— 反馈浮层（textarea + 提交），受控 `open`。

复制逻辑由组合式 `useCopyAction` 承担（详见 composables 文档），
「已复制」反馈态、`resetDelay` 自动复位、重复点击重置计时均由它统一处理。
