# YdKnowledgeGraph 知识图谱组件

基于 Vue 3 + SVG 的交互式知识图谱可视化组件，适用于中小规模子图探索（默认 ≤ 300 节点，虚拟裁剪上限 2000 节点）。

## 特性

- **5 种布局**：`force`（力导向）、`circular`、`radial`、`concentric`、`preset`，可插拔布局引擎。
- **力导向算法**：自研 `force-simulation`，含中心力 / 多体斥力（Barnes-Hut 四叉树）/ 连线弹簧 / 碰撞力；支持增量布局与 `warmupTicks`。
- **交互**：滚轮缩放、拖拽平移、节点拖拽重定位、双指捏合缩放（移动端）、框选多选、节点/关系点击、邻居高亮、最短路径高亮、搜索、详情面板、小地图、工具栏。
- **视觉**：按 `schema` 着色与图例、缩放 LOD（低缩放隐藏标签/聚合边）、箭头标记、空状态、暗色主题变量。
- **导出**：`exportSvg`（XMLSerializer，自动转义）、`exportPng`（SVG → Canvas 栅格化）。

## Props

| 名称                 | 类型                               | 默认        | 说明                          |
| -------------------- | ---------------------------------- | ----------- | ----------------------------- |
| `data`               | `KnowledgeGraphData`               | —           | 实体/关系/类型 Schema（必填） |
| `type`               | `KgLayoutType`                     | `"force"`   | 布局类型                      |
| `size`               | `"small" \| "default" \| "large"`  | `"default"` | 尺寸规格                      |
| `rootId`             | `string`                           | —           | 径向/同心布局根节点           |
| `expandDepth`        | `number`                           | `0`         | 展开深度                      |
| `mode`               | `"single" \| "multiple" \| "none"` | `"single"`  | 选择模式（multiple 启用框选） |
| `showLegend`         | `boolean`                          | `true`      | 图例                          |
| `showMinimap`        | `boolean`                          | `false`     | 小地图                        |
| `showToolbar`        | `boolean`                          | `true`      | 工具栏（缩放/适配/路径）      |
| `showSearch`         | `boolean`                          | `false`     | 搜索框                        |
| `showDetailPanel`    | `boolean`                          | `false`     | 点击实体详情面板              |
| `expandable`         | `boolean`                          | `false`     | 渲染展开徽标                  |
| `highlightNeighbors` | `boolean`                          | `false`     | 悬停高亮邻居                  |
| `zoomable`           | `boolean`                          | `true`      | 滚轮/双指缩放                 |
| `pannable`           | `boolean`                          | `true`      | 拖拽平移                      |
| `layoutConfig`       | `KgLayoutConfig`                   | `{}`        | 布局参数（力导系数等）        |
| `engine`             | `GraphLayoutEngine`                | `kg-force`  | 可插拔布局引擎                |
| `emptyText`          | `string`                           | `""`        | 空状态文案                    |

## Events

`entity-click` / `entity-dblclick` / `entity-expand(entity, direction?)` / `relation-click(relation)` / `selection-change(entities)` / `canvas-click` / `layout-end(positions)`。

## Exposed 方法（模板 ref 调用）

`fitView()` · `zoomIn()` · `zoomOut()` · `resetZoom()` · `focus(id)` · `expand(id)` · `collapse(id)` · `expandAll()` · `collapseAll()` · `findPath(source, target)` · `getNeighbors(id)` · `getSelected()` · `highlightPath(ids)` · `clearHighlight()` · `fitSelected()` · `exportPng()` · `exportSvg()`。

## 性能特征

- **渲染管线**：SVG。适合清晰文本与无障碍，规模上限约 1–2k 节点；更大规模建议切换渲染后端（见路线）。
- **布局**：`<200` 节点用朴素 O(N²) 斥力即可；`≥200` 节点默认开启 Barnes-Hut，斥力降为 O(N log N)；布局在主线程同步一次性计算（非逐帧动画）。
- **增量布局**：展开/数据变更时以已有坐标为初值并固定已有节点（`preserveExisting`），仅松弛新增节点，**不重跑全量力导、布局不跳变**。
- **虚拟裁剪**：视口外实体不渲染。采用均匀空间网格哈希，平移/缩放时仅遍历与视口相交的格子，裁剪 O(N) → O(可见)。
- **查询缓存**：邻接表与 `id → 实体` 映射随 `data` 变化重算一次，高亮/路径/详情/圈选均复用 O(1) 查找。

## 近期优化记录

| 项                  | 说明                                                                                   |
| ------------------- | -------------------------------------------------------------------------------------- |
| 增量布局修复        | `relayout` 传入已有坐标作初值 + `preserveExisting`，消除展开跳变与全量重算             |
| Barnes-Hut 默认     | `N ≥ 200` 自动开启四叉树，避免 O(N²)                                                   |
| 邻接 / 实体映射缓存 | `neighborIds`/`findPath`/`detailRelations`/`getNeighbors` 由逐边 `find` 改为 O(1) 映射 |
| 边聚合查表          | `aggregateRelations` 预建 `id → type` 映射，O(R×N) → O(R+N)                            |
| 圈选 AABB 含半径    | `entitiesInRect` 用节点半径做相交判定，避免部分进入节点漏选                            |
| 节点拖拽            | pointer 拖拽重定位，坐标写入 `positions` 后由增量布局固定                              |
| 关系点击增强        | 点击关系同时选中两端节点                                                               |
| `expandAll` 去重    | 仅对未展开实体 emit，避免重复展开                                                      |
| 双指缩放            | touch 手势单指平移 + 双指捏合/平移，与 pointer 交互零冲突                              |
| 空间网格裁剪        | `use-virtual-render` 由线性扫描升级为均匀网格哈希                                      |

## 安全

- 渲染走 Vue 文本插值自动转义；`exportSvg` 使用 `XMLSerializer` 自动转义 `<>&"`，**无注入风险**。
- 若未来支持自定义 HTML label / 插槽，需引入 `DOMPurify` 之类 sanitize。

## 路线 / 已知限制

- **万级节点**：当前 SVG 管线不推荐。需要时在 `GraphLayoutEngine` 思路上把渲染抽象为可插拔后端（SVG / Canvas / WebGL）。
- 无社区发现 / 聚类、无分层（dagre）布局、边交互目前仅点击高亮（无独立选中态）。
