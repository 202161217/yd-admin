# YdTable 设计优化方案（对比主流，2026-10-08）

> 配套文档：`table-audit-2026-10-08.md`（缺陷评估）。本篇谈**设计取向**，不谈 bug。
> 本文所有数字来自实测统计，未改动任何产品代码。

---

## 一、对比矩阵

| 维度           | **YdTable**                  | antd Table     | Element Plus | vxe-table              | TanStack Table  | PrimeVue        |
| -------------- | ---------------------------- | -------------- | ------------ | ---------------------- | --------------- | --------------- |
| 列定义         | 配置数组                     | 配置数组       | **子组件**   | 配置数组               | 配置数组        | **子组件**      |
| 数据流         | **内部副本 + 可选回抛**      | 纯受控         | 纯受控       | 非受控（改原对象）     | headless 全受控 | 受控+内部编辑态 |
| 配置组织       | 部分对象化（8 个）           | 对象化         | 扁平         | **极致对象化（~20）**  | 无              | 扁平            |
| 组件级全局配置 | ❌ **未接**（基建已有）      | ConfigProvider | ❌           | ✅ `VxeUI.setConfig()` | ❌              | ✅              |
| 模块化         | composable（内部，不可插拔） | 单体           | 单体         | ✅ **hook 模块系统**   | ✅ row model    | 单体            |
| 分层           | 一体化                       | 一体化         | 一体化       | ✅ **table / grid**    | headless core   | 一体化          |
| 渲染扩展       | 列级 slot 映射               | `components`   | slot         | slot + render 配置     | 完全自渲染      | slot            |
| 包体积策略     | 分类分包                     | 组件级入口     | 组件级入口   | 模块按需               | core 极小       | 组件级入口      |

**YdTable 的 API 表面积**（实测）：**63 props / 23 events / 46 个暴露方法 / 3 个命名 slot**
（对比：antd Table 的 API 文档 111 行表格，但大量是子配置）。

---

## 二、YdTable 的设计定位与真实优势

先说清楚它已经不缺什么，避免把力气花错地方：

- **功能覆盖非常全**：编辑 / 验证 / 树形 / 行拖拽 / 右键菜单 / 剪贴板 / 导入导出 / 键盘导航 /
  虚拟滚动 / 服务端代理 / 列自定义 / 汇总 / 多级表头 / 固定列 / 列宽列序调整 —— 这套组合
  已接近 vxe-table 的大部分能力，超过 antd 与 Element Plus 的开箱能力。
- **a11y 扎实**：`role="table"` / `aria-sort` / `aria-busy` / `aria-expanded` / `aria-rowindex`。
- **类型安全好**：全库仅 2 处 `as unknown as`，0 处 `any` / `@ts-ignore`。
- **列级 slot 映射**（`Column.slots = { default, header, edit }`）是个好设计 —— 兼顾了
  「配置驱动的类型推导」与「slot 的任意内容能力」，比 Element Plus 的纯子组件方案更适合动态列。

**所以本方案的主线不是「加功能」，而是「降低使用成本 + 减少无谓代价」。**

---

## 三、识别出的 5 个结构性差距

### 差距 1：table 占了 `data-display` 主包 94%（最确定、最低风险的优化点）

**实测统计**（源码行数）：

```
data-display 主包（已排除 flow-chart / chart / knowledge-graph 三个独立分包）
  合计                        8,739 行
  其中 table 目录             4,377 行
      table composables       3,857 行   ← src/composables/use-table-*.ts（23 个文件）
  table 合计                  8,234 行   = 94%
```

**佐证**：`dist/data-display-*.js` = **319.97 kB**（68.47 kB gz）—— 与行数占比吻合。

**后果**：只想用 `YdCard` / `YdEmpty` / `YdTimeline` 的用户，被迫加载 300+ kB 的 table 代码。

**对比**：项目**已经**为重型组件做过这件事 —— `vite.config.ts` 里
`data-display/flow-chart` / `data-display/chart` / `data-display/knowledge-graph` 都是独立入口。
**table 被漏掉了**，尽管它比 chart 更大。

### 差距 2：组件级全局配置「基础设施已有，但没接线」

**实测**：

```
YdConfigProvider  →  provide(YD_CONFIG_KEY, { theme, tokens, locale, size, zIndex, ... })
ConfigProviderContext 只包含上述 5 项，没有组件默认值
table/**  对 YD_CONFIG_KEY 的引用数 = 0        ← 完全没消费
```

**对比**：vxe-table 是**三层合并** —— 内置默认 → `VxeUI.setConfig()` 全局 → 实例 props
（`computeEditOpts = getConfig().table.editConfig + props.editConfig`）。
这让团队能统一所有表格的基础体验（斑马纹、边框、对齐、`rowConfig.keyField`），
每个实例再覆盖。

**YdTable 的现状**：63 个 props 里，像 `stripe` / `bordered` / `hover` / `rowKey` /
`size` / `emptyText` / `pageSize` 这些**每个实例都要重复写**。项目里 `YdConfigProvider`
已经把 provide/inject 通道和类型都建好了，**只差把组件默认值塞进去**。

### 差距 3：数据流是「独有设计」——也是复杂度的总根源

**实测对比**：主流**没有一个**采用「内部副本 + 单向数据流」。

- antd / Element Plus：**纯受控**，`dataSource` 是唯一真相源，组件不持副本；
- vxe-table：**非受控**，直接改 `tableData` 里的对象（引用共享），`keepSource` 存快照做 diff；
- TanStack：**headless**，状态完全由用户持有。

**YdTable 的代价**（都是这个设计的直接后果，不是实现失误）：

1. 必须区分「变更来自 props」与「变更来自内部编辑」（`propDerivedData` 引用比对）；
2. 必须额外提供 `update:data` + `dataIsolation` 才能把数据同步回去；
3. `rowKey` 定位复杂（内部副本 ≠ 原对象 → 只能靠显式 key 或对象引用）；
4. 树形写回要按 `rowField` 递归定位 + 沿路径重建数组；
5. 父组件就地修改**嵌套**字段会静默穿透且不触发重渲染（详见缺陷评估 P1）。

**这个设计换来了什么**：「不写 `@edit` 回调也能编辑」的开箱体验。**这是个真实收益**，
所以本方案**不建议推翻**（见第五节）。

### 差距 4：一体化组件，没有 grid / table 分层

vxe-table 把「纯表格」与「表格+工具栏+分页+表单」拆成 `vxe-table` / `vxe-grid`。
YdTable 是一体化：`toolbarConfig` / `pagination` / `proxyConfig` / `customConfig` 都在同一个组件里。

**后果**：只想用一个裸表格的用户，也得理解 `toolbarConfig` / `proxyConfig` 等 8 个 config 对象。

### 差距 5：46 个暴露方法平铺，可发现性差

`exportToCSV` / `clearSelection` / `getSelectedRows` / `expandAll` / `validateAll` /
`toggleColumn` / `pickAndImport` / `focusCell` / `sortBy` / `scrollToRow` / `getEditRecords` ……
全部平铺在 `tableRef.value.xxx` 上。**没有域分组**。

---

## 四、方案（三阶段，每条含动机 / 做法 / 风险 / 验证）

### 阶段 1 —— 低风险、纯增量（建议优先）

#### 1.1 给 table 加独立子路径入口

- **动机**：消除差距 1，与已有的 `data-display/flow-chart` **完全同构**，零新概念。
- **做法**：
  1. `vite.config.ts` 的 `pack.entry` 增加 `"data-display/table": resolve(root, "src/components/data-display/table/index.ts")`；
  2. `package.json` 的 `exports` 增加 `"./data-display/table"`；
  3. `data-display/index.ts` 保持**原样导出** `YdTable`（向后兼容，不破坏任何现有用法）。
- **收益**：不需要 table 的用户可 `import { YdCard } from "yd-admin/data-display"` 而**不再**连带 table；
  只想要 table 的用户可 `import { YdTable } from "yd-admin/data-display/table"`。
- **风险**：**低**。纯增量，不改任何运行时行为。
- **验证**：`vp pack --clean` → `validate:exports` → `validate:size` 对比 `data-display` chunk 是否下降；
  注意 `validate:size` 有「文件数 +0」的基线检查，**新增入口会改变文件数**，需按项目约定核对
  （`find dist -type f | wc -l` 必须等于 `vp pack` 报告的文件数）。

#### 1.2 暴露方法分组（保留扁平方法）

- **动机**：消除差距 5。
- **做法**：在 `defineExpose` 中**追加**分组对象，**不动**现有 46 个方法：

  ```ts
  defineExpose({
    // ...现有 46 个保持不变
    selection: { clear: clearSelection, getRows: getSelectedRows, set: setSelection },
    edit: { getRecords: getEditRecords, start: startRowEdit, save: saveRowEdit },
    data: { get: getData, getDisplay: getDisplayData, set: setData },
    columns: { toggle: toggleColumn, showAll: showAllColumns, reset: resetColumns },
  });
  ```

- **风险**：**低**（纯增量，`TableInstance` 类型同步补即可）。
- **验证**：类型测试 + 一条断言分组对象方法可用且与扁平方法等价。

### 阶段 2 —— 中等，基建已就绪

#### 2.1 组件级默认配置（三层合并）

- **动机**：消除差距 2。这是**本方案里收益最高的一条** —— 基建已存在，只差接线。
- **做法**：
  1. 扩展 `ConfigProviderContext`（`src/constants/injection-keys.ts`）：

     ```ts
     export interface ConfigProviderContext {
       // ...现有 6 项
       /** 组件级默认值（组件名 → 该组件 props 的默认覆盖） */
       componentDefaults?: ComputedRef<Record<string, Record<string, unknown>> | undefined>;
     }
     ```

  2. `YdConfigProvider` 新增 `componentDefaults` prop 并 provide；
  3. `table.vue` 里 `inject(YD_CONFIG_KEY, undefined)`，把可全局化的 props 按
     **`props 显式传入 > 全局默认 > 内置默认`** 合并。

     注意：合并必须能区分「用户没传」与「用户传了 `false`」——
     `withDefaults` 会让两者都变成默认值，所以**不能**直接比较 `props.x === false`。
     **这是本条最容易做错的地方**（`optional-value-semantics` 类缺陷）。
     判定路径已实测验证，见第七节。
- **风险**：**中**。需要定义「哪些 props 可全局化」白名单，并解决上面的「合法假值」判定。
- **验证**：单测覆盖「props 覆盖全局」「全局覆盖内置」「显式 `false` 不被全局 `true` 覆盖」三态。

#### 2.2 不做的：全量 props 对象化

- 63 → 20 个 config 对象会带来**大规模破坏性变更**，且收益只是「文档更整齐」。
- **建议**：只对**新增**能力使用 config 对象（现状已如此），存量保持扁平。

### 阶段 3 —— 大，需单独评估（本方案不建议现在动）

#### 3.1 `YdGrid` 复合组件（可选，低优先）

- **动机**：消除差距 4。
- **做法**：**新增** `YdGrid` 作为组合层（toolbar + 分页 + 表格），**不改 `YdTable`**。
- **风险**：**高** —— 新增组件要配文档、测试、守卫、demo，且与 `YdTable` 的 `toolbarConfig`
  职责重叠，容易产生「两套做法」。
- **结论**：除非有明确的多页面复用诉求，否则**不值得**。

#### 3.2 数据流收敛（只做文档，不改代码）

- **动机**：差距 3 是复杂度总根源，但推翻它是破坏性变更且风险极高。
- **做法**：**不动实现**，改为在文档中明确「推荐用法」：
  - 需要外部感知编辑结果 → `v-model:data`（= 准受控）；
  - 数据来自第三方 / 需就地改嵌套 → `dataIsolation="deep"`；
  - 只读展示 → 什么都不绑（零拷贝开销）。
- **风险**：**低**（纯文档）。

---

## 五、明确「不建议做」的（避免过度设计）

| 想法                            | 为什么不做                                                                  |
| ------------------------------- | --------------------------------------------------------------------------- |
| **headless 化**（TanStack）     | 与 YdTable「开箱即用」的定位和现有用户预期直接冲突；且会作废全部 63 props   |
| **全量 props 对象化**           | 破坏性大、收益仅是文档整齐（见 2.2）                                        |
| **拆分 `table.vue`（1651 行）** | 纯重构，风险高（项目已有「删重复声明导致 TS2614」的历史教训），收益不可量化 |
| **推翻内部副本数据流**          | 会作废编辑 / 树形 / 验证 / 拖拽等大量已测行为，风险远大于收益               |

---

## 六、优先级建议

| 顺序 | 事项                     | 收益                   | 风险 | 前置                |
| ---- | ------------------------ | ---------------------- | ---- | ------------------- |
| 1    | 1.1 table 独立子路径入口 | 高（包体积 94% 占比）  | 低   | 无                  |
| 2    | 1.2 暴露方法分组         | 中（可发现性）         | 低   | 无                  |
| 3    | 2.1 组件级默认配置       | **高**（消除全站重复） | 中   | 需先定 props 白名单 |
| 4    | 3.2 数据流文档收敛       | 中（减少误用）         | 低   | 无                  |
| 5    | 3.1 `YdGrid`             | 低                     | 高   | 需明确诉求          |

**建议先做 1.1 + 1.2**：纯增量、零破坏、可独立验证，且 1.1 解决的是最确定的问题
（94% 的包体积占比）。

---

## 七、待确认 / 未验证

- **1.1 的实际收益需实测**：`data-display` chunk 会降到多少，取决于 tree-shaking 对
  `table/index.ts` 里导出类型的处理，以及 `style.css` 是否被拆分。**建议实施时用
  `validate:size` 前后对比，而不是按行数占比外推。**
- ✅ **2.1 的「合法假值」判定已实测验证**（探针已跑完并清理）。结论如下：

  | 路径                                                   | 能否区分「显式传 `false`」与「没传」 | 可用性       |
  | ------------------------------------------------------ | ------------------------------------ | ------------ |
  | `props.stripe`（`withDefaults` 之后）                  | ❌ 两者都是 `false`                  | **不可用**   |
  | `vm.$props` 的 `Object.keys()`                         | ❌ 两者都含 `stripe`                 | **不可用**   |
  | `useAttrs()` / `vm.$attrs`                             | ❌ 声明过的 prop 不进 attrs          | **不可用**   |
  | `getCurrentInstance().vnode.props` 的 `hasOwnProperty` | ✅ 显式 `true` / 不传 `false`        | **唯一可用** |

  实测输出（探针 `mount(Probe, { props: { stripe: false, bordered: true } })` vs `{ bordered: true }`）：

  ```
  [A] 显式传 → vnode.props keys = ["stripe","bordered","ref"]
  [A] 不传   → vnode.props keys = ["bordered","ref"]
  [A] hasOwnProperty(vnode.props,'stripe') 显式=true 不传=false
  [B] $attrs keys = []           → 声明过的 prop 不会进 attrs
  [C] setup 内读 vnode.props 可读到 → 路径 C 可用
  ```

  **实施要点**：判定必须在 **setup 顶层**取实例（`getCurrentInstance()` 在异步回调里返回 `null`），
  与现有 `hasUpdateDataListener()` 的做法一致。`ref` 会出现在 `vnode.props` 里，白名单需排除。

- 本文未评估 `table.css`（1030 行）的样式体积与主题化策略。
