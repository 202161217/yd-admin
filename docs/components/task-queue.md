# TaskQueue Agent 任务队列

Agent 待执行 / 执行中任务的队列面板。与 [YdAgentWorkflow](./agent-workflow) 的分工：

- **YdAgentWorkflow**：只读的**执行过程**展示（步骤流、并行分支、审批、重试）；
- **TaskQueue**：可操作的**任务清单**管理（排队态、取消、失败重试、进度）。

典型场景是「用户一次性提交多个任务」——队列负责等待与调度，单个任务的执行细节交给 workflow。

## 基本用法

```vue
<script setup>
import { YdTaskQueue } from "yd-admin";
import type { TaskQueueItem } from "yd-admin";

const items = ref<TaskQueueItem[]>([
  { id: "t1", title: "抓取文档", status: "queued" },
  { id: "t2", title: "生成摘要", status: "running", progress: 42 },
  { id: "t3", title: "同步索引", status: "failed", error: "连接超时" },
]);
</script>

<template>
  <YdTaskQueue :items="items" @cancel="onCancel" @retry="onRetry" />
</template>
```

## 属性

| 属性名      | 类型              | 默认值      | 说明                                 |
| ----------- | ----------------- | ----------- | ------------------------------------ |
| items       | `TaskQueueItem[]` | `[]`        | 队列项（按传入顺序展示，组件不重排） |
| title       | `string`          | `''`        | 面板标题（缺省走 i18n）              |
| cancellable | `boolean`         | `true`      | 是否允许取消排队中 / 执行中的任务    |
| retryable   | `boolean`         | `true`      | 是否允许重试失败任务                 |
| size        | `ComponentSize`   | config.size | 尺寸                                 |

## 事件

| 事件名 | 参数           | 说明                                         |
| ------ | -------------- | -------------------------------------------- |
| cancel | `(id: string)` | 取消任务（仅 `queued` / `running` 项有按钮） |
| retry  | `(id: string)` | 重试任务（仅 `failed` 项有按钮）             |

## 插槽

| 插槽名 | 参数 | 说明     |
| ------ | ---- | -------- |
| empty  | —    | 空态内容 |

## 类型

```ts
type TaskQueueStatus = "queued" | "running" | "done" | "failed" | "cancelled";

interface TaskQueueItem {
  id: string;
  title: string;
  description?: string;
  status?: TaskQueueStatus; // 缺省按 queued 处理
  progress?: number; // 0~100，仅 running 时渲染进度条
  error?: string; // failed 时展示
}
```

## 无障碍

- 进度条为 `role="progressbar"` + `aria-valuemin/max/now`；
- 取消 / 重试按钮的 `aria-label` 含任务标题（多个同名操作可区分）；
- 按钮均有 `:focus-visible` 焦点环。
