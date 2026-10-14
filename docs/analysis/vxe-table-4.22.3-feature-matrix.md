# vxe-table 4.22.3 ↔ YdTable 功能点逐项对比与优化清单

> 对比基准：vxe-table `4.22.3`（`C:/development/tmp/vxe-study/vxe-table`）vs YdTable（当前工作树）。  
> 配套：`vxe-table-4.22.3-study.md`（架构）、`vxe-table-4.22.3-study-supplement.md`（四维复核）。
>
> **判定图例**：✅ 已对齐（无需动） · ⚠️ 需优化（有具体问题） · ➕ 建议新增 · ⏸ 待评估 · ❌ 不采纳

---

## 一、功能点对比总表

### A. 数据与算法层

| #   | 功能点                     | vxe 4.22.3                                                                                 | YdTable                                                                                                            | 判定 | 说明                                                                                                                                            |
| --- | -------------------------- | ------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------ | ---- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| A1  | 单列排序                   | `handleSortEvent`（vxe `table.js`）                                                        | `use-table-sort.ts:handleSort`                                                                                     | ✅   | —                                                                                                                                               |
| A2  | 多列排序                   | `sortConfig.multiple` + Shift                                                              | `sortConfig.multiple` + `Column.multipleSortable` + Shift                                                          | ✅   | 三态取或（0.4.5）                                                                                                                               |
| A3  | 排序顺序可配               | `sortConfig.orders` 默认 `['asc','desc',null]`                                             | `sortConfig.orders`（`use-table-sort.ts:resolveSortOrders`）                                                       | ✅   | 可只留「升/降」两态（0.4.5）                                                                                                                    |
| A4  | 多列排序时序               | `sortConfig.chronological`（按 `sortTime` 排）                                             | `sortConfig.chronological`（0.4.5）                                                                                | ✅   | 默认按**点击先后**；`false` 按**列左右顺序**；运行时切换立即重排（`use-table-sort.ts:applySortOrder`）                                          |
| A5  | 自定义排序                 | 列级 `sortMethod` + 全局 `sortMethod`                                                      | 列级 `Column.sortMethod` + **表级 `sortMethod`**（0.4.5）                                                          | ✅   | 解析顺序：列级 → 表级 → 内置比较                                                                                                                |
| A6  | **排序算法**               | 先构建 `orderColumns`（vxe `table.js` 的 `orderColumns` → `orderBy`）再 `orderBy` 一次完成 | ✅ 预解析成 `Map`，比较器只查表（`use-table-sort.ts` 的 `customSortMethods`）                                      | ✅   | O1 已修                                                                                                                                         |
| A7  | 文本筛选                   | `filterMethod` / 内置                                                                      | `use-table-data-pipeline.ts` 的 `matchesFilter`                                                                    | ✅   | 支持 contains/equals/startsWith/endsWith                                                                                                        |
| A8  | 数值筛选                   | 内置                                                                                       | `:189-202`（min/max/精确）                                                                                         | ✅   | —                                                                                                                                               |
| A9  | 多选筛选                   | 内置                                                                                       | `:142-173` **倒排索引**                                                                                            | ✅   | YdTable 此处算法更优                                                                                                                            |
| A10 | 日期筛选                   | 内置                                                                                       | 区间 + 日期语义比较（`dateRange`，0.4.5）                                                                          | ✅   | 边界解析失败即忽略（不再字符串包含）                                                                                                            |
| A11 | 自定义筛选                 | 列级 `filterMethod` + 全局 `filterMethod`（vxe `table.js` 的 `allFilterMethod`）           | 列级 `Column.filterMethod` + **表级 `filterMethod`**（0.4.5）                                                      | ✅   | 解析顺序：列级 → 表级 → 内置匹配                                                                                                                |
| A12 | 筛选重置/恢复              | `filterResetMethod` / `filterRecoverMethod`                                                | `Column.filterDefault` + `resetFilter` / `recoverFilter`（0.4.5 新增）                                             | ✅   | 原生 API 实现：vxe 的钩子绑定其「筛选选项列表」模型，本仓是「每列一份 FilterState」，无该模型                                                   |
| A13 | 树深度筛选                 | `filterConfig.isDeep` + `searchTree`                                                       | `treeConfig.filterDeep` + `use-table-data-pipeline.ts` 内置 DFS（0.4.5 新增）                                      | ✅   | 对齐 `searchTree` 语义：命中节点整支保留、命中后代保留祖先路径；嵌套/扁平两形态各自实现                                                         |
| A14 | 唯一值枚举                 | `toFilters` 预计算                                                                         | ✅ 收敛到 `filterableKeys`（`use-table-filter.ts` 的 `uniqueValuesCache`）                                         | ✅   | O5 已修                                                                                                                                         |
| A15 | 本地分页                   | ✅                                                                                         | `use-table-data-pipeline.ts` 的 `displayData`                                                                      | ✅   | —                                                                                                                                               |
| A16 | 服务端分页/排序/筛选       | `proxyConfig`（独立包）                                                                    | `use-table-proxy.ts`                                                                                               | ✅   | YdTable 内置                                                                                                                                    |
| A17 | 树（children 嵌套）        | ✅                                                                                         | `use-table-tree.ts`                                                                                                | ✅   | —                                                                                                                                               |
| A18 | 树 `transform`（扁平转树） | ✅ `toArrayTree`                                                                           | `treeConfig.transform` + `parentField`（0.4.5 新增）                                                               | ✅   | 父字段形式的扁平数据可直接展示                                                                                                                  |
| A19 | 树懒加载 `lazy`            | ✅ `treeConfig.lazy` + `loadMethod`                                                        | `treeConfig.lazy` + `loadMethod`（0.4.5 新增）                                                                     | ✅   | 叶子判定 `childrenField === undefined`；并发去重、失败只警告一次                                                                                |
| A20 | 树连线 `showLine`          | ✅                                                                                         | `treeConfig.showLine` + 绝对定位覆盖层（0.4.5 新增）                                                               | ✅   | 不实现 `showRootLine`：根节点无父可连，等价于 vxe 的 `showRootLine: false`；几何由真机核验                                                      |
| A21 | 展开状态受控/保留          | `expandRowKeys` + `reserve`                                                                | `treeConfig.expandRowKeys` + `tree-expand-change`（0.4.5 新增）                                                    | ✅   | `reserve` 不做：本仓展开态本就跨数据变更保留                                                                                                    |
| A22 | **树扁平化算法**           | 保留原行引用 + `treeExpandedMaps`                                                          | **每次全量重建 + 每节点 spread**（`use-table-tree.ts` 的 `buildTreeFromFlat`，逐节点 spread）                      | ❌   | **已结案（不采纳）**：①「保留原行引用」经实测**证伪**（稳定行身份换不来渲染收益）；②「展开只重算受影响区间」成本远高于收益。详见下方「O3 复盘」 |
| A23 | 单选/多选                  | ✅                                                                                         | `use-table-selection.ts`                                                                                           | ✅   | —                                                                                                                                               |
| A24 | 全选/半选                  | ✅                                                                                         | `:77-92` 单次 O(n)                                                                                                 | ✅   | 实现良好                                                                                                                                        |
| A25 | 禁用/拦截                  | `checkboxConfig.disabled/beforeCheck`                                                      | ✅（`CheckboxConfig`）                                                                                             | ✅   | 0.4.x 已修「声明了不生效」                                                                                                                      |
| A26 | 跨页保留选择               | `checkboxConfig.reserve`                                                                   | `checkboxConfig.reserve`（0.4.5）                                                                                  | ✅   | `table.vue` 的 `reserve` 读取点 有真实读取点；默认 `false` = 翻页即清空                                                                         |
| A27 | **行索引查询**             | `fullAllDataRowIdData` 映射                                                                | ✅ 惰性索引 `WeakMap`（`use-table-selection.ts` 的 `rowIndexMap`、`use-table-cell-editing.ts` 的 `rowIndexCache`） | ✅   | O2 已修                                                                                                                                         |
| A28 | 合并单元格                 | `spanMethod`                                                                               | `spanMethod`                                                                                                       | ✅   | —                                                                                                                                               |
| A29 | 配置式合并                 | `mergeCells` 数组                                                                          | `mergeCells`（0.4.5 新增，`spanMethod` 优先）                                                                      | ✅   | 声明式合并，自动隐藏被覆盖格                                                                                                                    |
| A30 | 表尾合并                   | `mergeFooterItems`                                                                         | `mergeFooterItems`（0.4.5 新增，**仅 `colspan`**）                                                                 | ✅   | 算法与 `mergeCells` 同源（`merge-layout.ts` 的 `buildMergedCovered`）；虚拟模式按「跨列宽度之和」定宽；无 `rowspan`（见「不采纳」表）           |

### B. 渲染与性能层

| #   | 功能点            | vxe 4.22.3                                                                         | YdTable                                                      | 判定 | 说明                                                                                                         |
| --- | ----------------- | ---------------------------------------------------------------------------------- | ------------------------------------------------------------ | ---- | ------------------------------------------------------------------------------------------------------------ |
| B1  | 纵向虚拟滚动      | ✅（渲染区/可见区分离）                                                            | `use-table-virtual.ts`（`ResizeObserver` 镜像容器尺寸）      | ✅   | 容器尺寸已响应；行高交给 `rowHeight` / `autoRowHeight`（见 B4）                                              |
| B2  | 横向虚拟滚动      | `virtualXConfig`                                                                   | `virtualXConfig`（0.4.5）                                    | ✅   | 占位列补足宽度，滚动条长度不变                                                                               |
| B3  | 虚拟滚动阈值      | `virtualYOpts.gt`（vxe `table.js`）                                                | `virtualScrollThreshold`（默认 `100`，0.4.5）                | ✅   | 短列表不虚拟化（`table.vue` 的 `virtualScrollThreshold` 判定）                                               |
| B4  | 变高行            | `rowHeightStore` + `getRowMaxHeight`                                               | `autoRowHeight`（0.4.5）                                     | ✅   | 前缀和 + 二分定位 + 滚动锚定                                                                                 |
| B5  | 单元格 pre-empty  | ✅（vxe `body.js` 的 `mergeBodyCellMaps` → `renderEmptyElement`）                  | ✅ `isCellHidden` / `buildMergedCovered`（`table-body.vue`） | ✅   | 语义不同：vxe 支持 `rowspan/colspan = 0` **显式置空**；本仓用覆盖集（含 2×2 斜对角）                         |
| B6  | 固定列            | ✅                                                                                 | `use-table-fixed.ts`                                         | ✅   | O4 已修（唯一实现 + `auto` 实测值流回偏移）                                                                  |
| B7  | 列宽自适应 `auto` | ✅ 实测 + 均分（vxe `table.js` 的 `computeAutoWidthColumnList` / `calcCellWidth`） | `width: "auto"`（0.4.5）                                     | ✅   | 虚拟模式实测 + 剩余均分；普通模式交给浏览器原生 `table-layout: auto`                                         |
| B8  | 渲染优化开关      | `computeIsBodyRenderOptimize`（vxe `table.js`）                                    | `virtualXConfig.renderOptimize` 三态（0.4.5）                | ✅   | **条件降级**：合并单元格 / 非像素列宽时自动退回全量渲染，判定见 `use-table-virtual-x.ts` 的 `renderOptimize` |
| B9  | 骨架屏            | 无                                                                                 | ✅ `skeleton`                                                | ✅   | **YdTable 领先**                                                                                             |
| B10 | 空态自定义        | `emptyRender`                                                                      | `empty` 插槽（**早已实现**，0.4.5 补文档）                   | ✅   | 矩阵原写「仅 `emptyText`」不准确                                                                             |
| B11 | 加载态自定义      | `loadingConfig`                                                                    | `loading` 插槽 + `loadingText`（0.4.5 新增插槽）             | ✅   | 自定义加载内容                                                                                               |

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

| #   | 功能点                    | vxe 4.22.3                         | YdTable                                       | 判定 | 说明                                                                                                        |
| --- | ------------------------- | ---------------------------------- | --------------------------------------------- | ---- | ----------------------------------------------------------------------------------------------------------- |
| D1  | 导出 CSV/Excel/JSON       | `exportConfig`                     | `use-table-export.ts`                         | ✅   | **YdTable 的 CSV 注入防护更好**                                                                             |
| D2  | 导入                      | `importConfig`                     | `use-table-import.ts`                         | ✅   | —                                                                                                           |
| D3  | 列自定义（显隐 + 持久化） | `customConfig`                     | `use-table-custom.ts`                         | ✅   | —                                                                                                           |
| D4  | 工具栏                    | 独立 `vxe-toolbar` 包              | `toolbarConfig`                               | ✅   | YdTable 内置                                                                                                |
| D5  | 汇总 / 表尾               | `showFooter` + `footerMethod`      | `showSummary` + `summaryMethod`               | ✅   | —                                                                                                           |
| D6  | 打印                      | `printConfig`                      | 无                                            | ❌   | `window.print()` 即可                                                                                       |
| D7  | 数据聚合 / 透视           | `aggregateConfig`                  | 无                                            | ❌   | 独立业务域                                                                                                  |
| D8  | 国际化                    | 26 语言包                          | zh-CN / zh-Hant / en-US（0.4.5 新增 zh-Hant） | ✅   | 不追数量：新增语言 = 放一个文件 + 登记一条；`locales` 守卫改为**发现**语言包（原写死两文件 → 新包会被漏掉） |
| D9  | 无障碍                    | **0 个 `aria-*`/`role`**           | role + aria-sort + 键盘                       | ✅   | **YdTable 明显领先**                                                                                        |
| D10 | 声明式列 `<vxe-column>`   | ✅（provide/inject 注册）          | `<YdTableColumn>`（0.4.5）+ `columns` 数组    | ✅   | 子列须走 `#columns` 槽（默认插槽是单元格内容，混用会递归更新）                                              |
| D11 | 全局配置下发              | 每个 prop 读 `getConfig().table.x` | `YdConfigProvider` 的 `table` 域（0.4.5）     | ✅   | 显式传 `false` 与没传靠 `vnode.props` 区分                                                                  |
| D12 | 实例方法 API              | `$table.*`（含私有）               | 46 扁平方法 + 分组视图                        | ✅   | YdTable 分组视图更可发现                                                                                    |

---

## 二、需要优化的逻辑与算法（按严重度排序）

> 全部为本轮实测定位，附精确行号与改法。

### 🔴 O1 — 排序：比较器内查列树（`use-table-sort.ts` 的 `columnIndexMap`）

> **✅ 2026-10-12 已修复**：排序前把每个排序列的 `sortMethod` **一次性**解析进
> `customSortMethods: Map<string, SortMethod>`（`use-table-sort.ts` 的 `customSortMethods`），
> 比较器内只做 `Map.get`（`:181`）。原「在比较器内调 `getSortMethodForKey`」的写法已不存在。
> 保留原文仅作存档。

```ts
data.sort((a, b) => {
  for (const state of currentSortStates) {
    const customSort = getSortMethodForKey(state.key);   // ← :117 每比较一次就遍历列树
    ...
```

`getSortMethodForKey`（`:47-70`）递归遍历 `columns` 树。比较次数 ≈ n·log n → 总代价 **O(n log n × 列数)**，且每次比较都重复同一查找。

**改法**（对齐 vxe `table.js` 的 `orderColumns` → `orderBy`）：排序前一次性解析成 `Map<string, SortMethod>`，比较器只做查表：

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

### 🔴 O2 — 选择：逐行 `indexOf` 导致 O(n²)（`use-table-selection.ts` 与 `use-table-cell-editing.ts` 的行索引）

> **✅ 2026-10-12 已修复**：两处消费方各自建**惰性索引**，`indexOf` 线性扫描已从
> `src/` 里彻底消失（全库 `grep -rn "indexOf" src/` 只剩注释）。
>
> - `use-table-selection.ts` 的 `rowIndexMap`：`rowIndexMap`（computed，`WeakMap<TableRow, number>`）
>   - `indexOfRow(row)`；4 处消费（`:120/191/222/230`）全部走 O(1) 查表。
> - `use-table-cell-editing.ts` 的 `rowIndexCache`：`rowIndexCache`（`WeakMap<source, {map, length}>`）
>   - `indexOfRow(source, row)`。以**数组引用**为键（写入侧一律整体替换新数组），
>     另存 `length` 作纵深防御 —— 万一有 `triggerRef` 配合原地 `push`/`splice`，
>     长度不一致会强制重建，不会给出陈旧下标。
>
> 判别器（`tests/use-table-cell-editing.test.ts`）不用「`indexOf` 调用次数」而用
> **元素读取次数**：改成「每次调用都重建索引」同样是 O(n²)，却一次 `indexOf` 都不调。
> 实测 200 行 → 20100 次（≈ n²/2）→ 修后 < 800（≈ n）。
> 保留原文仅作存档。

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

### 🟠 O3 — 树：展开一次全量重建（`use-table-tree.ts` 的 `buildTreeFromFlat`）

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

### 🟠 O4 — 固定列：`%` / `auto` 宽度偏移算错（`table-column-width.ts` 的 `computeFixedOffsets`）

> **✅ 2026-10-12 已修复（并按 ① 落地，而非 ② 的「明确不支持」）**
>
> - 原 `parseFloat(width.replace("px","")) || 100` 的**近似解析已删除**：`parseColumnWidthToPx`
>   只接受「有限非负数字」与「纯 px 字符串」，`%` / `rem` / `calc()` 一律回落
>   `DEFAULT_COLUMN_WIDTH_PX` 并在开发期提示（**刻意不近似** —— `"50%"` 当 50px 会让其后
>   所有固定列静默错位）。
> - `computeFixedOffsets` 成为**唯一实现**，表头（`table-header.vue`）与表体
>   （`use-table-fixed.ts`）共用；历史上两处各写一套，同一个 `"50%"` 列在表头按 50px、
>   在表体按 100px 累加。
> - **`auto` 走的是 ① 的真实测量路径**（B7）：`useTableFixed` 收到的是 `leafColumns`
>   （= `getLeafColumns(effectiveColumns)`，`auto` 已解析为**实测像素值**）→
>   偏移自动拿到实测宽，不会回落 100px。仅在「测量未就绪的首帧」短暂回落，随后
>   `onUpdated` 重测并纠正。
> - 配套修掉一个 B7 引入的**误导性告警**：`parseColumnWidthToPx("auto")` 原本会打印
>   「无法解析为像素值」—— 把一个受支持的特性报成配置错误。现由
>   `isAutoColumnWidth` 豁免（判据**下沉到 `table-column-width.ts` 单一实现**，
>   `table-column-auto-width.ts` 再导出，避免「解析器认的 auto」与「分配器认的 auto」漂移）。
>
> 真机验证：`scripts/browser-verify-auto-width.mjs` 新增 `#autofixed` 表
> （`auto` 列**同时固定**）—— 钉死「固定列偏移必须用有效列（含 auto 实测值）」
> 这条不变式：`w2.left` 期望 `容器宽 − 200`（唯一 auto 列吃满剩余），
> 而若误用原始声明会回落成 `80 + 100 = 180`，两者相差 320px。
> 保留原文仅作存档。

```ts
return parseFloat(width.replace("px", "")) || 100; // "50%" → 50（当成 50px）；"auto" → NaN → 100
```

`fixedLeftOffsets` / `fixedRightOffsets` 累加的是「假像素」。若列宽写百分比或 `auto`，**左侧固定列的 `left` 偏移会错位**。

**改法**：① 百分比/auto 需真实测量（`getBoundingClientRect`）后回填；② 或明确不支持并在 `docs/components/table.md` 声明约束（低成本、零风险）。**推荐先做 ②，再评估 ①。**

---

### 🟡 O5 — 筛选：唯一值枚举遍历全部字段（`use-table-filter.ts` 的 `filterableKeys`）

> **✅ 2026-10-12 已修复**：`uniqueValuesCache`（`use-table-filter.ts` 的 `uniqueValuesCache`）的枚举范围
> 收敛到 `filterableKeys`（`columns` 里 `filterable` 的列），宽表下不再逐行扫描全部字段。
> **未声明任何可筛选列时**（例如直接单测本 composable）退化为 `Object.keys(row)`，
> 以保持「`getUniqueValues` 对任意行字段都返回去重值」的既有语义。
> 保留原文仅作存档。

```ts
for (const row of options.dataSource.value) {
  for (const key of Object.keys(row)) {   // ← :88 含所有非筛选列
```

宽表（20+ 字段）下，筛选下拉只为 1~2 列枚举值，却扫了全部字段。

**改法**：只遍历 `columns().filter(c => c.filterable)` 的 key。

---

### 🟡 O6 — 数据管道：`computed` 内写闭包变量（`use-table-data-pipeline.ts` 的 `_lastFilterKey` / `_cachedFilteredData`）

```ts
let _lastFilterKey = "";
const filteredData = computed(() => { ... _lastFilterKey = filterKey; ... });   // computed 有副作用
```

功能上正确（缓存 + 引用比较），但 **`computed` 应是纯函数**；在 SSR / 并发渲染 / `effectScope` 重建下语义不稳。

**改法**：缓存移到 `computed` 外的 `ref`/`shallowRef`，用 `watch` 维护；或保留但加注释说明「缓存只做加速、不参与语义」。**属代码质量项，非功能缺陷。**

> **✅ 2026-10-10 结案：不重构，已补注释 + 判别器测试。**
>
> 实测发现这个缓存**不是微优化，而是语义要求**：`table.vue` 有
> `watch(filteredData, () => treeCtx.initExpandState())`，而 `watch` 默认按 `Object.is` 比较 ——
> 若重算返回新数组，**树的展开状态会被反复重置**。
>
> 三个变量是 `useTableDataPipeline` 的**闭包变量**（每实例一份）→ 不存在跨实例 / 跨 SSR 请求泄漏；
> `computed` 求值是**同步**的 → 不存在并发渲染交错写入；缓存只保证「相同输入 → 同一引用」，
> **不参与语义判断**。⇒ 保留副作用实现，并在源码处补了完整说明（含「若要重构必须先确认
> 引用稳定性与同步性两个前提」）。
>
> ⚠️ 同时发现既有用例 `"repeated reads return the cached result reference"` 是**假绿** ——
> 连读两次命中 Vue `computed` 自身的备忘，对本缓存**无区分力**。已补真判别器：
> 「筛选状态换成**等价新对象**触发重算后仍返回同一引用」。
> **证伪记录**：注入 `false &&` 让 fast-path 永不命中 → 该用例 **1 红 / 40 绿**，而旧的假绿用例**仍绿**。

---

### 🟡 O7 — 日期筛选仅为字符串包含（`use-table-data-pipeline.ts` 的 `matchDateFilter`）

`String(filter.value)` 与单元格字符串做 `includes`。`2026-1-1` 匹配不到 `2026-01-01`。

**改法**：解析成时间戳做范围比较；`FilterState` 增加 `dateRange`。

---

### 🟡 O8 — `totalHeight` 空数据回落语义待确认（`use-table-virtual.ts` 的 `getRowOffset`）

空数据时回落到 `lastNonZeroHeight` / `height`，有测试断言回落 500。**可能是「加载中不塌陷」的有意设计** → **动之前先确认意图**（本仓明令：改默认值/语义前先 grep 测试依赖）。

> **✅ 2026-10-10 结案：是「有意设计」，非缺陷 —— 不改。**
>
> 证据（测试名本身就是承诺）：
>
> - `tests/use-table-virtual.test.ts` 的 **`"falls back to a configured height when data is empty"`**
>   → 空数据 + `height: "500px"` 时 `totalHeight === 500`（`tests/use-table-virtual.test.ts` 的空数据用例）。
> - `tests/list.test.ts` 的 **`"preserves lastNonZeroHeight across data clear and repopulate"`**
>   → 清空数据再回填，虚拟 spacer 高度**沿用上一次非零值**（`240px`）。
>
> 意图 = **数据清空 / 重新加载期间不塌陷滚动容器**（否则滚动条消失、滚动位置跳变）。
> 属「测试即契约」，**改动会破坏既有已文档化行为** → 关闭本项。

---

### 🟡 O9 — 树形三个 prop 是完整死链（声明 → 传递 → 零读取）

2026-10-10 实测（`grep` 全库，非文件名匹配）：

| 名字               | 声明处                 | 传递处                                                                      | 读取点 |
| ------------------ | ---------------------- | --------------------------------------------------------------------------- | ------ |
| `treeData`         | `table-body.vue` Props | `use-table-sub-component-props.ts` → `bodyProps`                            | **0**  |
| `treeGetIndent`    | `table-body.vue` Props | 同上（源 `table.vue` 的 `treeCtx.getIndent`，已删除）                       | **0**  |
| `treeExpandedKeys` | `table-body.vue` Props | 同上（源 `table.vue` 的 `getTreeExpandedKeys()`（0.4.5 已重建为实例方法）） | **0**  |

即：三个 prop 一路从 composable 接到子组件，**子组件从未读过**。最典型的是 `treeGetIndent`——  
它看起来是「按层级算缩进」的完整功能，实际上模板把同样的算式**内联**了  
（`table-body.vue` 的 `treeIndentWidth`：`level × indent`），  
所以 `useTableTree.getIndent` 是**只被这条死链"读过"**&#x7684;死函数  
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

**✅ 已落地（0.4.5，2026-10-12）**：三处一起删 —— `table-body` Props（`treeData` /
`treeGetIndent` / `treeExpandedKeys`）+ `use-table-sub-component-props` 的选项与 `bodyProps`

- `table.vue` 的三个 getter + `use-table-tree.ts` 的 `getIndent`（已删除）（`expandedKeys` **保留**，见下）。
  CHANGELOG 标注为「删除从未生效的 prop」。

**⚠️ 计划外的发现（已顺带修掉）**：`docs/components/table.md` 承诺「只想**读**当前展开集，
用实例方法 `getTreeExpandedKeys()`（0.4.5 已重建为实例方法）」，但 `YdTable` 实例上**从来没有这个方法** —— 文档在撒谎。
本轮把删掉的 `getTreeExpandedKeys` **getter 通道**改成真正的**实例方法**（扁平
`getTreeExpandedKeys()`（0.4.5 已重建为实例方法） + 分组 `tree.getExpandedKeys`，同一函数引用），既让文档成真，
又给 `useTableTree.expandedKeys` 找到了真实消费者（否则它只剩内部读取）。

⚠️ 原判断「删 `treeExpandedKeys` 会触发 `config-consumers` 违规」**实测不成立**：
该守卫按 `\b<字段名>\b` 计数，`expandedKeys` 在 `tree.vue` / `use-tree-data.ts` 等处大量出现
（常见词盲区），且 `getIndent` 的声明/实现/返回三处自引用就够 `effective > 0`。
`pnpm guard` 实测 14/14 全绿（改前改后一致）。**结论：守卫抓不到这一类，靠全库 grep + 人工清点。**

---

## 三、建议新增的功能点（按性价比排序）

| 优先级     | 功能点                                                                                          | 理由                                                                       | 成本/风险                                 |
| ---------- | ----------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- | ----------------------------------------- |
| **P0**     | 虚拟滚动阈值 `virtualScrollThreshold`                                                           | **本仓已有先例**（`select.vue` 的 `virtualScrollThreshold`），形状照抄即可 | 低                                        |
| **P0**     | 容器尺寸响应（ResizeObserver）                                                                  | 修复 `visibleCount` 不更新                                                 | 低（需 `typeof ResizeObserver` 兜底）     |
| **P0**     | `ConfigProvider` 增 `table` 域                                                                  | 全局下发 `stripe`/`bordered`/`emptyText`/`rowHeight`                       | 中（`config-consumers` 要求字段有读取点） |
| **P1**     | 列级 + 表级 `filterMethod`                                                                      | 业务自定义匹配（A11）                                                      | 中（需 `docs` 属性表 + 测试）             |
| **P1**     | `sortConfig`（`orders`/`multiple`/`remote`）                                                    | 排序行为可配（A2/A3）                                                      | 中                                        |
| **P1**     | 选择 `reserve`（跨页保留）                                                                      | 翻页选中语义（A26）                                                        | 中                                        |
| ~~**P2**~~ | ~~树 `expandRowKeys`（受控展开）~~ ✅ **已落地 0.4.5**                                          | 外部控制展开集（A21）                                                      | 已完成                                    |
| ~~**P2**~~ | ~~`emptyRender` / `loadingConfig`~~ ✅ **已落地 0.4.5**                                         | 空态/加载态放 VNode（B10/B11）                                             | 已完成                                    |
| ~~**P2**~~ | ~~变高行~~ ✅ **已落地 0.4.5**                                                                  | 换行内容行（B4）                                                           | 已完成                                    |
| ~~**P2**~~ | ~~横向虚拟滚动~~ ✅ **已落地 0.4.5**                                                            | 宽表（B2）                                                                 | 已完成                                    |
| ~~**P2**~~ | ~~树 `transform`~~ ✅ **已落地 0.4.5** / ~~树 `lazy`~~ ✅ **已落地 0.4.5**                      | 扁平数据（A18 ✅）、大树（A19 ✅）                                         | 已完成                                    |
| ~~**P2**~~ | ~~树深度筛选（`treeConfig.filterDeep`）~~ ✅ **已落地 0.4.5**                                   | 整树查找命中行（A13）                                                      | 已完成                                    |
| ~~**P2**~~ | ~~树连接线（`treeConfig.showLine`）~~ ✅ **已落地 0.4.5**                                       | 层级关系可视化（A20）                                                      | 已完成                                    |
| ~~**P3**~~ | ~~配置式 `mergeCells`~~ ✅ **已落地 0.4.5**                                                     | 声明式合并（A29）                                                          | 已完成                                    |
| ~~**P3**~~ | ~~表尾合并（`mergeFooterItems`）~~ ✅ **已落地 0.4.5**                                          | 表尾跨列合并（A30）                                                        | 已完成                                    |
| ~~**P3**~~ | ~~筛选重置/恢复（`Column.filterDefault` + `resetFilter`/`recoverFilter`）~~ ✅ **已落地 0.4.5** | 重置到声明的默认值（A12）                                                  | 已完成                                    |
| ~~**P3**~~ | ~~列宽 `auto` 自适应~~ ✅ **已落地 0.4.5**                                                      | 撑满容器（B7）                                                             | 已完成                                    |
| ~~**P3**~~ | ~~声明式列 `<YdTableColumn>`~~ ✅ **已落地 0.4.5**                                              | 具名插槽列（D10）                                                          | 已完成                                    |

---

## 四、明确不采纳（附理由）

| 功能                                        | 理由                                                                                                                                                                                                                                             |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `html` 列类型                               | **vxe 的 XSS 面**（vxe `cell.js` 的 `innerHTML` 直注）；YdTable 现零 `v-html`                                                                                                                                                                    |
| 单元格区域选择 / 填充                       | 成本极高，与现有编辑模型耦合，收益低频                                                                                                                                                                                                           |
| 表尾 `rowspan`（`mergeFooterItems` 的跨行） | 虚拟滚动模式下表尾是 `display: flex` 的 `div` 行，**结构上无法表达跨行单元格**。若提供该字段，它会在普通模式生效、虚拟模式静默失效 —— 这正是本仓最忌讳的缺陷类型。故 `MergeFooterItem` **不含 `rowspan`**；需要跨行表尾用 `#footer` 插槽自行渲染 |
| 查找替换 FNR                                | 非表格组件职责，宿主页面更合适                                                                                                                                                                                                                   |
| 撤销 / 重做                                 | 应由业务层状态管理承担，组件内做会与父组件数据契约冲突                                                                                                                                                                                           |
| 打印                                        | `window.print()` + 打印样式即可                                                                                                                                                                                                                  |
| 数据聚合 / 透视                             | 独立业务域；`summaryMethod` 可近似                                                                                                                                                                                                               |
| 80+ 个 `xxxConfig` prop 全盘对象化          | API 面积爆炸；只对「需全局下发」的项引入 config                                                                                                                                                                                                  |
| `xe-utils` 全家桶                           | 新增运行时依赖会撞 `validate:size`（82 files / 3507.57 kB 基线）                                                                                                                                                                                 |
| O3 树扁平化重写（① 保留原行引用）           | **论证已被实测证伪**，见下方「O3 复盘」；② 区间重算成本远高于收益                                                                                                                                                                                |

### O3 复盘（2026-10-10 实测，结论：**不做**）

原文的论证是「行引用全变 → 下游 `:key` 与子组件全部重渲染」。逐条核实后**两条都不成立**：

| 原论证           | 实测                                                                                                                                                                                                         |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `:key` 全变      | 行的 `:key` 是 `getRowKeyStr(row)` → `props.getRowKey(row)` → **由 rowKey/rowField 字段值派生**，与对象身份无关；虚拟模式下更是 `row.__virtualIndex`（窗口内绝对下标）                                       |
| 子组件全部重渲染 | `table-body.vue` 的单元格是**内联 `<td>`**，每行唯一的子组件是 `<YdIcon>`（静态 `name`，不接收 `row`）→ 没有任何子组件因 `row` 身份变化而更新；而 `v-for` 数据源换了数组引用，`tbody` **本来就会整体重渲染** |

即：稳定的行身份**换不来任何渲染收益**，剩下的只有「每个节点少一次对象展开」——  
而遍历本身已是 `O(N)`，spread 只是常数因子。代价却是：

- `_treeLevel` / `_treeParentKey` / `_treeIsLeaf` / `_treeExpanded` 是**已测试 + 已文档化**的对外契约  
  （`tests/use-table-tree.test.ts` 的树转换用例、`tests/table-body-max.test.ts`、`docs/components/table.md`）；
- 改成独立 `Map<rowKey, meta>` 要同步 `table-body.vue` 模板、删除 `table/TreeNode` 接口，  
  并让 `config-consumers` 守卫新增违规。

**结论**：收益 = 常数因子，风险 = 破坏已测试的公开契约。**不采纳**。  
若将来真要优化，应做 ②「展开/折叠只重算受影响的可见区间」，而不是 ①。

---

## 五、实施顺序建议

```
第 0 步（零改动风险，先做）
  └─ 确认 O8 totalHeight 空数据回落是「设计」还是「缺陷」  ✅ 结案：有意设计，不改（0.4.5）

第 1 步（纯算法，行为不变，最安全）
  ├─ O1 排序：比较器外解析 sortMethod Map     ✅ 已落地（0.4.5）
  ├─ O5 筛选：唯一值只扫 filterable 列        ✅ 已落地（0.4.5）
  └─ O2 选择：WeakMap 索引替代 indexOf        ✅ 已落地（0.4.5）
       └─ 覆盖两处消费方：selection 的 `rowIndexMap`（computed，4 处消费）
          与 cell-editing 的 `rowIndexCache`（按数组引用失效 + length 纵深防御）

第 2 步（P0 功能）
  ├─ ResizeObserver 修 visibleCount              ✅ 已落地（B1 复核为已完成）
  ├─ 虚拟滚动阈值（照 select.vue 形状）           ✅ 已落地（B3：`virtualScrollThreshold` 默认 100）
  └─ ConfigProvider table 域                    ✅ 已落地（D11 复核为已完成）

第 3 步（P1）
  ├─ filterMethod / sortConfig                   ✅ 已落地（A2 / A3 / A5 / A10 / A11）
  ├─ selection reserve                           ✅ 已落地（A26：`table.vue` 的 `reserve` 读取点 有真实读取点）
  └─ A4 多列排序时序 `sortConfig.chronological`   ✅ 已落地（0.4.5）
       └─ 默认按点击先后（历史行为）；`false` 按列左右顺序；
          点击序单独存 `clickSeq`（列序覆盖后可还原）+ `watch` 立即重排

第 4 步（P2+，先补测试）
  ├─ O4 固定列宽度语义                    ✅ 已落地（0.4.5）
  │    └─ `computeFixedOffsets` 唯一实现 + 拒绝近似解析（`"50%"` 不再当 50px）；
  │       `auto` 走实测路径（`leafColumns` 同源 → 偏移拿到实测宽），
  │       并豁免 `parseColumnWidthToPx` 的「无法解析」误告警
  ├─ 树 `defaultExpandAll` 异步失效        ✅ 已修复（0.4.5，本轮新发现）
  ├─ O3 树扁平化重写                      ⛔ 论证证伪，不采纳
  ├─ O7 日期筛选区间语义                   ✅ 已落地（0.4.5）
  ├─ O6 computed 内闭包缓存               ✅ 结案：有意保留 + 补注释 + 补判别器（0.4.5）
  ├─ O8 totalHeight 空数据回落             ✅ 结案：有意设计，不改（0.4.5）
  ├─ 热路径惰性求值（strValue/numValue）   ✅ 已落地（0.4.5，自审新发现）
  ├─ A21 树受控展开 `expandRowKeys`         ✅ 已落地（0.4.5）
  ├─ A18 树扁平转树 `transform`             ✅ 已落地（0.4.5）
  ├─ B11 加载态自定义 `loading` 插槽        ✅ 已落地（0.4.5）；B10 `empty` 插槽早已存在、本轮补文档
  ├─ B2 横向虚拟滚动 `virtualXConfig`      ✅ 已落地（0.4.5）
  │    └─ 顺带修掉：虚拟模式宽表 + 固定列「钉不住」（表头/表体行内容盒只有视口宽）
  ├─ B4 变高行 `autoRowHeight`              ✅ 已落地（0.4.5）
  │    └─ 前缀和 + 二分定位 + 滚动锚定；`rowHeight` 语义变为「最小行高」
  ├─ O9 树三个死 prop                     ✅ 已落地（0.4.5）
  │    └─ 删 `treeData` / `treeGetIndent` / `treeExpandedKeys`（零读取死链）+ `useTableTree.getIndent`；
  │       顺带把文档承诺却不存在的实例方法 `getTreeExpandedKeys()`（0.4.5 已重建为实例方法） 补成真实 API
  ├─ B7 列宽 `auto` 自适应                 ✅ 已落地（0.4.5）
  │    └─ 虚拟模式实测内容固有宽 + 剩余均分撑满容器；普通模式仍交给浏览器
  └─ B8 渲染优化开关 `virtualXConfig.renderOptimize`  ✅ 已落地（0.4.5）
       └─ 三态：`undefined` 自动判定 / `true` 强制优化 / `false` 强制全量
       └─ 自动判定走 `table.vue` 的 `renderOptimizeBlockedBy`：`spanMethod` 或非空 `mergeCells`
          → `merged-cells`；列宽非像素（`%` / `calc` / `min-content` 等）
          → `non-pixel-width`（判定函数 `table-column-width.ts` 的 `isNonPixelColumnWidth`）
       └─ 顺带修掉：分组表头 + 横向虚拟滚动下 `headerProps.columns` 传的是**列树**而
          表头组件按**叶子列**渲染 → 表头 3 格 vs 表体 15 格（已按渲染路径分支订正）
```

**剩余待办**（截至 2026-10-13）：

> ⚠️ 本节曾多次被「陈旧行」误导（建议动手前**先在源码里 grep 一遍关键符号**）。以下已逐条复核并订正。
> ⚠️⚠️ **2026-10-13 第二批订正**：本表所有**行号引用**已全部改为**符号引用**（行号会随每次改动漂移，
> 本轮就查出 5 处凭印象写的假引用（vxe `body.ts` / `table.ts` 上各若干处，符号压根不存在）。
> 现在由 `scripts/check-matrix-citations.js`（`pnpm guard` 第 15 项）常驻把关：
> ① 不得再写行号引用；② 每个符号引用必须在该文件里真实存在。

- A 层：**A2 / A3 / A4 / A5 / A10 / A11 / A26 均已完成（0.4.5）** —— 实测 `sortConfig.multiple` /
  `orders` / `chronological`、列级+表级 `filterMethod`、表级 `sortMethod`、日期区间语义、
  `checkboxConfig.reserve`（`table.vue` 有真实读取点）**都已在位**。**A 层已清空。**
- B 层：**B1 / B3 / B5 已复核为已完成**（`ResizeObserver` 镜像容器尺寸；`virtualScrollThreshold`
  默认 `100`；合并覆盖格 `isCellHidden` / `buildMergedCovered`）。
  **B8 已完成（0.4.5）** —— 实现为 `virtualXConfig.renderOptimize` 三态开关 + 自动条件降级
  （判定点 `table.vue` 的 `renderOptimizeBlockedBy`，消费点 `use-table-virtual-x.ts` 的
  `renderOptimize` / `active`）。**B 层已清空。**
  > 本轮在写 B8 的回归断言时**顺带查出一条既有缺陷**：分组表头 + 横向虚拟滚动下，
  > `headerProps.columns` 传的是列**树**（`getEffectiveColumns()`），而表头组件在该模式下按
  > **叶子列**渲染 ⇒ 实测「表头 3 格 / 表体 15 格」。该缺陷**与新功能无关**（未启用
  > `renderOptimize` 也复现），已按渲染路径分支订正，并留作对齐回归断言。
- D 层：**D8 已完成（0.4.5）** —— 新增 `zh-Hant` 语言包（`locales/langs/zh-Hant.json`，由简体包
  OpenCC `s2t` 字符级转换生成，870 key 与基准包完全一致），并把 `scripts/check-locales.js` 的
  语言包列表从**写死两文件**改为**发现 `langs/*.json`**、`mergePacksFor` 从「当前语言 + 兜底语言」
  改为合并**全部**包 —— 两处写死列表都会让「第三种语言」静默失效。
  **D11 已复核为已完成**（`YdConfigProvider` 的 `table` 域）。
  **D10 已完成**：声明式列 `<YdTableColumn>` —— provide/inject 注册 + `mergedColumns`
  单一列源（`props.columns` 与声明式列合并），三个槽 `#default` / `#header` / `#edit` 映射到
  `renderCell` / `renderHeader` / `renderEdit`。**D 层已全部完成**（D6 打印 / D7 聚合为有意不采纳）。
- 已结案不再动：**O3**（论证证伪）、**O6** / **O8**（有意保留）、**O9**（0.4.5 已落地）。

**统一纪律**（本仓既有硬规则）：

- 改 prop 名 / 语义前 grep 全库调用点（含 `docs/**`、`apps/demo/**`）；
- 新增 interface 字段 → `check-config-consumers` 要求**有真实读取点**；
- 新增 prop → 补 `docs/components/table.md` 属性表（`## 属性` @244）；
- 新增用户可见文案 → 走 `t()` 且**所有**语言包（`langs/*.json`）同步（`zh-CN` 为基准）；
- 算法类改动 → **先补测试再改**，且证伪（不改代码时新用例应红）；
- 49 个表格相关测试文件是回归面，分批推进。

---

## 六、复核命令

```bash
cd C:/development/workspace/web/yd-admin

# O1 排序比较器内查列树 → ✅ 已修：比较器内只 `Map.get`，不再遍历列树
grep -n "getSortMethodForKey\|customSortMethods\|data.sort" src/composables/use-table-sort.ts
#   期望：`getSortMethodForKey` 只在预解析循环里（每个 key 一次）

# O2 逐行 indexOf → ✅ 已修：`src/` 里已无任何 `indexOf` 调用（只剩注释里的历史说明）
grep -rn "indexOf" src/

# O3 树全量重建 + 复制行（⛔ 论证已证伪，不采纳）
grep -n "const flatData\|\.\.\.node" src/composables/use-table-tree.ts

# O4 固定列宽度解析 → ✅ 已修：唯一实现 + 拒绝近似 + `auto` 豁免误告警
grep -n "isAutoColumnWidth\|PX_WIDTH_RE\|computeFixedOffsets" src/composables/table-column-width.ts

# O5 唯一值遍历全部字段 → ✅ 已修：收敛到 `filterableKeys`
grep -n "filterableKeys\|uniqueValuesCache" src/composables/use-table-filter.ts

# O6 computed 内副作用
sed -n '76,100p' src/composables/use-table-data-pipeline.ts

# 固定列偏移的**两条独立列源**（改一个必须同时改另一个；见 O4 详述）
grep -n "getEffectiveColumns\|getAllColumns\|getLeafColumns: () => leafColumns" \
  src/components/data-display/table/table.vue
sed -n '192,198p;230,236p' src/composables/use-table-sub-component-props.ts

# 本仓阈值虚拟滚动先例
sed -n '205,240p;326,331p' src/components/base/select/select.vue
```

真机核验（**先 `vp pack`**，产物过期会核验到旧代码）：

```bash
pnpm run verify:browser:auto-width     # auto 列宽 + auto 固定列偏移（19 项）
pnpm run verify:browser:table-fixed    # 固定列 / 汇总行 / 表尾对齐（13 项）
pnpm run verify:browser:virtual-x      # 横向虚拟滚动（18 项）
pnpm run verify:browser:row-height     # 变高行（25 项）
```
