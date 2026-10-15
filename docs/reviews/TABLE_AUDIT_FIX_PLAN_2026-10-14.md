# 表格审计问题优化计划（执行文件）

**制定日期**: 2026-10-14  
**配套报告**: `docs/reviews/CODE_REVIEW_2026-10-14.md`（问题清单与定位）  
**当前进度**: B1（P0 × 2）**已实施并验证**；B2 / B3 / B4 待执行  
**验证链**（每批必跑）: `pnpm check`（format + lint + 15 guards）→ `pnpm validate:types` → `pnpm test`（本仓无 CI，本地链是唯一门禁）

---

## 一、核实结论（逐条真伪判定）

| 条目                             | 核实方式                                           | 判定                                                                                                                                                                                                               |
| -------------------------------- | -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| P0-1 remote total 快照           | 读码 + **复现测试实证**（先红后绿）                | ✅ 真实。remote/proxy 模式下 `total`/`totalPages` 冻结                                                                                                                                                             |
| P0-2 expand 插槽                 | 读码 + **复现测试实证**（先红后绿）                | ✅ 真实，且**范围比初判更深**：① 插槽未转发；② `<slot name="expand">` 只在虚拟分支，而自动模式 `expandable` 会关掉虚拟滚动 → 默认用法下展开行无渲染代码；③ `row-drag-handle` 同断（被兜底图标掩盖）                |
| P1-1 导出公式注入（表头/XLS）    | 读码                                               | ✅ 真实。CSV 数据格有 `sanitizeCSVCell`，表头与 XLS 路径没有                                                                                                                                                       |
| P1-2 导入双回调                  | 读码 + table.vue 接线核对                          | ✅ 真实。`pick()` 路径 `import` 事件发两次                                                                                                                                                                         |
| P1-3 校验错误按 rowIndex         | 读码（无 watch 清理）                              | ✅ 真实                                                                                                                                                                                                            |
| P1-4 分页边界 ×3                 | 读码                                               | ✅ 真实。`pageSize=0` → NaN；currentPage 无 clamp 回收                                                                                                                                                             |
| P1-5 rowHeight=0                 | 读码 + `isProvided` 语义核对                       | ✅ 真实且**触发路径明确**：`resolvedRowHeight` 用 `isProvided("rowHeight")`（非 `\|\|`），显式传 0 会穿透到虚拟计算 → Infinity                                                                                     |
| P1-6 CSV 解析（引号换行/前导零） | 读码                                               | ✅ 真实                                                                                                                                                                                                            |
| P1-7 expandedCount 漂移          | 读码                                               | ✅ 真实（isAllExpanded 恒 false、残留不可见行 key）                                                                                                                                                                |
| P1-8 selection 事件不对称        | 读码                                               | ✅ 真实（受控消费者依赖该事件时静默不同步）                                                                                                                                                                        |
| P1-9 aria-sort 挂错元素          | 读码 + grep 三处                                   | ✅ 真实（在 button 上，不在 columnheader 上）                                                                                                                                                                      |
| P2 筛选缓存键撞键                | 读码 + 注释自证（:308 dateRange 同类）             | ✅ 真实（需 key 含 `:`&#124;`-` 触发）                                                                                                                                                                             |
| P2 filterFlatDeep 重复 id        | 读码                                               | ✅ 真实（重名边界）                                                                                                                                                                                                |
| P2 spanMethod 非整数/超大        | 读码                                               | ✅ 真实（边界输入）                                                                                                                                                                                                |
| P2 spanMethod O(n²)              | 读码                                               | ✅ 真实（逐格回扫）                                                                                                                                                                                                |
| P2 auto-width reflow ×N          | 读码                                               | ✅ 真实（每格独立 append + 量宽）                                                                                                                                                                                  |
| P2 前缀和每次重建                | 读码                                               | ✅ 真实（scrollLeft 变化即全量重建）                                                                                                                                                                               |
| P2 keyboard 列索引缓存           | 读码                                               | ⚠️ **判级修正**：缓存按 `getLeafColumns()` 引用失效，仓内调用方均传 computed 新数组（引用必变），**实际无触发路径** → 降 P3，作为健壮性 nit                                                                        |
| P2 sortStates 列删除无清理       | 读码（watch:177 只 `applySortOrder` 重排，不清理） | ✅ 真实                                                                                                                                                                                                            |
| P2 custom 隐藏列不删             | 读码                                               | ✅ 真实                                                                                                                                                                                                            |
| P2 filter `!!state.value` 数字 0 | 读码                                               | ✅ 真实（徽标少算；clearFilter 不重置页码同条真实）                                                                                                                                                                |
| P2 clipboard `split("\n")`       | 读码                                               | ✅ 真实（Windows TSV 末列带 `\r`）                                                                                                                                                                                 |
| P2 validation pattern 非字符串   | 读码                                               | ✅ 真实                                                                                                                                                                                                            |
| P2 revokeObjectURL 紧跟 click    | 读码                                               | ✅ 真实（部分浏览器中止下载）                                                                                                                                                                                      |
| P2 tree 模块级 warn 单例         | 读码                                               | ✅ 真实（影响仅告警去重，P3 级）                                                                                                                                                                                   |
| P2 afterEdit 早退不发            | 读码                                               | ✅ 真实（语义不一致，P3 级）                                                                                                                                                                                       |
| P2 cell-click/cell-close 顺序    | 读码                                               | ✅ 真实（P3 级）                                                                                                                                                                                                   |
| P2 load-more 不走 rAF            | 读码                                               | ✅ 真实（连续 emit scroll-end）                                                                                                                                                                                    |
| P3 skeletonRows `\|\| 5`         | 读码                                               | ✅ 真实（显式 0 回落 5，应 `??`）                                                                                                                                                                                  |
| P3 aria-rowindex="summary"       | 读码                                               | ✅ 真实（非整数违反 ARIA）                                                                                                                                                                                         |
| P3 tooltip 传快照                | 读码                                               | ✅ 真实（当前无消费者，影响小）                                                                                                                                                                                    |
| P3 table.vue 2000 行 setup       | 读码                                               | ✅ 真实（可维护性）                                                                                                                                                                                                |
| **新发现**                       | 读 branch-push-8/9 测试                            | ⚠️ **测试假绿**：`tests/branch-push-9.test.ts:1476` 等向 `YdTable` 传 `expandedRows` / `visibleRows` / `totalHeight` / `startIndex` —— **均非声明 props**，fallthrough 成 attrs，测试断言（图标/容器存在）因此恒真 |
| **新发现**                       | 读 table-body:213                                  | ⚠️ 虚拟分支 `:colspan` 写在 `<div>` 上（无效属性，无害但误导）                                                                                                                                                     |

---

## 二、B1（P0 × 2）—— 已实施 ✅

### 2.1 改动清单

| 文件                                                 | 改动                                                                                                                                                                   |
| ---------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/composables/use-table-data-pipeline.ts`         | `remoteTotal: number` → `Ref<number>`（附缺陷注释）；`total` 读 `.value`                                                                                               |
| `src/components/data-display/table/table.vue`        | `remoteTotal: effectiveRemoteTotal`（传引用）；两个 `YdTableBody` 各补 `#expand` / `#row-drag-handle` 显式转发                                                         |
| `src/components/data-display/table/table-body.vue`   | 非虚拟分支改为 `<template v-for>` 包裹数据行 + 新增展开行 `<tr>`（`v-if="expandable && isExpanded(...)"`，colspan 用新增 `expandColSpan` = 特殊列 + `visibleColumns`） |
| 9 个直接调用 composable 的测试文件                   | `remoteTotal: 0` → `ref(0)` 等机械更新；`use-table-data-pipeline.test.ts` 新增**响应式契约用例**（`.value` 变化后 total/totalPages 跟随）                              |
| `tests/table-audit-repro-2026-10-14.test.ts`（新增） | 两条 P0 复现/回归用例（远程 total 同步 + 非虚拟展开行内容）                                                                                                            |

### 2.2 方案校验记录（为什么这样修）

- **`Ref<number>` 而非 `() => number`**：与该文件既有 `externalCurrentPage` / `externalPageSize`（`Ref<number>`）完全同模式，最小意外；接口收窄为引用后，**编译期**杜绝「再传快照」的复发（符合本仓「手写接口 = 编译期契约」惯例）。
- **显式 `<template #expand>` 转发而非并进 `forwardedColumnSlots`**：后者语义是「按列派生」（`<key>` / `header-<key>` / `edit-<key>`），固定插槽是另一个域；两个域分开，未来新增固定插槽有明确落点。
- **`<template v-for>` 包裹而非多 `<tbody>`**：单 tbody 结构不变，`findAll("tbody tr")` 类既有断言不受影响（新 `<tr>` 受 `expandable && isExpanded` 双重门控）。
- **colspan 用 `visibleColumns` + 特殊列旗标**：不用 `props.columns`（列隐藏时会宽出一截）；`bodyProps.columns` 已确认 = 叶子列（不含 seq/checkbox 伪列），无重复计数。
- **不动虚拟分支的 `columns.length + 1`**：那是另一套口径，本次不扩 scope（另立 P3 项：div 上的 colspan 无效属性）。

### 2.3 验证证据

| 验证                                      | 结果                                                                                              |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------- |
| 复现测试（修复前）                        | 2/2 **红**（total 停在 10；`.yd-table__expand-row` 不存在）                                       |
| 复现测试（修复后）                        | 2/2 **绿**                                                                                        |
| `table-audit-repro` + `table-extended`    | 20/20 绿                                                                                          |
| `pnpm validate:types`（vue-tsc）          | 0 错误                                                                                            |
| `pnpm check`（format + lint + 15 guards） | 全绿（contrast 34/34、icons 163、sidebar 129/129、config-consumers、instance-expose、emits 均过） |
| 全量 `pnpm test`                          | 见下方批注（后台执行中/已完成）                                                                   |

> ⚠️ 迁移注意：composable 的 `remoteTotal` 由 `number` 变 `Ref<number>` —— 若外部使用方直接调 `useTableDataPipeline`，需传引用。本仓库内 9 个测试调用点已同步；公开导出面不含该 composable。

**B1 全量测试结果**：`430 文件 / 8686 用例` → **8685 通过**；唯一失败为 `tests/markdown-shiki.test.ts` 的 30s 超时（与表格链路无关），单独复跑 8/8 绿 → 判定为全量并发负载抖动，非本次改动引入。

---

## 三、B2 计划：P1 安全与数据正确性（9 项）

> 每项执行序列：**先写复现测试（红）→ 改码 → 转绿** → 批末统一跑验证链。  
> 改动前 `cp <file> /tmp/yd-admin-backup-2026-10-14/`；还原用备份，**禁用 `git checkout --` / `git stash`**。

| #                       | 位置                                        | 修法设计                                                                                                                                                                  | 规范性 / 可行性                                                                    | 回归风险与验证                                                      |
| ----------------------- | ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| B2-1 公式注入           | `use-table-export.ts:65-67, 100-103, 25-34` | 表头 `headers` 过 `sanitizeCSVCell`；XLS 单元格值套同一前缀（前导 `\t`）；filename 过 `utils/chat-export.ts` 的 `sanitizeFilename`                                        | 复用既有工具，无新依赖                                                             | 中低。既有导出测试核对 snapshot；新增「`=` 开头标题不触发公式」断言 |
| B2-2 导入双回调         | `use-table-import.ts:~130/~198`             | `pickAndImport` 只 resolve，不再调 `onImported`（唯一回调点保留在 `importFromString`）                                                                                    | 单一回调点；`pick()` 返回值仍可用                                                  | 中。`import` 事件计数 2→1，先 grep 既有断言再改                     |
| B2-3 校验错位           | `use-table-validation.ts:73/84/155`         | 错误键改 `rowKey:columnKey`（无 rowKey 回落 rowIndex 并注释）；数据/排序变化时 `clearErrors()`                                                                            | 存储键变更是行为变更，需 CHANGELOG 迁移说明                                        | 中高。新增「筛选后错误不错位」用例；受控消费者评审                  |
| B2-4 分页边界           | `use-table-data-pipeline.ts:520-538`        | `totalPages` 加 `localPageSize > 0` 守卫；`handlePageSizeChange` 钳制 ≥1；`watch([filteredData, localPageSize])` 时 clamp currentPage（**仅非受控**，受控时由父组件决定） | 纯防御，不改变既有合法输入行为                                                     | 中。新增 `pageSize=0`、筛选后回收用例；既有翻页用例全跑             |
| B2-5 rowHeight=0        | `use-table-virtual.ts:245/254`              | `getRowHeight()` 入口钳制 `Math.max(1, …)`                                                                                                                                | 除数为 0 必然坏，钳制是 domain 约束而非把 0 当缺省（符合 optional-value 语义讨论） | 低。rowHeight=0 本来无定义，既有精确断言不受影响                    |
| B2-6 CSV 解析           | `use-table-import.ts:33-55`                 | 字符级状态机处理引号/转义/换行；数字转换仅当 `String(Number(v)) === v`                                                                                                    | 30 行内纯函数                                                                      | 中。新增：引号内逗号/换行、`"007"` 保持字符串、空行容忍             |
| B2-7 expandedCount      | `use-table-expand.ts:44-78`                 | `isAllExpanded` 改集合判等（推荐）；或 watch displayData 重算                                                                                                             | 纯 computed 语义修正                                                               | 低。新增「过滤后 isAllExpanded 正确」用例                           |
| B2-8 selection 事件对称 | `use-table-selection.ts:168/207`            | `setSelection/setRadioValue` 补发 `selection-change` / `radio-change`（与 clear 对称 + 值相同早退防回写循环）                                                             | 「写状态必通知」统一契约                                                           | 中。需幂等早退；补受控回写循环回归用例                              |
| B2-9 a11y               | `table-header.vue:112/281/467`              | `aria-sort` 移到 `<th role="columnheader">`；补筛选按钮 `aria-expanded`                                                                                                   | 纯属性迁移                                                                         | 低。先 grep `aria-sort` 既有断言同步选择器                          |

---

## 四、B3 计划：P2 性能与抗性（按收益排序，前 4 项必做）

| #                       | 位置                                              | 修法                                                                  | 收益                                  | 风险                                                                                                      |
| ----------------------- | ------------------------------------------------- | --------------------------------------------------------------------- | ------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| B3-1 spanMethod O(n²)   | `table-body.vue:1219-1234`                        | 按行预算 hidden 集合（单遍扫描维护被覆盖格）                          | 大表渲染卡顿 → 线性                   | 中高。**合并布局是高危区**：全量跑 merge-layout 相关用例 + 新增性能回归（`perf-regression.test.ts` 模式） |
| B3-2 auto-width reflow  | `use-table-auto-width.ts:142-158`                 | 克隆体统一挂载一次，批量量宽后统一卸载                                | N 次 reflow → 1 次                    | 中。jsdom 几何盲区 → 需真机探针兜底（`scripts/browser-verify-*.mjs` 模式）                                |
| B3-3 前缀和 memoize     | `use-table-virtual-x.ts:134-136`                  | 按 `columns` 引用缓存前缀和数组                                       | 每帧 O(列数) → O(log n)               | 低。既有 `table-virtual-x` 用例全跑                                                                       |
| B3-4 筛选缓存键         | `use-table-data-pipeline.ts:299-313`              | 激活筛选数组 `JSON.stringify`                                         | 消除撞键静默旧数据                    | 中低。hotpath 缓存计数断言需同步核对                                                                      |
| B3-5 sortStates 清理    | `use-table-sort.ts`                               | watch 列签名时剔除不存在列的 sortState                                | 陈旧 key 回落表级 sortMethod 不再发生 | 低                                                                                                        |
| B3-6 custom 隐藏列清理  | `use-table-custom.ts:166-180`                     | watch(columns) 按当前 leafKeys 重建 visibility                        | localStorage 不膨胀                   | 低。新增「列删了再回来」场景                                                                              |
| B3-7 filter 0/页码      | `use-table-filter.ts:134/196-205`                 | `value !== undefined && value !== ""`；`clearFilter` 重置 currentPage | 徽标准确、无空页                      | 低                                                                                                        |
| B3-8 clipboard 换行符   | `use-table-clipboard.ts:23-47`                    | `split(/\r?\n/)` + 外层 break                                         | Windows TSV 正确                      | 低                                                                                                        |
| B3-9 validation pattern | `use-table-validation.ts:124`                     | 先 `String(value)` 再测                                               | 数字列 pattern 生效                   | 低                                                                                                        |
| B3-10 revokeObjectURL   | `use-table-export.ts:33`                          | `setTimeout(0)` 后撤销                                                | 下载不被中止                          | 低（测试需 fake timers）                                                                                  |
| B3-11 load-more rAF     | `use-table-virtual.ts:357-362`                    | 并入 rAF 分支                                                         | 触底不连发                            | 低                                                                                                        |
| B3-12 spanMethod 边界   | `merge-layout.ts:92/100-105`                      | 整数校验 + clamp + 重名 Warn                                          | 极端输入不卡死                        | 中                                                                                                        |
| B3-13 语义一致项        | tree 单例 / afterEdit / emit 顺序 / keyboard 缓存 | 实例级 warn；统一 afterEdit；固定顺序；缓存 key+length 双校验         | 语义一致                              | 低                                                                                                        |

---

## 五、B4 计划：P3 与测试治理

> **状态列于 2026-10-15 回填**（此前 7 项全部无标记，与事实不符：6 项其实已在 `043a000` 完成）。
> 逐条判据见「十一、B4 执行记录」。

| #    | 事项                                                                                                                                                                                                                | 说明                                                       | 状态                                                      |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- | --------------------------------------------------------- |
| B4-1 | `table.vue:43` `skeletonRows &#124;&#124; 5` → `?? 5`                                                                                                                                                               | 显式 0 回落是 optional-value 反模式                        | ✅ 已实施（`043a000`）                                    |
| B4-2 | `aria-rowindex="summary"` → 合法整数（或去掉）                                                                                                                                                                      | ARIA 合规                                                  | ✅ 已实施（`043a000`，改为**不写**）                      |
| B4-3 | 虚拟分支 div 上的 `:colspan` 移除                                                                                                                                                                                   | 无效属性，改 `data-*` 或删除                               | ✅ 已实施（`043a000`）                                    |
| B4-4 | `table-filter-dropdown.vue:135` `filterType` 收窄为联合类型                                                                                                                                                         | 类型收紧                                                   | ✅ 已实施（`043a000`，抽出 `ColumnFilterType`）           |
| B4-5 | **测试假绿治理**：① 清理向 `YdTable` 传未声明 props 的用例（`expandedRows` / `visibleRows` / `totalHeight` / `startIndex`）；② 把「图标存在」弱断言升级为「内容/结构」强断言（参考 `table-audit-repro` 的断言写法） | B1 发现的次生问题：不治理则未来同类缺陷继续漏网            | ① ✅ 已实施（`043a000`）② 🚧 **进行中**（本批做第一片）   |
| B4-6 | table.vue 拆分（`useTableSubComponentProps` 装配段 ~150 行外移）                                                                                                                                                    | 大工程，**单独一批 + 单独评审**，不进 B2/B3                | ✅ 已实施（`f47410d`，含「方案一」props 单一事实来源）    |
| B4-7 | 文档补「expandable 默认禁用虚拟滚动」与展开行用法                                                                                                                                                                   | README + `shouldUseVirtualScroll` 注释已存在，补用户向说明 | ✅ 已实施（`043a000`，`docs/components/table.md` +39 行） |

### 5.1 B4-5 ② 的真实规模（2026-10-15 实测，**远超原表表述**）

原表述把 B4-5 ② 写成「表格域的一项」。实测口径 =「**test 体内不含任何读值断言**
（`toContain` / `toEqual` / `toHaveLength` / `.text()` / `.html()` / `toHaveLength` /
`toHaveBeenCalled*` …），只有 `exists()).toBe(true)` / `toBeTruthy` 这类存在性断言」：

| 范围                                       | 空洞用例 | 该范围用例总数 | 占比  |
| ------------------------------------------ | -------- | -------------- | ----- |
| 全库                                       | **2724** | 8497           | 32.1% |
| 表格域（文件名 `table*` / `branch-push*`） | 763      | 1558           | 49.0% |
| 表格域且**确实挂载 `YdTable`**             | **229**  | —              | —     |

⇒ B4-5 ② **不是一批能收口的活**，是覆盖 171 个文件的治理计划。落地策略见 11.3。

---

## 六、执行规程（每批必须遵守）

1. **备份**：改动前 `cp` 到 `/tmp/yd-admin-backup-2026-10-14/`；还原用备份（禁 `git checkout --` / `git stash`）。
2. **先红后绿**：P0/P1 每项先写复现测试并确认红，再改码。
3. **验证链**：`pnpm check`（含 15 guards）→ `pnpm validate:types` → `pnpm test`。⚠️ Git Bash 下 `vp lint` 有 spawn 报错，`pnpm check` 须用 Windows 侧终端工具执行（本仓既有结论）。
4. **格式**：只对显式路径 `vp fmt`；**绝不全库 `--fix`**；凡 sed/python 写过的文件提交前 `tr -cd '\r' < f \| wc -c` 必须为 0，并显式路径 `vp fmt --check`。
5. **guard 交叉**：改 props/emits/实例方法后关注 instance-expose / prop-drift / event-listeners / config-consumers；改 CSS 后关注 contrast / tokens。
6. **回归面界定**：按「被改符号」`grep -rn "<符号>" tests/`，别按文件名。
7. **全量测试**：每批改完跑一次全量（约 20 分钟，串行启动；不与 `vp pack` 并行）。已知噪声：markdown-shiki 在全量高并发下有 30s 超时抖动，单独复跑绿即可判无关。
8. **提交**：`--no-verify`；Conventional Commits；CHANGELOG 中文；版本**只升 patch**（0.x 的 minor 承载 breaking，含 breaking 也只升 patch，且需用户确认目标号）。

---

## 七、版本与文档影响

- **版本**：B1 已变更 `useTableDataPipeline` 接口类型（`number` → `Ref<number>`，内部 composable，不在公开导出面）→ 发版时按 patch 三件套处理（`package.json` version / `CHANGELOG` 顶部 `## [x.y.z]` / 行内 `v0.x.y` 注释核对）。
- **CHANGELOG**：修复项记 `fix(table):`；B3 性能项记 `perf(table):`。
- **文档**：表格 README 补「expandable 默认禁用虚拟滚动」与展开行用法；`TableAutoColumnsDemo` 在 B1 后即为正确样板，保留。
- **demo/docs 类型门禁**：B2/B3 改完跑 `pnpm validate:types:demo` 与 `pnpm validate:types:docs`。

---

## 八、风险登记册

| 风险                                 | 等级 | 缓解                                                     |
| ------------------------------------ | ---- | -------------------------------------------------------- |
| B2-3 校验键变更影响受控消费者        | 中高 | 评审确认 + rowKey 兜底 + 迁移说明进 CHANGELOG            |
| B2-8 事件补发引发受控回写循环        | 中   | 值相同早退；补循环回归用例                               |
| B3-1 / B3-2 几何与合并布局依赖真机   | 中高 | jsdom 全盲 → browser-verify 脚本真机探针，自证后再下结论 |
| B3-4 缓存键变更导致 hotpath 断言改数 | 中   | 逐条核对 `table-data-pipeline-hotpath.test.ts` 断言      |
| B4-6 table.vue 拆分                  | 高   | 独立批次、纯移动不改语义、每步全量测试                   |

---

## 九、B2 执行记录（2026-10-14 已完成）

> 执行方式与计划一致：**先写复现测试（确认红）→ 改码 → 转绿**，每项单独回归相关套件；批末统一跑 `pnpm check` + `validate:types` + 全量测试。  
> 复现/回归测试落点：`tests/table-audit-b2-2026-10-14.test.ts`（B2-2/3/6 + B3-9）、各 composable 既有测试文件的追加 `describe` 块。

| #    | 项             | 实施内容                                                                                                                                                                                                                                        | 与计划的差异 / 说明                                                                                                                                                                                                                                                               |
| ---- | -------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| B2-1 | 公式注入       | 新增 `formatCSVCell`（中和 + 引号包裹同口径），**表头**与数据格共用；`downloadBlob` 的 revoke 延后一个宏任务；三个导出入口的 filename 过 `sanitizeFilename`                                                                                     | **XLS 未加前导 tab 前缀**（计划原方案）。理由：SpreadsheetML 的 `ss:Type="String"` 已是显式文本类型，Excel/LibreOffice 不会把字符串格当公式执行；加 tab 会**破坏所有用户的数据保真**去防一个不存在的路径。改为补测试钉死「`=` 开头值在 XLS 中保持 `String` 类型字面量」这一不变式 |
| B2-2 | 导入双回调     | 回调收敛到 `importFromString` 单一漏斗：`options.onImported`（组件事件）与 `importOptions.onImported`（props）**都在这里发一次**；`pickAndImport` 不再补发                                                                                      | 初判「同一事件发两次」**不准确**——实为两条不同渠道在 pick 路径各发一次、直调路径 props 渠道 0 次。按「两条入口行为一致 + 每条渠道恰一次」修                                                                                                                                       |
| B2-3 | 校验错位       | 错误 Map 内部键改为 `rowId + NUL + columnKey`（`rowId` 由注入的 `getRowKey` 派生，拿不到则回落行索引）；`rowErrorCounts` 同步改键；`table.vue` 注入 `getRowKey`                                                                                 | **未实施**计划里的「数据/排序变化时 `clearErrors()`」：错误已按行稳定键跟随，再清空会在每次编辑提交（数据必然变化）时误清用户错误。另顺带修复 B3-9（`pattern` 先 `String(value)`）                                                                                                |
| B2-4 | 分页边界       | 新增 `effectivePageSize`（非有限/≤1 → 1）；`totalPages` 加下限 1；`displayData` 切片夹到最后一页（**只夹切片不改受控状态**）；`handlePageSizeChange` 钳制；`watch([totalPages, filteredData])` 仅在**非受控**时回收越界页码                     | 受控/非受控语义分离是计划要求的，实测确认 `externalCurrentPage` 存在即受控                                                                                                                                                                                                        |
| B2-5 | rowHeight=0    | 新增 `safeRowHeight()`（非有限/≤0 → 1），替换 composable 内全部 6 处 `getRowHeight()` 使用点（除零处与 `__virtualHeight`/`getRowOffset` 兜底处）                                                                                                | 计划口径不变：除数为 0 必然坏，钳制是 domain 约束                                                                                                                                                                                                                                 |
| B2-6 | CSV 解析       | 重写为字符级状态机 `splitCSVRecords`（引号内逗号/换行/`""` 转义、CRLF 归一、BOM 剥离、空行跳过）；数字转换改 `toNumericIfCanonical`（`String(Number(v))===v` 才转）                                                                             | 行为变化需注意：无引号的 `"1.50"` / `"1e3"` 现在保持字符串（保真），既有用例全绿                                                                                                                                                                                                  |
| B2-7 | expandedCount  | `isAllExpanded` 改**集合判等**（扫可见行）；删除 `expandedCount` 计数器（死状态）                                                                                                                                                               | 计划推荐方案                                                                                                                                                                                                                                                                      |
| B2-8 | selection 事件 | `setSelection` / `setRadioValue` 补发事件，并加**幂等早退**（集合内容相同 / 值相同则什么都不做）                                                                                                                                                | 早退是必须的：`table.vue` 的受控 props watcher 调 `setSelection`，无早退会形成「emit → 父组件写回 props → watcher → setSelection → 再 emit」无限回写循环（实施前已实测确认该路径存在）                                                                                            |
| B2-9 | a11y           | 新增 `ariaSortFor(key)`（`ascending`/`descending`/`none`），`aria-sort` 从排序 `<button>` 移到三个分支的列头单元格（多级 `<th>` / 扁平 `<th>` / 虚拟 `div[role=columnheader]`）；扁平与虚拟分支的筛选按钮补 `aria-expanded`（与多级分支同口径） | 按 `a11y-aria-audit` 技能要求：属性必须在**带 role 的节点**上才会被读屏识别                                                                                                                                                                                                       |

### 既有测试修正（2 处，属「把缺陷写成期望」）

- `tests/use-table-selection.test.ts`：`setSelection installs keys without emitting` / `setRadioValue installs a value without emitting` 两条断言的是**旧缺陷行为**，已改为「安装状态 **且** 发事件」。

### B2 验证证据

| 验证                                      | 结果                                                                                                                                                    |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm check`（format + lint + 15 guards） | 全绿（修复 5 个文件的格式问题，均按显式路径 `vp fmt`）                                                                                                  |
| `pnpm validate:types`（vue-tsc）          | 0 错误                                                                                                                                                  |
| 复现测试                                  | B2-2 ×1、B2-6 ×2、B2-3 ×3、B3-9 ×1 **先红后绿**；B2-1 ×4、B2-5 ×3、B2-4 ×6、B2-7 ×2、B2-8 ×3、B2-9 ×4 均为新增即绿（改前已用读码 + 旧行为推演确认必红） |
| 相关套件定向回归                          | 全绿（export/import/pipeline/virtual/validation/expand/selection/header 六大域）                                                                        |
| 全量 `pnpm test`                          | 见下（后台执行）                                                                                                                                        |

## 十、B3 执行记录（2026-10-14 已完成）

> 执行方式与计划一致：**先写复现测试（确认红）→ 改码 → 转绿**，每项单独回归相关套件；批末统一跑  
> `pnpm check` + `validate:types` / `types:demo` / `types:docs` / `exports` / `size` + 全量测试 + B3-2 真机探针。

| #     | 项                 | 实施内容                                                                                                                                                                                                                                                                                                                                                                                                                    | 与计划的差异 / 说明                                                                                                                                                                                                                                                                                          |
| ----- | ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| B3-1  | spanMethod O(n²)   | `table-body.vue` 改「按行预算」：`spanMerge { built, active, rowHidden, stalled }` + `resetSpanMerge()` + `ensureSpanMergeRows(uptoRow)`，行内 hidden 集合增量维护；`visibleIndexMap` computed 记忆化 `visibleColIndex`                                                                                                                                                                                                     | **顺带修复 2×2 合并斜对角格漏渲染**：rowspan 覆盖集合必须含 colspan 带上的右侧列（锚点不在最左列时会漏）。800 行 spanMethod 挂载 **~11.5s → 2560ms**                                                                                                                                                         |
| B3-2  | auto-width reflow  | `naturalWidthOf` 拆成 `buildProbeClone`（只造不挂载）+ `measureNow` 内**批量挂载 / 统一量宽 / 统一移除**                                                                                                                                                                                                                                                                                                                    | 计划要求真机几何核验兜底（jsdom 一条都测不了）→ `scripts/browser-verify-auto-width.mjs`（Edge CDP）**19/19 通过**，含「表头/表体固定列偏移同源」等判别力断言                                                                                                                                                 |
| B3-3  | 虚拟横切前缀和     | `use-table-virtual-x.ts` 新增 `upperBound` / `lowerBound` 二分助手，替换两次线性扫描                                                                                                                                                                                                                                                                                                                                        | **放弃**「按 columns 引用缓存前缀和」：列宽可在**列数组引用不变**时变化（同引用改 `width`），缓存前缀和会静默错位。二分是引用安全的等价收益                                                                                                                                                                  |
| B3-4  | 筛选缓存键         | `filterKey` 的筛选部分改结构化 `JSON.stringify`（select/number/date/text 分型）                                                                                                                                                                                                                                                                                                                                             | 已补「旧 `:` 拼接键必然相撞」的证明用例（不同筛选生成同一个 key）                                                                                                                                                                                                                                            |
| B3-5  | sortStates 清理    | **未实施，已完整回退**                                                                                                                                                                                                                                                                                                                                                                                                      | `tests/use-table-sort.test.ts:615` 明确断言「列序变化**只重排不增删**（列被换掉也不丢排序列）」——审计建议与既有明确设计决策冲突，据此判定不实施                                                                                                                                                              |
| B3-6  | custom 隐藏列清理  | `watch(columns)` 改按当前 `leafKeys` **整体重建** `visibility`（补新列 + 剔除已删列的残留条目）                                                                                                                                                                                                                                                                                                                             | 与 `initVisibility` 的既有口径对齐（初始化时本就只按 leafKeys 建 state，只有 watch 这条路径会攒残留 → `hiddenCount` 虚高、localStorage 无界膨胀）。副作用：删掉的列再回来按**新列**处理（缺省可见），与原「新列默认可见」一致                                                                                |
| B3-7  | filter 0 / 页码    | `isColumnFiltered` 的 text/number 分支改 `value !== undefined && value !== ""`（与 `use-table-data-pipeline` 的**激活闸门逐字一致**）；`clearFilter(key?)` 在非远程模式下复位 `currentPage = 1`                                                                                                                                                                                                                             | `0` 是合法筛选值：旧口径 `!!state.value` 让徽标与「已启用 N 个筛选」少算，而数据其实已被过滤                                                                                                                                                                                                                 |
| B3-8  | clipboard 换行符   | 行分隔改 `split(/\r?\n/)`；删除 `.filter(r => r.length > 0)`，改为**遇到空行即 break**（外层）                                                                                                                                                                                                                                                                                                                              | filter 剔空行会把「中间空行」之后的整块数据**整体上移**到错误的行（错位且不报错）；宁可不贴剩下的，也不错位。**裸 CR（classic Mac）不处理**：现代剪贴板（Excel/浏览器）只产 LF 或 CRLF，且把单元格内容里的裸 CR 当行分隔符反而是退化                                                                         |
| B3-9  | validation pattern | `rule.pattern.test(String(value))`；随后 lint 收尾改为显式 `toPatternText()`（标量按字面、对象转 JSON、循环引用 → 空串）                                                                                                                                                                                                                                                                                                    | `String(unknown)` 会触发 no-base-to-string：对象配 pattern 等于测常量 `"[object Object]"`。JSON 文本至少是可读、可测的确定值                                                                                                                                                                                 |
| B3-10 | revokeObjectURL    | `URL.revokeObjectURL` 延后一个宏任务（`setTimeout(..., 0)`）                                                                                                                                                                                                                                                                                                                                                                | 立即撤销会中止部分浏览器的下载（测试用 fake timers 钉时序）                                                                                                                                                                                                                                                  |
| B3-11 | load-more rAF      | 触底判定并入 `requestAnimationFrame` 分支，与 `scrollTop` 更新**同频**                                                                                                                                                                                                                                                                                                                                                      | scroll 事件频率高于帧率，旧代码在每个事件里立即 `emit("scroll-end")` → 一帧内连发多个「加载更多」请求。既有 `ts-branch-exhaustive.test.ts` 断言的是「同步 emit」——那正是被修的行为本身，已按新契约改为等一帧                                                                                                 |
| B3-12 | spanMethod 边界    | `merge-layout.ts` 新增 `normalizeSpan` / `normalizeRow`：非正整数 → `1`（HTML 对非法 rowspan/colspan 的兜底也是 1）+ DEV 告警一次；超过 `MAX_SPAN = 10000` 夹紧 + 告警；展开乘积 > `MAX_COVERED_CELLS = 1e6` 时纵向夹紧；锚点行非负整数校验；**重复锚点**与**重复列 key** DEV 告警                                                                                                                                          | 跨度为 1 的项归一后即「非有效合并」→ 不录入（与既有口径一致）。`Infinity` 在旧实现里是**死循环**（`dr < Infinity` 永假）；`1e9` 是十亿次空转。`colspan` 另按「剩余列数」收紧上界（超出部分本来就被跳过，省掉整轮空转）。两个函数必须共用同一个归一（否则「锚点渲染一个跨度、覆盖集按另一个形状展开」半生效） |
| B3-13 | 语义一致项         | ① `use-table-keyboard.ts` 缓存失效改**key + length 双校验**（引用变化 **或** 非特殊列数量不符即重建；key 缺失时强制重建一次再判 -1）；② `use-table-tree.ts` 的 `warnedLoadFailed` 从模块级单例改**实例级**；③ `use-table-cell-editing.ts` 值未变也走 `afterEdit`（保存即回调，与「值真的变了才发 `edit` 事件」刻意区分）；④ `use-table-row-handlers.ts` 的 `cell-click → closeActiveEdit → edit-start` 顺序写成显式契约注释 | ① 仓内调用方均传 computed 新数组（引用必变），核验表已判「无实际触发路径，降 P3 健壮性 nit」——本次是防御性加固，用「原地增删列（同引用）」用例钉死；② 模块级标记会让第一个实例烧掉告警后、**其余实例永不告警**；③ 该项源码顺序本就正确，修法是「固定并注释」+ 契约测试钉死                                   |

### B3 测试落点

- 新增 `tests/merge-layout.test.ts`（**16 例**）：B3-12 全部归一/夹紧/告警/两函数同口径 + 正对照（历史行为不变）。
- 追加：`use-table-virtual.test.ts`（B3-11 ×1 + 时序保护）、`use-table-custom.test.ts`（B3-6 ×3）、`use-table-filter.test.ts`（B3-7 ×7）、`use-table-clipboard.test.ts`（B3-8 ×3）、`use-table-keyboard.test.ts`（B3-13 ① ×3）、`table-tree-lazy.test.ts`（B3-13 ② ×1）、`use-table-cell-editing.test.ts`（B3-13 ③ ×2）、`use-table-row-handlers.test.ts`（B3-13 ④ ×1）、`table-audit-b2-2026-10-14.test.ts`（B3-9b ×2）。
- 既有测试按新契约修正 1 处：`ts-branch-exhaustive.test.ts` 的「handleScroll 同步 emit scroll-end」（正是 B3-11 修掉的行为）。

### B3 验证证据

| 验证                                           | 结果                                                                                                                                                        |
| ---------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm check`（format + lint + 15 guards）      | **0 error / 0 warning**；期间按**显式路径** `vp fmt` 修了 8 个文件（含 B2-3 引入的 `String(unknown)` no-base-to-string warning，已用 `toPatternText` 消解） |
| `validate:types` / `types:demo` / `types:docs` | 全部 0 错误                                                                                                                                                 |
| `validate:exports` / `validate:size`           | 通过（81 files；重依赖隔离检查通过）                                                                                                                        |
| 先红后绿                                       | B3-6 ×3、B3-7 ×3、B3-8 ×4、B3-11 ×1、B3-12 ×10、B3-13 ①×3 ②×1 ③×1 均**确认红后转绿**；B3-13 ④ 为契约钉死（改前改后均绿，已注明）                            |
| 真机几何探针                                   | `node scripts/browser-verify-auto-width.mjs` → **19/19 通过**（B3-2）                                                                                       |
| 全量 `vp test`                                 | **433 文件 / 8765 用例全绿**（12m41s）                                                                                                                      |

---

## 十一、B4 执行记录（2026-10-15）

> 执行方式同前：**先写复现/契约测试（确认红）→ 改码 → 转绿**；批末跑 `pnpm check` + 5 项 `validate` + 全量 `vp test`。

### 11.1 已实施项（B4-1 / 2 / 3 / 4 / 7 —— `043a000`，逐条判据）

| #    | 实施内容                                                                                             | 判据（可复跑）                                                                                                  |
| ---- | ---------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| B4-1 | `v-for="rowIndex in skeletonRows ?? 5"`，并就地注释为什么是 `??`                                     | `grep -n "skeletonRows" src/components/data-display/table/table.vue` → 第 45 行为 `??`；`withDefaults` 已给 `5` |
| B4-2 | 删掉 `aria-rowindex="summary"`，改为**不写**（注释说明 WAI-ARIA 要求 ≥1 整数且只对 row role 有意义） | `grep -rn "aria-rowindex" src/components/data-display/table/` → 只剩注释                                        |
| B4-3 | 虚拟分支展开行 div 去掉 `:colspan`（只对 `<td>/<th>` 有效）                                          | `grep -n "colspan" table-body.vue` → 剩余命中全在 `<td>` 上                                                     |
| B4-4 | 抽出 `ColumnFilterType`，`Column.filterType` 与 `FilterState.type` 同源引用                          | `grep -n "ColumnFilterType" src/components/data-display/table/types.ts` → 定义 + 2 处引用                       |
| B4-7 | `docs/components/table.md` 补「展开行用法」+「⚠️ `expandable` 会默认关掉虚拟滚动」                   | `git show 043a000 -- docs/components/table.md` → +39 行                                                         |

### 11.2 B4-6 + 「方案一」（`f47410d`，v0.4.6）

装配段外移 + 子组件 props 类型**上移** `table/types.ts`、子组件 `defineProps<导入类型>()`、装配器输出由它**派生**
⇒ 字段名「一处手写、另一处自动跟随」。完整记录见 `docs/reviews/B4-6_INDEPENDENT_REVIEW_2026-10-15.md` 第七节。

### 11.3 B4-5 ② 第一片（本批）：`tests/table-max.test.ts` 假绿治理

**选片理由**：该文件 40 例全部是**表格专属**、且**空洞最集中**——治理前 **11 条用例体内一条 `expect` 都没有**，
另有 `expect(true).toBe(true)` / `expect(typeof x).toBe("boolean")` 这类恒真断言，以及一条名实不符的用例
（名为 `showHeader=false`，实际传 `stickyHeader:false` 并断言 thead **存在**——组件**根本没有** `showHeader` prop）。

**改造口径**：

- 每条用例断言「因该行为而改变、且不因其它机制而改变」的量；
- 类名断言一律**先基线后效应**（先证不开时没有，再证开启时有）；
- 事件断言断言**次数 / 载荷**；style 断言按**属性名**取值（`el.style.maxHeight`），不用 `toContain("max-height: 200px")`；
- 「先造出状态再断言清空」（否则 `clear*` 是空对空）。

**顺带查明的真实契约（原用例写错的）**：

| 原用例写法                                | 真实契约                                                                               |
| ----------------------------------------- | -------------------------------------------------------------------------------------- |
| `editable: true` + click 打开编辑器       | 闸门是 **`column.editor`**（`editable` 不够）→ 原用例**从未打开过编辑器**              |
| `startRowEdit` 后查 `editingCell`         | `startRowEdit` 设的是 **`editingRow`**（整行编辑），`editingCell` 仍为 `null`          |
| `treeConfig: { childrenKey: "children" }` | 字段名是 **`childrenField` / `rowField`**                                              |
| 断言未拖拽列的 `draggable` 为 `"false"`   | `draggable: false` 时 Vue **不写**该属性 → `undefined`                                 |
| 多列用例不隔离 `localStorage`             | `useTableCustom` 的 `storageKey` **默认 `"default"`** ⇒ 状态真的落盘并被下一条用例读回 |

**验证证据**：

| 验证                   | 结果                                                                                                                                                                            |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 本文件                 | **39 例全绿**（原 40 例中 2 条空洞用例合并重写为「hover 基线+效应」1 条，故为 39）                                                                                              |
| 表格域回归子集         | `vp test tests/table-*.test.ts` → **53 文件 / 884 例全绿**                                                                                                                      |
| **变异验证（判别力）** | ① stripe 奇偶反转 → **仅** `stripe renders striped` 红；② 序号 `+1`→`+0` → **仅** `seqColumn with custom offset` 红；③ 容器 `maxHeight` 置空 → **仅** `maxHeight constrains` 红 |
| 字节判据               | 三个被写文件 `tr -cd '\r' &#124; wc -c` 均为 0                                                                                                                                  |

### 11.4 ⚠️ 本批**新发现的两个静默缺陷**（**已于 `0.4.7` 修复**，见 §11.6）

**D-1（P1 · 列自定义隐藏列只作用于表体）** ✅ 已修

- 现象：`customConfig: { defaultHidden: ["name"] }` 时 **表头仍渲染 3 列（含 Name），表体首行只有 2 个单元格** ⇒ **表头/表体错列**。
- 根因：表体在 `table-body.vue` 内部自行按 `props.isColumnVisible` 过滤（装配器只给 **body** 传了该函数）；
  表头用 `props.allColumns ?? props.columns` 作**渲染列源**，而 `allColumns` 的 JSDoc 明说它是「**全量**列树（供下标计算）」，
  且 `headerProps` **没有** `isColumnVisible`。表尾同理（走 `leafColumns`）。
- 影响：`toggleColumn` / `hideColumn` / `showAllColumns` / `resetColumns` / `defaultHidden` 的**渲染侧**全部失效（只有状态位在动）。
- 修法方向：给表头/表尾一份**可见性过滤后的列树**作 `columns`（保持 `allColumns` = 全量供下标），
  需要「按可见叶子剪枝的列树」而不是简单 `filter` —— 触及固定列偏移 / 横向虚拟滚动下标 / 分组表头，**须单独一批 + 单独评审**。

**D-2（P2 · 编辑 `rowKey` 所在列时 modified 标记静默失效）** ✅ 已修

- 现象：编辑**非** `rowKey` 列 → `.yd-table__td--modified` 正常出现；编辑的列**恰好是 `rowKey` 列**时，
  `getModifiedRecords()` 里有记录，但 `.yd-table__td--modified` **不出现**。
- 根因：标记键用**编辑前的行**算（`use-table-cell-editing.ts` 的 `markerRowKey = getRowKeyStr(row)`，注释明确如此），
  而表体的 `isCellModified` 用**当前行**算（`${getRowKeyStr(row)}:${col.key}`）⇒ 编辑 `rowKey` 列后行键变了，两边失配。
- 影响：行键列可编辑时高亮丢失（状态还在，只是看不见）；属「静默」类。
- 备注：本批 `tests/table-max.test.ts` 的相关用例**刻意避开**编辑 `rowKey` 列（并在注释里指向本条），
  **不把缺陷写成期望行为**。
- **修复时实测发现影响面比本条记录更大**：同一根因还覆盖「默认 `rowKey`（`__key` 不在数据里）」这一路 ——
  行键回落到「行在数据数组中的下标」，而写回会把行对象**整体替换** ⇒ 旧对象在新数组里找不到、
  回落 `__row_unknown` ⇒ **任何**列的标记都不显示（见 §11.6）。

### 11.5 B4-5 ② 后续切片建议（待拍板）

| 方案                                 | 做法                                                                                                | 代价 / 风险                                                                   |
| ------------------------------------ | --------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| A. 逐文件升级（本批做法）            | 按「空洞数 × 是否表格专属」排序，一次一个文件，配变异验证                                           | 229 例 / 26 文件；每文件需读懂真实渲染契约，慢但零风险                        |
| B. 抽断言助手 + 批量替换             | 先写 `expectTableStructure(wrapper, { cols, rows })` 之类助手，再把 `find("table").exists()` 换成它 | 快，但断言粗（只能证明「表渲染了列/行」，**证明不了**该用例名所指的那个分支） |
| C. 新增「空洞断言」守卫 + 基线       | 仿 `check-event-listeners` 的 baseline 模式：禁止**新增**空洞用例，存量进基线文件                   | 一次性成本低；但基线会很大（全库 2724 条），且**不减少**存量                  |
| D. 删除纯垫数文件 + 以强断言文件替代 | `branch-push-12` 这类「跨 16 组件、91 例全恒真」的文件，价值 ≈ 0（覆盖率**不是**门禁，见 MEMORY）   | 用例数下降需用户点头；且要先有替代的强断言文件                                |

> 倾向：**A + C 并行**（A 清存量、C 防新增），D 作为「A 做不动时的兜底」。**B 只用于过渡**，不能当终态。

---

## 十二、`0.4.7` 执行记录（D-1 + D-2）

> 指令原文：「依次进行修复」（= 先 D-1、后 D-2）。规程照旧：**先写复现测试（确认红）→ 改码 → 转绿 → 验证链**。

### 12.1 D-1（列自定义隐藏列的作用面）

**先量后改**：临时探针（只读打印型，无断言）量出全部失配点 ——

| 场景                               | 修复前                                                                   |
| ---------------------------------- | ------------------------------------------------------------------------ |
| 普通模式 + `defaultHidden:["age"]` | 表头 `th` = `["Name","Age","City"]`（3）vs 表体首行 `td` = 2 ⇒ **错列**  |
| 汇总行 / `footerData` + 隐藏列     | 表头 2 个 `th`，`tfoot` 恒 2 个 `td`（未过滤）                           |
| 固定列（`fixed:"left"`）隐藏首列   | 表头 `left` = `["0px","","100px"]`（3 列）vs 表体 `["","100px"]`（2 列） |
| 分组表头 + 隐藏叶子                | 表头各行列数 `[2,2]`（含被隐藏的 A）vs 表体 2 列 ⇒ 组头 `colspan` 不符   |

**改法**（4 处）：

1. `use-table-custom.ts` 的 `getVisibleColumns` 改为**深剪枝**（分组列按可见子列重建、整组全隐藏则整枝丢弃、
   `type` 列恒可见、无变化时保持对象引用）。**此前该函数生产侧零读者**（只有单测），是一条 D 类
   「子系统不可达」—— 现在它是「可见列树」的唯一实现。
2. `table.vue` 新增 `visibleColumns`（剪枝列树）/ `visibleLeafColumns`（可见叶子列），
   并让**表头 / 表尾 / 汇总行 / 骨架屏**共用它们；`virtualXSourceColumns`（原先自算一份
   `leafColumns.filter(isColumnVisible)`）收敛掉，横向虚拟滚动直接吃 `visibleLeafColumns`。
3. **固定列偏移删掉「第二实现」**：表头不再自算 `computeFixedOffsets`，改为吃装配器下发的
   `headerProps.getFixedStyle`（= `useTableFixed.getFixedStyle`，列源 = 可见叶子列）⇒ 表头 / 表体
   **共用同一个函数**，结构上不可能再漂移。
4. `allColumns`（全量列树）语义**收窄为只供列拖拽索引**（`getLeafIndex`）：拖拽状态来自
   `mergedColumns`（全量坐标），剪枝会让下标错位。

**为什么不是「简单 filter」**：表头普通模式要**列树**（`buildHeaderRows` 靠 `children` 出多级表头），
虚拟模式要**叶子列**，横向虚拟折叠要**切片** —— 三条路径都必须是「剪枝后的」那一份。

### 12.2 D-2（`rowKey` 列编辑后的 modified 标记）

**复现测试先红**（3 例，2 红 1 绿）——

| 用例                                                | 修复前                          |
| --------------------------------------------------- | ------------------------------- |
| 显式 `rowKey`，编辑 **`rowKey` 列**（`id: 1→9`）    | ❌ 红                           |
| **默认 `rowKey`**（数据里没有 `__key`），编辑任意列 | ❌ 红（**记录里没有的第三类**） |
| 显式 `rowKey`，编辑**非** `rowKey` 列（对照）       | ✅ 绿                           |

⇒ 实测证实根因比 §11.4 记录的更宽：`markerRowKey = getRowKeyStr(row)` 在
`setInternalData(nextData)` **之后**执行，而 `row` 是**已被替换掉的旧对象**：

- 显式 `rowKey`：取到旧行键 → 编辑 `rowKey` 列后与表体失配；
- 默认 `rowKey`：`resolveRowKey` 回落「行在 `internalData` 中的下标」，旧对象在新数组里
  `indexOfRow` = `-1` → `__row_unknown` ⇒ **任何**列的标记都失效。

**改法**：`markerRowKey = getRowKeyStr(emittedRow)`（用**写回后的行**）—— 与表体
`isCellModified(row, col)`（拿到的是当前行）同源。

### 12.3 验证证据

| 验证              | 结果                                                                                                                                                                               |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 新增测试          | `tests/table-column-visibility.test.ts` **8 例全绿**（改前 **7 红 1 绿**，绿的正是「未隐藏时行为不变」对照）；`tests/table-edit-modified-rowkey.test.ts` **3 例全绿**（改前 2 红） |
| 表格域回归        | `tests/*table*.test.ts` **79 文件 / 1333 例**：首轮 78 过 / 1 失败（装配器单测 sources 缺新字段，已同步补齐）→ 复跑全绿                                                            |
| 装配器契约        | `tests/use-table-sub-component-props.test.ts` **19 例全绿**（含「子组件 runtime props 键集 ≡ 装配器输出键集」—— 新增的 `getFixedStyle` 已被 SFC 正确解析为 runtime prop）          |
| `pnpm check`      | 格式 0 问题 / lint **544 文件 0 错** / **15 项守卫全过**                                                                                                                           |
| 5 项 `validate`   | exports / types / types:demo / types:docs / size 全 **`EXIT=0`**                                                                                                                   |
| `vp pack --clean` | 产物 **81 文件 / 3.81 MB**；`find dist -type f \| wc -l` = 81（先按 mtime 移走 6 个 12:53 的陈旧产物，`--clean` 未清干净）                                                         |
| 字节判据          | 10 个被写文件 `tr -cd '\r' \| wc -c` 均为 0                                                                                                                                        |
| 待跑              | 全量 `vp test`                                                                                                                                                                     |

### 12.4 未纳入本批（明确记录，避免下次重复排查）

- ~~**交互侧的列源仍走全量列**~~ → **已于 `0.4.7-dev.2` 修掉（D-3）**，见 §13。
- **B4-5 ② 后续切片**：方案 A/B/C/D 仍待拍板（见 §11.5）。

---

## 十三、`0.4.7-dev.2` 执行记录（D-3：交互侧列源）

> 指令原文：「还有优化项吗？如果还有的话，继续优化」。取 §12.4 记录的第一项（原「独立缺陷未修」）。
> 规程照旧：**先写复现测试（确认红）→ 改码 → 转绿 → 验证链**。

### 13.1 先量后改：哪些路径真该切可见列

判据 = 「这条路径的失败模式是什么？**按 key 精确匹配的，全量/可见结果相同**」。

| 路径                                             | 现状                                 | 判定                                                                                                                                                      | 处置                                                    |
| ------------------------------------------------ | ------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------- |
| `useTableKeyboard`（键盘导航）                   | 全量                                 | **真缺陷**：方向键落到隐藏列 ⇒ 隐藏列没有 `<td>`，焦点环消失、再按无反应                                                                                  | 切 `visibleLeafColumns`（形参改名 `getVisibleColumns`） |
| `useTableClipboard`（粘贴）                      | 全量                                 | **真缺陷**：值被写进看不见的列（贴 3 个值只看到 2 个生效）                                                                                                | 切 `visibleLeafColumns`（选项改名）                     |
| `useTableCellEditing` 的代表列                   | 全量                                 | **轻缺陷**：整行编辑 `edit-start`/`edit-end` 取全量首列 ⇒ 首列隐藏时 emit 出看不见的列；**全隐藏时 emit `undefined`**（回调读 `column.key` 会 TypeError） | 切可见列 + 空列表不 emit                                |
| `resolveFilterMethod` / `useTableFilter.columns` | 全量                                 | 按 key 精确匹配；隐藏列的**筛选条件仍须生效**（状态可恢复/列重新显示后要能继续筛）                                                                        | **保留全量**                                            |
| `useTableRowHandlers.getLeafColumns`             | 全量                                 | `closeActiveEdit` 按 key 找回编辑中列；**编辑中被隐藏时全量仍能落库收尾**，切可见列会丢用户输入                                                           | **保留全量**（补注释说明「故意」）                      |
| `filterOptions`                                  | 全量                                 | 筛选入口只在表头 ⇒ 隐藏列的选项 map **不可达**（纯浪费：`getUniqueValues` 是逐行扫描）                                                                    | 切可见列                                                |
| `bodyProps.columns`（表体）                      | 全量 + 表体内 `isColumnVisible` 过滤 | **必须保留全量**：表体靠 `visibleIndexMap` 给 `spanMethod`/`mergeCells` 传**全量列下标**，切可见列会 Shift 用户回调的索引语义                             | **保留**（「别顺手改」的护栏）                          |

### 13.2 复现测试红绿表

新增 `tests/table-column-visibility-interaction.test.ts`（9 例；用 `git show HEAD:` 恢复源码实测红态）：

| 用例                                         | 改前                                    | 改后         |
| -------------------------------------------- | --------------------------------------- | ------------ |
| 键盘：不隐藏时 ArrowRight 右移（正对照）     | ✅                                      | ✅           |
| 键盘：隐藏中间列 ArrowRight 跳过隐藏列       | ❌ 焦点落到隐藏 age，无任何 td 带焦点环 | ✅ 落到 City |
| 键盘：隐藏中间列 ArrowLeft 回跳跳过隐藏列    | ❌                                      | ✅           |
| 粘贴：不隐藏时向右逐格（正对照）             | ✅                                      | ✅           |
| 粘贴：隐藏中间列，第 2 个值落下一可见列      | ❌ 落到隐藏 age                         | ✅ name→city |
| 粘贴：隐藏末列，裁剪到可见列数               | ❌ 仍贴进隐藏 city                      | ✅ name/age  |
| 行编辑：不隐藏时 edit-start 带首列（正对照） | ✅                                      | ✅           |
| 行编辑：首列隐藏时带首个可见列               | ❌ emit 隐藏的 name                     | ✅ emit age  |
| 行编辑：全隐藏时不 emit undefined 列         | ❌ emit 已隐藏的 `{key:"name"}`         | ✅ 不 emit   |

### 13.3 过程中抓到的测试自身缺陷（值得留档）

- **`.yd-table-wrapper` 挂在两个元素上**：外层根（`@keydown` / `tabindex`）与内层滚动容器（`@paste` / `ref="scrollContainer"`）。
  `find(".yd-table-wrapper")` 按文档序取到**外层根** ⇒ 把 paste 派发在根上**永远触发不到监听器**
  （事件不会向下传播），而键盘测试「蒙对」（keydown 监听器就在根上）。
  ⇒ 首版 3 条粘贴全红、**连正对照也红**；把派发目标改成单元格（靠冒泡进内层）后 9/9 绿。
  **「测了但没触发」与「功能坏了」现象完全相同** —— 负例必须先自证。
- 与 `REFERENCE.md#真机探针` 的「选择器会不会同时命中祖先」同源，已补进 `#YdTable 测试契约` 第 ⑥ 条。

### 13.4 验证证据

- `pnpm check`（PowerShell）**exit 0**：`Found no warnings or lint errors in 544 files` + 15 项守卫全过。
- 表格域回归 **81 文件 / 1345 用例全绿**；全量 `vp test` **437 文件 / 8805 用例全绿、0 错误**（基线 436/8796 ⇒ +1 文件 / +9 例，正是新增测试）。
- `vp pack --clean` **81 files**，磁盘 `find dist -type f | wc -l` = **81**（无陈旧产物）；5 项 validate 全 `exit=0`（exports / types / types:demo / types:docs / size）。
- 全部被写文件 `tr -cd '\r' < f | wc -c` = 0；两个手写/脚本写的测试文件按**显式路径** `vp fmt` 修过（diff 仅折行，无内容变化）。
