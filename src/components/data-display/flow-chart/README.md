# YdFlowChart 流程图组件

纯 SVG 实现的流程图/工作流编辑器组件，零外部依赖。对标 AntV X6 设计风格。

## 功能概览

| 功能         | 描述                                           |
| ------------ | ---------------------------------------------- |
| 自动布局     | Sugiyama 分层布局 (TB/LR/BT/RL)                |
| 贝塞尔路由   | 贝塞尔/正交/直线/曼哈顿路由 + 分支感知         |
| 曼哈顿路由   | A* 智能避障路由，自动绕过节点障碍              |
| 缩略图       | 右下角小地图，点击导航 + 拖拽移动视口          |
| 右键菜单     | 节点/连线/画布上下文菜单 (回调驱动)            |
| 导出         | PNG/SVG 图片导出 + JSON 序列化导入导出         |
| 选择         | 单击选中，Ctrl 多选，框选                      |
| 撤销重做     | Ctrl+Z/Y，最多 50 步                           |
| 对齐辅助线   | 拖拽时显示中心/边缘对齐线                      |
| 网格吸附     | 拖拽时吸附到网格 (可通过工具栏切换)            |
| 双击编辑     | 双击节点/连线修改文字                          |
| 创建连线     | 从节点端口拖拽创建新连线                       |
| 连线重连     | 拖拽连线端点重新连接到其他节点                 |
| 节点面板     | 左侧 2 列网格，拖拽预设节点到画布              |
| 复制粘贴     | Ctrl+C/V/X 复制粘贴节点                        |
| 力导向布局   | 复杂关系图自动布局                             |
| 圆形布局     | 同心圆排列                                     |
| 正交避障     | 正交路由 + 简单避障                            |
| 虚拟渲染     | 200+ 节点按视口裁剪连线渲染                    |
| 键盘快捷键   | 15+ 快捷键 + 帮助面板 (? 或 Ctrl+/)            |
| 节点分组     | 框选分组、折叠/展开                            |
| 连线动画     | 粒子流光效果                                   |
| 节点对齐     | 6 方向对齐 + Ctrl+Shift+1-6                    |
| 节点调整大小 | 拖拽 4 角调整手柄                              |
| 节点旋转     | 拖拽旋转手柄 + 属性面板滑块                    |
| 属性面板     | 右侧属性面板编辑节点/连线属性                  |
| 节点搜索     | Ctrl+F 搜索节点标签，高亮导航                  |
| Toast 通知   | 操作反馈 (撤销/复制/粘贴/删除)                 |
| 全屏模式     | 全屏切换                                       |
| 触摸手势     | 移动端支持：单指平移、双指缩放                 |
| 跳跃连线     | 交叉连线处自动绘制跳线弧                       |
| 增强端口系统 | 端口组、连接规则、动态端口生成                 |
| 数据验证     | 节点/连线/图级别验证规则 + 视觉指示器          |
| 扩展节点类型 | 矩形/菱形/圆形/终端/网关/椭圆/多边形/图片/HTML |

## 基础用法

```vue
<template>
  <YdFlowChart
    :nodes="nodes"
    :connections="connections"
    :width="800"
    :height="600"
    auto-fit
    auto-layout
    layout-direction="TB"
    routing-style="bezier"
    minimap
    show-toolbar
  />
</template>

<script setup lang="ts">
import { ref } from "vue";
import { YdFlowChart } from "yd-admin";
import type { FlowNode, FlowConnection } from "yd-admin";

const nodes = ref<FlowNode[]>([
  { id: "n1", type: "rect", x: 0, y: 0, label: "开始" },
  { id: "n2", type: "rect", x: 0, y: 0, label: "处理数据" },
  { id: "n3", type: "diamond", x: 0, y: 0, label: "是否有效?" },
  { id: "n4", type: "rect", x: 0, y: 0, label: "存入数据库" },
  { id: "n5", type: "terminal", x: 0, y: 0, label: "结束" },
]);

const connections = ref<FlowConnection[]>([
  { id: "c1", from: "n1", to: "n2", label: "启动" },
  { id: "c2", from: "n2", to: "n3", label: "校验" },
  { id: "c3", from: "n3", to: "n4", label: "有效" },
  { id: "c4", from: "n4", to: "n5", label: "完成" },
]);
</script>
```

## 编辑模式

```vue
<template>
  <YdFlowChart
    ref="chartRef"
    :nodes="nodes"
    :connections="connections"
    :width="800"
    :height="600"
    editable
    auto-layout
    layout-direction="TB"
    routing-style="manhattan"
    minimap
    show-toolbar
    show-stencil
    :stencil-groups="stencilGroups"
    @node-click="handleNodeClick"
    @node-select="handleNodeSelect"
    @connection-create="handleConnectionCreate"
  />
</template>

<script setup lang="ts">
import { ref } from "vue";
import { YdFlowChart } from "yd-admin";
import type { FlowNode, FlowConnection, StencilGroup } from "yd-admin";

const chartRef = ref<InstanceType<typeof YdFlowChart>>();

const nodes = ref<FlowNode[]>([
  { id: "n1", type: "rect", x: 50, y: 50, label: "任务 A" },
  { id: "n2", type: "rect", x: 250, y: 50, label: "任务 B" },
]);

const connections = ref<FlowConnection[]>([{ id: "c1", from: "n1", to: "n2", label: "依赖" }]);

const stencilGroups: StencilGroup[] = [
  {
    id: "basic",
    label: "基础节点",
    nodes: [
      { id: "tpl-rect", type: "rect", label: "处理", width: 120, height: 60 },
      { id: "tpl-diamond", type: "diamond", label: "判断", width: 80, height: 80 },
      { id: "tpl-circle", type: "circle", label: "开始", width: 60, height: 60 },
      { id: "tpl-terminal", type: "terminal", label: "结束", width: 100, height: 40 },
      { id: "tpl-ellipse", type: "ellipse", label: "椭圆", width: 120, height: 80 },
    ],
  },
];

function handleNodeClick(node: FlowNode) {
  console.log("选中节点:", node);
}

function handleNodeSelect(nodeIds: string[]) {
  console.log("选中节点:", nodeIds);
}

function handleConnectionCreate(from: string, to: string) {
  console.log("创建连线:", from, "->", to);
  connections.value.push({
    id: `c${Date.now()}`,
    from,
    to,
    label: "新连线",
  });
}
</script>
```

## 节点类型

| 类型       | 描述                | 特殊属性                              |
| ---------- | ------------------- | ------------------------------------- |
| `rect`     | 矩形节点            | `width`, `height`, `radius`           |
| `diamond`  | 菱形节点            | `width`, `height`                     |
| `circle`   | 圆形节点            | `radius`                              |
| `terminal` | 终止节点 (圆角矩形) | `width`, `height`                     |
| `gateway`  | 网关节点            | `gatewayType`: "xor" \| "and" \| "or" |
| `ellipse`  | 椭圆节点            | `width`, `height`                     |
| `polygon`  | 多边形节点          | `polygonPoints`: [x1,y1,...]          |
| `image`    | 图片节点            | `imageUrl`, `width`, `height`         |
| `html`     | HTML 节点           | `htmlContent` (HTML 字符串)           |

## 自定义渲染

支持通过作用域插槽或 `registerNode` 全局注册表为指定节点类型提供自定义渲染（替代内置模板分支）：

### 作用域插槽 — `#node-{kebab-type}`

为任意节点类型（内置或自定义）提供 `#node-{kebab-case(type)}` 作用域插槽，插槽内容渲染在节点 `<g>` 内部，保留原有拖拽/选中/右键事件：

```vue
<YdFlowChart :nodes="nodes" :connections="connections">
  <template #node-rect="{ node, selected, editable }">
    <rect
      :width="node.width || 120"
      :height="node.height || 60"
      rx="8"
      :fill="selected ? 'var(--yd-color-primary-500, #3b82f6)' : '#fff'"
      stroke="#d9d9d9"
    />
    <text x="60" y="30" text-anchor="middle" dominant-baseline="middle">
      {{ node.label }}
    </text>
  </template>
</YdFlowChart>
```

### 连线插槽 — `#edge`

为连线提供 `#edge` 作用域插槽，用于替换内置连线路径/标签视觉：

```vue
<YdFlowChart :nodes="nodes" :connections="connections">
  <template #edge="{ connection, start, end }">
    <path
      :d="`M ${start.x} ${start.y} L ${end.x} ${end.y}`"
      stroke="#3b82f6"
      stroke-width="2"
      fill="none"
    />
  </template>
</YdFlowChart>
```

### 全局注册表 — `registerNode`

通过 `registerNode` 全局注册自定义节点类型的渲染函数（`(params: { node, selected, editable }) => VNode`）：

```ts
import { h } from "vue";
import { registerNode, clearRegisteredNodes } from "yd-admin";

registerNode("starship", ({ node, selected }) =>
  h("circle", {
    r: 20,
    fill: selected ? "#3b82f6" : "#e6f0ff",
    stroke: "#165dff",
  }),
);
```

注册表为进程级全局状态，测试或热替换时可用 `clearRegisteredNodes()` 清空。渲染优先级：`#node-{type}` 插槽 > `registerNode` > 内置模板。自定义节点类型需在 `FlowNode.type` 手动扩展（`NodeType` 已放宽为 `string & {}` 联合，允许任意字符串类型）。

## 连线路由样式

| 样式         | 描述                                   |
| ------------ | -------------------------------------- |
| `bezier`     | 贝塞尔曲线 (默认)                      |
| `orthogonal` | 正交折线                               |
| `straight`   | 直线                                   |
| `manhattan`  | 曼哈顿路由 — A* 智能避障，自动绕过障碍 |

## 连线跳跃

连线支持在交叉点自动绘制跳线弧，避免视觉混淆：

```ts
const connections: FlowConnection[] = [
  {
    id: "c1",
    from: "n1",
    to: "n3",
    jumpover: "smooth", // 交叉处绘制平滑弧线
  },
];
```

| 值         | 描述              |
| ---------- | ----------------- |
| `true`     | 启用跳线 (默认弧) |
| `"smooth"` | 平滑贝塞尔弧      |
| `"arc"`    | 半圆形弧          |

生效范围与实现口径：

- 交叉检测在两条连线之间双向记录，但**只有开启 `jumpover` 的那条**会被改画跳线弧，另一条保持原路径。
- 仅 `bezier` / `straight` 路由参与跳线；`orthogonal`、`manhattan` 走各自的避障折线，不生成跳线。
- 弧半径自动收缩到所在线段长度的一半，避免锐角折点处过冲；同一连线上间距小于 2 倍半径的交叉点会被合并，防止弧重叠。
- 曲线（`C`/`S`/`Q`/`T`）会先按弧长自适应采样展平为折线再做交叉检测，因此默认的贝塞尔连线同样能出跳线。

## 端口系统

支持手动定义端口和端口组自动生成：

```ts
const node: FlowNode = {
  id: "n1",
  label: "服务",
  type: "rect",
  x: 0,
  y: 0,
  // 手动定义端口
  ports: [
    { id: "in", position: "top", shape: "circle", maxConnections: 3 },
    { id: "out1", position: "bottom", shape: "circle" },
    { id: "out2", position: "bottom", shape: "circle" },
  ],
  // 或使用端口组自动生成
  portGroups: [
    {
      id: "inputs",
      position: "top",
      count: 3,
      layout: "distribute",
      shape: "circle",
      canSource: false,
      canTarget: true,
    },
    {
      id: "outputs",
      position: "bottom",
      count: 2,
      layout: "distribute",
      shape: "circle",
      canSource: true,
      canTarget: false,
    },
  ],
};
```

### 端口属性

| 属性             | 类型                                     | 描述                  |
| ---------------- | ---------------------------------------- | --------------------- |
| `id`             | `string`                                 | 端口唯一 ID           |
| `position`       | `"top" \| "right" \| "bottom" \| "left"` | 端口位置              |
| `shape`          | `"circle" \| "rect" \| "diamond"`        | 端口形状              |
| `size`           | `number`                                 | 端口大小 (px，默认 6) |
| `color`          | `string`                                 | 填充颜色              |
| `group`          | `string`                                 | 所属端口组 ID         |
| `maxConnections` | `number`                                 | 最大连接数 (0=无限)   |
| `canSource`      | `boolean`                                | 是否可作为连线起点    |
| `canTarget`      | `boolean`                                | 是否可作为连线终点    |

### 端口组属性

| 属性             | 类型                       | 描述                    |
| ---------------- | -------------------------- | ----------------------- |
| `id`             | `string`                   | 端口组唯一 ID           |
| `position`       | `PortPosition`             | 端口组所在边            |
| `layout`         | `"packed" \| "distribute"` | 布局策略：堆叠/均匀分布 |
| `count`          | `number`                   | 自动生成的端口数量      |
| `spacing`        | `number`                   | 端口间距 (px，默认 12)  |
| `maxConnections` | `number`                   | 组最大连接数            |
| `canSource`      | `boolean`                  | 组内端口是否可作为起点  |
| `canTarget`      | `boolean`                  | 组内端口是否可作为终点  |

## 节点旋转

节点支持 0-360° 旋转：

```ts
const node: FlowNode = {
  id: "n1",
  label: "旋转节点",
  type: "rect",
  x: 0,
  y: 0,
  rotation: 45, // 旋转 45 度
};
```

旋转方式：

- 属性面板滑块调节
- 选中节点后拖拽旋转手柄

## 数据验证

内置验证引擎，支持节点/连线/图级别验证规则：

```ts
<template>
  <YdFlowChart
    :nodes="nodes"
    :connections="connections"
    :validation-rules="rules"
  />
</template>

<script setup lang="ts">
import type { ValidationRule } from "yd-admin";

const rules: ValidationRule[] = [
  {
    id: "required-label",
    target: "node",
    ruleType: "required-label",
    name: "必须有标签",
    severity: "error",
    enabled: true,
  },
  {
    id: "no-self-connection",
    type: "connection",
    ruleType: "no-self-connection",
    name: "禁止自连接",
    severity: "error",
    enabled: true,
  },
  {
    id: "no-orphan-nodes",
    type: "graph",
    ruleType: "no-orphan-nodes",
    name: "禁止孤立节点",
    severity: "warning",
    enabled: true,
  },
];
</script>
```

验证结果会在：

- 节点/连线上显示红/橙/蓝色指示器
- 属性面板底部显示验证问题列表

## 数据迁移

`FlowData` 携带 `version` 字段，导入旧版本数据时自动迁移到当前 schema（B4）：

```ts
import { migrateFlowData, CURRENT_SCHEMA_VERSION } from "yd-admin";

// 单独使用：把任意旧版本 FlowData 升级到当前 schema
const migrated = migrateFlowData(legacyData);

// 组件内自动生效：JSON 导入（importJSON / importFromFile）在反序列化时
// 对 version 低于当前值的数据（含不带 version 字段的遗留数据）自动调用
// migrateFlowData，再走结构校验；来自更新版本的数据会被明确拒绝。
```

迁移规则：

- 无 `version` 字段但带 `nodes`/`connections` 结构的遗留数据 → 迁移后导入
- `version` 低于 `CURRENT_SCHEMA_VERSION` 的数据 → 顺序执行各版本迁移
- `version` 高于当前值的数据 → 拒绝导入并提示不支持的版本

## 审批流预设（R5）

在通用核心之上的审批流语义包，三件套按需引入（不用预设时核心行为零变化）：

```ts
import {
  createApprovalStencilGroups, // 语义化 stencil 调色板（发起/审批/抄送/条件/并行/结束）
  registerApprovalNodeRenderers, // 语义节点渲染器（色条卡片/胶囊/菱形/并行圆）
  createApprovalFlowRules, // 流程结构校验规则集（8 条）
  isApprovalNodeType,
} from "yd-admin";

registerApprovalNodeRenderers(); // 幂等；仍可被 #node-{type} 插槽覆写
```

**数据模型**（全部为可选扩展字段，序列化自动透传）：

- 节点：`type: "start" | "approver" | "cc" | "condition" | "parallel" | "end"`；
  `node.approval = { approver: { assignees, mode("any"|"all"|"sequential"), rejectAction, timeoutHours }, cc: Assignee[], description }`
- 连线：`condition: string`（条件表达式）、`priority: number`（互斥分支优先级）

**表达式协议**：`condition` 字符串的语法与求值由应用侧流程引擎定义（编辑器仅承载与展示）。

**结构校验规则集**（8 条，配合 `:validation-rules` 使用）：唯一发起节点、必须存在结束节点、
全节点自发起可达（允许退回环）、发起无入边、结束无出边、条件分支必带表达式（default 除外）、
审批节点必须配置审批人、抄送节点建议配置抄送人。

**审批配置面板**：属性面板对 `approver`/`cc` 节点自动出现审批方式（或签/会签/依次）、
审批人规则行（类型 + 规则值 + 移除）、驳回动作与超时编辑。

**审批人选项协议**（开放，与条件构建器同一设计哲学）：规则值默认是自由输入；应用侧传入
`:approval-assignee-options` 时对应类型的规则值升级为下拉选择，选中同时写回 `value` 与 `label`：

```ts
const assigneeOptions = {
  users: [{ value: "u1", label: "张三" }], // 指定用户 → 下拉
  roles: [{ value: "r1", label: "财务" }], // 角色 → 下拉
};
```

未传入、传入空数组、或规则类型为 `leader`/`formField`（无选项源）时维持自由输入；
已存在但不在选项清单中的历史值置顶保留，不会被下拉静默清空。需要组织架构树、
表单字段联动等更强选择器时，仍可经 `#node-{type}` 插槽或自建面板替换。

**运行态渲染契约**（Phase 2）：应用从引擎拿到实例状态后，经装饰器回填再传入组件——

```ts
import { applyApprovalInstanceState } from "yd-admin";

const instance = { nodes: { n1: "running", n2: "approved" }, edges: { c1: "passed" } };
const { nodes, connections } = applyApprovalInstanceState(props.nodes, props.connections, instance);
```

渲染效果：运行中节点描边加重、右上角状态角标（approved ✓ / rejected ✕），
连线按通过（成功色）/ 驳回（危险色 + 虚线）着色；编辑态不装饰即无任何运行态表现。

**边界**：执行引擎（实例/待办/审批动作）不属于组件库——由应用对接 Flowable/Camunda 或自研引擎；
更深度的运行态表现可基于 `#node-{type}` 插槽按实例状态覆写。

## Props

> **数据所有权**：`nodes` / `connections` 是图数据的初始值，组件持有一份可变副本。删除、粘贴、
> 撤销/重做、调色板新增、微调、对齐、布局切换等编辑直接落到副本并重绘画布，同时以
> `update:nodes` / `update:connections` 回传；就地修改传入数组不再驱动画布。整体换图请直接替换绑定的数组。

| Prop                      | Type                                                    | Default    | 描述                                                         |
| ------------------------- | ------------------------------------------------------- | ---------- | ------------------------------------------------------------ |
| `nodes`                   | `FlowNode[]`                                            | `[]`       | 节点数据（初始值，支持 `v-model:nodes`）                     |
| `connections`             | `FlowConnection[]`                                      | `[]`       | 连线数据（支持 `v-model:connections`）                       |
| `width`                   | `number \| string`                                      | `800`      | 画布宽度 (px)                                                |
| `height`                  | `number \| string`                                      | `600`      | 画布高度 (px)                                                |
| `readonly`                | `boolean`                                               | `false`    | 只读模式                                                     |
| `autoFit`                 | `boolean`                                               | `false`    | 自动适配 viewBox                                             |
| `zoomable`                | `boolean`                                               | `true`     | 启用滚轮缩放                                                 |
| `pannable`                | `boolean`                                               | `true`     | 启用拖拽平移                                                 |
| `showToolbar`             | `boolean`                                               | `true`     | 显示统一工具栏                                               |
| `minZoom`                 | `number`                                                | `0.2`      | 最小缩放比例                                                 |
| `maxZoom`                 | `number`                                                | `5`        | 最大缩放比例                                                 |
| `autoLayout`              | `boolean`                                               | `false`    | 启用自动布局                                                 |
| `layoutDirection`         | `"TB" \| "LR" \| "BT" \| "RL"`                          | `"TB"`     | 布局方向                                                     |
| `routingStyle`            | `"bezier" \| "orthogonal" \| "straight" \| "manhattan"` | `"bezier"` | 连线路由样式                                                 |
| `minimap`                 | `boolean`                                               | `false`    | 显示缩略图                                                   |
| `showJsonExport`          | `boolean`                                               | `false`    | 显示 JSON 导入导出按钮                                       |
| `editable`                | `boolean`                                               | `false`    | 启用编辑模式                                                 |
| `gridSnap`                | `boolean`                                               | `true`     | 启用网格吸附                                                 |
| `gridSize`                | `number`                                                | `20`       | 网格大小 (px)                                                |
| `showSnapline`            | `boolean`                                               | `true`     | 显示对齐辅助线                                               |
| `connectable`             | `boolean`                                               | `true`     | 启用连线创建                                                 |
| `showStencil`             | `boolean`                                               | `false`    | 显示节点面板                                                 |
| `stencilGroups`           | `StencilGroup[]`                                        | `[]`       | 节点面板分组                                                 |
| `layoutType`              | `"tree" \| "dag" \| "circular"`                         | `"tree"`   | 布局类型                                                     |
| `copyable`                | `boolean`                                               | `true`     | 启用复制粘贴                                                 |
| `clipboardMaxItems`       | `number`                                                | `50`       | 剪贴板最大数量                                               |
| `virtualized`             | `boolean`                                               | `true`     | 启用虚拟渲染（>200 节点时按视口过滤连线）                    |
| `virtualRenderConfig`     | `VirtualRenderConfig`                                   | `-`        | 虚拟渲染调参（buffer / threshold / spatialIndex / gridSize） |
| `groupable`               | `boolean`                                               | `false`    | 启用节点分组                                                 |
| `animationConfig`         | `FlowParticleConfig`                                    | `{}`       | 连线粒子动画配置                                             |
| `validationRules`         | `ValidationRule[]`                                      | `[]`       | 数据验证规则                                                 |
| `approvalAssigneeOptions` | `ApprovalAssigneeOptions`                               | `-`        | 审批人/抄送人选项源（审批预设，见「审批流预设」）            |
| `nodeMenuItems`           | `ContextMenuItem[]`                                     | `[]`       | 自定义节点菜单项                                             |
| `connectionMenuItems`     | `ContextMenuItem[]`                                     | `[]`       | 自定义连线菜单项                                             |
| `canvasMenuItems`         | `ContextMenuItem[]`                                     | `[]`       | 自定义画布菜单项                                             |
| `minimapConfig`           | `MinimapConfig`                                         | `{}`       | 缩略图配置                                                   |
| `layoutConfig`            | `LayoutConfig`                                          | `{}`       | 布局配置                                                     |

## Events

| Event                     | Payload                          | 描述                                              |
| ------------------------- | -------------------------------- | ------------------------------------------------- |
| `update:nodes`            | `FlowNode[]`                     | 图数据变更回传（`v-model:nodes`）                 |
| `update:connections`      | `FlowConnection[]`               | 连线变更回传（`v-model:connections`）             |
| `node-click`              | `FlowNode`                       | 节点点击                                          |
| `position-change`         | `(nodeId, x, y)`                 | 节点位置改变（拖拽/微调/对齐/布局），图数据已写回 |
| `node-drag-start`         | `FlowNode`                       | 节点拖拽开始                                      |
| `node-drag-end`           | `(nodeId, x, y)`                 | 节点拖拽结束                                      |
| `context-menu`            | `(action, targetType, targetId)` | 右键菜单操作                                      |
| `node-select`             | `string[]`                       | 节点选中                                          |
| `connection-select`       | `string[]`                       | 连线选中                                          |
| `node-label-change`       | `(nodeId, newLabel)`             | 节点文字修改                                      |
| `connection-label-change` | `(connectionId, newLabel)`       | 连线文字修改                                      |
| `connection-create`       | `(from, to)`                     | 连线创建                                          |
| `undo`                    | `void`                           | 撤销                                              |
| `redo`                    | `void`                           | 重做                                              |
| `group-create`            | `{ id, nodeIds }`                | 分组创建                                          |
| `group-remove`            | `groupId`                        | 分组删除                                          |
| `json-export`             | `FlowData`                       | JSON 导出                                         |
| `json-import`             | `FlowData`                       | JSON 导入                                         |

## Expose Methods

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

// 虚拟渲染
chartRef.value?.getIsVirtualRendering(); // boolean

// 数据验证：校验不在实例上，用公开的 composable 自行运行
// import { useDataValidation, createDefaultRules } from "yd-admin";
```

## 类型定义

```ts
type NodeType =
  | "rect"
  | "diamond"
  | "circle"
  | "terminal"
  | "gateway"
  | "ellipse"
  | "polygon"
  | "image"
  | "html";

type PortPosition = "top" | "right" | "bottom" | "left";
type PortShape = "circle" | "rect" | "diamond";
type PortGroupLayout = "packed" | "distribute";

interface FlowPort {
  id: string;
  position: PortPosition;
  label?: string;
  visible?: boolean;
  shape?: PortShape;
  size?: number;
  color?: string;
  strokeColor?: string;
  group?: string;
  maxConnections?: number;
  canSource?: boolean;
  canTarget?: boolean;
}

interface PortGroup {
  id: string;
  position: PortPosition;
  layout?: PortGroupLayout;
  shape?: PortShape;
  maxConnections?: number;
  canSource?: boolean;
  canTarget?: boolean;
  labelPrefix?: string;
  count?: number;
  spacing?: number;
}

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
  gatewayType?: "xor" | "and" | "or";
  ports?: FlowPort[];
  portGroups?: PortGroup[];
  draggable?: boolean;
  selectable?: boolean;
  rotation?: number;
  imageUrl?: string;
  polygonPoints?: number[];
  htmlContent?: string;
  data?: Record<string, unknown>;
}

interface FlowConnection {
  id: string;
  from: string;
  to: string;
  fromPort?: string;
  toPort?: string;
  label?: string;
  dashed?: boolean;
  color?: string;
  branchType?: "true" | "false" | "default";
  style?: "bezier" | "orthogonal" | "straight" | "manhattan";
  animated?: boolean;
  jumpover?: boolean | "smooth" | "arc";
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

// ─── Validation ──────────────────────────────────────────────────────

type ValidationSeverity = "error" | "warning" | "info";
type ValidationTarget = "node" | "connection" | "graph";

type NodeValidationRuleType =
  | "required-label"
  | "valid-position"
  | "valid-size"
  | "valid-connections"
  | "no-overlap"
  | "custom";

type ConnectionValidationRuleType =
  | "valid-endpoints"
  | "no-self-connection"
  | "no-duplicate"
  | "max-connections"
  | "custom";

type GraphValidationRuleType = "no-orphan-nodes" | "no-cycles" | "connected-graph" | "custom";

interface BaseValidationRule {
  id: string;
  name: string;
  enabled?: boolean;
  severity?: ValidationSeverity;
  message?: string;
}

interface NodeValidationRule extends BaseValidationRule {
  target: "node";
  ruleType: NodeValidationRuleType;
  validate?: (node: FlowNode, nodes: FlowNode[], connections: FlowConnection[]) => boolean;
  nodeTypes?: NodeType[];
}

interface ConnectionValidationRule extends BaseValidationRule {
  target: "connection";
  ruleType: ConnectionValidationRuleType;
  validate?: (conn: FlowConnection, nodes: FlowNode[], connections: FlowConnection[]) => boolean;
  maxConnections?: number;
}

interface GraphValidationRule extends BaseValidationRule {
  target: "graph";
  ruleType: GraphValidationRuleType;
  validate?: (nodes: FlowNode[], connections: FlowConnection[]) => boolean;
}

type ValidationRule = NodeValidationRule | ConnectionValidationRule | GraphValidationRule;

interface ValidationIssue {
  ruleId: string;
  severity: ValidationSeverity;
  message: string;
  target: ValidationTarget;
  targetId?: string;
}

interface ValidationResult {
  valid: boolean;
  issues: ValidationIssue[];
  issuesByTarget: Map<string, ValidationIssue[]>;
  errorCount: number;
  warningCount: number;
  infoCount: number;
}
```

## Composables

所有 composable 均可独立使用：

```ts
import {
  // Layout & Routing
  useLayout,
  useBezierRoute,
  useOrthogonalRoute,
  // ↑ 独立路由引擎：含 rankMap 分层感知端口选择、避障正交路由与 getConnectionRoute 查询，
  //   供外部精确控制路由；组件内部渲染走 useConnectionRender（已在 autoLayout 下启用 rank 感知）。
  // Core interaction
  useSelection,
  useHistory,
  useClipboard,
  useInlineEdit,
  useCreateConnection,
  useKeyboardShortcuts,
  useContextMenu,
  // Rendering & display
  useMinimap,
  useSnapline,
  useGridSnap,
  useVirtualRender,
  useFlowAnimation,
  useConnectionRender,
  // Features
  useStencil,
  useExport,
  useJsonSerializer,
  useForceLayout,
  useCircularLayout,
  useGroup,
  useAlignment,
  useDataValidation,
  // Orchestration（flow-chart.vue 内部装配，可复用）
  useCanvasEvents,
  useNodeInteraction,
  useDragResize,
  useSearch,
  useFlowShortcuts,
  useFlowLayouts,
  useFlowSerialization,
  // Routing（曼哈顿路由与交叉跳线为纯函数：跳线直接传入连线数组与渲染数据，含 path 与端点）
  manhattanRoute,
  manhattanRouteBatch,
  computeJumpoverPaths,
  // Utilities
  clientToSvg,
  clientToWorld,
  worldToClient,
  svgRootToWorld,
  worldToSvgRoot,
  IDENTITY_TRANSFORM,
  animatedTransition,
  getContainerSize,
  computeFitToView,
  computeBoundingBox,
  resolveNodePorts,
  computePortAbsolutePosition,
  getClosestPort,
  canPortsConnect,
} from "yd-admin";
```

## 坐标空间

自定义图层或复用上述组合包时，先确认处在哪一个空间，四个换算函数覆盖全部转换：

| 空间        | 存放内容                                          | 获取方式                                          |
| ----------- | ------------------------------------------------- | ------------------------------------------------- |
| 世界 world  | `FlowNode.x/y`、连线端点、连线路由                | 内层 `<g transform="translate(pan) scale(zoom)">` |
| SVG 根空间  | 选区框等不随缩放平移的图层                        | `clientToSvg(svg, clientX, clientY)`              |
| 视口 client | `position: fixed` 的 HTML overlay（内联编辑框等） | `worldToClient(svg, wx, wy, transform)`           |

- `svgRootToWorld` / `worldToSvgRoot`：世界 ↔ SVG 根空间。
- `clientToWorld` / `worldToClient`：视口 ↔ 世界，内部先过根 CTM（含 `viewBox` 映射）再扣除 pan/zoom。
- `WorldTransform` 即 `{ panX, panY, zoom }`；**`autoFit` 模式下必须传 `IDENTITY_TRANSFORM`**，此时适配由 `viewBox` 承担、变换 `<g>` 不带 transform。
- 无 CTM 环境（happy-dom 等）下 `clientToWorld` / `worldToClient` 回退 `getBoundingClientRect()` 平移，行为与浏览器 1:1 时一致。

## 键盘快捷键

| 快捷键             | 操作                                 |
| ------------------ | ------------------------------------ |
| `?` / `Ctrl+/`     | 切换快捷键帮助面板                   |
| `Ctrl+Z`           | 撤销                                 |
| `Ctrl+Y`           | 重做                                 |
| `Ctrl+A`           | 全选所有节点                         |
| `Ctrl+D`           | 复制选中节点                         |
| `Ctrl+C`           | 复制                                 |
| `Ctrl+X`           | 剪切                                 |
| `Ctrl+V`           | 粘贴                                 |
| `Ctrl+S`           | 保存 (触发 onUndo/ redo emit)        |
| `Ctrl+F`           | 搜索节点                             |
| `Delete/Backspace` | 删除选中节点/连线                    |
| `Escape`           | 取消选择 / 取消连线创建 / 取消框选   |
| `Arrow`            | 微调选中节点位置 (1px)               |
| `Shift+Arrow`      | 快速微调 (10px)                      |
| `Ctrl+Shift+1-6`   | 对齐 (左/右/水平居中/上/下/垂直居中) |
| `Ctrl+G`           | 分组选中节点                         |
| `Ctrl+Shift+G`     | 取消分组                             |

## 性能

| 场景     | 节点数  | 渲染方式                 |
| -------- | ------- | ------------------------ |
| 小型流程 | <200    | 全量 SVG                 |
| 中型流程 | 200-500 | 线性视口过滤             |
| 大型流程 | 500+    | 空间网格索引 (O(1) 查询) |

虚拟渲染 (`virtualized`) 在节点数超过阈值时自动激活，按视口裁剪**连线**渲染（含 `buffer` 外扩）；节点 DOM 目前仍全量渲染，`useVirtualRender().visibleNodes` 未被组件消费。

### 性能优化

- **粒子动画**: 计算结果缓存为 computed，避免每帧创建新数组
- **Snapline**: 早期终止优化，精确匹配时立即跳出循环
- **拖拽**: 节点引用在拖拽开始时缓存，避免每帧线性搜索
- **贝塞尔路由**: 路径缓存限制 500 条，连接路由 O(1) 查找
- **键盘快捷键**: 组合键解析结果缓存，避免每次按键重新解析
- **节点分组**: 折叠节点 ID 集合缓存为 computed
- **跳跃连线**: 批量处理交叉检测，跳线路径缓存
- **页面隐藏时暂停动画**: 使用 Page Visibility API

## 架构

组件采用 Composable 模式拆分，`flow-chart.vue` 作为编排层连接各模块：

```
flow-chart.vue (orchestrator)
├── use-canvas-events.ts     # 画布鼠标事件 (平移/缩放/框选/触摸)
├── use-node-interaction.ts  # 节点交互 (点击/右键/端口/提示)
├── use-drag-resize.ts       # 拖拽/调整大小/旋转
├── use-connection-render.ts # 连线渲染计算 (含跳跃连线)
├── use-keyboard-shortcuts.ts# 键盘快捷键 (组合键缓存)
├── use-context-menu.ts      # 右键菜单
├── use-search.ts            # 节点搜索
├── use-toast.ts             # 通知
├── use-alignment.ts         # 对齐
├── use-selection.ts         # 选择状态
├── use-history.ts           # 撤销重做
├── use-clipboard.ts         # 复制粘贴
├── use-inline-edit.ts       # 内联编辑
├── use-create-connection.ts # 连线创建
├── use-stencil.ts           # 节点面板
├── use-minimap.ts           # 缩略图
├── use-layout.ts            # 自动布局
├── use-bezier-route.ts      # 贝塞尔路由 (路径缓存)
├── use-orthogonal-route.ts  # 正交路由 + 曼哈顿路由集成
├── use-manhattan-router.ts  # 曼哈顿 A* 路径查找
├── use-jumpover.ts          # 跳跃连线 (曲线展平 + 交叉检测 + 弧线生成)
├── use-force-layout.ts      # 力导向布局
├── use-circular-layout.ts   # 圆形布局
├── use-virtual-render.ts    # 虚拟渲染 (空间网格索引)
├── use-group.ts             # 节点分组 (折叠缓存)
├── use-json-serializer.ts   # JSON 序列化
├── use-flow-animation.ts    # 连线动画 (可见性 API)
├── use-export.ts            # 图片导出
├── use-snapline.ts          # 对齐辅助线 (早期终止)
├── use-grid-snap.ts         # 网格吸附
├── use-data-validation.ts   # 数据验证引擎
├── utils.ts                 # 共享工具函数 (出入点/坐标空间换算: world ↔ SVG 根 ↔ client)
├── types.ts                 # 类型定义
└── components/
    ├── flow-node.vue             # 节点渲染 (9 种形状 + 旋转 + 验证指示器)
    ├── flow-connection.vue       # 连线渲染 (验证指示器 + 端点拖拽)
    ├── flow-toolbar.vue          # 统一工具栏 (复制/粘贴/快捷键按钮)
    ├── stencil-panel.vue         # 节点面板
    ├── flow-minimap.vue          # 缩略图
    ├── flow-layout-switcher.vue   # 布局切换
    ├── flow-property-panel.vue    # 属性面板 (旋转/端口组/验证/HTML)
    ├── flow-status-bar.vue        # 状态栏
    ├── flow-node-tooltip.vue      # 节点提示
    ├── flow-toast.vue            # Toast 通知
    ├── flow-group.vue            # 分组渲染
    ├── shortcut-help-overlay.vue  # 快捷键帮助
    └── inline-edit-overlay.vue    # 内联编辑
```
