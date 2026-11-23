# 知识图谱 KnowledgeGraph

`YdKnowledgeGraph` 是一个零依赖的 SVG 知识图谱组件，用于探索式展示实体与关系网络。
它复用了流程图（flow-chart）的视口换算、力导向与虚拟渲染思路，但在数据模型（本体
Schema）、布局调度、图算法三个维度与流程图独立。

## 何时使用

- 展示组织架构、权限关系、商品类目、审批链路、客群标签等「实体-关系」网络
- 需要点击实体查看详情、按类型过滤、缩放平移浏览大规模关系图
- 后端已算好坐标时，使用 `type="preset"` 直接渲染，前端零布局成本

## 属性

| 属性                 | 类型                                                            | 默认值        | 说明                                                                            |
| -------------------- | --------------------------------------------------------------- | ------------- | ------------------------------------------------------------------------------- |
| `data`               | `KnowledgeGraphData`                                            | —             | 图数据（实体 + 关系 + 可选本体 schema），必填                                   |
| `type`               | `'force' \| 'circular' \| 'radial' \| 'concentric' \| 'preset'` | `'force'`     | 布局算法预设（场景预设语义，见 §9.11 第 6 条）                                  |
| `size`               | `'small' \| 'default' \| 'large'`                               | `'default'`   | 组件尺寸（决定预设高度 320 / 480 / 640）                                        |
| `height`             | `number \| string`                                              | —             | 画布高度，数字按 px；不传或非有限值时由 `size` 决定；`0` 合法（折叠态）         |
| `rootId`             | `string`                                                        | —             | 深链路起始实体（径向布局的根）                                                  |
| `expandDepth`        | `number`                                                        | `0`           | 自动展开深度：`N` 表示从起始节点露出第 1~N 层邻居；`0` 表示不自动展开（见下方） |
| `mode`               | `'single' \| 'multiple' \| 'none'`                              | `'single'`    | 选择模式（布局选择语义，见 §9.3 判定第 2 条）                                   |
| `showLegend`         | `boolean`                                                       | `true`        | 是否显示图例                                                                    |
| `showMinimap`        | `boolean`                                                       | `false`       | 是否显示小地图                                                                  |
| `showToolbar`        | `boolean`                                                       | `true`        | 是否显示工具栏                                                                  |
| `showSearch`         | `boolean`                                                       | `false`       | 是否显示搜索框                                                                  |
| `showDetailPanel`    | `boolean`                                                       | `false`       | 是否显示详情面板                                                                |
| `expandable`         | `boolean`                                                       | `false`       | 是否允许展开邻居（裸形容词能力位）                                              |
| `highlightNeighbors` | `boolean`                                                       | `false`       | 悬停是否高亮邻居                                                                |
| `zoomable`           | `boolean`                                                       | `true`        | 是否可缩放                                                                      |
| `pannable`           | `boolean`                                                       | `true`        | 是否可平移                                                                      |
| `layoutConfig`       | `KgLayoutConfig`                                                | —             | 布局配置（斥力、引力、迭代次数等）                                              |
| `engine`             | `GraphLayoutEngine`                                             | 内置 kg-force | 可插拔的力导向布局引擎，用于替换内置实现                                        |
| `emptyText`          | `string`                                                        | —             | 空状态文案（i18n 兜底）                                                         |

> `expandDepth` 的起算点：`rootId` 存在时从它出发，否则取 `data.entities[0]`。
> 它只预置节点的**展开态**（配合 `expandable` 的 +/− 指示器），不代替真正的邻居加载；
> 因此也不会在首屏静默抛出 `entity-expand` 事件——异步邻居仍由用户点击触发。

## 事件

| 事件               | 参数                                            | 说明                                 |
| ------------------ | ----------------------------------------------- | ------------------------------------ |
| `entity-click`     | `(entity: KgEntity)`                            | 点击实体                             |
| `entity-dblclick`  | `(entity: KgEntity)`                            | 双击实体                             |
| `entity-expand`    | `(entity: KgEntity, direction?: 'in' \| 'out')` | 请求展开邻居（异步，由外部回流数据） |
| `relation-click`   | `(relation: KgRelation)`                        | 点击关系                             |
| `selection-change` | `(entities: KgEntity[])`                        | 选择变化                             |
| `canvas-click`     | —                                               | 点击空白画布                         |
| `layout-end`       | `(positions: Record<string, KgPoint>)`          | 布局收敛完成                         |

## 方法（defineExpose）

| 方法                                      | 说明                                       |
| ----------------------------------------- | ------------------------------------------ |
| `fitView()`                               | 适应画布                                   |
| `zoomIn()` / `zoomOut()` / `resetZoom()`  | 缩放控制                                   |
| `focus(id)`                               | 聚焦到指定实体                             |
| `expand(id, direction?)` / `collapse(id)` | 展开/收起邻居                              |
| `expandAll()` / `collapseAll()`           | 全部展开/收起                              |
| `findPath(source, target)`                | 最短路径（BFS），返回实体数组或 `null`     |
| `getNeighbors(id)`                        | 获取相邻实体                               |
| `getSelected()`                           | 获取当前选中实体                           |
| `highlightPath(source, target)`           | 高亮最短路径（BFS），返回实体数组或 `null` |
| `clearHighlight()`                        | 清除高亮与路径拾取状态                     |
| `fitSelected()`                           | 适应当前选中实体                           |
| `exportPng()` / `exportSvg()`             | 导出为图片/SVG 字符串                      |

## 数据模型

```ts
interface KgSchema {
  entityTypes: Record<
    string,
    { label: string; color?: string; shape?: KgEntityShape; icon?: string; size?: number }
  >;
  relationTypes: Record<string, { label: string; color?: string; dashed?: boolean }>;
}

interface KnowledgeGraphData {
  schema?: KgSchema;
  entities: KgEntity[];
  relations: KgRelation[];
}
```

`data.schema` 缺省时，组件使用确定性兜底色板（按 `type` 哈希取色），保证开箱即用。

## 示例

```vue
<script setup lang="ts">
import { YdKnowledgeGraph } from "yd-admin";

const data = {
  schema: {
    entityTypes: {
      person: { label: "人物", color: "#3b82f6", shape: "circle" },
      org: { label: "组织", color: "#22c55e", shape: "rect" },
    },
    relationTypes: {
      worksAt: { label: "任职于", color: "#94a3b8" },
    },
  },
  entities: [
    { id: "u1", type: "person", label: "张三" },
    { id: "o1", type: "org", label: "某科技公司" },
  ],
  relations: [{ id: "r1", source: "u1", target: "o1", type: "worksAt" }],
};
</script>

<template>
  <YdKnowledgeGraph :data="data" type="force" />
</template>
```

## 探索能力

- **搜索**：`showSearch` 显示搜索框（或 `Ctrl/Cmd + F` 聚焦），按标签 / ID / 类型实时弱化不匹配实体。
- **详情面板**：`showDetailPanel` 点击实体后展示其属性与邻居关系，点击关系行可聚焦对方节点。
- **展开 / 收起**：实体标记 `expandable` 且 `expandable` 为 `true` 时，节点右上角出现 `+ / −` 徽标，点击触发 `entity-expand` / `entity-collapse`（外部回流邻居数据后组件自动重排）。
- **最短路径**：工具栏「⤳」进入两步拾取（先选起点再选终点），自动高亮路径；也可命令式调用 `highlightPath(source, target)`，`clearHighlight()` 清除高亮。
- **小地图**：`showMinimap` 显示缩略图，点击跳转视口中心；主视图视口矩形实时联动。
- **标签 LOD**：缩放小于阈值（0.45）时自动隐藏实体标签，减少大图视觉 clutter。
- **边聚合 LOD**：实体数 > 60 且缩放 < 0.3 时，同 `(sourceType → targetType)` 的边归并为质心连线，线宽 ∝ 边数，显著降低大图绘制开销与 clutter。
- **关系点击**：点击边触发 `relation-click`（携带 `KgRelation`），并高亮其两端实体；搜索时非匹配边自动弱化。

## 性能说明

- 默认力导向在节点数 ≤ 200 时采用 O(n²) 精确斥力；超过 200 自动启用 Barnes-Hut
  四叉树近似（O(n log n)），可在 `layoutConfig.barnesHut` 控制。
- 实体数超过 2000 时启用空间网格虚拟渲染，仅绘制视口内节点。
- 大规模场景推荐后端预计算坐标并使用 `type="preset"`，避免前端布局成本。

## 插槽

| 插槽名 | 说明               |
| ------ | ------------------ |
| empty  | 无节点时的占位内容 |
