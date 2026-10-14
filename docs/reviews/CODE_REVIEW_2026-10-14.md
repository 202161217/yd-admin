# yd-admin 综合审计报告 —— 表格组件与近期改动

**审查日期**: 2026-10-14  
**项目版本**: v0.4.5-dev.x（HEAD `380d15f`）  
**审查范围**: `src/components/data-display/table/*`（9 文件）+ `src/composables/use-table-*.ts` / `table-column-width.ts`（23 文件）合计约 14.2k 行；抽查周边 composables / utils / 导出链路  
**审查方法**: 四路并行只读审计（数据管线与算法 / 状态功能闭环 / 安全 / 组件层契约）→ 关键路径逐条人工复核（file:line 实证）→ 表格测试套件定向回归  
**说明**: 本文为**当前工作树的实时快照**，不是历史档案；后续修复应更新「状态」列。

---

## 一、结论总览

| 维度     | 结论                                                                                                                                               |
| -------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| 优化机会 | 有。虚拟滚动 reflow、spanMethod O(n²)、table.vue 2000 行 setup 是可落地的前三项                                                                    |
| 方法闭环 | 整体良好——监听器/observer/rAF 均配对注销（event-registry + onUnmounted），proxy 有竞态防护；4 处不对称/无清理（见 P1-3/4/9/10）                    |
| 安全漏洞 | 表格渲染链路**无 XSS / 危险 URL / eval / ReDoS 实际入口**；唯一实质缺口 = Excel 导出未做公式注入中和（CSV 数据格已有防线）                         |
| 算法     | filter→sort→paginate 顺序与缓存键设计扎实；远程分页 total「快照化」是唯一会算错数的 P0；虚拟滚动索引数学在 rowHeight=0 时无防护                    |
| 设计规范 | defineExpose / `TableInstance` / `table-instance-contract.ts` 三方一致，emits 完整，插槽白名单机制正确但漏了两个名字（P0-2）；a11y 有 2 处挂错元素 |

**P0 × 2 · P1 × 9 · P2 × 14 · P3 × 5**（P3 择要列示）

---

## 二、P0 —— 功能错误（必修）

| ID       | 位置                                                    | 问题                                                                                                                                                                                                                                                                                                                                                                             | 修复建议                                                                                                        |
| -------- | ------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| **P0-1** | `table.vue:1907` + `use-table-data-pipeline.ts:194,516` | **远程/代理模式分页总数快照失效**。`remoteTotal: effectiveRemoteTotal.value` 在 setup 时把 computed 解包成普通 number，remote 分支 `total = options.remoteTotal` 读到的是冻结值：props.total 后续变化（远程请求返回、proxy 加载完成）→ `total`/`totalPages` 永远旧值 → 分页器页数错，`handlePageChange`（:533）用陈旧 totalPages 拦截合法翻页（proxy 模式恒 0 时翻页按钮恒禁用） | composable 接口改 `remoteTotal: () => number`，或调用点传 `computed(() => effectiveRemoteTotal.value)` 整体传入 |
| **P0-2** | `table.vue:1205-1215` + `table-body.vue:216`            | **`#expand` 插槽未转发 → 展开行恒为空**。`forwardedColumnSlots` 白名单只含 `default` / `custom-cell` / `<key>` / `header-<key>` / `edit-<key>`，不含 `expand`（`row-drag-handle` 同）；table-body:216 的 `<slot name="expand">` 拿不到内容。已有消费者实证：`docs/components/demos/TableAutoColumnsDemo.vue:14,35` 两处 `#expand` 渲染为空                                       | 白名单补 `expand`、`row-drag-handle`（或建一张「固定插槽白名单」常量，与列派生名合并）                          |

---

## 三、P1 —— 明显缺陷

| ID       | 位置                                        | 问题                                                                                                                                                                                                                                                                                                           | 修复建议                                                                                                                 |
| -------- | ------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| **P1-1** | `use-table-export.ts:65-67, 100-103, 25-34` | **导出公式注入两处缺口 + 文件名不过滤**。CSV 数据格有 `sanitizeCSVCell`（:47），但① 表头 `c.title` 未过消毒——以 `=`/`-`/`@` 开头的列标题同样触发 Excel 公式执行；② Excel（SpreadsheetML）路径只 `escapeXml`，完全未中和公式；③ `downloadBlob` 的 filename 源自 `props.exportFilename`，未滤路径分隔符/控制字符 | 表头补 `sanitizeCSVCell`；XLS 单元格值套同一前缀；导出前过 `utils/chat-export.ts` 的 `sanitizeFilename`                  |
| **P1-2** | `use-table-import.ts:~130, ~198`            | **导入双回调**。`importFromString` 已调 `options.onImported`，`pickAndImport` 拿到结果后又调一次；table.vue:1658 绑定 `onImported → emit("import")` → 实例方法 `pick()` 触发时 `import` 事件发两次，消费者数据被导入两次                                                                                       | `pickAndImport` 只 resolve 结果，不再回调（或反之，统一只在最外层发）                                                    |
| **P1-3** | `use-table-validation.ts:73/84, 155`        | **校验错误按 rowIndex 存储且无清理**。排序/筛选/翻页后下标重排，错误高亮错位到别的行；全文件无 watch 调 `clearErrors`                                                                                                                                                                                          | 改按 rowKey 存储；或 watch 数据/排序变化时清空                                                                           |
| **P1-4** | `use-table-data-pipeline.ts:520-538`        | **分页边界三类**：① `pageSize=0` → totalPages=NaN/Infinity；② 负 pageSize → slice 空表，`handlePageSizeChange` 无钳制；③ 筛选/换数据使 total 缩水后 `currentPage` 无回收（全文件无 clamp watch）→ 停在第 5 页只剩 2 页时**静默空表**                                                                           | `totalPages` 加 `localPageSize > 0` 守卫；改页大小钳制 `≥1`；`watch([filteredData, localPageSize])` 时 clamp currentPage |
| **P1-5** | `use-table-virtual.ts:245, 254`             | **rowHeight=0/NaN 时虚拟滚动白屏或全量渲染**：`scrollTop/getRowHeight()`、`containerHeight/getRowHeight()` 未防 0/NaN → start=Infinity、visibleCount=Infinity                                                                                                                                                  | 入口 `Math.max(1, getRowHeight())` 钳制                                                                                  |
| **P1-6** | `use-table-import.ts:33-55`                 | **CSV 解析损坏数据**：① `split(/\r?\n/)` 先切行，引号字段内的换行被破坏 → 整列错位；② `Number(value)` 把 `"007"`（工号/邮编）转成 7                                                                                                                                                                            | 字符级状态机解析引号；仅 `String(Number(v)) === v` 时才转数字                                                            |
| **P1-7** | `use-table-expand.ts:44-78`                 | **`expandedCount` 不随 displayData 收缩**：过滤/翻页后 `isAllExpanded`（与 length 比）恒 false，「全部展开」状态错乱，展开集残留不可见行 key                                                                                                                                                                   | watch displayData 重算计数；或 isAllExpanded 改为集合判等                                                                |
| **P1-8** | `use-table-selection.ts:168, 207`           | **受控回写不对称**：`setSelection/setRadioValue` 只写状态不发 `selection-change`，而 `clearSelection/clearRadio` 发（:164/:203）。依赖该事件的受控消费者静默不同步                                                                                                                                             | 统一发出，或在文档明示契约                                                                                               |
| **P1-9** | `table-header.vue:112, 281, 467`            | **`aria-sort` 挂错元素**：在排序 `<button>` 上而非 `<th role="columnheader">`，读屏无法把排序态关联到列                                                                                                                                                                                                        | 移到列头元素；顺带补单层/虚拟模式筛选按钮的 `aria-expanded`（仅多层模式有，:305-311）                                    |

---

## 四、P2 —— 优化与健壮性（14 项，择要）

| 分类   | 位置                                                                                                                                                         | 问题 → 建议                                                                                                                                                                                                                                                                                                                                                           |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 算法   | `use-table-data-pipeline.ts:299-313`                                                                                                                         | 筛选缓存键字符串拼接，key/值含 `:` `\|` `-` 会撞键 → 静默返回旧筛选结果（与 :308 注释承认的 dateRange 同类）→ 对激活筛选数组整体 `JSON.stringify`                                                                                                                                                                                                                     |
| 算法   | `use-table-data-pipeline.ts:121-139`                                                                                                                         | `filterFlatDeep` 以 rowField 建 byKey，重复 id 时后者覆盖、父子边重复 → 树形结构错乱 → 重名开发告警                                                                                                                                                                                                                                                                   |
| 算法   | `merge-layout.ts:100-105, 92`                                                                                                                                | span 非整数（2.5 → covered 三轮）/超大（1e9 → 集合膨胀卡死）；列 key 重名时 `colIndexByKey` 后者覆盖 → 合并挂错列 → `Number.isInteger` + floor + clamp，重名 Warn                                                                                                                                                                                                     |
| 性能   | `table-body.vue:1219-1234`                                                                                                                                   | spanMethod 模式 `isCellHidden` 逐格回扫所有前行 O(n²)，大表卡顿 → 按行预算 hidden 集合                                                                                                                                                                                                                                                                                |
| 性能   | `use-table-auto-width.ts:142-158`                                                                                                                            | `naturalWidthOf` 每格 append + `getBoundingClientRect` → auto 列 × 可见行 = N 次强制 reflow → 克隆体统一挂载后批量量                                                                                                                                                                                                                                                  |
| 性能   | `use-table-virtual-x.ts:134-136`                                                                                                                             | 前缀和每次 scrollLeft 变化全量重建 O(列数) → 按 columns 引用 memoize                                                                                                                                                                                                                                                                                                  |
| 性能   | `use-table-virtual.ts:357-362`                                                                                                                               | load-more 判定不走 rAF，触底瞬间连续 emit scroll-end → 并入 rAF 分支或加 loading 去重                                                                                                                                                                                                                                                                                 |
| 抗性   | `use-table-keyboard.ts:86-93`                                                                                                                                | 列索引缓存仅按 `getLeafColumns()` 引用失效；调用方原地改数组（同引用）→ 导航跳错列；key 消失时 `moveFocus*` 静默 no-op → key+length 双校验                                                                                                                                                                                                                            |
| 抗性   | `use-table-sort.ts:327-355`                                                                                                                                  | 列删除后 `sortStates` 无清理，`getSortMethodForKey` 对陈旧 key 回落表级 sortMethod → 可能套错列逻辑 → watch 列签名清理                                                                                                                                                                                                                                                |
| 抗性   | `use-table-custom.ts:166-180`                                                                                                                                | watch(columns) 只补新 key 不删消失列 → `hiddenCount` 虚高、localStorage 膨胀 → 按当前 leafKeys 重建                                                                                                                                                                                                                                                                   |
| 抗性   | `use-table-filter.ts:134, 196-205`                                                                                                                           | ① number 筛选值 `0` 被 `!!state.value` 判为未激活 → 徽标少算（应 `!== undefined && !== ""`）；② `clearFilter(key)` 不重置页码，而 clearAll/apply/reset 都重置 → 单项清除后停空页                                                                                                                                                                                      |
| 剪贴板 | `use-table-clipboard.ts:23-47`                                                                                                                               | `split("\n")` 不吞 `\r`：Windows TSV 末列带 `\r` 落库；`break` 只出内层循环 → `split(/\r?\n/)` + 外层 break                                                                                                                                                                                                                                                           |
| 校验   | `use-table-validation.ts:124`                                                                                                                                | pattern 对非字符串值测的是 `strValue=""` → 数字列配 pattern 形同虚设 → 先 `String(value)`                                                                                                                                                                                                                                                                             |
| 其他   | `use-table-export.ts:33`、`use-table-tree.ts:12-20`、`use-table-cell-editing.ts:209-213`、`use-table-row-handlers.ts:104-106`、`use-table-import.ts:110-137` | revokeObjectURL 紧跟 `click()` 同步撤，部分浏览器中止下载 → `setTimeout(0)` 后撤；`warnedLoadFailed` 模块级单例致 B 实例永不告警 → 实例级；oldValue===newValue 不发 `afterEdit` 与「保存即回调」语义不一致；`cell-click` 先 emit 再 `closeActiveEdit()` 顺序需固定并注释；同步函数内 `importing` true/finally 不可观测属死状态，`oncancel` 缺失时 promise 永不 settle |

---

## 五、P3 —— 建议（择要）

- `table.vue:43` — `skeletonRows || 5`：显式传 `0` 回落 5，应 `?? 5`。
- `table.vue:134` — `aria-rowindex="summary"` 非整数，违反 ARIA。
- `table.vue:1296` — `useTableTooltip(resolvedShowOverflowTooltip.value)` 传快照（当前 `shouldShowTooltip` 未被表体使用，影响小）。
- `table-filter-dropdown.vue:135` — `filterType?: string` 应收窄为 `Column["filterType"]`；组件 props 建议补运行时 validator。
- 可维护性 — `table.vue` 2516 行 / setup 约 2000 行，`useTableSubComponentProps` 装配段（:2114-2269）约 150 行 getter，建议按域拆 wiring 模块；`getRowClassName/getCellClassName` 两段归一化、`spacerWidth`（table-header.vue:754 / table-body.vue:767）各重复一处，抽公共工具。

---

## 六、安全专项结论

| 项                  | 结论                                                                                                                                 |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| XSS / HTML 注入     | **无实际入口**。表格作用域无 `v-html`/`innerHTML`（`renderCell` 只返回 VNode，table-body.vue:593-608）；无 href/src/window.open 绑定 |
| 危险 URL            | 无。表格不渲染链接；`statistic bgDecor` 已收敛到共享 `safeHref`（前期改动）                                                          |
| eval / new Function | 无                                                                                                                                   |
| ReDoS               | 无。filter 用 `String.includes`（use-table-data-pipeline.ts:367-374）不拼正则；日期正则为固定模式                                    |
| 公式注入            | CSV 数据格已有 `sanitizeCSVCell`；**CSV 表头 + Excel 路径未覆盖**（P1-1）                                                            |
| 原型污染            | **无实际路径**。`row[col.key]`/`a[key]` 均只读；merge 目标均为每次新建空对象，污染不到 `Object.prototype`                            |
| 剪贴板              | `execCommand("copy")` 兜底已 try/catch + 即用即删 textarea，可接受（API 已废弃，长期应迁 navigator.clipboard）                       |
| 依赖                | 表格链路未引入 xlsx/papaparse 等新依赖，无新增攻击面                                                                                 |

---

## 七、设计规范核查通过项

- `defineExpose`（table.vue:2371-2515）↔ `TableInstance`（types.ts）↔ `table-instance-contract.ts` 契约**三方一致**，无漂移；
- emits 声明完整，无「只 emit 未声明」事件；
- 新增 `table-column.vue` 的 provide/inject 按最近 registry 解耦，嵌套表格正确；
- `merge-layout.ts` 斜对角覆盖集处理正确；
- v-for key 稳定、v-if/v-else 成对、无破坏性 fallthrough；
- 文档监听均经 event-registry 配对注销 + onUnmounted；proxy 有 seq 竞态防护；
- `filteredData` 缓存键设计（函数身份 WeakMap 令牌 / deepKey / dateRange）扎实；
- 数据管线执行顺序 filter→sort→paginate 正确，`measureRow` 0.5px 容差防抖。

---

## 八、修复优先级建议

1. **第一批（P0，影响用户可见功能）**：P0-1 remote total 快照（远程/代理分页）、P0-2 expand 插槽转发（文档 demo 现即为坏样板）。
2. **第二批（P1 安全与数据正确性）**：P1-1 导出公式注入（表头+XLS）、P1-6 CSV 解析（引号换行/前导零）、P1-3 校验错位、P1-2 双回调、P1-4 分页边界、P1-5 rowHeight=0。
3. **第三批（P2 性能与抗性）**：spanMethod O(n²) → auto-width reflow → 前缀和 memoize；键盘/排序/显隐列的缓存失效口径。
4. **第四批（P3 与重构）**：table.vue 拆分、a11y 收尾、`??` 修正。

> 修复后需按仓库验证链执行：`pnpm check` → `pnpm test` → `pnpm pack` → 5 项 validate；**每处 P0/P1 修复必须先补复现测试再改码**（本仓无 CI，本地链是唯一门禁）。
