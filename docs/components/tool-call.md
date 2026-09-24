# ToolCall 工具调用

用于展示 AI 工具调用（function call）的进度、输入/输出与审批操作。

## 基本用法

:::demo

<div style="max-width: 420px;">
  <YdToolCall tool-name="web_search" subtitle="搜索：Vue 3 最佳实践" status="success" :input="{ query: 'Vue 3 SSR best practices' }" :output="{ results: 5 }" />
</div>
:::

## 状态与审批

`status` 支持 `pending`、`running`、`success`、`error`、`approval`。`approval` 状态会显示「同意 / 拒绝」按钮并触发对应事件。

:::demo

<div style="max-width: 420px;">
  <YdToolCall
    tool-name="delete_record"
    status="approval"
    :input="{ id: 42 }"
    @approve="onApprove"
    @reject="onReject"
  />
</div>
:::

<script setup>
import YdToolCall from '../../src/components/base/tool-call/tool-call.vue'

function onApprove() {
  console.log('同意执行')
}

function onReject() {
  console.log('拒绝执行')
}
</script>

## 属性

| 属性名          | 类型                                                           | 默认值      | 说明             |
| --------------- | -------------------------------------------------------------- | ----------- | ---------------- |
| toolName        | `string`                                                       | -           | 工具名称（必填） |
| index           | `number`                                                       | -           | 序号（显示徽标） |
| subtitle        | `string`                                                       | `''`        | 副标题           |
| status          | `'pending' \| 'running' \| 'success' \| 'error' \| 'approval'` | `'success'` | 工具状态         |
| input           | `Record<string, unknown> \| string`                            | -           | 输入参数         |
| output          | `Record<string, unknown> \| string`                            | -           | 输出结果         |
| error           | `string`                                                       | `''`        | 错误信息         |
| duration        | `number`                                                       | `0`         | 执行耗时（毫秒） |
| size            | `ComponentSize`                                                | config.size | 尺寸             |
| defaultExpanded | `boolean`                                                      | `false`     | 是否默认展开     |
| collapsible     | `boolean`                                                      | `true`      | 是否可折叠       |

## 事件

| 事件名  | 参数 | 说明     |
| ------- | ---- | -------- |
| approve | `()` | 审批同意 |
| reject  | `()` | 审批拒绝 |

## 无障碍

折叠头部渲染为 `<button>` 并带有 `aria-expanded` / `aria-controls`，可使用键盘 Tab 聚焦、Enter/Space 展开/折叠。
