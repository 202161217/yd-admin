# AgentWorkflow Agent 工作流

以紧凑步骤行的形式展示多步骤 Agent 工作流的状态与编排。支持顶部概览条、串行/并行模式、运行中停止、失败重试、待审批通过/拒绝、JSON 高亮（复用 `YdCodeBlock`）与键盘无障碍。

## 基本用法

:::demo

<YdAgentWorkflow :steps="steps" />
:::

## 嵌套步骤

`children` 字段可递归渲染子步骤。

:::demo

<YdAgentWorkflow :steps="nestedSteps" />
:::

<script setup>
import YdAgentWorkflow from '../../src/components/base/agent-workflow/agent-workflow.vue'

const steps = [
  {
    id: 'plan',
    title: '规划',
    description: '拆解任务并确定执行步骤',
    status: 'success',
    duration: 320,
    tokens: 1500,
    input: { task: '调研 Vue 3 状态管理方案' },
    output: { plan: ['对比 Pinia / Vuex', '给出推荐'] },
  },
  {
    id: 'execute',
    title: '执行',
    description: '分别调研候选方案',
    status: 'running',
    duration: 1200,
    tokens: 4200,
    input: { candidates: ['Pinia', 'Vuex'] },
  },
]

const nestedSteps = [
  {
    id: 'root',
    title: '主任务',
    status: 'success',
    children: [
      { id: 'sub1', title: '子任务 1', status: 'success' },
      { id: 'sub2', title: '子任务 2', status: 'warning' },
    ],
  },
]

const parallelSteps = [
  { id: 'pa', title: '搜索资料', mode: 'parallel', status: 'success', summary: '返回 5 条结果', tokens: 800 },
  { id: 'pb', title: '读取文档', mode: 'parallel', status: 'success', summary: '解析 3 个文件', tokens: 1200 },
  { id: 'pc', title: '汇总结论', status: 'running', duration: 900 },
]
</script>

## 并行模式

将步骤的 `mode` 设为 `'parallel'`，步骤将以网格横向排布，并显示「并行」标记，与串行步骤清晰区分。

::::demo

<YdAgentWorkflow :steps="parallelSteps" />
::::

## 概览条

默认显示顶部概览条（整体进度、当前状态、累计耗时与 token），可通过 `show-overview` 关闭。

## 状态操作

按步骤状态自动渲染对应操作按钮，并向上抛出事件，由使用者接管执行：

- 运行中步骤：顶部概览条显示「停止」按钮，触发 `stop`。
- 失败（`error`）步骤：显示「重试」，触发 `retry`。
- 待审批（`approval`）步骤：显示「通过 / 拒绝」，触发 `approve` / `reject`。

操作是否显示可通过 `show-stop`、`retryable`、`approvable` 控制。

## 事件

| 事件名  | 参数    | 触发时机               |
| ------- | ------- | ---------------------- |
| stop    | `step?` | 点击顶部「停止」       |
| retry   | `step`  | 点击失败步骤「重试」   |
| approve | `step`  | 点击待审批步骤「通过」 |
| reject  | `step`  | 点击待审批步骤「拒绝」 |

## 属性

| 属性名          | 类型             | 默认值      | 说明                                             |
| --------------- | ---------------- | ----------- | ------------------------------------------------ |
| steps           | `WorkflowStep[]` | `[]`        | 步骤列表                                         |
| collapsible     | `boolean`        | `true`      | 是否可折叠                                       |
| showOverview    | `boolean`        | `true`      | 是否显示顶部概览条                               |
| showTimeline    | `boolean`        | `false`     | 是否显示底部时间线                               |
| defaultExpanded | `boolean`        | `false`     | 默认展开所有步骤（在**步骤首次非空**时生效一次） |
| size            | `ComponentSize`  | config.size | 尺寸                                             |
| showStop        | `boolean`        | `true`      | 运行中是否显示「停止」按钮                       |
| retryable       | `boolean`        | `true`      | 失败步骤是否提供「重试」入口                     |
| approvable      | `boolean`        | `true`      | 待审批步骤是否提供「通过/拒绝」                  |

`WorkflowStep` 结构：

```ts
interface WorkflowStep {
  id?: string;
  title?: string;
  description?: string;
  status?: "pending" | "running" | "success" | "error" | "warning" | "approval";
  mode?: "serial" | "parallel"; // 排布模式
  summary?: string; // 折叠态紧凑摘要
  statusLabel?: string; // 状态自定义徽标
  compact?: boolean; // 折叠态隐藏摘要
  duration?: number; // 毫秒
  tokens?: number;
  input?: unknown;
  output?: unknown;
  error?: string;
  children?: WorkflowStep[];
  startTime?: number; // 开始时间戳
  endTime?: number; // 结束时间戳
}
```

## 插槽

| 插槽名  | 作用域            | 说明     |
| ------- | ----------------- | -------- |
| icon    | `{ step, index }` | 状态图标 |
| title   | `{ step, index }` | 标题     |
| content | `{ step, index }` | 展开内容 |

## 方法

通过 `ref` 调用：`expandAll()`、`collapseAll()`。

## 无障碍

每个步骤头渲染为 `<button>`（含 `aria-expanded` / `aria-controls`），可用键盘折叠/展开；运行中的步骤会自动展开。
