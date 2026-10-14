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
| P2 筛选缓存键撞键                | 读码 + 注释自证（:308 dateRange 同类）             | ✅ 真实（需 key 含 `:`\|`-` 触发）                                                                                                                                                                                 |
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

| #    | 事项                                                                                                                                                                                                            | 说明                                                       |
| ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| B4-1 | `table.vue:43` `skeletonRows \|\| 5` → `?? 5`                                                                                                                                                                   | 显式 0 回落是 optional-value 反模式                        |
| B4-2 | `aria-rowindex="summary"` → 合法整数（或去掉）                                                                                                                                                                  | ARIA 合规                                                  |
| B4-3 | 虚拟分支 div 上的 `:colspan` 移除                                                                                                                                                                               | 无效属性，改 `data-*` 或删除                               |
| B4-4 | `table-filter-dropdown.vue:135` `filterType` 收窄为联合类型                                                                                                                                                     | 类型收紧                                                   |
| B4-5 | **测试假绿治理**：清理向 `YdTable` 传未声明 props 的用例（`expandedRows` / `visibleRows` / `totalHeight` / `startIndex`），把「图标存在」弱断言升级为「内容/结构」强断言（参考 `table-audit-repro` 的断言写法） | B1 发现的次生问题：不治理则未来同类缺陷继续漏网            |
| B4-6 | table.vue 拆分（`useTableSubComponentProps` 装配段 ~150 行外移）                                                                                                                                                | 大工程，**单独一批 + 单独评审**，不进 B2/B3                |
| B4-7 | 文档补「expandable 默认禁用虚拟滚动」与展开行用法                                                                                                                                                               | README + `shouldUseVirtualScroll` 注释已存在，补用户向说明 |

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

## 十一、B4 执行记录（2026-10-14 已完成）

> 执行方式与 B2/B3 一致：**先写复现测试（确认红）→ 改码 → 转绿**；批末统一跑 `pnpm check` +
> `validate:types` / `types:demo` / `types:docs` / `exports` / `size` + 全量测试。
> **B4-6（table.vue 拆分）按计划不进本批**，留待单独评审。

| #    | 项                        | 实施内容                                                                                                                                                                                                                                                                                              | 与计划的差异 / 说明                                                                                                                                                                                                                                                                                                                                                              |
| ---- | ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| B4-1 | `skeletonRows \|\| 5`     | `table.vue` 改 `skeletonRows ?? 5`（+ 注释说明 `0` 是合法取值）                                                                                                                                                                                                                                       | 计划照办。props 默认值（`withDefaults` 给 5）保持不变，所以「不传 = 5 行」的行为没变，只有「显式传 0」从「回落成 5 行」变成「真的 0 行」                                                                                                                                                                                                                                         |
| B4-2 | `aria-rowindex="summary"` | `table.vue` 虚拟模式汇总行**删除**该属性（+ 注释）                                                                                                                                                                                                                                                    | 计划给了「合法整数 或 去掉」两个选项，**选去掉**：该行没有 `role="row"`，虚拟数据行本身也没用 `aria-rowindex` 做行编号 —— 补一个整数只是在编造不存在的行序，等于给读屏播报垃圾。判据用「全表所有 `aria-rowindex` 必须匹配 `^[1-9]\d*$`」的通用断言钉死                                                                                                                           |
| B4-3 | div 上的 `:colspan`       | `table-body.vue` 虚拟分支 `<div :colspan="columns.length + 1">` → 移除属性（+ 注释）                                                                                                                                                                                                                  | 该属性在 `<div>` 上完全无效（既不撑宽、也无选择器读取），且取值本身还是错的（用了全量 `columns` 而非 `visibleColumns`，与非虚拟分支的 `expandColSpan` 口径不一致）。补一条「非虚拟分支的 `<td>` 仍带合法 `colspan="3"`」的对照用例，确保两分支都不退化                                                                                                                           |
| B4-4 | `filterType` 类型收紧     | ① `types.ts` 新增 `export type ColumnFilterType = "text" \| "number" \| "select" \| "date"`，并让 `Column.filterType`、`FilterState.type`、`UseTableFilterColumn.filterType`、筛选下拉的 prop 四处**同源**；② `table-filter-dropdown.vue` 新增 `resolvedFilterType` computed，未知取值**回落 `text`** | **超出计划**（计划只要求「收窄为联合类型」）：四处各抄一份字面量联合，改漏一处就出现「某类型在主表可用、下拉里没有对应分支」的漂移 —— 与 B3-7 的「口径同源」同一原则。回落 text 是**顺带修掉一个静默死角**：旧 `v-if/v-else-if` 链对未知取值会渲染出「只有底部三个按钮、没有任何输入控件」的空面板（`use-table-filter` 的重置路径本来就按 `?? "text"` 处理，两条路径口径不一致） |
| B4-5 | **测试假绿治理**          | ① 写了一个一次性审计脚本（`mount(YdTable, {props})` 的 prop 键 vs `table.vue` 的 Props 声明），扫 **382 个站点**，把**全部**未声明 prop 清掉；② 12 处「弱断言/恒真断言」升级为内容或结构断言                                                                                                          | 计划只点了 4 个 prop 名（`expandedRows` / `visibleRows` / `totalHeight` / `startIndex`）作为例子。实测**共 17 个**未声明 prop 名、涉及 8 个测试文件、20+ 处调用点，逐条治理。详见下表                                                                                                                                                                                            |
| B4-7 | 文档补展开行              | `docs/components/table.md` 新增「## 可展开行」（用法 + `#expand` 作用域 + **`expandable` 默认关掉虚拟滚动**的原因与显式强制写法 + 懒渲染缓冲带）；插槽表补 `expand` 行；`README.md` v0.4.5 补一条摘要                                                                                                 | 计划照办。原计划只说「补用户向说明」，实际把「为什么」也写进去（`totalHeight` 不计展开行高度 → 绝对定位后与下一行重叠），否则读者只会把这条限制当 bug 去提 issue                                                                                                                                                                                                                 |

### B4-5 假绿清单（逐条：原来为什么是假绿 → 现在断言什么）

| 文件:行                                  | 原状                                                                                                                       | 治理后                                                                                                                                     |
| ---------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `branch-push-8.test.ts` test 9           | 传 `expandedRows: new Set([0])`（非 prop → fallthrough），断言只查「展开图标存在」                                         | 点开图标 → 断言 `.yd-table__expand-row` + 插槽内容 + 文本                                                                                  |
| `branch-push-8.test.ts` test 12          | 传 `remoteSort`（非 prop）；`onSortChange: vi.fn()` 匿名且从不断言；只查 `th` 存在                                         | 改 `sortConfig: { remote: true }` + 具名 `onSort` spy → 断言 `sort` 事件发出且**本地顺序不变**（远程排序被短路）                           |
| `branch-push-8.test.ts` test 16          | 传 `visibleRows` / `totalHeight` / `startIndex`（都是 body 的 prop）；只查容器存在                                         | 断言虚拟行**真的渲染**且行数 < 数据量（否则「虚拟化」根本没被验证）+ 首行内容                                                              |
| `branch-push-8.test.ts` test 19          | 传 `isRowSelected` / `isRowRadioSelected`（body 的 prop）                                                                  | 去掉 → 断言复选框/单选框存在 **+** 序号列渲染出真实行号（内容断言）                                                                        |
| `branch-push-9.test.ts` tb1              | 传 6 个 body prop；只查虚拟容器存在                                                                                        | 断言虚拟行数 = 数据量 + 首行含序号/复选/单选/展开四类特殊列 + 行内容                                                                       |
| `branch-push-9.test.ts` tb7              | 传 `modifiedCells` / `onEditSave`（body 的 prop）；只查 `tbody` 存在                                                       | 基线确认无高亮 → **真的编辑**一个单元格（blur 提交）→ 断言 `td--modified` 出现且内容为新值                                                 |
| `branch-push-9.test.ts` tb8              | 传 `insertedRows`（body 的 prop）；只查 `tbody` 存在                                                                       | 用公开 API `markInserted(row)` → 断言该行单元格带 `td--inserted` 且内容是那一行                                                            |
| `branch-push-9.test.ts` tb10             | `onRowDragEnd: vi.fn()` 匿名且从不断言；只查 `tbody` 存在                                                                  | 具名 spy → 断言 `row-drag-end` **发出一次**且带 `dragRow` / `dropRow` / `oldIndex` / `newIndex`                                            |
| `branch-push-9.test.ts` tb17/18/19/20    | 传 `editingCellState`（body 的 prop）→ **编辑器从未打开**，整个交互块被 `if (editor.exists())` 跳过，最后只查 `tbody` 存在 | 改 `editConfig: { trigger: "click" }` 点开单元格 → 自证编辑器存在 → 再做 Enter/Escape/blur/change 交互并断言**值是否写入**、编辑器是否关闭 |
| `branch-push-9.test.ts` tb25/tb30        | 传 `expandedRows` → 没有一行展开，虚拟分支的展开行 / 懒渲染分支从未被走到                                                  | 点开图标 → 断言虚拟分支的展开行 + 插槽内容真的出现（即走的是「可见 → 渲染 slot」而非「不可见 → 占位块」）                                  |
| `branch-push-9.test.ts` tb26             | `expandedRows` 非 prop **且**点击被包在 `if (expandIcon.exists())` 里（图标不存在就空过）                                  | 先自证图标存在（`expect(...).toBe(true)`）→ 点开 → 断言展开行 + 插槽内容 + 文本                                                            |
| `table-mega-branches.test.ts` 1          | 传 3 个 body prop；断言 `[role='row'] >= 1`（虚拟表头那行也算，恒真）                                                      | 改查 `.yd-table__tr`（数据行）→ 断言行数 > 0 且 < 50 + 首行内容                                                                            |
| `table-mega-branches.test.ts` 2          | 传 `expandedRows`；只数「展开图标 ≥ 1」（expandable 下图标本来就有）                                                       | 点开 → 断言展开行 + 插槽内容 + 文本                                                                                                        |
| `table-body-branches-extra.test.ts` ×2   | 传 `globalFormatter`（**YdTable 上的入口叫 `formatter`**）/ `insertedRows`；断言 `html !== ""`（恒真）                     | 改 `formatter` → 断言 name 列真的被大写、age 列原样；`insertedRows` 改走 `markInserted` API + 断言高亮与内容                               |
| `table-header-branches-extra.test.ts` ×2 | 传 `rowSelection` / `sortState`（都不是 YdTable 的 prop）；断言 `html !== ""`（恒真）                                      | 复选框：断言虚拟行里有复选框 **+** 勾选发出 `selection-change`；排序角标：Shift + 点第二列真的开多列排序 → 断言两个角标 = `["1","2"]`      |
| `table-header-branches.test.ts` ×1       | 传 `sortedKeys` / `sortOrders`（header 的 prop）→ 从没排序，而「按钮上没有 aria-sort」无论排没排序都成立                   | 先点一次真的排上序 → 断言按钮无 `aria-sort`、**`<th>` 上有 `aria-sort="ascending"`**                                                       |
| `branch-push-3.test.ts` ×1               | 传 `reserveSelection`（跨页保留的开关其实叫 `checkboxConfig.reserve`）；只查 `selection-change` 发出                       | 去掉伪 prop → 断言复选框数量 + `selection-change` 的**载荷是 `[["Alice"]]`**                                                               |
| `branch-push-12.test.ts` ×1              | `onRowClick: vi.fn()` 匿名且从不断言（`row-click` 是已声明事件，属死代码）                                                 | 直接删除                                                                                                                                   |

> **顺带发现（未修，另案）**：`table-body.vue` 的 `dirtyKeys` / `editorDrafts` / `rowEls` / `spanCache`
> 是**模块级**可变状态（跨实例共享、卸载时不清）。实测同一份测试单独跑与全量跑时，`edit-end` 的
> 触发次数会不同（0 次 / 2 次）—— 因此 tb20 的断言刻意用「≥ 1 次」而非精确次数。这是既有的跨实例
> 状态泄漏，与 B4 的治理目标（假绿）相邻但不同源，登记待单独处理。
>
> **顺带发现（不修，属既有语义）**：编辑**行键所在的列**本身（如 `rowKey: "name"` 时改 `name`），
> 修改标记键 `"编辑前行键:列键"` 会与编辑后的行失配 → **高亮丢失**（`getModifiedRecords()` 记录仍在）。
> 用例 tb7 因此改为编辑非行键列，并在注释里写明这个边界。

### B4 测试落点

- 新增 `tests/table-audit-b4-2026-10-14.test.ts`（**8 例**）：B4-1 ×3（显式 0 / 缺省 5 / 指定 3）、
  B4-2 ×1（通用 ARIA 断言：全表 `aria-rowindex` 必须是 ≥1 整数）、B4-3 ×2（虚拟分支无 `colspan` +
  非虚拟分支 `colspan` 合法）、B4-4 ×2（未声明 / 未知 `filterType` 都走 text 分支）。
- 既有测试按新契约治理 **17 处**（见上表），全部从「恒真断言」升级为内容/结构断言。

### B4 验证证据

| 验证                                           | 结果                                                                                                                                                                                                           |
| ---------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm check`（format + lint + 15 guards）      | `Found no warnings or lint errors in 544 files`；15 guards 全过（event-listeners 0 漂移 / config-consumers 0 新增 / emits 0 新增 / instance-expose 0 漂移）。期间按**显式路径** `vp fmt` 修了 5 个文件         |
| `validate:types` / `types:demo` / `types:docs` | 全部 0 错误                                                                                                                                                                                                    |
| `validate:exports` / `validate:size`           | 通过（`vp pack --clean` 后 **dist 实际文件数 81 = 报告数 81**，无陈旧产物；重依赖隔离检查通过）                                                                                                                |
| 先红后绿                                       | B4-1 ×1、B4-2 ×1、B4-3 ×1 均**确认红后转绿**（红值分别：5 行 / `['summary']` / `colspan="2"`）；B4-3 的对照用例与 B4-4 为新增正向断言                                                                          |
| fallthrough 审计                               | 治理前 **17 个未声明 prop 名 / 8 个测试文件**，治理后 **0**（脚本扫 382 个 `mount(YdTable, {...})` 站点，并单独核过 3 个「名字像 prop 实为已声明事件」的误报：`onRowClick` / `onSortChange` / `onRowDragEnd`） |
| 全量 `vp test`                                 | **434 文件 / 8773 用例全绿**（17m49s）。较 B3 末次：+1 文件（新增 B4 复现/回归套件）、+8 用例                                                                                                                  |
