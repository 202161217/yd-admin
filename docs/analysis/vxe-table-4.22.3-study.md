# vxe-table 4.22.3 源码研读 & YdTable 优化建议

> 研读对象：`x-extends/vxe-table` `4.22.3`（commit `352c9a1`，2026-09-30）。
> 本地路径：`C:/development/tmp/vxe-study/vxe-table`。
> 目的：对照 YdTable 现状，提炼**可落地**的优化点。所有结论均标注源码位置，便于复核。
> **四维复核（功能 / 效果 / 效率 / 安全）+ 可行性矩阵见配套文件 `vxe-table-4.22.3-study-supplement.md`。**

---

## 一、代码规模对照

| 维度       | vxe-table 4.22.3                                                   | yd-admin YdTable                               |
| ---------- | ------------------------------------------------------------------ | ---------------------------------------------- |
| 表格核心   | `packages/table/src/table.ts` **单文件 15091 行**                  | `table.vue` 1806 行                            |
| 渲染分片   | `body.ts` 955 / `header.ts` 580 / `footer.ts` 380 / `cell.ts` 1359 | `table-body.vue` 1080 / `table-header.vue` 724 |
| 状态/工具  | `util.ts` 1166 / `columnInfo.ts` 232 / `group.ts` 63               | 23 个 `use-table-*.ts`（合计 3961 行）         |
| 对外 props | **107 个**（`props.ts`）                                           | ~70 个（`table.vue` 内联 `interface Props`）   |
| 对外事件   | **118 个**（`emits.ts`）                                           | 27 个（内联 `interface Emits`）                |
| 列声明方式 | `columns` 数组 **+** `<vxe-column>` / `<vxe-colgroup>` 子组件      | 仅 `columns` 数组                              |
| 状态分层   | `reactData`（响应式）与 `internalData`（非响应式）**显式分离**     | 部分 `shallowRef`，无系统性约定                |

**一句话结论**：vxe-table 是「**单组件 + 类式列对象 + 全局配置合并**」的重量级实现；yd-admin 是「**多文件 + composable 组合 + 扁平 props**」的现代轻量实现。两者功能覆盖面已接近，差距主要在**长列表渲染策略、配置下发通道、列状态内聚度**三块。

---

## 二、架构对照（关键差异）

### 1. 列的两条声明路径（vxe 独有）

vxe 除了 `columns` 数组，还支持模板式声明：

```html
<vxe-table :data="rows">
  <vxe-colgroup title="分组">
    <vxe-column field="name" title="名称" />
  </vxe-colgroup>
</vxe-table>
```

实现机制（`group.ts:14-47`、`column.ts:173-183`、`util.ts:899-940`）：

- 表格根节点 `provide('$xeTable', $xeTable)`（`table.ts:15081-15082`）；
- 每个 `<vxe-column>` 子组件 `inject('$xeTable')`，在 `onMounted` 调 `assembleColumn()` 把自己注册进表格的列集合，`onUnmounted` 调 `destroyColumn()` 注销；
- `watchColumn()` 监听 prop 变化同步更新列对象。

> **价值**：模板式声明让列可以带**具名插槽**（`#default` / `#header` / `#edit`），比纯数组 + `renderCell` 返回 VNode 更符合 Vue 直觉。

### 2. 全局配置合并（vxe 的「默认值下发」范式）

`props.ts` 里几乎每个 prop 的 `default` 都读全局配置：

```ts
// props.ts:28-31
stripe: { type: Boolean, default: () => getConfig().table.stripe },
// props.ts:48-51
size: { type: String, default: () => getConfig().table.size || getConfig().size },
```

复杂对象型配置则在 `computed` 里做 `Object.assign({}, 全局, 局部)`（`table.ts:267-269`）：

```ts
const computeColumnOpts = computed(() =>
  Object.assign({}, getConfig().table.columnConfig, props.columnConfig),
);
```

> **YdTable 现状**：`use-config.ts` 的 `ConfigContext` 只有 `theme / locale / size / zIndex / tokens`，**没有表格域默认值**。用户每个表格都要重复传 `stripe` / `bordered` / `emptyText` / `rowHeight`。这是最直接可补的一块。

### 3. 状态分层：reactData vs internalData

- `createReactData()`（`util.ts:179`）：放**需要触发渲染**的状态（`tableData`、`scrollXLoad`、`isAllOverflow`…），整体 `reactive`。
- `createInternalData()`（`util.ts:9`）：放**纯计算/缓存**（`scrollYStore`、`tableFullData`、`visibleColumn`），普通对象，**刻意不响应式**。

> **价值**：避免把大量派生数据塞进响应式系统导致的无效依赖收集。YdTable 目前是「用 `shallowRef` 的地方单独处理」，缺少这条统一准则。

### 4. 列对象是「类实例」而非纯数据

`ColumnInfo`（`columnInfo.ts:14-232`）把列的**定义**与**渲染状态**内聚在一个对象里：

- 定义：`field / title / width / sortable / filters / editRender …`
- 渲染状态：`renderWidth / renderLeft / renderFixed / renderVisible / level / rowSpan / colSpan / checked / halfChecked / order / sortNumber`
- 提供 `getTitle() / getKey() / update(name, value)` 方法，构造时还做**开发期告警**（非法 `type`、`cellRender` 非对象、`formatter` 未注册、`field` 与 `editRender.startField` 冲突等）。

> **YdTable 现状**：`Column` 是纯数据接口（`types.ts:94-148`），宽度/固定偏移/可见性等渲染状态散落在 `use-table-fixed` / `use-table-column-resize` / `use-table-custom` 里，跨 composable 传递。

---

## 三、长列表渲染：vxe 最值得学的部分

### 3.1 「渲染区」与「可见区」分离

vxe 的 `scrollYStore` 同时维护**两套索引**（`table.ts:3410-3446`、`4630-4645`）：

| 字段                                    | 含义                                                        |
| --------------------------------------- | ----------------------------------------------------------- |
| `startIndex` / `endIndex`               | **渲染范围**（含 `preloadSize` 预加载 + `offsetSize` 缓冲） |
| `visibleStartIndex` / `visibleEndIndex` | **真实可见范围**（不含缓冲）                                |
| `preloadSize`                           | 预加载行数                                                  |
| `offsetSize`                            | 偏移缓冲                                                    |

> **YdTable 现状**：`use-table-virtual.ts` 只有一个 `startIndex` + `visibleCount`（`overscan` 同时充当预加载和缓冲），没有区分「可见」与「渲染」。

### 3.2 单元格级「预空渲染」（pre-empty）

这是 vxe 虚拟滚动最精髓的一招（`body.ts:313-328`）：

```ts
if (
  overflowY &&
  scrollYLoad &&
  tableData.length > 16 &&
  !treeConfig &&
  (_rowIndex < scrollYStore.visibleStartIndex - preloadSize ||
    _rowIndex > scrollYStore.visibleEndIndex + preloadSize)
) {
  isVNPreEmptyStatus = true; // 行仍在 DOM 里，但内容渲染成空 div
}
```

即：**超出可见区 + 预加载区的单元格，保留行几何（高度/位置）但跳过内容渲染**。这样在超长列表 + 合并单元格 / 变高行场景下，既能保证行高正确，又省掉离屏内容成本。

> **YdTable 现状**：`table-body.vue` 用「绝对定位 + 只渲染可见行」（`:5` `v-for="(row, index) in visibleRows"`），离屏行**整个不渲染**。简单场景够用，但**合并单元格跨出可见区**时会错位（行不存在 → 无法计算跨行高度）。

### 3.3 阈值启用（`gt`）

虚拟滚动不是越早开越好。vxe 用阈值判定（`table.ts:4402 / 4421`）：

```ts
const scrollXLoad =
  !!virtualXOpts.enabled &&
  virtualXOpts.gt > -1 &&
  (virtualXOpts.gt === 0 || virtualXOpts.gt < allCols.length);
let scrollYLoad =
  !!virtualYOpts.enabled &&
  virtualYOpts.gt > -1 &&
  (virtualYOpts.gt === 0 || virtualYOpts.gt < allList.length);
```

`gt = 0` 表示始终启用；`gt = 100` 表示超过 100 行才启用。**短列表直接全量渲染，省掉虚拟化的测量/定位开销。**

> **YdTable 现状**：`virtualScroll?: boolean`（`table.vue:526`）是纯开关，无阈值。

### 3.4 变高行支持

- `rowHeightStore`（`util.ts:396`）：按尺寸档缓存行高，运行时用真实 DOM `clientHeight` 回填（`table.ts:1057-1059`）；
- `getCellRestHeight()`（`util.ts:712`）+ `getRowMaxHeight()`（`util.ts:440`，带 `__max` 缓存键避免重复遍历）；
- `calcCellHeightFlag` 触发重新测量。

> **YdTable 现状**：固定 `rowHeight`（默认 48，`table.vue:657`）。内容换行 / 富文本行无法正确滚动。

### 3.5 容器尺寸响应

vxe 有 `autoResize` prop + `globalResize`（全局 `ResizeObserver` 封装）。

> **YdTable 现状（疑似缺陷）**：`use-table-virtual.ts:53`

```ts
const containerHeight = scrollContainer.value?.clientHeight || 400;
```

`clientHeight` **不是响应式读取** —— 容器尺寸变化（窗口 resize、侧边栏折叠）后 `visibleCount` 不会重算。`src` 里已有 6 处 `ResizeObserver` 用法（如 `use-chat-scroll-virtual.ts`），但**表格没用**。

---

## 四、其余可借鉴点

### 4.1 条件「渲染优化模式」

`computeIsHeaderRenderOptimize` / `computeIsBodyRenderOptimize`（`table.ts:486-538`）在满足条件时走「优化模式」（只渲染可见列/行的完整内容）：

```
无分组表头 && scrollXLoad && 全列 showOverflow && 无 spanMethod
```

> 思路：**不是无脑优化，而是先判定「当前场景能不能安全优化」，不能就退回完整渲染**。这个「条件降级」思路本身值得学。

### 4.2 事件集中声明 + 类型钉死

`emits.ts` 把 118 个事件名集中成 `VxeTableEmits` 数组类型，组件里 `emits: tableEmits`。好处：事件清单是一份**可被类型系统检查的单一事实源**。

> **YdTable 现状**：`interface Emits` 内联在 `table.vue:702-738`。可抽出 `table-emits.ts` 集中维护，与仓库既有 `scripts/audit-emits.mjs`（死事件审计）形成闭环。

### 4.3 配置对象 vs 扁平 prop

vxe 用 `columnConfig / cellConfig / rowConfig / editConfig / sortConfig / filterConfig / checkboxConfig …`（`props.ts:205-325`）承载行为配置。

**优点**：新增子选项不破坏 API；可整体被全局配置合并。

> **YdTable 现状**：`size / border / stripe / hover / showOverflowTooltip / rowHeight / overscan` 等仍是扁平 prop，只有 `editConfig / menuConfig / customConfig / keyboardConfig / treeConfig / toolbarConfig` 用了对象。**混合风格**。若要支持全局下发，扁平 prop 无法合并（见 2.2）。

---

## 五、落地建议（按优先级）

### P0 — 低风险高收益

| #   | 建议                                                                                                                                                      | 依据                      | 落点                                   |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------- | -------------------------------------- |
| 1   | **修复 `visibleCount` 的容器尺寸响应**：用 `ResizeObserver` 观测滚动容器，把高度存进 `ref`，`visibleCount` 依赖该 ref                                     | `use-table-virtual.ts:53` | 复用仓库既有 ResizeObserver 范式       |
| 2   | **虚拟滚动加阈值**：`virtualScroll` 支持 `boolean \| { enabled, gt }`，行数 ≤ `gt` 时不虚拟化                                                             | `table.ts:4421`           | `table.vue` prop + `use-table-virtual` |
| 3   | **给 ConfigProvider 增 `table` 域**：`stripe / bordered / size / emptyText / rowHeight` 等可从全局下发，组件侧按 `props.x ?? config.table.x ?? 默认` 取值 | `props.ts:28-51`          | `use-config.ts` + `config-provider`    |

### P1 — 需要设计，收益明确

| #   | 建议                                                                                                                                                           | 依据                   |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------- |
| 4   | **分离「渲染区」与「可见区」索引**（`startIndex/endIndex` + `visibleStartIndex/visibleEndIndex` + `preloadSize`），为合并单元格 / 变高行打基础                 | `table.ts:3410-3446`   |
| 5   | **列状态内聚**：把 `renderWidth / renderFixed / renderLeft / visible` 等渲染状态从各 composable 收进一个 `ColumnState`（类或 Map），减少跨 composable 参数传递 | `columnInfo.ts:82-198` |
| 6   | **事件清单抽文件**：`table-emits.ts` 集中声明事件名 + 类型，接入 `audit-emits` 审计                                                                            | `emits.ts`             |

### P2 — 长期演进

| #   | 建议                                                                                                        | 依据                                  |
| --- | ----------------------------------------------------------------------------------------------------------- | ------------------------------------- |
| 7   | **变高行支持**：行高测量 + `rowHeightStore` 缓存 + `__max` 缓存键                                           | `util.ts:396 / 440`                   |
| 8   | **单元格级 pre-empty**：超区单元格保留几何、跳过内容，解决「合并单元格跨出可见区错位」                      | `body.ts:313-328`                     |
| 9   | **声明式列** `<YdTableColumn>`：provide/inject + `onMounted assemble / onUnmounted destroy`，支持具名插槽列 | `group.ts:14-47`、`column.ts:173-183` |
| 10  | **条件渲染优化开关**：先判定场景是否安全（无合并/无展开内联），再决定是否只渲染可见内容                     | `table.ts:486-538`                    |

---

## 六、不建议照搬的地方

| vxe 做法                                                                 | 为什么 YdTable 不该学                                                                            |
| ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------ |
| **单文件 15091 行** `table.ts`                                           | YdTable 的 composable 拆分（23 个 `use-table-*.ts`）在可维护性上明显更优；vxe 的单文件是历史包袱 |
| **`ColumnInfo` 用 `[key: string]: any` 索引签名**（`columnInfo.ts:231`） | 放弃类型安全。YdTable 用显式 `interface Column` + 契约类型更符合本仓「类型即门禁」的路线         |
| **80+ 个 `xxxConfig` prop**                                              | API 面积过大、学习成本高。YdTable 应**选择性**收敛，而非全盘对象化                               |
| **依赖 `xe-utils` 全家桶**                                               | 引入额外运行时依赖；本仓有 `validate:size` 体积门禁（基线 82 files / 3507.57 kB）                |

---

## 七、复核指引

```bash
# 源码位置
cd C:/development/tmp/vxe-study/vxe-table

# 虚拟滚动索引计算
sed -n '3410,3450p' packages/table/src/table.ts
# 单元格 pre-empty 判定
sed -n '313,330p'   packages/table/src/body.ts
# 阈值启用
sed -n '4402p;4421p' packages/table/src/table.ts
# 全局配置合并
sed -n '28,51p'     packages/table/src/props.ts
# 列对象
sed -n '82,200p'    packages/table/src/columnInfo.ts
# 声明式列注册
sed -n '14,47p'     packages/table/src/group.ts
```

> 对照的 YdTable 文件：`src/components/data-display/table/table.vue`、
> `src/composables/use-table-virtual.ts`、`src/composables/use-config.ts`。
