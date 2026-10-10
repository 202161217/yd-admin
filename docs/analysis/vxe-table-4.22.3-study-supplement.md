# vxe-table 研读补充：功能 / 效果 / 效率 / 安全 四维复核

> 配套主报告：`docs/analysis/vxe-table-4.22.3-study.md`（架构对照与借鉴点）。
> 本篇目的：把主报告的每条优化建议**逐条过一遍「可行 / 符合规范 / 不引入新 bug / 安全 / 高效」**，
> 用实测证据替代「看起来应该没问题」。所有结论均附源码位置。

---

## 一、本轮新增实证（结论先行）

| #   | 结论                              | 证据（实测）                                            | 对 YdTable 的含义                   |
| --- | --------------------------------- | ------------------------------------------------------- | ----------------------------------- |
| 1   | **vxe 全库零 ARIA**               | `grep -rn "aria-\|role=" packages` = **0**              | **不要为「对齐 vxe」回退无障碍**    |
| 2   | **vxe 有 XSS 面**                 | `cell.ts:171-175`、`cell.ts:1111-1116` 两处 `innerHTML` | **不要引入 `html` 列类型**          |
| 3   | **vxe 的 CSV 导出无公式注入防护** | `export/hook.ts:128-130` 仅把 `"` 转 `""`               | YdTable 的导出**更安全**，不要回退  |
| 4   | **阈值虚拟滚动在本仓已有先例**    | `select.vue:205-238 / 328-329`                          | 表格加阈值 = 沿用既有约定，非新发明 |
| 5   | vxe 的 API 面积代价               | 107 props / 118 events / 26 语言包 / `packages` 2.3 MB  | 追平功能 ≠ 优化                     |

---

## 二、功能性：该追什么、不该追什么

### 2.1 vxe 有、YdTable 没有（逐项评估，**不建议全要**）

| 能力                        | vxe | 建议              | 理由                                                                   |
| --------------------------- | --- | ----------------- | ---------------------------------------------------------------------- |
| `html` 列类型               | ✅  | **❌ 不采纳**     | 有 XSS 面（见 §五），且与「单元格 = 数据」的契约冲突                   |
| 区域选择 / 区域复制粘贴     | ✅  | ⏸ 暂不扩          | YdTable 已有 `use-table-clipboard`（基础复制粘贴），扩到区域级是大工程 |
| 查找替换（FNR）             | ✅  | ❌                | 非表格组件职责，应属宿主页面                                           |
| 数据聚合 / 透视             | ✅  | ⏸                 | `summaryMethod` 可近似；完整聚合需独立设计                             |
| 撤销 / 重做                 | ✅  | ❌                | 应由业务层状态管理承担，组件内做会与父组件数据契约打架                 |
| 打印                        | ✅  | ❌                | `window.print()` + 打印样式即可                                        |
| 行分组 rowGroup             | ✅  | ⏸                 | 树形 `treeConfig` 已覆盖多数折叠场景                                   |
| **变高行**                  | ✅  | **✅ 采纳（P2）** | 固定行高限制真实业务（换行/富文本行）                                  |
| **声明式列 `<vxe-column>`** | ✅  | ⏸ 高成本          | 需新组件 + barrel + resolver + 文档 + 契约，收益是「具名插槽列」       |
| **阈值虚拟滚动**            | ✅  | **✅ 采纳（P0）** | 短列表全量渲染更省，且本仓已有先例（§一 #4）                           |

### 2.2 YdTable 有、vxe 没有（**不可回退的能力**）

- **完整 ARIA + 键盘导航（opt-in）** —— vxe 为 0（§一 #1）。
- **服务端代理生命周期** `proxyConfig`（防抖 / 响应字段映射 / 自动加载）。
- **工具栏** `toolbarConfig`（刷新 / 导出 / 列自定义 / 全屏 / 自定义按钮）。
- **骨架屏** `skeleton`、**`fillContainer`**、**`dataIsolation`（shared / deep）显式数据契约**。

> **结论**：功能维度上 YdTable **并不落后**。不应以 vxe 为基准做「功能补齐」，而应按真实需求逐项评估 —— 追平 107 个 prop 只会带来 API 面积与体积代价。

---

## 三、使用效果（API / DX / a11y / i18n / 文档）

| 维度       | vxe                                    | YdTable                                                                                                                                | 判定                                                                                |
| ---------- | -------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| API 风格   | 107 props，行为项全走 `xxxConfig` 对象 | 扁平 prop 为主 + 少量 config                                                                                                           | 各有取舍：vxe 易全局合并、YdTable 上手快。**只在「需要全局下发」的项上引入 config** |
| **无障碍** | **0 个 `aria-*` / `role`**             | `role="row"/"cell"/"columnheader"` + `aria-sort`/`aria-label`/`aria-expanded`（`table-header.vue:106,136,267`；`table-body.vue:7,35`） | **YdTable 领先**，新增渲染路径必须保留语义                                          |
| i18n       | 26 语言包                              | zh-CN / en-US（`locales` 守卫要求双语言同步）                                                                                          | 够用；新增文案必须同步                                                              |
| 文档       | 独立文档站                             | `docs/components/table.md`（`## 属性` @244、`### 表格属性` @246）                                                                      | 新增 prop 必须补属性表行                                                            |

⚠️ **a11y 是本次最需要守住的「使用效果」**：vxe 的单元格渲染范式（`h('span', { innerHTML })`）**不携带任何语义**，照搬会直接丢掉 YdTable 现有的 `role` / `aria-sort`。新增渲染分支时必须同步补 `role` 与 `aria-*`。

---

## 四、高效：vxe 手法 + YdTable 实测问题

### 4.1 vxe 值得学的手法（补「为什么安全」）

| 手法                                | 位置                 | 为什么安全（防回归要点）                                                                             |
| ----------------------------------- | -------------------- | ---------------------------------------------------------------------------------------------------- |
| `reactData` / `internalData` 分层   | `util.ts:9 / 179`    | 减少无效依赖收集；**但放错层 = 静默不更新**（本仓「声明了但不生效」四类的教训）                      |
| 单元格 pre-empty                    | `body.ts:313-328`    | **前提是行仍在 DOM**（保留几何），否则合并单元格会错位                                               |
| 条件渲染优化开关                    | `table.ts:486-538`   | **先判定场景是否安全**（无 `spanMethod` / 无内联展开）再启用，否则退回完整渲染 —— 本身就是防回归设计 |
| `getRowMaxHeight` 的 `__max` 缓存键 | `util.ts:440`        | 避免重复 O(n) 遍历                                                                                   |
| 虚拟滚动「渲染区 / 可见区」分离     | `table.ts:3410-3446` | 为 pre-empty 与变高行提供判定依据                                                                    |

### 4.2 YdTable 实测问题（本轮新增，可逐条复核）

| #   | 位置                         | 问题                                                               | 影响                                                   | 判定                                                                               |
| --- | ---------------------------- | ------------------------------------------------------------------ | ------------------------------------------------------ | ---------------------------------------------------------------------------------- |
| 1   | `use-table-virtual.ts:53`    | `scrollContainer.value?.clientHeight` **非响应式读取**             | 容器 resize（窗口/侧栏）后 `visibleCount` 不重算       | **真问题（P0）**                                                                   |
| 2   | `table-body.vue:544`         | `CellRenderer = defineComponent({…})` **写在 `<script setup>` 内** | `<script setup>` 非模块级 → 每个表格实例都新建组件类型 | **真问题（低危）**：抽外部 `.ts` 模块（勿用普通 `<script>`，撞 `TS4025`）          |
| 3   | `use-table-virtual.ts:84`    | `visibleRows` 用 `{ ...row, __virtualIndex }` 生成新对象           | 行引用每次切片都变；vxe 保持原行引用、索引单独传       | **设计取舍（非 bug）**：改则需同步 `tests/use-table-virtual.test.ts:119-128`       |
| 4   | `use-table-virtual.ts:34-44` | `totalHeight` 空数据时回落到 `lastNonZeroHeight` / `height`        | 空数据滚动高度 ≠ 0                                     | **⚠️ 改前先确认意图**（有测试断言 500 回落，见 `use-table-virtual.test.ts:71-93`） |

> ⚠️ **#4 属「把缺陷当设计」高危区** —— 本仓 MEMORY 明令：改默认值 / 语义前，先 grep 测试里对该键的依赖。**在确认意图前不要动它。**

---

## 五、安全（本轮重点）

| 安全面                      | vxe                                                                               | YdTable                                                                                      | 结论                                                                                 |
| --------------------------- | --------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| **XSS（单元格 HTML 注入）** | `innerHTML` 直注：`cell.ts:174`（表头）、`cell.ts:1114`（表体，`type="html"` 列） | 全表 **零** `v-html` / `innerHTML`（已 grep 实证）                                           | **YdTable 领先** → **不引入 `html` 列类型**；若必须，走白名单 sanitize 且显式 opt-in |
| **CSV 公式注入**            | 无防护：`export/hook.ts:128-130` `toTxtCellLabel` 只转义引号                      | `sanitizeCSVCell`（`use-table-export.ts:43-49`）OWASP 前缀 `/^[=+\-@\t\r\|&%!]/` → 前置 `\t` | **YdTable 领先** → 不要回退；**顺手补表头行清洗**                                    |
| Excel（SpreadsheetML）导出  | —                                                                                 | `escapeXml` + `ss:Type` 类型化（数字才 Number）                                              | 安全：字符串单元格不会被 Excel 当公式                                                |
| 链接列                      | 无统一 URL 白名单                                                                 | `safeHref` 为**全库唯一** URL 安全实现（本仓 MEMORY 硬规则）                                 | 若新增链接渲染，**必须走 `safeHref`**，禁止自建白名单                                |
| 运行时依赖                  | `xe-utils` 全家桶                                                                 | 无新增运行时依赖                                                                             | 维持；新增依赖会撞 `validate:size` 门禁（基线 82 files / 3507.57 kB）                |
| 剪贴板 / 拖拽               | 原生事件                                                                          | 原生 + `use-table-clipboard`                                                                 | `paste` 必须 `preventDefault` 且**不信任剪贴板内容**                                 |

**建议顺手修的缺口**：`use-table-export.ts:64 / 72` 的 **CSV 表头行**用 `headers.join(",")` 直接拼接，未做引号包裹 —— `title` 含 `,` / `"` 会破格。（列标题通常开发者可控，风险低，但属同一处安全逻辑，宜一并收敛。）

---

## 六、可行性 & 规范符合性矩阵

> 门禁清单来自 `package.json` `guard` 脚本（12 项）+ 事件/emits 两条基线守卫。

| 建议                                      | 触及文件                                                                                                                        | 触发门禁                                                                                                                                                       | 回归风险                   | 前置校验                                                                                                                                              |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| **P0-1** ResizeObserver 修 `visibleCount` | `use-table-virtual.ts`                                                                                                          | 无新 prop → 门禁少                                                                                                                                             | **低**                     | ① `typeof ResizeObserver !== "undefined"` 兜底（happy-dom 可能没有）；② 保留 `clientHeight` 初值路径（`use-table-virtual.test.ts:112-117` 依赖它）    |
| **P0-2** 阈值虚拟滚动                     | `table.vue` prop + `types.ts` + `use-table-virtual.ts` + `table-body.vue:566` / `table-header.vue:556`（类型 `boolean` 需放宽） | `prop-drift`（新 prop）、`docs`（table.md 属性表）、`naming`、`config-consumers`（若引入 `VirtualConfig` 接口，字段必须有读取点）                              | **中**                     | 照 `select.vue:205-238` 形状：`virtualScroll?: boolean \| null` + `virtualScrollThreshold?: number`（默认 100）；`withDefaults` 与全库调用点一起 grep |
| **P0-3** ConfigProvider 增 `table` 域     | `use-config.ts` + `config-provider/types.ts` + `table.vue`                                                                      | `config-consumers`（**每个新字段必须有 ≥1 读取点**）、`docs`（config-provider 文档）、`locales`（若有可见文案）                                                | **中**                     | 新字段必须**同时**接线到读取点，否则守卫直接红 —— 这正是它要防的「声明了但不生效」                                                                    |
| **P1-4** 渲染区/可见区索引分离            | `use-table-virtual.ts` + `table-body.vue`                                                                                       | 无                                                                                                                                                             | **高**（重写虚拟滚动核心） | 先补测试再改；现有 `use-table-virtual.test.ts` 多条断言会动                                                                                           |
| **P1-5** 列状态内聚                       | 多个 `use-table-*.ts`                                                                                                           | 无                                                                                                                                                             | **高**                     | 49 个表格相关测试文件是回归面，需分批                                                                                                                 |
| **P1-6** 事件清单抽 `table-emits.ts`      | 新文件 + `table.vue`                                                                                                            | `audit-emits`（死事件基线 **9 条只许收缩**）、`check-event-listeners`（**504 监听**基线）                                                                      | **低-中**                  | 抽文件不得改变事件集合                                                                                                                                |
| **P2-7** 变高行                           | `use-table-virtual.ts` + `table-body.vue`                                                                                       | 无                                                                                                                                                             | **高**                     | 需先有行高测量 + 缓存                                                                                                                                 |
| **P2-8** 单元格 pre-empty                 | `table-body.vue`                                                                                                                | 无                                                                                                                                                             | **高**                     | 需 `table-body-*.test.ts`（多个）先覆盖                                                                                                               |
| **P2-9** 声明式列                         | 新组件目录                                                                                                                      | `registration`（barrel ⊆ plugin.ts 且同名 `name`）、`docs`（新组件必须有文档页 + 属性表）、`validate:exports`、`resolver`、`instance-expose`（若暴露实例方法） | **高**                     | 组件新增是「五关齐发」，成本最高                                                                                                                      |
| **P2-10** 条件渲染优化开关                | `table-body.vue`                                                                                                                | 无                                                                                                                                                             | **高**                     | 同上                                                                                                                                                  |

---

## 七、修订后的落地顺序（含前置校验）

**Step 0（必须先做，零风险）** —— 确认 §四 #4 `totalHeight` 空数据回落是「设计」还是「缺陷」：读 `tests/table-virtual-height.test.ts` + `git blame`。**未确认前不动。**

**Step 1（P0-1，低风险）** —— ResizeObserver 修 `visibleCount`。

- 必须：`typeof ResizeObserver !== "undefined"` 兜底；保留 `clientHeight` 作为初值/回落。
- 验证：`tests/use-table-virtual.test.ts` 全绿 + 新增「容器高度变化后 `visibleCount` 更新」用例（且证伪：不改代码时该用例应红）。

**Step 2（P0-2，低风险）** —— 阈值虚拟滚动，照 `select.vue` 形状。

- 三关：`prop-drift` / `docs`（table.md 属性表）/ `naming`。
- 注意子组件 `table-body.vue:566`、`table-header.vue:556` 的 `virtualScroll: boolean` 类型要同步放宽。

**Step 3（P0-3，中风险）** —— ConfigProvider `table` 域。

- `config-consumers` 要求每个新字段**有真实读取点**（不是「声明了就行」）。

**Step 4+（P1 / P2）** —— 先补测试再改，且逐条走主报告的 P1/P2 优先级。

> **统一纪律**（本仓既有硬规则）：改 prop 名 / 语义前 grep 全库调用点（含 demo、docs）；新增插槽补 DOM 断言并证伪；新增用户可见文案走 `t()` 且双语言同步；新增依赖撞 `validate:size`。

---

## 八、复核命令

```bash
# ---- vxe 侧 ----
cd C:/development/tmp/vxe-study/vxe-table

# ① 零 ARIA（应为 0）
grep -rn "aria-\|role=" --include=*.ts --include=*.vue packages | wc -l

# ② XSS 面（innerHTML 直注）
sed -n '170,180p;1104,1117p' packages/table/src/cell.ts

# ③ CSV 导出仅转义引号（无公式注入防护）
sed -n '126,132p' packages/table/module/export/hook.ts

# ④ 条件渲染优化开关
sed -n '486,538p' packages/table/src/table.ts

# ---- YdTable 侧 ----
cd C:/development/workspace/web/yd-admin

# ⑤ 本仓已有的阈值虚拟滚动先例
sed -n '205,240p;326,331p' src/components/base/select/select.vue

# ⑥ 非响应式 clientHeight
sed -n '46,56p' src/composables/use-table-virtual.ts

# ⑦ CellRenderer 定义位置（应在 <script setup> 内 → 待抽模块）
grep -n "defineComponent" src/components/data-display/table/table-body.vue

# ⑧ 导出的 CSV 清洗与表头缺口
sed -n '43,49p;60,76p' src/composables/use-table-export.ts
```
