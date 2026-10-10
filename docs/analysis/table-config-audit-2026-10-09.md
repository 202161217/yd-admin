# YdTable 配置字段接线核实（2026-10-09）

> **范围**：`src/components/data-display/table/types.ts` 的 14 个配置接口 + `table.vue` 的
> `Props` + 三份对外文档（`docs/components/table.md`、`table/README.md`、
> `docs/analysis/table-audit-2026-10-08.md`）。
> **方法**：静态守卫（新写 `scripts/check-config-consumers.js`）+ **行为测试** +
> **五轮证伪**。所有数字来自真实运行。
> **基线**：0.4.8 之后，产物 0.4.9。
> **触发**：承接 2026-10-08 审计的 P1-4「5 个死配置」，要求穷尽核实 + 统一处理。

---

## 一、结论摘要

2026-10-08 的清单（5 个字段）**不完整**。穷尽核实后，`YdTable` 里「声明了但不生效」
的配置共 **11 个字段 + 3 个非字段缺陷**，分属四类：

| 类别                                                      | 数量 | 字段 / 缺陷                                                                                                                                    | 本轮处理              |
| --------------------------------------------------------- | ---- | ---------------------------------------------------------------------------------------------------------------------------------------------- | --------------------- |
| A. 零读取，且**功能完全不存在**                           | 2    | `Column._rowSpan` · `Column.defaultSortOrder`                                                                                                  | 删除                  |
| B. 零读取，但**功能已存在且恒开**（缺的是「关掉」的开关） | 2    | `CheckboxConfig.showAll` · `EditConfig.showInsertStatus`                                                                                       | 接线                  |
| C. 有读取点，但**输入恒为字面 `undefined`**               | 4    | `CheckboxConfig.disabled` · `CheckboxConfig.beforeCheck` · `RadioConfig.disabled` · `Column.checkboxConfig` / `Column.radioConfig`（错位声明） | 接线（新增表级 prop） |
| D. 零读取，且**子系统整体不可达**                         | 2    | `EditConfig.editLock` · `KeyboardConfig.editOnNavigate`                                                                                        | 删除                  |
| E. 非字段缺陷                                             | 3    | 键盘 handler 从未绑定 DOM · `selection-change`/`radio-change` 重复发射 · 文档虚构 prop                                                         | ①③ 记录并标注；② 记录 |

---

## 二、A 类：零读取且功能不存在

### A-1 `Column._rowSpan` —— 注释也在撒谎

```ts
// types.ts（改前）
/** 多级表头时，合并子列的 rowSpan（由组件内部计算，用户无需设置） */
_rowSpan?: number;
```

全库零命中。注释声称「由组件内部计算」，但**实测多级表头的跨行是局部对象算的**：

```ts
// table-header.vue:531/534（改前）
rows[level]!.push({ col, colspan: 1, rowspan: maxDepth - level, isLeaf: true });
rows[level]!.push({ col, colspan: countLeaves(col), rowspan: 1, isLeaf: false });
```

即：既没人写它，也没人读它，注释还描述了一个不存在的写回。**判据**：内部字段用 `_` 前缀
本身没问题，但「零读取 + 注释声称有写回」= 双重误导。→ **删除**。

### A-2 `Column.defaultSortOrder` —— 与表级 `defaultSort` 重复的入口

零读取。但组件里**已经有一个能用的等价项**：

```ts
// table.vue:1189-1191
if (props.defaultSort) {
  sortCtx.sortBy(props.defaultSort.key, props.defaultSort.order);
}
```

`defaultSort` 是**表级** prop（`{ key, order }`），有 3 个测试文件覆盖，文档也有。
`Column.defaultSortOrder` 是 antd 风格的「逐列声明」写法，属**第二套入口**：
实现它反而要额外定义「两处都写时谁优先」，净负面。
→ **删除**（保留 `defaultSort`）。

---

## 三、B 类：功能恒开，缺的是开关

这两个字段的共同特征：**功能本身工作正常，只是永远开着**，所以「配置成 `false` 也不变」。

| 字段                          | 功能在哪                                                                                                | 判定方式                                                                                       |
| ----------------------------- | ------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `CheckboxConfig.showAll`      | `table-header.vue` 三个渲染点恒渲染全选复选框                                                           | 全库唯一的 1 处命中是 `table.vue:1694` 的 `customCtx.showAllColumns`（**假阳性**，与全选无关） |
| `EditConfig.showInsertStatus` | `table-body.vue:321` 的 `isRowInserted(row) && e('td--inserted')`，CSS `.yd-table__td--inserted` 也存在 | 零命中                                                                                         |

处理 = **接线**，且一律用 `!== false` 判定（默认开，只有显式写 `false` 才关）：

```ts
// table-header.vue
const showAllCheckbox = computed(() => props.checkboxConfig?.showAll !== false);

// table-body.vue（只拦渲染，不动数据）
isRowInserted(row) &&
  props.editConfig?.showInsertStatus !== false &&
  e('td--inserted'),
```

⚠️ `showInsertStatus` 刻意**只拦渲染**：`insertedRows` 同时是 `getInsertedRows()` /
`getEditRecords()` 的数据源，把标记本身关掉会连带让公开 API 返回空。
（`showUpdateStatus` 走的是另一条路 —— 拦在「记录」那一步，两者不对称；改它属破坏性变更，未动。）

因为默认值与历史行为一致，这两项**非破坏性**。

---

## 四、C 类：有读取点，但输入恒为 `undefined`（最隐蔽）

**这是静态守卫抓不到的一类**：`use-table-selection.ts` **确实**在读这些字段，
守卫的判据「有没有人读」为真；缺陷在上游 —— 传进去的是常量。

```ts
// table.vue:1000-1001（改前）
const selectionCtx = useTableSelection(
  {
    getData: () => displayData.value,
    rowKey: props.rowKey || "__key",
    checkboxConfig: undefined, // Will be passed via column config   ← 这个 TODO 从未实现
    radioConfig: undefined,
  },
  emit,
);
```

连带后果：

- `CheckboxConfig.disabled` → **「禁用行选择」这个文档功能根本不存在**（`isRowDisabled` 恒 `false`）；
- `CheckboxConfig.beforeCheck` → 勾选前拦截不存在；
- `RadioConfig.disabled` → 单选禁用不存在；
- `Column.checkboxConfig` / `Column.radioConfig` → **错位声明**：复选框列由布尔 prop
  `checkboxColumn` 开关，**不在 `columns` 数组里**，所以挂在 `Column` 上在结构上就是错的。

**处理**：新增两个**表级** prop `checkboxConfig` / `radioConfig`，接到 `useTableSelection`；
删除 `Column` 上的同名错位字段；`showAll` 透传到表头（见 B 类）。

接线时踩到并处理的一个点：`useTableSelection` 原本 `const { checkboxConfig } = options`
在 setup 里**解构** → 拿到的是快照。改为 `MaybeRefOrGetter` + `toValue()`，组件侧传
`() => props.checkboxConfig`，否则父组件之后替换 `disabled` / `beforeCheck` 函数不会生效。

---

## 五、D 类：零读取且子系统不可达

| 字段                            | 语义核实                                                                                                                                                                                                       | 处理 |
| ------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---- |
| `EditConfig.editLock`           | 「防止并发编辑」。但**现状已经是「不并发」**：`editingCell` 是单个 `ref`，一次只能开一个编辑器。唯一有意义的值是 `false`（允许多编辑器同时打开），而那是另一套 UI 架构。**判据**：默认值 = 现状 = 无可配置项。 | 删除 |
| `KeyboardConfig.editOnNavigate` | 见下节 —— 键盘子系统的**任何**配置都观察不到。                                                                                                                                                                 | 删除 |

### 为什么 `editOnNavigate` 是删除而不是接线

第一版实现是把方向键包一层「移动后 `startEdit()`」，**随后核实发现这仍然是一条死路径**：

```
全库 grep keyboardHandleKeydown：
  use-table-sub-component-props.ts:222   keyboardHandleKeydown: options.keyboardHandleKeydown,  ← 传入
  table-body.vue:622                     keyboardHandleKeydown?: (event) => void;              ← 声明 prop
  （没有任何 @keydown 绑定）
```

`handleKeydown` 从未被绑到任何 DOM 事件上 ⇒ 方向键 / Enter / Tab / Escape 都不会触发 ⇒
`enabled` / `loop` / `enterAction` 在组件内同样观察不到。**给一个不可达的 handler 再挂一条
配置，只会制造第二条「读得到但跑不到」的路径** —— 所以回退接线并删除该字段。

修它需要先定清四件设计问题：焦点如何进入（点击单元格目前**不**设焦点，只能靠暴露方法
`focusCell()`）、根元素是否 `tabindex`、单元格的 a11y role、`preventDefault` 的作用范围
（默认 `enabled !== false` 会让方向键抢掉表格滚动）。属子系统级改动，故未混进本次清理，
改在 `types.ts` 的 `KeyboardConfig` 上留了显式警告。

---

## 六、E 类：核实中发现的三个非字段缺陷

### E-1 文档虚构 prop（`table/README.md`）

README 的 Props 表列出 7 个**组件里不存在**的 prop：`sortConfig` / `filterConfig` /
`exportConfig` / `tooltipConfig` / `contextMenuConfig` / `columnResizeConfig` /
`fixedConfig`（`Props` 接口里都没有）；`checkboxConfig` / `radioConfig` 被写成表级 prop
而实际挂在 `Column` 上且从未读取。另外「基础用法」示例用的是 `field`（真名 `key`），
`Column` 接口块写的是 `editor?: "text" | "number"`（真值含 `select`/`date`/`textarea`）、
`type?: ... | "expand"`（真值无 `expand`），composable 数量写 16（实际 23）。
→ 已重写为「分组入口 + 指向 `docs/components/table.md`」，并修正 `key` / `Column` / 事件签名。

### E-2 `selection-change` / `radio-change` **重复发射**，且被拦下的点击也发射

`use-table-selection.ts` 在 `toggleRowSelection` 内 `emit("selection-change", …)`，
`use-table-selection-handlers.ts` 的 `handleToggleRowSelection` **又发一次**：

```ts
function handleToggleRowSelection(row) {
  options.selectionCtx.toggleRowSelection(row); // ← 内部已 emit 一次
  emit("selection-change", Array.from(options.selectionCtx.selectedKeys.value)); // ← 再来一次
}
```

实测（`tests/table-config-consumers.test.ts` 编写过程中暴露）：

- 一次成功勾选 → 收到 **2 条**完全相同的 `selection-change`；
- 被 `beforeCheck` 拦下的点击 → **仍发 1 条**（payload 是未变化的集合）；
- `radio-change` 同理。

**未在本轮修**：它有自己的契约决策（该由哪一层拥有 emit）与独立测试
（`tests/use-table-selection-handlers.test.ts` 断言 wrapper 必须 emit）。本轮只在测试里
**改用可观察状态断言**（`selection.getRows()`），避免把「发射 2 条」固化成期望行为。

### E-3 `KeyboardConfig.enabled` 的实际默认与文档相反

`isEnabled()` 判的是 `keyboardConfig.value?.enabled !== false` ⇒ **默认开**；
文档写默认 `false`。已在 `types.ts` 与 `docs/components/table.md` 标注实际行为。

---

## 七、新增守卫：`scripts/check-config-consumers.js`

判据：`src/**` 里每个 `interface` 的**顶层字段**（2 空格缩进），在**剥掉注释后**统计
「声明处之外」的出现次数；为 0 → 报错。已接入 `pnpm guard`（第 11 项）。

- **先剥注释是必需的**：`_rowSpan` 的注释就在声称「由组件内部计算」，不剥注释，
  那句谎言本身就成了「1 次消费」。
- **只扫 `src/**`**：`docs/`、`apps/`、`tests/` 里的出现**不算消费者** ——
  那正是「文档在撒谎、测试在自证」的现场。
- **行号从原文取**（剥注释会删整行，行号会错位）。
- **基线机制**（`config-consumers-baseline.json`，同 `check-naming` 的做法）：
  首次接入时库内已有 **29 处历史遗留**（tree / router / form / overlay / chart / tabs 等，
  不在本次范围）。基线**只允许收缩** —— 新增死字段报错，已修但没删基线行也报错。

### ⚠️ 两类已知漏报（必须知道，否则会误以为「全覆盖」）

1. **常见词字段名**：`\b<名>\b` 计数会被无关命中淹没。实证：`Column.type` **是活的**
   （`use-table-summary.ts` / `table-body.vue` / `use-table-keyboard.ts` / `use-table-custom.ts`
   共 4 处读它），但 `type` 在库里出现上千次，守卫看不出「这 4 处才是真消费者」。
   同理不可靠的还有 `order` / `key` / `label` / `title` / `value` / `name` / `index` /
   `size` / `disabled` / `showAll`。
   → **这条直接救了 `Column.type` 一命**：本轮一度打算连它一起删，全库 grep 后撤回。
2. **「有读者、输入恒 `undefined`」**：即第四节的 C 类。静态判定需要数据流分析，做不到。
   → 由行为测试兜底（`tests/table-config-consumers.test.ts`）。

**结论：守卫过了 ≠ 配置都生效了。**

---

## 八、行为测试与证伪

新增 `tests/table-config-consumers.test.ts`（9 例）。每个「关掉后不生效」的断言都配
**正对照**，否则断言恒真（例如 `showAll: false` 时断言「找不到全选复选框」，在
「整列都没渲染」的实现下也会通过 —— 所以必须同时断言行复选框仍有 3 个）。

五轮证伪（每轮改一处、只跑本文件、记录哪条红、随即还原）：

| 轮  | 注入的缺陷                                          | 结果                                                                        |
| --- | --------------------------------------------------- | --------------------------------------------------------------------------- |
| A   | `checkboxConfig` 改回字面 `undefined`（原缺陷形态） | **3 条红**：`disabled` 行未置灰 · `beforeCheck` 未被调用 · 换 prop 后不生效 |
| B   | `showAllCheckbox` 改成恒 `true`                     | **1 条红**：`showAll: false` 仍渲染全选                                     |
| C   | 去掉 `showInsertStatus !== false` 守卫              | **1 条红**：`showInsertStatus: false` 仍渲染 `td--inserted`                 |
| D   | getter 换成裸值（快照，丢响应性）                   | **1 条红**：挂载后替换 `checkboxConfig` 不生效                              |
| E   | `headerProps` 不转发 `checkboxConfig`               | **1 条红**：`showAll: false` 仍渲染全选                                     |

还原核验：四个文件逐一 `grep -c` 均回到 1；重跑本文件 **9/9 绿**。

---

## 九、库内其余同类遗留（29 项，已记账未修）

> ### ✅ 本节结论已在 0.4.10 **全部清账**（基线 29 → 2）
>
> - **A 真删除 22 项**（零读取 + 功能不存在）：`TableRow.__expanded`/`__level`/`__children`、
>   `PaginationConfig.pageSizeRender`、`ModalConfig.okLoading`、`DrawerConfig.nested`、
>   `MenuItem.defaultOpen`、`Props.persistHandler`、`RouteMeta.tabAffix`、
>   `CreateRouterOptions.publicPath`/`notFoundPath`、**整个 `ResolverConfig` 接口**（3 个成员）、
>   `BaseFieldSchema.colProps`、`GroupSchema.defaultCollapsed`、`FormValidateResult.failedFields`、
>   `DataZoomOptions.maxSpan`、`TreeConfig.parentField`/`hasChildField`、
>   `SelectConfig.highlightCurrentRow`、`DragConfig.onDrag`；另删 `TableRow<T>` 的**类型参数 `T`**
>   （只被 `__children` 使用，删后变死）。
> - **B 接线 1 项**：`CheckConfig.showIndeterminate`（半选态历史上**恒开**，补「关掉」入口）。
> - **C 改名对齐 4 项**：`DropdownInstance.isOpen` → `getVisible`、
>   `SplitInstance.isCollapsedFirst/Second` → `getCollapsedFirst/Second`、
>   `FlowChartInstance.clipboardHasContent` → `getClipboardHasContent`。
> - **D 有意保留 2 项（不是待办）**：`FormRuleExtra.whitespace`（整对象透传给 `async-validator`，
>   **无属性读取 → 实际生效但守卫看不到**）与 `McpTool.inputSchema`（MCP 服务端下发的
>   **外部协议载荷**）。判据 =「这个字段是『我们承诺的行为』还是『我们搬运的数据』？」
>   → 已写进 `check-config-consumers.js` 头部，两条各补 `@remarks`。
>
> 另：`DropdownInstance` / `SplitInstance` / `FlowChartInstance` 的**类型漂移**由新增的
> `src/types/instance-contracts.ts` 编译期契约钉死（见 CHANGELOG 0.4.10）。

同一守卫在全库扫出 **34** 项，本轮修掉 5 项（A/B/D 类），余 **29** 项在基线里：

```
BaseFieldSchema.colProps            CheckConfig.showIndeterminate   CreateRouterOptions.notFoundPath
CreateRouterOptions.publicPath      DataZoomOptions.maxSpan         DragConfig.onDrag
DrawerConfig.nested                 DropdownInstance.isOpen         FlowChartInstance.clipboardHasContent
FormRuleExtra.whitespace            FormValidateResult.failedFields GroupSchema.defaultCollapsed
McpTool.inputSchema                 MenuItem.defaultOpen            ModalConfig.okLoading
PaginationConfig.pageSizeRender     Props.persistHandler            ResolverConfig.componentPrefix
ResolverConfig.extraRules           ResolverConfig.libraryName      RouteMeta.tabAffix
SelectConfig.highlightCurrentRow    SplitInstance.isCollapsedFirst  SplitInstance.isCollapsedSecond
TableRow.__children                 TableRow.__expanded             TableRow.__level
TreeConfig.hasChildField            TreeConfig.parentField
```

其中若干看名字是**用户可感知的功能缺失**（如 `ModalConfig.okLoading`、
`DrawerConfig.nested`、`TreeConfig.parentField`、`CheckConfig.showIndeterminate`、
`PaginationConfig.pageSizeRender`），建议单独立项核实。**本轮不动**：把「清理 YdTable 死配置」
扩成全库重构，风险与收益不匹配；基线的作用就是让这批债务**显式可见且只能收缩**。
