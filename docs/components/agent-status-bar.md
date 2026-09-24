# AgentStatusBar Agent 运行状态条

用于常驻展示 Agent 整体运行状态、进度、耗时与 token，并提供停止按钮。常与 `YdAgentWorkflow` 搭配使用。

## 基本用法

::::demo

<YdAgentStatusBar status="running" title="分析数据" :current-step="2" :total-steps="5" :progress="40" :duration="3200" :tokens="1500" />
::::

## 状态与停止

`status` 支持 `pending`、`running`、`success`、`error`、`warning`、`approval`。仅 `running` 状态显示停止按钮，点击触发 `stop` 事件。

::::demo

<YdAgentStatusBar status="success" title="执行完成" :progress="100" />
::::

## 属性

| 属性名      | 类型            | 默认值      | 说明             |
| ----------- | --------------- | ----------- | ---------------- |
| status      | `StepStatus`    | `'pending'` | 当前状态         |
| title       | `string`        | `''`        | 标题文案         |
| statusLabel | `string`        | `''`        | 状态徽标文案     |
| progress    | `number`        | `undefined` | 进度百分比 0-100 |
| currentStep | `number`        | `0`         | 当前完成步骤数   |
| totalSteps  | `number`        | `0`         | 总步骤数         |
| duration    | `number`        | `0`         | 已执行耗时(ms)   |
| tokens      | `number`        | `0`         | 消耗 token       |
| showDetail  | `boolean`       | `true`      | 是否显示详情     |
| showStop    | `boolean`       | `true`      | 是否显示停止按钮 |
| size        | `ComponentSize` | config.size | 尺寸             |

## 事件

| 事件名 | 参数 | 说明     |
| ------ | ---- | -------- |
| stop   | `()` | 停止执行 |

## 无障碍

根元素为 `role="status"`，运行中带 `aria-busy="true"`；停止按钮有 `aria-label`。
