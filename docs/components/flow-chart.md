# FlowChart 流程图

用于展示流程图和关系图的组件。

<script setup lang="ts">
</script>

## 基本用法

一个完整的订单处理流程，展示 `autoFit` 自动适配画布、分支路由、图标和颜色标记。

:::demo

```vue
<template>
  <div
    style="border: 1px solid var(--yd-border-color, #d9d9d9); border-radius: 8px; overflow: hidden"
  >
    <YdFlowChart :nodes="nodes" :connections="connections" :autoFit="true" readonly />
  </div>
</template>

<script setup>
const nodes = [
  {
    id: "1",
    label: "下单",
    type: "terminal",
    x: 0,
    y: 155,
    width: 100,
    height: 40,
    color: "#e6f7ff",
    borderColor: "#1890ff",
    icon: "📝",
  },
  {
    id: "2",
    label: "库存检查",
    type: "diamond",
    x: 160,
    y: 130,
    width: 90,
    height: 90,
    color: "#fffbe6",
    borderColor: "#faad14",
    icon: "📦",
  },
  {
    id: "3",
    label: "支付处理",
    type: "rect",
    x: 330,
    y: 65,
    width: 110,
    height: 56,
    color: "#f6ffed",
    borderColor: "#52c41a",
    icon: "💳",
  },
  {
    id: "4",
    label: "缺货通知",
    type: "rect",
    x: 330,
    y: 245,
    width: 110,
    height: 56,
    color: "#fff0f6",
    borderColor: "#eb2f96",
    icon: "📢",
  },
  {
    id: "5",
    label: "安排发货",
    type: "rect",
    x: 500,
    y: 65,
    width: 100,
    height: 56,
    color: "#f6ffed",
    borderColor: "#52c41a",
    icon: "🚚",
  },
  {
    id: "6",
    label: "完成",
    type: "terminal",
    x: 660,
    y: 63,
    width: 100,
    height: 40,
    color: "#f0f5ff",
    borderColor: "#2f54eb",
    icon: "✅",
  },
  {
    id: "7",
    label: "已关闭",
    type: "terminal",
    x: 500,
    y: 247,
    width: 100,
    height: 40,
    color: "#fff2e8",
    borderColor: "#fa541c",
    icon: "❌",
  },
];

const connections = [
  { id: "c1", from: "1", to: "2" },
  { id: "c2", from: "2", to: "3", label: "有货", color: "#52c41a" },
  { id: "c3", from: "2", to: "4", label: "缺货", color: "#eb2f96", dashed: true },
  { id: "c4", from: "3", to: "5", label: "支付成功", color: "#52c41a" },
  { id: "c5", from: "5", to: "6" },
  { id: "c6", from: "4", to: "7" },
];
</script>
```

:::

## 判断分支

菱形判断节点的分支路由演示。多个出口会自动分散到不同边沿（水平/垂直交错），出口处有小圆点标记。

:::demo

```vue
<template>
  <div
    style="border: 1px solid var(--yd-border-color, #d9d9d9); border-radius: 8px; overflow: hidden"
  >
    <YdFlowChart :nodes="nodes" :connections="connections" :autoFit="true" readonly />
  </div>
</template>

<script setup>
const nodes = [
  {
    id: "1",
    label: "审批开始",
    type: "terminal",
    x: 0,
    y: 145,
    width: 110,
    height: 40,
    color: "#e6f7ff",
    borderColor: "#1890ff",
  },
  {
    id: "2",
    label: "部门审批",
    type: "diamond",
    x: 170,
    y: 120,
    width: 90,
    height: 90,
    color: "#fffbe6",
    borderColor: "#faad14",
  },
  {
    id: "3",
    label: "财务审核",
    type: "diamond",
    x: 370,
    y: 50,
    width: 90,
    height: 90,
    color: "#fff7e6",
    borderColor: "#fa8c16",
  },
  {
    id: "4",
    label: "通过",
    type: "rect",
    x: 560,
    y: 20,
    width: 100,
    height: 56,
    color: "#f6ffed",
    borderColor: "#52c41a",
  },
  {
    id: "5",
    label: "退回修改",
    type: "rect",
    x: 560,
    y: 110,
    width: 100,
    height: 56,
    color: "#fff0f6",
    borderColor: "#eb2f96",
  },
  {
    id: "6",
    label: "驳回",
    type: "rect",
    x: 370,
    y: 240,
    width: 100,
    height: 56,
    color: "#fff2e8",
    borderColor: "#fa541c",
  },
  {
    id: "7",
    label: "打款",
    type: "rect",
    x: 720,
    y: 20,
    width: 100,
    height: 56,
    color: "#f6ffed",
    borderColor: "#52c41a",
  },
  {
    id: "8",
    label: "结束",
    type: "terminal",
    x: 880,
    y: 22,
    width: 100,
    height: 40,
    color: "#f0f5ff",
    borderColor: "#2f54eb",
  },
  {
    id: "9",
    label: "已终止",
    type: "terminal",
    x: 560,
    y: 230,
    width: 100,
    height: 40,
    color: "#fff2e8",
    borderColor: "#fa541c",
  },
];

const connections = [
  { id: "c1", from: "1", to: "2" },
  { id: "c2", from: "2", to: "3", label: "同意", color: "#52c41a" },
  { id: "c3", from: "2", to: "6", label: "驳回", color: "#fa541c", dashed: true },
  { id: "c4", from: "3", to: "4", label: "通过", color: "#52c41a" },
  { id: "c5", from: "3", to: "5", label: "退回", color: "#eb2f96", dashed: true },
  { id: "c6", from: "4", to: "7", label: "金额确认" },
  { id: "c7", from: "5", to: "2", label: "重审", color: "#fa8c16", dashed: true },
  { id: "c8", from: "7", to: "8" },
  { id: "c9", from: "6", to: "9" },
];
</script>
```

:::

## 网关节点

支持三种网关类型，用于并行/条件分支汇聚场景。

:::demo

```vue
<template>
  <div
    style="border: 1px solid var(--yd-border-color, #d9d9d9); border-radius: 8px; overflow: hidden"
  >
    <YdFlowChart :nodes="nodes" :connections="connections" :autoFit="true" readonly />
  </div>
</template>

<script setup>
const nodes = [
  {
    id: "1",
    label: "XOR 排他网关",
    type: "gateway",
    x: 0,
    y: 30,
    width: 60,
    height: 60,
    gatewayType: "xor",
    color: "#f0f5ff",
    borderColor: "#2f54eb",
  },
  {
    id: "2",
    label: "排他分支",
    type: "rect",
    x: 120,
    y: 0,
    width: 100,
    height: 46,
    color: "#f6ffed",
    borderColor: "#52c41a",
  },
  {
    id: "3",
    label: "排他分支",
    type: "rect",
    x: 120,
    y: 80,
    width: 100,
    height: 46,
    color: "#fff0f6",
    borderColor: "#eb2f96",
  },
  {
    id: "4",
    label: "AND 并行网关",
    type: "gateway",
    x: 280,
    y: 30,
    width: 60,
    height: 60,
    gatewayType: "and",
    color: "#fffbe6",
    borderColor: "#faad14",
  },
  {
    id: "5",
    label: "并行分支",
    type: "rect",
    x: 400,
    y: 0,
    width: 100,
    height: 46,
    color: "#f6ffed",
    borderColor: "#52c41a",
  },
  {
    id: "6",
    label: "并行分支",
    type: "rect",
    x: 400,
    y: 80,
    width: 100,
    height: 46,
    color: "#f0f5ff",
    borderColor: "#2f54eb",
  },
  {
    id: "7",
    label: "OR 包含网关",
    type: "gateway",
    x: 560,
    y: 30,
    width: 60,
    height: 60,
    gatewayType: "or",
    color: "#fff7e6",
    borderColor: "#fa8c16",
  },
  {
    id: "8",
    label: "包含分支",
    type: "rect",
    x: 680,
    y: 0,
    width: 100,
    height: 46,
    color: "#f6ffed",
    borderColor: "#52c41a",
  },
  {
    id: "9",
    label: "包含分支",
    type: "rect",
    x: 680,
    y: 80,
    width: 100,
    height: 46,
    color: "#fff0f6",
    borderColor: "#eb2f96",
  },
];

const connections = [
  { id: "c1", from: "1", to: "2", label: "条件A" },
  { id: "c2", from: "1", to: "3", label: "条件B" },
  { id: "c3", from: "2", to: "4" },
  { id: "c4", from: "3", to: "4" },
  { id: "c5", from: "4", to: "5", label: "任务1" },
  { id: "c6", from: "4", to: "6", label: "任务2" },
  { id: "c7", from: "5", to: "7" },
  { id: "c8", from: "6", to: "7" },
  { id: "c9", from: "7", to: "8", label: "子集A" },
  { id: "c10", from: "7", to: "9", label: "子集B" },
];
</script>
```

:::

## 节点图标

在节点上设置 `icon` 字段，使用 Emoji 或文本图标。

:::demo

```vue
<template>
  <div
    style="border: 1px solid var(--yd-border-color, #d9d9d9); border-radius: 8px; overflow: hidden"
  >
    <YdFlowChart :nodes="nodes" :connections="connections" :autoFit="true" readonly />
  </div>
</template>

<script setup>
const nodes = [
  {
    id: "1",
    label: "开始",
    type: "terminal",
    x: 0,
    y: 0,
    width: 100,
    height: 40,
    color: "#e6f7ff",
    borderColor: "#1890ff",
    icon: "🚀",
  },
  {
    id: "2",
    label: "数据处理",
    type: "rect",
    x: 150,
    y: 0,
    width: 120,
    height: 56,
    color: "#f6ffed",
    borderColor: "#52c41a",
    icon: "⚙️",
  },
  {
    id: "3",
    label: "审核判断",
    type: "diamond",
    x: 320,
    y: -20,
    width: 90,
    height: 90,
    color: "#fffbe6",
    borderColor: "#faad14",
    icon: "🔍",
  },
  {
    id: "4",
    label: "通知用户",
    type: "rect",
    x: 480,
    y: -30,
    width: 110,
    height: 56,
    color: "#f0f5ff",
    borderColor: "#2f54eb",
    icon: "📨",
  },
  {
    id: "5",
    label: "通知管理员",
    type: "rect",
    x: 480,
    y: 50,
    width: 110,
    height: 56,
    color: "#fff0f6",
    borderColor: "#eb2f96",
    icon: "🔔",
  },
  {
    id: "6",
    label: "完成",
    type: "terminal",
    x: 640,
    y: -30,
    width: 100,
    height: 40,
    color: "#f6ffed",
    borderColor: "#52c41a",
    icon: "🎉",
  },
  {
    id: "7",
    label: "归档",
    type: "rect",
    x: 640,
    y: 50,
    width: 100,
    height: 56,
    color: "#fff2e8",
    borderColor: "#fa541c",
    icon: "📁",
  },
  {
    id: "8",
    label: "端",
    type: "circle",
    x: 320,
    y: 120,
    radius: 28,
    color: "#f9f0ff",
    borderColor: "#722ed1",
  },
];

const connections = [
  { id: "c1", from: "1", to: "2" },
  { id: "c2", from: "2", to: "3" },
  { id: "c3", from: "3", to: "4", label: "自动", color: "#52c41a" },
  { id: "c4", from: "3", to: "5", label: "人工", color: "#eb2f96", dashed: true },
  { id: "c5", from: "4", to: "6" },
  { id: "c6", from: "5", to: "7" },
  { id: "c7", from: "6", to: "8" },
  { id: "c8", from: "7", to: "8" },
];
</script>
```

:::

## 可编辑模式

非只读模式下，节点可拖拽移动，支持滚轮缩放、拖拽平移和缩放控制按钮。

:::demo

```vue
<template>
  <div
    style="border: 1px solid var(--yd-border-color, #d9d9d9); border-radius: 8px; overflow: hidden"
  >
    <YdFlowChart
      :nodes="nodes"
      :connections="connections"
      :autoFit="true"
      @node-click="handleClick"
      @position-change="handlePositionChange"
    />
    <div
      style="padding: 8px 12px; font-size: 12px; color: var(--yd-text-color-secondary); border-top: 1px solid var(--yd-border-color, #d9d9d9);"
    >
      点击: {{ clicked || "无" }} &nbsp;|&nbsp; 拖拽试试
    </div>
  </div>
</template>

<script setup>
import { ref } from "vue";

const clicked = ref("");

const nodes = [
  {
    id: "1",
    label: "需求分析",
    type: "rect",
    x: 0,
    y: 30,
    width: 100,
    height: 50,
    color: "#e6f7ff",
    borderColor: "#1890ff",
    icon: "📋",
  },
  {
    id: "2",
    label: "设计评审",
    type: "diamond",
    x: 150,
    y: 15,
    width: 80,
    height: 80,
    color: "#fffbe6",
    borderColor: "#faad14",
    icon: "✏️",
  },
  {
    id: "3",
    label: "开发",
    type: "rect",
    x: 300,
    y: -20,
    width: 100,
    height: 50,
    color: "#f6ffed",
    borderColor: "#52c41a",
    icon: "💻",
  },
  {
    id: "4",
    label: "测试",
    type: "rect",
    x: 300,
    y: 70,
    width: 100,
    height: 50,
    color: "#f0f5ff",
    borderColor: "#2f54eb",
    icon: "🧪",
  },
  {
    id: "5",
    label: "部署上线",
    type: "rect",
    x: 460,
    y: 25,
    width: 100,
    height: 50,
    color: "#fff7e6",
    borderColor: "#fa8c16",
    icon: "🚀",
  },
  {
    id: "6",
    label: "完成",
    type: "terminal",
    x: 610,
    y: 25,
    width: 100,
    height: 40,
    color: "#f6ffed",
    borderColor: "#52c41a",
    icon: "✅",
  },
];

const connections = [
  { id: "c1", from: "1", to: "2" },
  { id: "c2", from: "2", to: "3", label: "通过", color: "#52c41a" },
  { id: "c3", from: "2", to: "4", label: "需重测", color: "#eb2f96", dashed: true },
  { id: "c4", from: "3", to: "5" },
  { id: "c5", from: "4", to: "5" },
  { id: "c6", from: "5", to: "6" },
  { id: "c7", from: "3", to: "4", label: "转测", color: "#2f54eb", dashed: true },
];

function handleClick(node) {
  clicked.value = node.label;
}

function handlePositionChange(id, x, y) {
  // 拖拽位置变化回调
}
</script>
```

:::

## 自定义样式

通过节点的 `color` 和 `borderColor` 自定义节点主题色，连接线支持 `color` 和 `dashed` 虚线样式。

:::demo

```vue
<template>
  <div
    style="border: 1px solid var(--yd-border-color, #d9d9d9); border-radius: 8px; overflow: hidden"
  >
    <YdFlowChart :nodes="nodes" :connections="connections" :autoFit="true" readonly />
  </div>
</template>

<script setup>
const nodes = [
  {
    id: "1",
    label: "初始化",
    type: "terminal",
    x: 0,
    y: 0,
    width: 100,
    height: 40,
    color: "#f0f5ff",
    borderColor: "#2f54eb",
  },
  {
    id: "2",
    label: "阶段一",
    x: 140,
    y: 0,
    width: 100,
    height: 50,
    color: "#1890ff",
    borderColor: "#096dd9",
  },
  {
    id: "3",
    label: "阶段二",
    x: 280,
    y: 0,
    width: 100,
    height: 50,
    color: "#52c41a",
    borderColor: "#389e0d",
  },
  {
    id: "4",
    label: "阶段三",
    x: 420,
    y: 0,
    width: 100,
    height: 50,
    color: "#faad14",
    borderColor: "#d48806",
  },
  {
    id: "5",
    label: "阶段四",
    x: 560,
    y: 0,
    width: 100,
    height: 50,
    color: "#eb2f96",
    borderColor: "#c41d7f",
  },
  {
    id: "6",
    label: "完成",
    type: "terminal",
    x: 700,
    y: 0,
    width: 100,
    height: 40,
    color: "#f6ffed",
    borderColor: "#52c41a",
  },
];

const connections = [
  { id: "c1", from: "1", to: "2", color: "#2f54eb" },
  { id: "c2", from: "2", to: "3", color: "#1890ff" },
  { id: "c3", from: "3", to: "4", color: "#52c41a" },
  { id: "c4", from: "4", to: "5", color: "#faad14" },
  { id: "c5", from: "5", to: "6", color: "#eb2f96", dashed: true },
];
</script>
```

:::

## 自定义渲染

节点与连线支持三级自定义渲染入口，优先级：**插槽 > 全局注册表 > 内置模板**。

### 作用域插槽 — `#node-{kebab-type}`

按节点类型定向替换渲染（插槽名 kebab-case，遵循组件库插槽规范）：

```vue
<template>
  <YdFlowChart :nodes="nodes" :connections="connections">
    <!-- 替换 type="gateway" 节点的渲染 -->
    <template #node-gateway="{ node, selected, editable }">
      <div class="my-gateway" :class="{ 'is-selected': selected }">
        {{ node.label }}
      </div>
    </template>

    <!-- 自定义连线渲染 -->
    <template #edge="{ conn, renderData }">
      <path :d="renderData.path" stroke="#3b82f6" stroke-width="2" fill="none" />
    </template>
  </YdFlowChart>
</template>
```

### 全局注册表 — `registerNode`

无需模板插槽、跨实例复用的注册方式：

```ts
import { registerNode, clearRegisteredNodes } from "yd-admin";

registerNode("gateway", (scope) => {
  // scope: { node, selected, editable }
  return h("div", { class: ["my-gateway", scope.selected && "is-selected"] }, scope.node.label);
});

// 清理注册表（测试/卸载场景）
clearRegisteredNodes();
```

::: tip
`html` 类型节点的 `htmlContent` 会经 `sanitizeHtml` 净化后渲染，防 XSS。
:::

## 数据迁移

`FlowData` 携带 `version` 字段。JSON 导入时组件自动把旧版本数据迁移到当前
schema（含不带 `version` 字段的遗留数据）；来自更新版本的数据会被明确拒绝：

```ts
import { migrateFlowData, CURRENT_SCHEMA_VERSION } from "yd-admin";

const migrated = migrateFlowData(legacyData); // 手动迁移旧数据
```

## 审批流预设

通用核心之上的审批流语义包（可选，不用时核心行为零变化）：

```vue
<script setup lang="ts">
import { computed } from "vue";
import {
  createApprovalStencilGroups,
  registerApprovalNodeRenderers,
  createApprovalFlowRules,
} from "yd-admin";

registerApprovalNodeRenderers();
// 两个工厂把 t() 结果快照进普通数组，须用 computed 承载才能在切换语言时重新取文案
const groups = computed(() => createApprovalStencilGroups());
const rules = computed(() => createApprovalFlowRules());
</script>
<template>
  <YdFlowChart :stencil-groups="groups" :validation-rules="rules" editable auto-layout />
</template>
```

- **调色板/规则文案随语言更新**：`createApprovalStencilGroups()` 与
  `createApprovalFlowRules()` 在调用时即解析 i18n 文案，写成一次性常量会让语言切换失效
- **语义节点**：`type: "start" | "approver" | "cc" | "condition" | "parallel" | "end"`，
  配置挂 `node.approval`（审批人规则 `assignees`、会签/或签/依次 `mode`、驳回动作、超时）
- **条件分支**：出边带 `condition` 表达式与 `priority` 优先级，属性面板可直接编辑；
  表达式语法与求值由应用侧流程引擎定义
- **结构校验**：8 条规则（唯一发起、必须结束、可达性、条件完备等），违反时按 severity 报 issue
- **审批人选项源**（开放协议）：传入 `:approval-assignee-options`（`{ users, roles }`）时，
  属性面板中对应类型（指定用户/角色）的规则值由自由输入升级为下拉选择，选中同时写回 `value` 与
  `label`；未传入、清单为空或类型为直属上级/表单字段时维持自由输入，清单外的历史值置顶保留不丢失
- **运行态渲染**：`applyApprovalInstanceState(nodes, connections, instance)` 把流程实例状态
  （节点 pending/running/approved/rejected/skipped、连线通过/驳回）不可变回填到图数据，
  渲染器据此加重进行中描边、显示状态角标并按通过/驳回给连线着色，用于运行轨迹的只读呈现

::: warning 边界
执行引擎（实例流转/待办/审批动作）不在组件库范围内——由应用对接 Flowable/Camunda 等引擎或自研。
:::

## API

::: warning 数据所有权（0.3.0 起）
`nodes` / `connections` 是图数据的**初始值**，组件持有一份可变副本：删除、粘贴、撤销/重做、
调色板新增、微调、对齐、布局切换等编辑都直接落到副本并重绘画布，同时以 `update:nodes` /
`update:connections` 回传，用 `v-model:nodes` / `v-model:connections` 即可与父级状态保持双向同步。
就地修改传入的数组（`props.nodes.push(...)`）不再驱动画布；需要外部整体换图时，
直接替换绑定的数组即可。
:::

### 属性

| 属性名                  | 类型                                                    | 默认值     | 说明                                                                                                                |
| ----------------------- | ------------------------------------------------------- | ---------- | ------------------------------------------------------------------------------------------------------------------- |
| nodes                   | `FlowNode[]`                                            | `[]`       | 节点数组（初始值，支持 `v-model:nodes`）；节点的 `width` / `height` / `radius` 非有限值或 `<= 0` 时回落到类型默认值 |
| connections             | `FlowConnection[]`                                      | `[]`       | 连接线数组（支持 `v-model:connections`）                                                                            |
| width                   | `number \| string`                                      | `800`      | 画布宽度；两分支统一兜底（非有限值/负数/非法串回落到 `800`）                                                        |
| height                  | `number \| string`                                      | `600`      | 画布高度；两分支统一兜底（非有限值/负数/非法串回落到 `600`）                                                        |
| readonly                | `boolean`                                               | `false`    | 是否只读模式                                                                                                        |
| autoFit                 | `boolean`                                               | `false`    | 是否自动适配画布尺寸到节点范围                                                                                      |
| zoomable                | `boolean`                                               | `true`     | 启用鼠标滚轮缩放                                                                                                    |
| pannable                | `boolean`                                               | `true`     | 启用拖拽平移                                                                                                        |
| showToolbar             | `boolean`                                               | `true`     | 显示统一工具栏                                                                                                      |
| minZoom                 | `number`                                                | `0.2`      | 最小缩放比例；非有限值或 `<= 0` 回落到 `0.2`                                                                        |
| maxZoom                 | `number`                                                | `5`        | 最大缩放比例；非有限值或 `<= 0` 回落到 `5`，小于 `minZoom` 时以 `minZoom` 为准                                      |
| autoLayout              | `boolean`                                               | `false`    | 启用自动布局                                                                                                        |
| layoutDirection         | `"TB" \| "LR" \| "BT" \| "RL"`                          | `"TB"`     | 布局方向                                                                                                            |
| routingStyle            | `"bezier" \| "orthogonal" \| "straight" \| "manhattan"` | `"bezier"` | 连线路由样式                                                                                                        |
| minimap                 | `boolean`                                               | `false`    | 显示缩略图                                                                                                          |
| showJsonExport          | `boolean`                                               | `false`    | 显示 JSON 导入/导出按钮                                                                                             |
| editable                | `boolean`                                               | `false`    | 启用编辑模式（拖拽、选择、删除、创建连线）                                                                          |
| gridSnap                | `boolean`                                               | `true`     | 启用网格吸附                                                                                                        |
| gridSize                | `number`                                                | `20`       | 网格大小 (px)                                                                                                       |
| showSnapline            | `boolean`                                               | `true`     | 显示对齐辅助线                                                                                                      |
| connectable             | `boolean`                                               | `true`     | 启用从节点拖拽创建连线                                                                                              |
| showStencil             | `boolean`                                               | `false`    | 显示节点面板（拖拽创建）                                                                                            |
| stencilGroups           | `StencilGroup[]`                                        | `[]`       | 节点面板分组数据                                                                                                    |
| layoutType              | `"tree" \| "dag" \| "circular"`                         | `"tree"`   | 布局类型（需要 autoLayout）                                                                                         |
| copyable                | `boolean`                                               | `true`     | 启用复制粘贴 (Ctrl+C/V/X)                                                                                           |
| clipboardMaxItems       | `number`                                                | `50`       | 剪贴板历史最大数量                                                                                                  |
| virtualized             | `boolean`                                               | `true`     | 启用虚拟渲染（>200 节点时按视口过滤连线）                                                                           |
| virtualRenderConfig     | `VirtualRenderConfig`                                   | `-`        | 虚拟渲染调参（buffer / threshold / spatialIndex / gridSize）                                                        |
| groupable               | `boolean`                                               | `false`    | 启用节点分组                                                                                                        |
| animationConfig         | `FlowParticleConfig`                                    | `{}`       | 连线粒子动画配置（描绘动画仅经 `useFlowAnimation().computeDrawClips` 消费）                                         |
| validationRules         | `ValidationRule[]`                                      | `[]`       | 结构校验规则（缺省用内置默认）                                                                                      |
| approvalAssigneeOptions | `ApprovalAssigneeOptions`                               | `-`        | 审批人/抄送人选项源（审批预设，见上节）                                                                             |
| nodeMenuItems           | `ContextMenuItem[]`                                     | `[]`       | 自定义节点右键菜单项                                                                                                |
| connectionMenuItems     | `ContextMenuItem[]`                                     | `[]`       | 自定义连线右键菜单项                                                                                                |
| canvasMenuItems         | `ContextMenuItem[]`                                     | `[]`       | 自定义画布右键菜单项                                                                                                |
| minimapConfig           | `MinimapConfig`                                         | `{}`       | 缩略图配置                                                                                                          |
| layoutConfig            | `LayoutConfig`                                          | `{}`       | 布局配置                                                                                                            |

### 事件

| 事件名                  | 参数                                       | 说明                                                        |
| ----------------------- | ------------------------------------------ | ----------------------------------------------------------- |
| update:nodes            | `FlowNode[]`                               | 图数据变更后回传（配合 `v-model:nodes`）                    |
| update:connections      | `FlowConnection[]`                         | 连线变更后回传（配合 `v-model:connections`）                |
| node-click              | `(node: FlowNode)`                         | 节点点击时触发                                              |
| position-change         | `(nodeId: string, x: number, y: number)`   | 节点位置变更（拖拽/微调/对齐/布局）时触发，图数据已同步写回 |
| node-drag-start         | `(node: FlowNode)`                         | 开始拖拽节点时触发                                          |
| node-drag-end           | `(nodeId: string, x: number, y: number)`   | 拖拽节点结束时触发                                          |
| node-select             | `string[]`                                 | 节点选中变化                                                |
| connection-select       | `string[]`                                 | 连线选中变化                                                |
| connection-create       | `(from: string, to: string)`               | 创建连线时触发                                              |
| node-label-change       | `(nodeId: string, newLabel: string)`       | 节点文字修改                                                |
| connection-label-change | `(connectionId: string, newLabel: string)` | 连线文字修改                                                |
| context-menu            | `(action, targetType, targetId)`           | 右键菜单操作                                                |
| undo                    | `void`                                     | 撤销操作                                                    |
| redo                    | `void`                                     | 重做操作                                                    |
| group-create            | `{ id: string, nodeIds: string[] }`        | 分组创建                                                    |
| group-remove            | `groupId: string`                          | 分组删除                                                    |
| json-export             | `FlowData`                                 | JSON 导出                                                   |
| json-import             | `FlowData`                                 | JSON 导入                                                   |

### Expose 方法

通过 `ref` 访问组件实例方法：

```ts
const chartRef = ref<InstanceType<typeof YdFlowChart>>();

// 缩放控制
chartRef.value?.zoomIn();
chartRef.value?.zoomOut();
chartRef.value?.fitView();

// 导出
chartRef.value?.exportPng(); // Promise<boolean>（是否导出成功）
chartRef.value?.exportSvg(); // Promise<boolean>

// 选择
chartRef.value?.getSelectedNodes(); // string[]
chartRef.value?.getSelectedConnections(); // string[]
chartRef.value?.clearSelection();
chartRef.value?.deleteSelected();

// 历史
chartRef.value?.undo();
chartRef.value?.redo();
chartRef.value?.getCanUndo(); // boolean
chartRef.value?.getCanRedo(); // boolean

// 剪贴板
chartRef.value?.copySelected();
chartRef.value?.pasteClipboard(); // string[]
chartRef.value?.getClipboardHasContent(); // boolean

// 分组
chartRef.value?.groupSelected();
chartRef.value?.ungroupSelected();
chartRef.value?.getGroups(); // FlowGroup[]

// JSON 序列化
chartRef.value?.exportJSON();
chartRef.value?.importJSON(); // 弹文件选择器导入（无参数）
chartRef.value?.serializeFlow(); // FlowData

// 布局
chartRef.value?.layoutNodes(); // FlowNode[]
chartRef.value?.applyForceLayout(); // FlowNode[]
chartRef.value?.applyCircularLayout(); // FlowNode[]

// 节点面板
chartRef.value?.addNodeFromStencil(template, x, y);

// 虚拟渲染状态
chartRef.value?.getIsVirtualRendering(); // boolean
```

### 类型定义

```typescript
type NodeType = "rect" | "diamond" | "circle" | "terminal" | "gateway";
type GatewayType = "xor" | "and" | "or";
type BranchType = "true" | "false" | "default";

interface FlowNode {
  id: string;
  label: string;
  type?: NodeType;
  x: number;
  y: number;
  width?: number;
  height?: number;
  radius?: number;
  color?: string;
  borderColor?: string;
  icon?: string;
  gatewayType?: GatewayType;
  draggable?: boolean;
  selectable?: boolean;
  data?: Record<string, unknown>;
}

interface FlowConnection {
  id: string;
  from: string;
  to: string;
  label?: string;
  dashed?: boolean;
  color?: string;
  style?: "bezier" | "orthogonal" | "straight";
  animated?: boolean;
}

interface StencilGroup {
  id: string;
  label: string;
  nodes: StencilNode[];
}

interface StencilNode {
  id: string;
  label: string;
  type?: NodeType;
  width?: number;
  height?: number;
  icon?: string;
}

interface FlowData {
  version: number;
  meta?: {
    name?: string;
    description?: string;
    createdAt?: string;
    updatedAt?: string;
  };
  nodes: FlowNode[];
  connections: FlowConnection[];
  groups?: FlowGroup[];
  viewport?: { zoom: number; panX: number; panY: number };
}
```

## Composables

所有 composable 均可独立使用：

```ts
import {
  useLayout,
  useBezierRoute,
  useSelection,
  useHistory,
  useMinimap,
  useVirtualRender,
  useGroup,
  useJsonSerializer,
  useFlowAnimation,
  useStencil,
  useClipboard,
  useForceLayout,
  useCircularLayout,
  useOrthogonalRoute,
  useKeyboardShortcuts,
  useGridSnap,
  useSnapline,
  useInlineEdit,
  useCreateConnection,
  useContextMenu,
  useExport,
  useFlowShortcuts,
  useFlowLayouts,
  useFlowSerialization,
} from "yd-admin";
```

## 键盘快捷键

| 快捷键               | 操作                             |
| -------------------- | -------------------------------- |
| `Ctrl+A`             | 全选所有节点                     |
| `Ctrl+D`             | 复制选中节点                     |
| `Ctrl+C`             | 复制到剪贴板                     |
| `Ctrl+V`             | 从剪贴板粘贴                     |
| `Ctrl+X`             | 剪切选中节点                     |
| `Ctrl+Z`             | 撤销                             |
| `Ctrl+Y`             | 重做                             |
| `Delete`/`Backspace` | 删除选中节点/连线                |
| `Escape`             | 取消选择                         |
| `Arrow`              | 微调选中节点位置 (1px)（方向键） |
| `Shift+Arrow`        | 快速微调 (10px)                  |

## 性能

| 场景     | 节点数  | 渲染方式                 |
| -------- | ------- | ------------------------ |
| 小型流程 | <200    | 全量 SVG                 |
| 中型流程 | 200-500 | 线性视口过滤             |
| 大型流程 | 500+    | 空间网格索引 (O(1) 查询) |

虚拟渲染 (`virtualized`) 在节点数超过阈值时自动激活，按视口裁剪**连线**渲染（含 `buffer` 外扩）；节点 DOM 目前仍全量渲染，`useVirtualRender().visibleNodes` 未被组件消费。
