# Prompts 提示集

独立的提示项集合组件（Ant Design X 的 Prompts 组件对位）。可放在首页、空态、对话中途的「你可能想问」等任意场景复用；`YdChatWelcome` 的建议区内部即由它渲染。

## 基本用法

:::demo

<div style="max-width: 520px;">
  <YdPrompts
    label="你可能想问"
    :items="[
      { text: '帮我写周报', icon: 'edit' },
      { text: '翻译这段话', description: '中英互译' },
      { text: '生成图表', icon: 'chart' }
    ]"
    @select="onSelect"
  />
  <div v-if="selected" style="margin-top: 12px; color: #2563eb;">已选择：{{ selected }}</div>
</div>
:::

<script setup>
import { ref } from 'vue'
import YdPrompts from '../../src/components/base/prompts/prompts.vue'

const selected = ref('')
function onSelect(item) {
  selected.value = item.value ?? item.text
}
</script>

## 竖排列表

`direction="vertical"` 适合侧栏或窄容器里的列表形态。

:::demo

<div style="max-width: 320px;">
  <YdPrompts
    direction="vertical"
    :items="[
      { text: '总结这份文档', icon: 'file', description: '提取要点与结论' },
      { text: '继续上次对话', icon: 'history' },
      { text: '新建空白会话', icon: 'plus' }
    ]"
  />
</div>
:::

## 属性

| 属性名    | 类型                   | 默认值  | 说明                                       |
| --------- | ---------------------- | ------- | ------------------------------------------ |
| items     | `PromptItem[]`         | `[]`    | 提示项列表                                 |
| label     | `string`               | `''`    | 分组标签（同时作为 list 的可访问名称）     |
| disabled  | `boolean`              | `false` | 禁用全部提示项（流式/加载中锁定交互）      |
| direction | `'wrap' \| 'vertical'` | `wrap`  | 排列方向：wrap 横排卡片，vertical 竖排列表 |

### PromptItem

| 字段        | 类型     | 说明                        |
| ----------- | -------- | --------------------------- |
| text        | `string` | 展示文本（必填）            |
| value       | `string` | 选中时回传的值，缺省为 text |
| icon        | `string` | 图标名称                    |
| description | `string` | 次要说明文字                |

## 事件

| 事件名 | 参数                 | 说明       |
| ------ | -------------------- | ---------- |
| select | `(item: PromptItem)` | 点击提示项 |

## 与 YdChatWelcome 的关系

`YdChatWelcome` 的 `suggestions` 是 `string[]` 快捷形态，内部会转换成 `PromptItem[]` 交给 `YdPrompts` 渲染。需要富信息（图标、说明、独立 value）或非欢迎态复用时，直接使用 `YdPrompts`。
