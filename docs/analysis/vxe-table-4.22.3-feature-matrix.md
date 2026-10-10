# vxe-table 4.22.3 ↔ YdTable 功能点逐项对比与优化清单

> 对比基准：vxe-table `4.22.3`（`C:/development/tmp/vxe-study/vxe-table`）vs YdTable（当前工作树）。
> 配套：`vxe-table-4.22.3-study.md`（架构）、`vxe-table-4.22.3-study-supplement.md`（四维复核）。
>
> **判定图例**：✅ 已对齐（无需动） · ⚠️ 需优化（有具体问题） · ➕ 建议新增 · ⏸ 待评估 · ❌ 不采纳

---

## 一、功能点对比总表

### A. 数据与算法层

| #   | 功能点                     | vxe 4.22.3                                                         | YdTable                                                                                                 | 判定 | 说明                                          |
| --- | -------------------------- | ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------- | ---- | --------------------------------------------- |
| A1  | 单列排序                   | `handleSortEvent`（`table.ts:1516`）                               | `use-table-sort.ts:handleSort`                                                                          | ✅   | —                                             |
| A2  | 多列排序                   | `sortConfig.multiple` + Shift                                      | Shift 触发                                                                                              | ⚠️   | 多列开关**不可配置**（硬编码 Shift）          |
| A3  | 排序顺序可配               | `sortConfig.orders` 默认 `['asc','desc',null]`                     | 硬编码 asc→desc→none（`use-table-sort.ts:150-165`）                                                     | ➕   | 无法只要「升/降」两态                         |
| A4  | 多列排序时序               | `sortConfig.chronological`（按 `sortTime` 排）                     | 无                                                                                                      | ➕   | vxe `table.ts:2427-2429`                      |
| A5  | 自定义排序                 | 列级 `sortMethod` + 全局 `sortMethod`                              | 仅列级                                                                                                  | ⚠️   | 全局 `sortMethod` 缺失                        |
| A6  | **排序算法**               | 先构建 `orderColumns`（`table.ts:2408-2426`）再 `orderBy` 一次完成 | **在比较器内查列树**（`use-table-sort.ts:117` 调用 `getSortMethodForKey`，定义在 `:47`）                | ⚠️⚠️ | **O(n log n) × O(列数) 树遍历**               |
| A7  | 文本筛选                   | `filterMethod` / 内置                                              | `use-table-data-pipeline.ts:203-218`                                                                    | ✅   | 支持 contains/equals/startsWith/endsWith      |
| A8  | 数值筛选                   | 内置                                                               | `:189-202`（min/max/精确）                                                                              | ✅   | —                                             |
| A9  | 多选筛选                   | 内置                                                               | `:142-173` **倒排索引**                                                                                 | ✅   | YdTable 此处算法更优                          |
| A10 | 日期筛选                   | 内置                                                               | `:219-223` **仅字符串包含**                                                                             | ⚠️   | 无范围/比较                                   |
| A11 | 自定义筛选                 | 列级 `filterMethod` + 全局 `filterMethod`（`table.ts:2441-2450`）  | 无                                                                                                      | ➕   | 业务自定义匹配无法表达                        |
| A12 | 筛选重置/恢复              | `filterResetMethod` / `filterRecoverMethod`                        | 无                                                                                                      | ➕   | —                                             |
| A13 | 树深度筛选                 | `filterConfig.isDeep` + `searchTree`                               | 无                                                                                                      | ➕   | 树模式下筛选不深入子节点                      |
| A14 | 唯一值枚举                 | `toFilters` 预计算                                                 | `use-table-filter.ts:84-102`                                                                            | ⚠️   | **遍历每行 `Object.keys(row)`（含非筛选列）** |
| A15 | 本地分页                   | ✅                                                                 | `use-table-data-pipeline.ts:285-291`                                                                    | ✅   | —                                             |
| A16 | 服务端分页/排序/筛选       | `proxyConfig`（独立包）                                            | `use-table-proxy.ts`                                                                                    | ✅   | YdTable 内置                                  |
| A17 | 树（children 嵌套）        | ✅                                                                 | `use-table-tree.ts`                                                                                     | ✅   | —                                             |
| A18 | 树 `transform`（扁平转树） | ✅ `toArrayTree`                                                   | 无                                                                                                      | ➕   | 父字段形式的扁平数据无法直接展示              |
| A19 | 树懒加载 `lazy`            | ✅ `treeConfig.lazy` + `loadMethod`                                | 无                                                                                                      | ➕   | 大树的按需加载                                |
| A20 | 树连线 `showLine`          | ✅                                                                 | 无                                                                                                      | ➕   | 视觉增强                                      |
| A21 | 展开状态受控/保留          | `expandRowKeys` + `reserve`                                        | 仅 `defaultExpandAll`                                                                                   | ➕   | 无法外部控制展开集                            |
| A22 | **树扁平化算法**           | 保留原行引用 + `treeExpandedMaps`                                  | **每次全量重建 + 每节点 spread**（`use-table-tree.ts:33-77`，`:61` `...node`）                          | ⚠️⚠️ | 展开一次 = O(全树) + 全量新对象               |
| A23 | 单选/多选                  | ✅                                                                 | `use-table-selection.ts`                                                                                | ✅   | —                                             |
| A24 | 全选/半选                  | ✅                                                                 | `:77-92` 单次 O(n)                                                                                      | ✅   | 实现良好                                      |
| A25 | 禁用/拦截                  | `checkboxConfig.disabled/beforeCheck`                              | ✅（`CheckboxConfig`）                                                                                  | ✅   | 0.4.x 已修「声明了不生效」                    |
| A26 | 跨页保留选择               | `checkboxConfig.reserve`                                           | 无                                                                                                      | ➕   | 翻页后选中项是否保留不可控                    |
| A27 | **行索引查询**             | `fullAllDataRowIdData` 映射                                        | **`getData().indexOf(row)`**（`use-table-selection.ts:97/168/199/207`、`use-table-cell-editing.ts:76`） | ⚠️⚠️ | **`isRowDisabled` 每行调用 → 全表 O(n²)**     |
| A28 | 合并单元格                 | `spanMethod`                                                       | `spanMethod`                                                                                            | ✅   | —                                             |
| A29 | 配置式合并                 | `mergeCells` 数组                                                  | 无                                                                                                      | ➕   | —                                             |
| A30 | 表尾合并                   | `mergeFooterItems`                                                 | 无                                                                                                      | ⏸    | 低频                                          |

### B. 渲染与性能层

| #   | 功能点            | vxe 4.22.3                                          | YdTable                    | 判定 | 说明                                 |
| --- | ----------------- | --------------------------------------------------- | -------------------------- | ---- | ------------------------------------ |
| B1  | 纵向虚拟滚动      | ✅（渲染区/可见区分离）                             | `use-table-virtual.ts`     | ⚠️   | 固定行高、无阈值、容器尺寸非响应     |
| B2  | 横向虚拟滚动      | `virtualXConfig`                                    | 无                         | ➕   | 宽表（>20 列）时明显                 |
| B3  | 虚拟滚动阈值      | `gt`（`table.ts:4421`）                             | 无                         | ➕   | 短列表不必虚拟化                     |
| B4  | 变高行            | `rowHeightStore` + `getRowMaxHeight`                | 无（固定 `rowHeight`）     | ➕   | 换行内容行不可用                     |
| B5  | 单元格 pre-empty  | ✅（`body.ts:313-328`）                             | 无                         | ➕   | 合并单元格跨区错位的解法             |
| B6  | 固定列            | ✅                                                  | `use-table-fixed.ts`       | ⚠️   | **`%`/`auto` 宽度偏移算错**（`:29`） |
| B7  | 列宽自适应 `auto` | ✅ 实测 + 均值分配（`table.ts:2040-2139`）          | 无                         | ➕   | —                                    |
| B8  | 渲染优化开关      | `computeIsBodyRenderOptimize`（`table.ts:505-523`） | 无                         | ➕   | 条件降级渲染                         |
| B9  | 骨架屏            | 无                                                  | ✅ `skeleton`              | ✅   | **YdTable 领先**                     |
| B10 | 空态自定义        | `emptyRender`                                       | 仅 `emptyText`             | ➕   | 无法放 VNode/插槽                    |
| B11 | 加载态自定义      | `loadingConfig`                                     | 仅 `loading`/`loadingText` | ➕   | —                                    |

### C. 交互与编辑层

| #   | 功能点          | vxe 4.22.3                  | YdTable                               | 判定 | 说明                        |
| --- | --------------- | --------------------------- | ------------------------------------- | ---- | --------------------------- |
| C1  | 单元格/整行编辑 | `editConfig.mode`           | `EditConfig.mode`                     | ✅   | —                           |
| C2  | 编辑校验        | `validConfig` + `editRules` | `use-table-validation.ts`             | ✅   | —                           |
| C3  | 编辑触发方式    | `trigger`                   | `trigger`                             | ✅   | —                           |
| C4  | 变更/新增高亮   | `editDirtyConfig`           | `showUpdateStatus`/`showInsertStatus` | ✅   | —                           |
| C5  | 键盘导航        | `keyboardConfig`            | `use-table-keyboard.ts`               | ✅   | **YdTable 有 a11y，vxe 无** |
| C6  | 剪贴板          | 区域级 `clipConfig`         | `use-table-clipboard.ts`              | ✅   | YdTable 为单元格级，够用    |
| C7  | 右键菜单        | `menuConfig`                | `use-table-context-menu.ts`           | ✅   | —                           |
| C8  | 行拖拽排序      | `rowDragConfig`             | `rowDrag`                             | ✅   | —                           |
| C9  | 列拖拽排序      | `columnDragConfig`          | `Column.draggable`                    | ✅   | —                           |
| C10 | 列宽调整        | `resizableConfig`           | `use-table-column-resize.ts`          | ✅   | —                           |
| C11 | 展开行          | `expandConfig`              | `use-table-expand.ts`                 | ✅   | —                           |
| C12 | 单元格区域选择  | `areaConfig`（含填充/扩展） | 无                                    | ❌   | 成本极高、与编辑模型耦合    |
| C13 | 查找替换 FNR    | `fnrConfig`                 | 无                                    | ❌   | 非组件职责                  |
| C14 | 撤销/重做       | `undoRedoHistoryConfig`     | 无                                    | ❌   | 应由业务层状态管理          |

### D. 工具与集成层

| #   | 功能点                    | vxe 4.22.3                         | YdTable                         | 判定 | 说明                                 |
| --- | ------------------------- | ---------------------------------- | ------------------------------- | ---- | ------------------------------------ |
| D1  | 导出 CSV/Excel/JSON       | `exportConfig`                     | `use-table-export.ts`           | ✅   | **YdTable 的 CSV 注入防护更好**      |
| D2  | 导入                      | `importConfig`                     | `use-table-import.ts`           | ✅   | —                                    |
| D3  | 列自定义（显隐 + 持久化） | `customConfig`                     | `use-table-custom.ts`           | ✅   | —                                    |
| D4  | 工具栏                    | 独立 `vxe-toolbar` 包              | `toolbarConfig`                 | ✅   | YdTable 内置                         |
| D5  | 汇总 / 表尾               | `showFooter` + `footerMethod`      | `showSummary` + `summaryMethod` | ✅   | —                                    |
| D6  | 打印                      | `printConfig`                      | 无                              | ❌   | `window.print()` 即可                |
| D7  | 数据聚合 / 透视           | `aggregateConfig`                  | 无                              | ❌   | 独立业务域                           |
| D8  | 国际化                    | 26 语言包                          | zh-CN / en-US                   | ⏸    | 按需扩，`locales` 守卫要求双语言同步 |
| D9  | 无障碍                    | **0 个 `aria-*`/`role`**           | role + aria-sort + 键盘         | ✅   | **YdTable 明显领先**                 |
| D10 | 声明式列 `<vxe-column>`   | ✅（provide/inject 注册）          | 仅 `columns` 数组               | ⏸    | 高成本（新组件 + 五关）              |
| D11 | 全局配置下发              | 每个 prop 读 `getConfig().table.x` | ConfigProvider 无表格域         | ➕   | —                                    |
| D12 | 实例方法 API              | `$table.*`（含私有）               | 46 扁平方法 + 分组视图          | ✅   | YdTable 分组视图更可发现             |

---

## 二、需要优化的逻辑与算法（按严重度排序）

> 全部为本轮实测定位，附精确行号与改法。

### 🔴 O1 — 排序：比较器内查列树（`use-table-sort.ts:112-125`）

```ts
data.sort((a, b) => {
  for (const state of currentSortStates) {
    const customSort = getSortMethodForKey(state.key);   // ← :117 每比较一次就遍历列树
    ...
```

`getSortMethodForKey`（`:47-70`）递归遍历 `columns` 树。比较次数 ≈ n·log n → 总代价 **O(n log n × 列数)**，且每次比较都重复同一查找。

**改法**（对齐 vxe `table.ts:2408-2426`）：排序前一次性解析成 `Map<string, SortMethod>`，比较器只做查表：

```ts
const methodMap = new Map<string, SortMethod>();
for (const s of currentSortStates) {
  const m = getSortMethodForKey(s.key);
  if (m) methodMap.set(s.key, m);
}
data.sort((a, b) => { ... const customSort = methodMap.get(state.key); ... });
```

**验证**：`tests/use-table-sort.test.ts` 需全绿；补一条「比较器不重复遍历列树」的调用计数断言（用 spy 计数 `getSortMethodForKey` 调用次数 ≤ 列数）。

---

### 🔴 O2 — 选择：逐行 `indexOf` 导致 O(n²)（`use-table-selection.ts:97/168/199/207`、`use-table-cell-editing.ts:76`）

```ts
function isRowDisabled(row) {
  const index = getData().indexOf(row); // ← :199 每行都线性扫一遍
  return cfg.disabled(row, index);
}
```

`isRowDisabled` / `isRowRadioDisabled` 在模板里**逐行调用** → 全表 **O(n²)**。1 万行 = 1 亿次比较。

**改法**（对齐 vxe 的 `fullAllDataRowIdData` 思路）：在数据管线产出 `displayData` 时顺带建 `Map<row, index>`（或 WeakMap），查询 O(1)。注意 vxe 是把索引挂在行上（`rowId`），YdTable 不宜污染用户数据 → 用 `WeakMap` 更干净。

**验证**：补「1 万行下 `isRowDisabled` 调用耗时比值」断言（比值型，best-of-N）。

---

### 🟠 O3 — 树：展开一次全量重建（`use-table-tree.ts:33-77`）

> **⛔ 2026-10-10 复盘：论证已被实测证伪，本项不采纳**（详见「四、明确不采纳」下的「O3 复盘」）。
> 保留原文仅作存档。

```ts
const flatData = computed(() => {
  ... result.push({ ...node, _treeLevel: level, ... });   // ← :61 每个节点都 spread 出新对象
});
```

任一节点展开 → 整棵树重新遍历 + **每个节点都产生新对象**（行引用全变 → 下游 `:key` 与子组件全部重渲染）。vxe 不复制行，用 `treeExpandedMaps` 单独维护展开集。

**改法**：① 保留原行引用，层级/父键放在**独立的 `Map<rowKey, {level, parentKey}>`**；② 展开/折叠只重算受影响的可见区间（或至少不 spread 行对象）。

**注意**：`_treeLevel` 等字段已被 `table-body.vue` 读取，改动需同步模板。**先补测试再改。**

---

### 🟠 O4 — 固定列：`%` / `auto` 宽度偏移算错（`use-table-fixed.ts:29`）

```ts
return parseFloat(width.replace("px", "")) || 100; // "50%" → 50（当成 50px）；"auto" → NaN → 100
```

`fixedLeftOffsets` / `fixedRightOffsets` 累加的是「假像素」。若列宽写百分比或 `auto`，**左侧固定列的 `left` 偏移会错位**。

**改法**：① 百分比/auto 需真实测量（`getBoundingClientRect`）后回填；② 或明确不支持并在 `docs/components/table.md` 声明约束（低成本、零风险）。**推荐先做 ②，再评估 ①。**

---

### 🟡 O5 — 筛选：唯一值枚举遍历全部字段（`use-table-filter.ts:84-102`）

```ts
for (const row of options.dataSource.value) {
  for (const key of Object.keys(row)) {   // ← :88 含所有非筛选列
```

宽表（20+ 字段）下，筛选下拉只为 1~2 列枚举值，却扫了全部字段。

**改法**：只遍历 `columns().filter(c => c.filterable)` 的 key。

---

### 🟡 O6 — 数据管道：`computed` 内写闭包变量（`use-table-data-pipeline.ts:77-79/97-100/270-272`）

```ts
let _lastFilterKey = "";
const filteredData = computed(() => { ... _lastFilterKey = filterKey; ... });   // computed 有副作用
```

功能上正确（缓存 + 引用比较），但 **`computed` 应是纯函数**；在 SSR / 并发渲染 / `effectScope` 重建下语义不稳。

**改法**：缓存移到 `computed` 外的 `ref`/`shallowRef`，用 `watch` 维护；或保留但加注释说明「缓存只做加速、不参与语义」。**属代码质量项，非功能缺陷。**

---

### 🟡 O7 — 日期筛选仅为字符串包含（`use-table-data-pipeline.ts:219-223`）

`String(filter.value)` 与单元格字符串做 `includes`。`2026-1-1` 匹配不到 `2026-01-01`。

**改法**：解析成时间戳做范围比较；`FilterState` 增加 `dateRange`。

---

### 🟡 O8 — `totalHeight` 空数据回落语义待确认（`use-table-virtual.ts:34-44`）

空数据时回落到 `lastNonZeroHeight` / `height`，有测试断言回落 500。**可能是「加载中不塌陷」的有意设计** → **动之前先确认意图**（本仓明令：改默认值/语义前先 grep 测试依赖）。

---

### 🟡 O9 — 树形三个 prop 是完整死链（声明 → 传递 → 零读取）

2026-10-10 实测（`grep` 全库，非文件名匹配）：

| 名字               | 声明处                 | 传递处                                            | 读取点 |
| ------------------ | ---------------------- | ------------------------------------------------- | ------ |
| `treeData`         | `table-body.vue` Props | `use-table-sub-component-props.ts` → `bodyProps`  | **0**  |
| `treeGetIndent`    | `table-body.vue` Props | 同上（源 `table.vue` 的 `treeCtx.getIndent`）     | **0**  |
| `treeExpandedKeys` | `table-body.vue` Props | 同上（源 `table.vue` 的 `getTreeExpandedKeys()`） | **0**  |

即：三个 prop 一路从 composable 接到子组件，**子组件从未读过**。最典型的是 `treeGetIndent`——
它看起来是「按层级算缩进」的完整功能，实际上模板把同样的算式**内联**了
（`table-body.vue:363`：`row._treeLevel * (treeConfig.indent || 20)`），
所以 `useTableTree.getIndent` 是**只被这条死链"读过"**的死函数
（`config-consumers` 守卫只检查「有没有读取点」，抓不到这种「读到了但输入没有出口」的 C 类）。

**⚠️ 不能直接删** —— 存在守卫级联，且属公共 API 变更（`YdTableBody` 经
`components/index.ts → data-display → table/index.ts` 是**包根导出**，
`UNREGISTERED_BY_DESIGN` 里只有两个 AI 基件，不含它）：

```
删 treeData          → getTreeFlatData（sub-props 选项）也没了消费者
删 treeExpandedKeys  → getTreeExpandedKeys 没了消费者 → useTableTree.expandedKeys
                       只剩声明处内读取 → UseTableTreeReturn.expandedKeys 触发 config-consumers 违规
删 treeGetIndent     → 同理牵连 useTableTree.getIndent
```

另：`table-body.vue` 是**多根模板**（`<template v-if>` / `v-else`），
移除 prop 后若外部仍传同名 kebab 属性，Vue 会 DEV 告警并**丢弃**该属性（不会落到某个根元素上）。

**建议**：单独一轮做，三处一起删（`table-body` Props + `use-table-sub-component-props` 的选项与
`bodyProps` + `table.vue` 的三个 getter + `use-table-tree.ts` 的 `getIndent` / `expandedKeys`），
并在 CHANGELOG 标注为「删除从未生效的 prop」。**本轮（行为修复轮）未动。**

---

## 三、建议新增的功能点（按性价比排序）

| 优先级 | 功能点                                       | 理由                                                   | 成本/风险                                 |
| ------ | -------------------------------------------- | ------------------------------------------------------ | ----------------------------------------- |
| **P0** | 虚拟滚动阈值 `virtualScrollThreshold`        | **本仓已有先例**（`select.vue:205-238`），形状照抄即可 | 低                                        |
| **P0** | 容器尺寸响应（ResizeObserver）               | 修复 `visibleCount` 不更新                             | 低（需 `typeof ResizeObserver` 兜底）     |
| **P0** | `ConfigProvider` 增 `table` 域               | 全局下发 `stripe`/`bordered`/`emptyText`/`rowHeight`   | 中（`config-consumers` 要求字段有读取点） |
| **P1** | 列级 + 表级 `filterMethod`                   | 业务自定义匹配（A11）                                  | 中（需 `docs` 属性表 + 测试）             |
| **P1** | `sortConfig`（`orders`/`multiple`/`remote`） | 排序行为可配（A2/A3）                                  | 中                                        |
| **P1** | 选择 `reserve`（跨页保留）                   | 翻页选中语义（A26）                                    | 中                                        |
| **P2** | 树 `expandRowKeys`（受控展开）               | 外部控制展开集（A21）                                  | 中                                        |
| **P2** | `emptyRender` / `loadingConfig`              | 空态/加载态放 VNode（B10/B11）                         | 低                                        |
| **P2** | 变高行                                       | 换行内容行（B4）                                       | 高（需测量 + 缓存）                       |
| **P2** | 横向虚拟滚动                                 | 宽表（B2）                                             | 高                                        |
| **P2** | 树 `transform` / `lazy`                      | 扁平数据、大树（A18/A19）                              | 中                                        |
| **P3** | 配置式 `mergeCells`                          | 声明式合并（A29）                                      | 中                                        |
| **P3** | 列宽 `auto` 自适应                           | 撑满容器（B7）                                         | 高（需实测算法）                          |
| **P3** | 声明式列 `<YdTableColumn>`                   | 具名插槽列（D10）                                      | 高（新组件五关齐发）                      |

---

## 四、明确不采纳（附理由）

| 功能                               | 理由                                                                            |
| ---------------------------------- | ------------------------------------------------------------------------------- |
| `html` 列类型                      | **vxe 的 XSS 面**（`cell.ts:174/1114` `innerHTML` 直注）；YdTable 现零 `v-html` |
| 单元格区域选择 / 填充              | 成本极高，与现有编辑模型耦合，收益低频                                          |
| 查找替换 FNR                       | 非表格组件职责，宿主页面更合适                                                  |
| 撤销 / 重做                        | 应由业务层状态管理承担，组件内做会与父组件数据契约冲突                          |
| 打印                               | `window.print()` + 打印样式即可                                                 |
| 数据聚合 / 透视                    | 独立业务域；`summaryMethod` 可近似                                              |
| 80+ 个 `xxxConfig` prop 全盘对象化 | API 面积爆炸；只对「需全局下发」的项引入 config                                 |
| `xe-utils` 全家桶                  | 新增运行时依赖会撞 `validate:size`（82 files / 3507.57 kB 基线）                |
| O3 树扁平化重写（① 保留原行引用）  | **论证已被实测证伪**，见下方「O3 复盘」；② 区间重算成本远高于收益               |

### O3 复盘（2026-10-10 实测，结论：**不做**）

原文的论证是「行引用全变 → 下游 `:key` 与子组件全部重渲染」。逐条核实后**两条都不成立**：

| 原论证           | 实测                                                                                                                                                                                                         |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `:key` 全变      | 行的 `:key` 是 `getRowKeyStr(row)` → `props.getRowKey(row)` → **由 rowKey/rowField 字段值派生**，与对象身份无关；虚拟模式下更是 `row.__virtualIndex`（窗口内绝对下标）                                       |
| 子组件全部重渲染 | `table-body.vue` 的单元格是**内联 `<td>`**，每行唯一的子组件是 `<YdIcon>`（静态 `name`，不接收 `row`）→ 没有任何子组件因 `row` 身份变化而更新；而 `v-for` 数据源换了数组引用，`tbody` **本来就会整体重渲染** |

即：稳定的行身份**换不来任何渲染收益**，剩下的只有「每个节点少一次对象展开」——
而遍历本身已是 `O(N)`，spread 只是常数因子。代价却是：

- `_treeLevel` / `_treeParentKey` / `_treeIsLeaf` / `_treeExpanded` 是**已测试 + 已文档化**的对外契约
  （`tests/use-table-tree.test.ts:51-55`、`tests/table-body-max.test.ts:201-202`、`docs/components/table.md`）；
- 改成独立 `Map<rowKey, meta>` 要同步 `table-body.vue` 模板、删除 `table/TreeNode` 接口，
  并让 `config-consumers` 守卫新增违规。

**结论**：收益 = 常数因子，风险 = 破坏已测试的公开契约。**不采纳**。
若将来真要优化，应做 ②「展开/折叠只重算受影响的可见区间」，而不是 ①。

---

## 五、实施顺序建议

```
第 0 步（零改动风险，先做）
  └─ 确认 O8 totalHeight 空数据回落是「设计」还是「缺陷」（读 tests/table-virtual-height.test.ts + git blame）

第 1 步（纯算法，行为不变，最安全）
  ├─ O1 排序：比较器外解析 sortMethod Map
  ├─ O5 筛选：唯一值只扫 filterable 列
  └─ O2 选择：WeakMap 索引替代 indexOf

第 2 步（P0 功能）
  ├─ ResizeObserver 修 visibleCount
  ├─ 虚拟滚动阈值（照 select.vue 形状）
  └─ ConfigProvider table 域

第 3 步（P1）
  └─ filterMethod / sortConfig / selection reserve

第 4 步（P2+，先补测试）
  ├─ O4 固定列宽度语义                    ✅ 已落地（0.4.5）
  ├─ 树 `defaultExpandAll` 异步失效        ✅ 已修复（0.4.5，本轮新发现）
  ├─ O3 树扁平化重写                      ⛔ 论证证伪，不采纳
  ├─ O9 树三个死 prop                     ⏸ 待单独一轮（公共 API 变更 + 守卫级联）
  └─ 变高行、横向虚拟滚动                 ⏸ 成本高，待用户确认
```

**统一纪律**（本仓既有硬规则）：

- 改 prop 名 / 语义前 grep 全库调用点（含 `docs/**`、`apps/demo/**`）；
- 新增 interface 字段 → `check-config-consumers` 要求**有真实读取点**；
- 新增 prop → 补 `docs/components/table.md` 属性表（`## 属性` @244）；
- 新增用户可见文案 → 走 `t()` 且 zh-CN/en-US 同步；
- 算法类改动 → **先补测试再改**，且证伪（不改代码时新用例应红）；
- 49 个表格相关测试文件是回归面，分批推进。

---

## 六、复核命令

```bash
cd C:/development/workspace/web/yd-admin

# O1 排序比较器内查列树
grep -n "getSortMethodForKey\|data.sort" src/composables/use-table-sort.ts

# O2 逐行 indexOf
grep -n "indexOf(row)" src/composables/use-table-selection.ts src/composables/use-table-cell-editing.ts

# O3 树全量重建 + 复制行
grep -n "const flatData\|\.\.\.node" src/composables/use-table-tree.ts

# O4 固定列宽度解析
sed -n '26,30p' src/composables/use-table-fixed.ts

# O5 唯一值遍历全部字段
sed -n '84,102p' src/composables/use-table-filter.ts

# O6 computed 内副作用
sed -n '76,100p' src/composables/use-table-data-pipeline.ts

# 本仓阈值虚拟滚动先例
sed -n '205,240p;326,331p' src/components/base/select/select.vue
```
