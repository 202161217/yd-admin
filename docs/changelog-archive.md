# CHANGELOG 归档（从未发布到 npm 的版本）

> 本文件是仓库根目录 `CHANGELOG.md` 的归档分卷，收录**从未发布到 npm 的版本记录**（核对于 2026-11-22，依据 npm registry 的 versions 列表与 time 映射比对）。
>
> ⚠️ 不写成 Markdown 链接：`CHANGELOG.md` 位于 `docs/` 之外，VitePress 的 dead-link 检查只解析站内页面，`../CHANGELOG.md` 与 `./CHANGELOG.md` 都会被判为死链并阻断 `docs:build`。
>
> 这些版本在仓库历史中真实开发过，但从未出现在 npm 的可安装版本列表里（部分曾发布后撤回的版本——`0.1.0` / `0.1.1` / `0.1.2`——**不在**本文件，仍保留在主 CHANGELOG 中）。
>
> 归档目的：CHANGELOG.md 会随 npm 包发布（`files` 白名单之外但 npm 强制包含），裁剪不可安装版本的历史能把包体减重约 360 KB。主 CHANGELOG 仅保留已发布版本 + 当前开发中记录 + 迁移指南。

以下段落原文保留，未做任何改写。

---

## [0.4.9] - 2026-10-22

### 优化（登录组件设计 · 按钮尺寸协调性 / 暗色预设 / 无障碍）

- **主操作按钮对齐输入框**：提交按钮此前实际高度 25px，与 40px 的输入框明显不协调 ⇒
  `min-height: 40px` + `line-height: 1`；`.yd-login__form` 节奏统一到 `--yd-spacing-lg`。
- **`type="dark"` 预设此前零样式**（无背景、无卡片）：改为在根节点嵌套 `data-theme="dark"`，
  走语义 token（`--yd-color-bg` / `bg-elevated` / `border`）。同时修掉暗色下 `theme--default`
  引用反转 neutral 色阶导致的近白底。
- **输入框边框上移到 wrapper**：`YdInput` 的 prefix/suffix 是 wrapper 的兄弟节点，图标与
  验证码按钮此前落在边框外；登录页作用域内把边框 / 焦点环 / 最小高度收到 `.yd-input-wrapper`，
  输入本体去边框，视觉连成整体。
- **无障碍**：tabs 与密码切换补 `aria-pressed`，密码切换 / 社交按钮补 `aria-label`，
  错误区 `role="alert"`，提交按钮 `aria-busy`，装饰性图标 `aria-hidden`，复选框 `accent-color`，
  六个交互元素补 `focus-visible` 焦点环。
- **动效回退**：补 `prefers-reduced-motion`（背景形状动画与 hover 位移），拆解 `transition: all`。
- **行为变更 · `YdLogin.showTabs` 默认值 `false` → `true`**：与 `getLoginBaseDefaults()` 统一；
  tabs 可见时标题改用新增的 `login.formTitle`（登录 / 登錄 / Sign In，三语言对齐），
  避免与「账号登录」tab 重复；`.yd-login` 改用 `align-items: safe center` + `overflow-y: auto`，
  小屏不再裁切。

### 修复（`YdChartDonut` 的 `center` 插槽 SSR hydration mismatch）

- 插槽内容此前被渲染进 SVG `<text>`，块级 HTML 会被浏览器解析器移出 `<text>`，
  水合时 DOM 对不上 ⇒ 报 `Hydration completed but contains mismatches`。
  现改为容器内绝对定位的 HTML 浮层（`.yd-chart-donut__center`），`centerText` 仍走 `<text>`；
  新增单测锁住「插槽内容不得进入 SVG `<text>`」。

### 修复（文档站 demo 预览区空白 + demo 自身失效示例）

- **补齐 demo 预览插件的 vite 侧**：此前只注册了 markdown 侧，容器渲染出的 `<VirtualXxx />`
  永远没有实现 ⇒ 预览区空白。同时把 transform 收窄到含围栏式 demo 或 `src=` demo 的页面
  —— 否则内联 demo 在重新序列化时会被转义成 `\<YdButton>`，Vue 编译报 `Invalid end tag`。
- 虚拟模块 id（`virtual:xxx.md.<hash>.vue`）没有真实路径，`../../../src` 按项目根解析会找不到文件
  ⇒ 补绝对路径别名；`:::demo` 代码围栏编译成独立虚拟模块，页面级 import 无效 ⇒ 主题层全局注册组件库。
- **修正失效示例**：`crud-page` / `table` 的 `src=` 路径改为相对 docs 根目录；`layout` 移除 demo 内的
  相对导入；`chat-bubble` 的 `new Date()` 示例加 `ClientOnly`；`popover` 的 `delay="500"` 改为 `:delay="500"`；
  `image` 改用 `:width` / `:height`；`audio-message` 引用了不存在的 `demo-audio.mp3`（404）⇒
  新增 3.2s 示例音频 `docs/public/demo-audio.wav`，demo 改为实测读取元数据。
- 新增站点图标 `docs/public/logo.svg`；`docs/vite.config.ts` 清空并注明配置统一在 `.vitepress/config.ts`。

## [0.4.6] - 2026-10-15

> 本轮主题：**`YdTable` 装配层收口 —— 把「子组件 props 形状」收敛为单一事实来源，
> 并修掉一条「可选 prop 名字漂移完全静默」的失效路径**。
>
> 承接 `docs/reviews/TABLE_AUDIT_FIX_PLAN_2026-10-14.md` 的 B4-6（该计划里唯一被标记
> 「大工程，**单独一批 + 单独评审**」的项）。独立评审与执行记录见
> `docs/reviews/B4-6_INDEPENDENT_REVIEW_2026-10-15.md`。

### 重构（B4-6 · `table.vue` 装配段外移）

- ♻️ **装配段 158 行 → 58 行**（`table.vue` 2542 → 2442 行）：`useTableSubComponentProps({...})`
  的入参从「逐字段 getter」改为「**源**」（`TableSubPropsSources`：`props` 对象本身 /
  `Ref` / 函数），解包（`.value`）一律下沉到 composable 的 `computed` **内部**。
- ♻️ **由此把「不许传取值快照」从注释级约束升级为类型级保证**：`computed` 只在**求值过程中
  读取**的属性上建立依赖，传 `stripe: props.stripe` 这类快照会让 computed 对该 prop
  **零依赖** ⇒ 运行期改 prop 子组件不更新（静默）。现在裸值不可赋值给 `Ref<T>`，**写不出来**。

### 重构（子组件 props 收敛为单一事实来源）

- ♻️ `TableHeaderProps`（27 字段）/ `TableBodyProps`（50 字段）从 `table-header.vue` /
  `table-body.vue` 的**内联** `defineProps<{...}>()` 上移到 `table/types.ts`，两个子组件改为
  `defineProps<导入类型>()`；装配器的输出类型 `TableHeaderOutput` / `TableBodyOutput` 由它们
  **派生**。字段名从此只有 `types.ts` 一处来源，**两边结构上不可能漂移**。
- ♻️ `RowKeyGetter` / `RowDragEndParams` 一并上移到 `table/types.ts`（避免
  `types → composables` 的反向依赖）。

### 修复

- 🐛 **「可选 prop 名字漂移」原本完全静默**：装配器与子组件各自手写一份 props 形状，
  子组件侧声明为**可选**的字段（body 36/50、header 12/27）改名后，`vue-tsc` 的 `v-bind`
  展开检查（只覆盖「缺**必填** prop」）、lint、全部守卫**都不报**，功能静默失效
  （子组件拿到 `undefined`，值 fallthrough 成根元素属性）。派生之后，同一条漂移在
  `validate:types` 上**三处报错**（已做变异验证：改前 exit 0，改后 exit 2）。

### 测试

- ✅ 新增「**子组件 runtime props 键集 ≡ 装配器输出键集**」2 例 —— 这是
  「`defineProps<导入类型>()` 在 SFC 编译期解析失败会**静默**退化成无 runtime props」这条
  路径的**唯一**运行期判据（`vue-tsc` / lint / 守卫都不报）。用例已**证伪**
  （把 props 声明清空即精确变红）。
- ✅ `tests/use-table-sub-component-props.test.ts` 17 → **19 例**。

### 注意（踩坑记录）

- ⚠️ **派生类型不能用同态 `-?`**：`{ [K in keyof T]-?: T[K] }`（以及 `Required<T>`、
  `{ [K in keyof T as K]-?: ... }`）会把可选属性隐含的 `| undefined` **一并剥掉**，
  导致装配器合法传 `undefined` 的字段（如 `checkboxConfig`）编译不过。改用**别名约束**
  `{ [K in Keys]-?: ... }`（`type Keys = keyof T`）后 `undefined` 原样保留。依据见
  `table/types.ts` 的注释。
- ⚠️ `check-prop-drift` 守卫**覆盖不到**这两个兄弟子组件：它的目录遍历只取
  `<cat>/<name>/<name>.vue`，`table-header.vue` / `table-body.vue` 是 `table/` 下的兄弟文件，
  **从未进入扫描集合**（既非 parsed 也非 skipped）。搬迁**不改变**这一点（实测改前后均为
  `111 parsed / 2 skipped`）。属**独立遗留缺口**，本版未动。

### 验证

- `pnpm check`：`Found no warnings or lint errors in 544 files` + `All 1421 files are correctly
  formatted` + 15 项守卫全过。
- `validate:types` / `:demo` / `:docs` / `:exports`：4/4 exit 0。
- 回归子集 **90 文件 / 2256 例**；全量 **434 文件 / 8786 例**全绿。
- `vp pack --clean` exit 0；`validate:size` 通过（`find dist -type f | wc -l` = 报告数）。

## [0.4.5] - 2026-10-09

> 本轮主题：**修掉两条「声明了但不生效」的静默缺陷，并把 emits 声明纳入门禁**。
>
> 承接同日完成的 emits 全量审计（`docs/analysis/emits-audit-2026-10-09.md`，119 组件 / 536 条声明）。
> 三个发现，按「已存在的 bug → 整条门禁空转」递进：

> **追加（2026-10-10）**：以 vxe-table 4.22.3 为参照，对 `YdTable` 做了六轮能力补齐 ——
> 第 1 步纯算法（排序查表 / 筛选枚举收敛 / 选择行索引）、第 2 步 P0（ResizeObserver 修
> `visibleCount` / 虚拟滚动自动启用阈值 / `YdConfigProvider` 新增 `table` 域）、
> 第 3 步 P1（`filterMethod` / `sortConfig` / `selection.reserve`）、
> 第 4 步 P2（固定列宽度语义：`%` / `auto` 不再被当作同数字的 px；树形 `defaultExpandAll` 生效时机）、
> 第 5 步 P2+（日期筛选：字符串包含 → 区间 + 日期语义比较）、
> 第 6 步 P2+（树形受控展开 `expandRowKeys` / 树扁平转树 `transform` / 加载态 `loading` 插槽）。
> 研读报告与功能点对照表见 `docs/analysis/vxe-table-4.22.3-*.md`。

### 新增（YdTable · 声明式列 `<YdTableColumn>` · D10 · 2026-10-14）

> 对标 vxe-table 的 `<vxe-column>`：列声明从 `columns` 数组扩展到模板，多级表头、
> 自定义单元格原地写槽，不必再维护一份 JS 数组。全部结案后 vxe-table 对标矩阵
> **D 层清零**。

- **新组件 `YdTableColumn`**（`src/components/data-display/table/table-column.vue`）：
  挂载时经 `provide/inject` 把自己注册进表格，`YdTable` 合并 `props.columns` + 声明式列得到
  **唯一列源 `mergedColumns`**，下游列宽拖拽 / 列排序 / 列显隐 / 导出 / 自动列宽 / 单元格编辑
  / 具名插槽白名单全部改读它 —— 不是「两条腿各走一半」。
- **`mergedColumns` 无声明式列时返回 `props.columns` 原引用**（不复制数组），
  老用法的渲染路径零变化。
- **`#default` / `#header` / `#edit` 三个槽**分别映射到 `renderCell` / `renderHeader` /
  `renderEdit`（后两者为 `Column` 新增字段）。**槽优先于 prop**（与数组列
  「`renderCell > slots`」的优先级相反，特此写进文档）。
- **`Column.renderEdit` 仍需显式声明 `editable` + `editor`**：`table-body.vue` 只在编辑器
  分支取用 `renderEdit`，自定义编辑器要自己把值写回数据。
- 属性与 `Column` 同名字段一一对应；`key` 是 Vue 保留属性、组件上写不了，故用
  **`field` / `columnKey`**（同时给出时 `columnKey` 优先）。无 `field` 但有子列时自动生成
  `__yd_group_N` 分组键 —— `table-header.vue` 的分组表头用列 `key` 作 `:key`，
  两个空串键会撞车。
- **子列必须写在自己的 `#columns` 槽里**。表格的**默认插槽是单元格内容**、会被转发进每个
  单元格：把 `<YdTableColumn>` 写进去等于每个单元格挂载一个实例、各自重复注册 →
  `Maximum recursive updates exceeded`（**这不是使用习惯问题，是结构性约束**，
  已注入缺陷复现并写进文档告警）。
- 测试 `tests/table-column-declarative.test.ts`（**19 例**）：声明式列渲染 / 文档序 /
  `field`≡`columnKey` / 追加在数组列后 / 宽度贯通 / `key==="columns"` 不被当单元格内容 /
  三个槽 / 槽优先于 prop / 仅 prop 的 `renderCell` / 内联 `formatter` 不卡死 /
  嵌套两行表头 / 两个匿名分组列键唯一 / `v-if` 增删 / 响应式 `title`/`width` /
  排序打通 / 独立挂载与缺 `field` 的 DEV 告警。

  **两条递归地雷（均已证伪）**：

  1. `renderCell` / `renderHeader` / `renderEdit` 存的是**读 props 的稳定包装闭包**，
     不是内联箭头 prop 本身 —— 父组件每次渲染都是新函数引用，`watchEffect` 触发
     `touch()` → 重渲染 → 新引用，无限循环。换成裸 prop 引用 → 挂载即卡死。
  2. `touch()` 由**签名指纹**把关（标量/对象/数组 prop 的 `JSON.stringify` + 透传函数 prop 的
     `Function.prototype.toString()`），签名没变不通知表格。去掉守卫 →
     「内联 `formatter`（每次渲染新引用）不卡死表格」一例挂住。

  **其余证伪**：`mergedColumns` 忽略声明式列 → **16/17 红**；`forwardedColumnSlots` 的
  `names.delete("columns")` 移到填充循环之前 → 卡死（`key==="columns"` 用例）；
  `column.children` 不同步 → 2 红（两条嵌套用例）；去掉匿名分组键生成 → 2 红（同两条）。
  以上均已恢复。

### 修复 + 优化（`YdTable` 综合审计 B1~B3 结案 · 2026-10-14）

> 对约 14.2k 行的表格子系统做了一轮「安全 / 数据正确性 / 性能 / 抗性 / 语义一致性」综合审计
> （`docs/reviews/CODE_REVIEW_2026-10-14.md`），按 P0→P1→P2 三批执行，共 **24 项**结案
> （P0×2、P1×9、P2×13，其中 1 项经校验判定与既有设计决策冲突、不实施）。
> 全部遵循「先写复现测试确认红 → 改码 → 转绿」，执行记录见
> `docs/reviews/TABLE_AUDIT_FIX_PLAN_2026-10-14.md`。

**P0（正确性，2 项）**

- `remoteTotal` 改为引用传递（`number` → `Ref<number>`）：旧签名在 setup 时把值冻结成快照，
  远程分页/筛选后总数永不更新 → 分页条与数据不一致。
- 非虚拟分支补齐展开行 `<tr>` 渲染，`YdTableBody` 显式转发 `#expand` / `#row-drag-handle`
  插槽：此前 `#expand` 内容被静默丢弃（声明了但不生效）。

**P1（安全与数据正确性，9 项）**

- **CSV 导出公式注入**：表头与数据格共用同一「中和 + 引号包裹」口径（`= + - @` 前缀中和）；
  三个导出入口的 `filename` 过 `sanitizeFilename`；`URL.revokeObjectURL` 延后一个宏任务
  （立即撤销会中止部分浏览器的下载）。
- **导入回调双发**：回调收敛到 `importFromString` 单一漏斗（props 渠道 / 组件事件渠道各一次）。
- **CSV 解析重写为字符级状态机**：引号内逗号/换行、`""` 转义、CRLF 归一、BOM 剥离、空行跳过；
  数字转换仅当 `String(Number(v)) === v` 才转（`"007"` 保持字符串，不丢前导零）。
- **校验错误键**改为「行稳定键 + NUL + 列键」：排序/筛选/翻页后错误不再错位高亮；
  `pattern` 先转文本再测（数字列此前形同虚设）。
- **分页边界**：新增 `effectivePageSize`（非有限/≤1 → 1）、`totalPages` 下限 1、
  切片夹到最后一页、非受控模式下页码越界自动回收。
- `safeRowHeight()`：`rowHeight` 为 0 / 非有限值时不再除零白屏。
- `isAllExpanded` 改集合判等，删除 `expandedCount` 死状态。
- `setSelection` / `setRadioValue` 补发事件（与 clear 对称）+ 幂等早退（防受控回写循环）。
- **a11y**：`aria-sort` 从排序按钮移到列头单元格（`role="columnheader"` 上才会被读屏识别），
  筛选按钮补 `aria-expanded`。

**P2（性能与抗性，13 项，12 项实施）**

- **spanMethod 覆盖判定 O(n²m) → 增量单遍 O(nm)**：按行预算 hidden 集合，800 行 `spanMethod`
  挂载 **~11.5s → 2.56s**；顺带修复 2×2 合并**斜对角格漏渲染**缺陷。
- **auto 列宽批量测量**：`naturalWidthOf` 从「每格 append + 量宽」改为「克隆体批量挂载 /
  统一量宽 / 统一移除」，N×M 次强制 reflow → 1 次。真机几何探针 **19/19** 通过
  （jsdom 无布局引擎，`getBoundingClientRect()` 恒 0，只能测接线与算术）。
- **虚拟横切改二分**（`upperBound` / `lowerBound`）替换线性扫描。
- **筛选缓存键结构化**（`JSON.stringify` 分型序列化）：消除不同筛选生成同一键的撞键静默旧数据。
- **列显隐 watch 按当前 `leafKeys` 重建**：剔除已删列的残留条目（`hiddenCount` 虚高、
  localStorage 无界膨胀）。
- **筛选徽标与页码**：`0` 是合法筛选值（旧口径 `!!value` 少算，而数据其实已被过滤）；
  `clearFilter` 在非远程模式下复位到第 1 页（与 apply/clearAll/reset 同口径）。
- **粘贴解析**：`split(/\r?\n/)` 吞掉 Windows TSV 的 `\r`；空行即停而非剔除
  （剔除会让后续数据整体上移到错误的行）。
- **合并跨度归一**（`merge-layout.ts`）：非正整数 → 1 + DEV 告警（`Infinity` 旧实现是死循环，
  `1e9` 是十亿次空转）；超过上限夹紧；展开总量设乘积天花板；重复锚点 / 重复列 key 告警。
- **触底判定并入 rAF**：与 `scrollTop` 同频，消除一帧内连发多个「加载更多」请求。
- **语义一致**：键盘列索引缓存改 key + length 双校验（调用方原地增删列时引用不变）；
  懒加载失败告警改实例级（模块级单例会烧掉其余实例的告警）；`afterEdit` 改为「保存即回调」
  （与「值真的变了才发 `edit` 事件」刻意区分）；固定 `cell-click → 收尾编辑 → edit-start`
  顺序并写成契约注释。

**测试**：新增 4 个测试文件 / **36 例**，既有 15 个测试文件追加 **49 条**用例
（含 3 条「把缺陷写成期望」的旧断言重写）。验证链：`pnpm check`（0 error / 0 warning +
15 项 guard）、5 项 `validate`（exports / types / types:demo / types:docs / size）全过、
**全量 433 文件 / 8765 用例全绿**。

### 修复（真机探针共享层 · 2026-10-13）

> 本轮不动 `src/`。上轮把审计脚本收敛到 `scripts/lib/cdp-browser.mjs` 时**漏改了
> 8 个脚本**，且共享层自身带回一个静默缺陷；另外撞上一个存量偶发的假红。

- **共享层里 `Cdp.on()` 少了一行** —— 抽模块时把 `if (!has) this.listeners.set(method, [])`
  里的 `set` 丢了：首次注册抛 `TypeError`，把 `if` 去掉就变成**静默 no-op**，
  监听永远不注册。派遣端 `for (const handler of listeners.get(method) ?? [])` 看着是通的，
  所以这条链「看起来接了、实际没接」—— 正是本仓反复踩的静默缺陷形态。
  已修回来，并补 `tests/scripts-lib-cdp-browser.test.ts`（19 例）。
- **8 个真机脚本迁到共享层**（5 个 `browser-verify-*` + `browser-verify.mjs` +
  2 个一次性探针）：删掉各自抄的启动逻辑，净减 **366 行**。原来 7 个脚本手写随机端口、
  1 个写死 `9411`；现在端口全部由 Edge 自选。迁移后**逐个真跑复验**：
  auto-width 19/19、row-height 25/25、table-fixed 13/13、tree-line 13/13、
  virtual-x 18/18、playground 7/7、两个探针全过。
- **证伪**（两臂都中，已恢复）：把 `on()` 换回带 bug 的版本 → 4 条注册派遣用例红；
  换成「每次注册都 `set([])` 重置数组」的变体 → 「多个 handler 按序收到」精确报红；
  把探针页的自证全局改名 → `assertGlobals` 报「疑似连到残留的 Edge 实例」。
- **顺带修掉场景 5 的存量假红**（先做基线对照：`ef72bf8` 连跑 3 轮红 2 轮，症状逐字相同
  ⇒ 存量抖动，非本轮回归）。根因两条叠加：① `recorder.start()` 不带 timeslice，
  录音期间**没有任何能证明「已有音频样本」的活信号**（`liveSeconds` 是 JS 定时器驱动的），
  而 headless 假设备下首帧样本到达时间随机；② 重试时点的是**禁用中的按钮** ——
  组件收尾期 `:disabled="disabled || isFinalizing"`，程序化 `.click()` 静默无效。
  修法：**判据一步没让**（仍要求产出 > 0 字节音频），只把「尝试」本身重试且窗口逐轮放宽
  （2s → 5s → 8s），并在每次点击前等按钮重新可用；第几次才录到样本会写进结果详情，
  抖动在输出里可见而非被吞掉。失败文案也修了 —— 原前缀硬编码「均产出 0 字节」，
  在「有音频但既无文本也没降级」这种形态下会与实读值自相矛盾。

**⚠️ 未解决（存量，需决策）**：本轮跑全量 `vp test` 发现 **15 文件 / 121 用例失败**，
排除本轮改动后数字完全一致 ⇒ 全部来自 `ef72bf8`（该提交新增 35 个测试文件但从未跑过全量）。
根因是**工具链级**的：`vi.mock` 对 `src/` 源码**静默失效**（mock 工厂从不执行，
对 node_modules 包正常）—— 已实证排除扩展名组合 / `vi.doMock` / 导入来源 / 最小配置 /
直跑 `vitest` / 三种 pool。`tests/chat-store.test.ts` 头注记录过它**曾是生效的**。
修它需要先定位是哪一侧回归（vitest 4.1.11 或 vite-plus 1.0.0-rc.1），
不宜靠重写 15 个文件的 mock 策略去掩盖。

> **订正（2026-10-13 晚，依赖升级时复核）**：该批失败**已不复现** —— 升级前重跑全量
> `vp test` 得 **427 文件 / 8618 用例全绿**，且 `tests/table-data-pipeline-hotpath.test.ts`
> （用 `vi.mock` 拦 `src/` 模块 + 计数断言 + 正对照）**通过** ⇒ 当时记的
> 「`vi.mock` 对 `src/` 静默失效」在本机**不可复现**，不应再当硬约束使用。
> 另：本次升级已把 `vitest` 与 vite-plus 内置的 `@vitest/*` 收敛到同一版本
> （见下节「适配」第 1 条），当年怀疑的「版本劈叉」成因已从结构上消除。

### 依赖与工具链升级（2026-10-13）

> 本轮主题：**把 vite-plus 及其周边依赖升到最新，并按 v4 → v5 的破坏性变更适配代码**。
> 全程遵守「先基线、再改动、后证伪」—— 升级前先跑一次全量测试留对照，改完逐项比对。

**版本变更**（`pnpm-workspace.yaml` 的 catalog + `package.json` 的 devDependencies）：

| 依赖                                                                                                          | 旧                               | 新                                                                                   | 备注                                                                                                  |
| ------------------------------------------------------------------------------------------------------------- | -------------------------------- | ------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------- |
| `vite-plus`                                                                                                   | `1.0.0-rc.1`                     | `1.1.0`                                                                              | 内置 vite 8.3.3 / rolldown 1.2.12 / tsdown 0.23.0                                                     |
| `vite`（→ `@voidzero-dev/vite-plus-core`）                                                                    | `1.0.0-rc.1`                     | `1.1.0`                                                                              | 必须与 `vite-plus` 同版                                                                               |
| `vitest` / `@vitest/coverage-v8`                                                                              | `4.1.11`                         | `5.0.3`                                                                              | **不能取 5.0.4**：vite-plus 1.1.0 按 `=5.0.3` 锁定，且 `@vitest/coverage-v8` 的 peer 是精确 `"5.0.3"` |
| oxlint / oxfmt / oxlint-tsgolint 的 win32 绑定                                                                | `1.83.0` / `0.68.0` / `7.0.2001` | `1.87.0` / `0.72.0` / `7.0.2003`                                                     | 必须等于 vite-plus 内置的那一档                                                                       |
| `@voidzero-dev/vite-plus-win32-x64-msvc`                                                                      | `0.3.3`                          | `1.1.0`                                                                              | 旧值是个错误残留（应随 `vite-plus` 走）                                                               |
| `unplugin-vue`                                                                                                | `7.2.0`                          | `8.0.0`                                                                              | 要求 `vite ^8.3.0`，与 vite-plus-core 1.1.0（vite 8.3.3）匹配                                         |
| `happy-dom`                                                                                                   | `20.14.5`                        | `21.0.1`                                                                             | 测试环境                                                                                              |
| `vitepress`                                                                                                   | `2.0.0-alpha.18`                 | `2.0.0-alpha.20`                                                                     | `postcssIsolateStyles` 仍在导出                                                                       |
| `vue-tsc`                                                                                                     | `3.3.11`                         | `3.3.13`                                                                             | 见「适配」第 4 条                                                                                     |
| `katex` / `marked` / `shiki` / `dompurify` / `vue-i18n` / `vue-router` / `@types/node` / `@vitejs/plugin-vue` | —                                | `0.19.0` / `18.1.1` / `4.5.0` / `3.4.17` / `11.4.14` / `5.4.0` / `26.6.5` / `6.0.10` |                                                                                                       |

**刻意不升**：`typescript` 锁 `^6.0.3`（6.x 最新即 6.0.3；7.x 是 Go 重写版，不在本轮范围）；
`mermaid` 是 peer 且锁 `^11.0.0`（12 会改默认布局引擎并抬高 Node 要求）。
pnpm 另按自身的 `minimumReleaseAge` 策略自动往 `minimumReleaseAgeExclude` 追加了
`dompurify@3.4.17` 与 `marked@18.1.1` 两条（新包尚未过发布冷却期）。

**适配**（`src/` 未改动）：

1. **消掉 vitest / vite-plus 的「版本劈叉」** —— 本次最有价值的一处结构修正。
   旧状态下 `overrides.vitest@*` 把 `vitest` 钉在 4.1.11，而 vite-plus 自带的
   `@vitest/mocker` / `@vitest/utils` / `@vitest/spy` 仍是 5.0.1 ⇒ 同一棵树里
   **runner 是 4.x、mock 实现是 5.x**。新状态下两者都是 5.0.3。
2. **`vitest` 不再是直接依赖** —— vite-plus 通过 `vite-plus/test*` 转出上游 vitest，
   node 模式无需单独安装。`tests/table-dead-events-emit.test.ts` 里唯一一处
   `import ... from "vitest"` 已改为 `vite-plus/test`（也符合 AGENTS.md 的既有约定）。
3. **`vite.config.ts` 曾补 Vitest v5 兼容项 `clearMocks: false`，翻覆验证后已移除** ——
   v5 起 `clearMocks` 默认为 `true`（每个用例前清空**所有** mock 的调用历史）。
   按官方清理判据翻覆实测（2026-10-13）：默认值下全量 **427 文件 / 8618 用例全绿**
   （含依赖计数断言的 `tests/table-data-pipeline-hotpath.test.ts`）⇒ 本库**并无**用例
   依赖 v4「计数在文件内累积」语义，兼容钉已删，行为回到上游默认。判据链接：
   https://viteplus.dev/guide/vitest-v5#remove-unneeded-compatibility-settings
4. **`apps/demo/src/App.vue` 一处内联箭头处理器改为具名函数** ——
   `@select="(item) => Notification.info(...)"` 在 `vue-tsc` 3.3.13 下报
   `TS2339: Property 'value' does not exist`。
   **① 先做基线对照**（`git worktree` + 旧 lockfile）：3.3.11 通过、3.3.13 报错
   ⇒ 确认由升级引入。**② 再用一次性探针钉死触发条件**（A 导入绑定 + 显式箭头 /
   B 导入绑定 + 非箭头 / C script 内普通对象 + 箭头 / D script 内 ref + 箭头 /
   E 箭头只调本地函数）：**只有 A 报错** ⇒ `@vue/language-core` 把 `setup-maybe-ref`
   的导入绑定一律按 ref 解包（生成 `.value`），而 `Notification` 是普通对象；
   运行时走 `_unref()`，代码本身是对的 —— 属该补丁版的**类型侧假阳性**。
   修法 = 把处理器挪进 script（与项目「模板里别写 TS 构造」同款处置），
   并在原地留注释阻止改回内联箭头。
5. **`oxfmt` 0.70 → 0.72 带来的存量格式变更**：6 个文件被判红（`CHANGELOG.md`、
   `docs/components/tree.md`、`docs/components/tree-select.md`、
   `docs/guide/design-tokens.md`、`src/components/data-display/flow-chart/README.md`、
   本轮新增的一次性探针）。逐一确认为**存量**（`git diff` 为空、`CR` 计数为 0）后
   按显式路径修，差异都是机械的（容器围栏 `:::` 不再缩进、续行缩进、超长联合类型换行）。

**验证**（升级后全部重跑）：

- `pnpm check` → 格式 1409 文件全绿 · lint **0 warning / 0 error**（542 文件 / 150 规则）·
  15 项 guard 全绿。
- `vp test` → **427 文件 / 8618 用例全绿**，与升级前基线**逐项一致**；耗时 1270s → 1128s。
- `vp pack --clean` → 81 文件（`find dist -type f` 计数与报告一致，无残留旧产物）。
- `validate:exports` / `validate:types` / `validate:types:demo` / `validate:types:docs` /
  `validate:size` 全绿（体积 3626.28 kB raw / 834.04 kB gz，在门禁阈值内）。

**环境备忘（非本次改动引起）**：`.bin/vp lint` 在 **Git Bash** 下报
`Failed to spawn tsgolint … os error 231（所有管道范例都在使用中）`；
**同一个二进制从 PowerShell / cmd 调用则正常**（type-aware 规则照跑，0/0）。
即该报错是 Git Bash 的进程派生问题，与配置和依赖无关 —— 遇到时改用 PowerShell 跑
`pnpm check`，或走 `npx --no-install vp lint`。

> 本轮仍不动 `src/`，只修**分析文档的引用**与**验证工具**。

- **实证：`docs/analysis/vxe-table-4.22.3-feature-matrix.md` 38 处 `` `file:L-L` `` 行号引用里，
  至少 5 处是凭印象写的假引用**（vxe `body.ts:313-328` —— vxe 里查无 pre-empty 符号，
  该处实为单元格高度计算；vxe `table.ts:4421` 实为行分组展开事件，`gt` 的真实用法在
  `4216/4233`；vxe `table.ts:2040-2139` 实为 `calcCellHeight`，列宽 auto 的真实位置是
  `computeAutoWidthColumnList`/`calcCellWidth`；`table.ts:505-523` 实为 `423`；
  `table.ts:1516` 实为 `1392`），另有十余处被后续改动顶歪。
  引用错了比没有引用更糟 —— 它会被当成「已实证的结论」传递下去。
- **修法 = 行号引用 → 符号引用**（38 处全改）。行号天生会随每次改动漂移，符号不会。
  顺带订正两条**判定**：**B5 单元格 pre-empty 本仓其实已实现**（`isCellHidden` /
  `buildMergedCovered`，含 2×2 合并的斜对角；语义与 vxe 不同 —— vxe 支持
  `rowspan/colspan = 0` 显式置空，本仓用覆盖集），B5 由「待办」改判 ✅；
  **B8 确为真待办**（vxe 有 `computeIsBodyRenderOptimize`，本仓无）。
- **新增第 15 项守卫 `scripts/check-matrix-citations.js`**（已挂进 `pnpm guard`）：
  ① 分析文档**不得再写行号引用**；② 每个符号引用必须在该文件里真实存在
  （按 basename 或相对路径解析；`symbol()` 的调用括号、测试标题、标注「已删除」的
  历史引用都有专门处理）。当前 **26 处本仓符号引用全部解析**。
- **vxe 侧引用另由一次性探针 `scripts/_probe-matrix-citations.mjs` 核验**（需联网取
  vxe 4.22.3 源码，故不进 guard）：用「双边存在性」判据 —— token 必须在 vxe 源或本仓源里出现。
  它当场抓出一处**我自己新写的错引**（`filterOpts.filterMethod` —— vxe 里是解构
  `filterMethod: allFilterMethod`，字面点号不存在），已改为 `allFilterMethod`。
  最终 **21 个 token 确认存在于 vxe 源**，其余为本仓符号。
- **证伪**（两臂都中）：注入一个行号引用 → 守卫报「行号引用禁止」；把
  `customSortMethods` 改成 `customSortMethodsTypo` → 守卫报「符号在文件里查不到」；
  两者恢复后均回绿。

**附带实证收获**：从 vxe 4.22.3 源码确认 `sortOpts` 的解构里**确有 `chronological`**
（`table.js:2255`），佐证 A4 的语义对齐方向；`sortMethod` 同为 `allSortMethod`。

### 文档订正（验证链 / 覆盖率阈值 / 目录形态 · 2026-10-13）

> 随 v0.4.5-dev.3 之后的审计：逐条比对 `AGENTS.md` / `CODING_STANDARDS.md` 与仓库现状，共 6 处漂移。**无行为变更。**

- `AGENTS.md`：验证链不再声称「mirrors CI」—— 真实 CI（`.github/workflows/ci.yml`）跑 `pnpm check` → `pnpm test` → `pnpm build` → `pnpm validate:exports` → `pnpm validate:types` → `ls dist/*.d.ts`；`validate:types:demo` / `validate:types:docs` / `validate:size` 是**本地补强，CI 不覆盖**（原文档把前三者列入「CI 顺序」却漏了 size）。
- `AGENTS.md` / `CODING_STANDARDS.md`：覆盖率阈值订正为行/函数/语句 80、**分支 79**，且**仅 `--coverage` 时生效**（默认不采集；CI 的 `pnpm test` 不触发覆盖率门禁）。
- `AGENTS.md`：`tests/` 目录非扁平——已有 `base/`、`composables/`、`data-display/`、`helpers/` 四个子目录。
- `AGENTS.md`：根级散落脚本清单（`_test.mjs` / `check-page*.mjs` / `debug-cdp.mjs` / `test-alignment.mjs`）**均已不存在**，全部收敛到 `scripts/`（19 个 `.mjs`）。
- `scripts/size-report.js`：头注 `--save` 写入路径 `snapshots/` → 实际 `scripts/size-baseline.json`。
- **实测闭环**：`maxWorkers` 3→4 翻覆无收益（4 worker 全量 427 文件 / 8618 全绿，但 1055.10s vs 基线 1018s / 1085s 噪声带内；每 worker 启动 3.95s → 5.16s，并行增益被启动争用抵消），维持 3，配置注释中的「待重新实测」TODO 关闭。

### 工程决策（覆盖率门禁定案：降级为本地工具 · 2026-10-13）

> 承接同日「文档订正」中记的「覆盖率仅 `--coverage` 时生效」。本轮把它从**悬置状态**收口为**明确决策**：不设 CI 门禁，降级为本地按需工具。**`src/` 零改动。**

- **前置障碍已消除**：`vp test --coverage` 自 2026-09-20 起一直跑不动，成因是 vitest / vite-plus 版本劈叉（`assertCoverageProviderVersionMatch` 用 vite-plus 内置常量断言），该劈叉已在同日 vite-plus 1.1.0 / vitest 5.0.3 升级中消除 ⇒ **覆盖率首次可测**。
- **首次实测**（全量 427 文件 / 8618 用例全绿，18m37s）：statements **87.84%**（23167/26374）· branches **80.76%**（15355/19012）· functions **85.67%**（5570/6501）· lines **89.40%**（20683/23135）。四项均高于阈值（80 / 79 / 80 / 80），**但 branches 余量仅 +1.76pp**。数字已用 `coverage-final.json` 独立重算，与 vitest 文本报告逐项一致。
- **决策依据**：`.github/workflows/ci.yml` **从未运行过** —— 唯一远端是 Gitee（`gitee.com/yuandingjyd/yd-admin`），仓库没有 Gitee Go 流水线（`.workflow/`）。把 `--coverage` 加进该文件的实际执法力为零，只会再造一个「看起来有门禁、实际空转」；经确认**不做 CI**，故明确降级为本地工具并写进文档。
- **顺带查实（未改，属遗留）**：该 CI 文件自身也是坏的 —— 矩阵 `node-version: [18, 20, 22]`，而 `vite-plus@1.1.0` 的 engines 是 `^22.18.0 || ^24.11.0 || >=26.0.0`（`vite` 同族），18 / 20 必挂；`package.json` 的 `engines.node: ">=18.0.0"` 同样与实情不符。修不修由后续决定。
- **CI 决策入规范**：`CODING_STANDARDS.md` 新增 **§6.3「持续集成（CI）：暂不接入」** —— 写明「**不要假设 CI 会拦住**」、门禁一律以本地链为准、以及将来若要接入**必须先修**的配置（矩阵 node 版本与 `vite-plus@1.1.0` engines 不符、`package.json` 的 `engines.node` 不符）。
- **改动**：`package.json` 新增 `test:coverage` 脚本；`vite.config.ts` 覆盖率块补决策与基线注释（含沙箱绕法）；`agents.md` 验证链段落改为「CI 不运行 + 本地链才是有效门禁」、Commands 增 `pnpm test:coverage` 条目；`CODING_STANDARDS.md` 去掉「覆盖率门禁不通过」的误导表述并新增 §6.3。**版本号不动**（工具 + 文档，沿用 `v0.4.5-dev.3`）。

### 工程决策（删除失效 CI 流水线 · 2026-10-13）

> 承接同日覆盖率决策里的查实：那份流水线**从未触发过**、且自身是坏的。留着只会让人以为
> 「有 CI 会拦住」。**`src/` 零改动。**

- **删除 `.github/workflows/ci.yml`**（70 行 / 2 个 job：`lint-and-test` + `build`）与随之变空的
  `.github/workflows/` 目录；`.github/ISSUE_TEMPLATE/`（3 个模板）**保留**。
- **理由**：远端只有 Gitee，该 GitHub Actions 文件永不触发 ⇒ 门禁执法力为零；且其
  `node-version: [18, 20, 22]` 矩阵与 `vite-plus@1.1.0` 的 engines
  （`^22.18.0 || ^24.11.0 || >=26.0.0`）不符，18 / 20 本就跑不起来。
- **同步订正 3 处引用**（删文件后不留悬空描述）：`CODING_STANDARDS.md` §6.3 改为「仓库没有任何
  CI 流水线」（标题去掉「暂」）、`agents.md` 验证链告警段、`vite.config.ts` 覆盖率块注释。
- **仍属遗留**：`package.json` 的 `engines.node: ">=18.0.0"` 与实情不符，**本轮未动** ——
  已列入 §6.3 的「将来接入 CI 前必须先修」清单。

### 新增（宿主 i18n 复用 —— `YdAdminPluginOptions.i18n` 真正生效 · 2026-10-13）

> 修掉一条典型的「声明了但零读取点」缺陷：`YdAdminPluginOptions.i18n` 早在类型上公开，
> 但 `setupI18n()` 从来没看过它 —— 调用方按文档传了宿主实例，组件库**照样自己 `createI18n`**，
> 于是宿主切换语言时库内文案不跟随，而配置项看起来「已经传了」。

- **`setupI18n` 新增宿主分支**：传入 `host` 时**不 `app.use`、不接管缺失 key 告警**，
  只把库内语言包**合并**进宿主实例（`mergeLocaleMessage`，**不是** `setLocaleMessage` ——
  后者会把宿主自己的文案整块替换掉）。
- **`locale` 的语义随之分层**：走宿主分支时**只有显式传 `locale` 才覆盖宿主语言**；
  不传则跟随宿主。`plugin.ts` 里 `locale` 的默认值从 `"zh-CN"` 改为 `undefined`
  （否则「没传」会被静默当成「要求切到中文」，把宿主的语言选择覆盖掉）。
- **`YdAdminPluginOptions.i18n` 收窄为 `HostI18n`**（只暴露 `global.locale` / `global.t` /
  `global.mergeLocaleMessage`）：**刻意不暴露 `setLocaleMessage`** —— 传进来的宿主实例不该
  被用来「整块替换文案」，API 面不提供就不会有人踩。
- **`provide` 的 `locale` 改为 computed**：`locale: computed(() => locale ?? getCurrentLocale())`。
  硬编码回落 `"zh-CN"` 会让 `dt` / `nf` 的格式化语言与 i18n 状态**分叉**（复用宿主实例时尤其明显）。
- 改动：`src/locales/index.ts`（`HostI18n` / `I18nLike` / `adaptHost` / `mergePacksFor` /
  `ensureI18nInstance`）、`src/plugin.ts`、`tests/locales-index.test.ts`（新增 6 例宿主分支，
  含「不覆盖宿主语言」「合并而非替换」「`setLocaleMessage` 是诱饵函数、不得被调用」）、
  `docs/guide/getting-started.md`（新增「插件选项」表 + 「国际化」小节与复用配方）。
- **证伪**：把宿主分支条件改成 `if (false && host)` → **5 条用例红**（宿主 `t` 未被使用 /
  语言包未合并 / 显式 `locale` 未覆盖 / 缺失 key 告警被误接管 / 实例非宿主），对照组全绿；已恢复。

### 新增（YdTable · 表尾合并 `mergeFooterItems` · A30 · 2026-10-13）

> 补齐 vxe `mergeFooterItems`（矩阵 A30）。**只做横向跨列**，纵向跨行**不提供字段** ——
> 见下「为什么没有 `rowspan`」。

- **新增 `MergeFooterItem[]` 与 `mergeFooterItems` prop**：每条给出 `footerData` 里一个合并区的
  锚点（`row` 表尾行下标 + `col` 列 key）与 `colspan`，组件自动隐藏被覆盖的表尾格。
- **与表体 `mergeCells` 同一实现**：新增 `merge-layout.ts`（`buildMergeSpanMap` /
  `buildMergedCovered` / `NO_MERGE`），`table-body.vue` 的**内联实现改为调用它**。
  抽这一层不是为了好看 —— 「斜对角被覆盖格」（2×2 合并里既不在锚点行、也不在锚点列的那一格）
  必须**一次性展开成显式集合**，两份实现里迟早有一份漏掉它。
- **虚拟滚动模式同样支持**：虚拟模式表尾是 `display: flex` 的 `div` 行、**没有 `colspan` 可用**，
  锚点格宽度改为**各跨列宽度求和**（`parseColumnWidthToPx(getColumnWidth(col))`）——
  与固定列偏移、横向切片**同一像素解析**，因此 `%` / `rem` / `auto` 的近似口径完全一致，
  不会比既有行为更差。
- **⚠️ 为什么没有 `rowspan`**：虚拟模式下的跨行单元格**结构上无法表达**。若提供该字段，
  它会在普通模式生效、虚拟模式静默失效 —— 正是本仓最忌讳的缺陷形态。
  故 `MergeFooterItem` 不含该字段（写上去被 TS 拦下，不是静默 no-op）；
  需要跨行表尾请用 `#footer` 插槽自行渲染。已列入矩阵「明确不采纳」表并附理由。
- **B8 渲染优化同步降级**：`renderOptimizeBlockedBy` 新增 `mergeFooterItems` 判据
  （表尾合并格按「跨列宽度之和」定宽，折叠掉跨列中任一列都会让这个和不成立），
  复用既有 `merged-cells` 原因，未新增联合类型成员。
- 改动：`merge-layout.ts`（新）、`table/types.ts`（`MergeFooterItem`）、`table.vue`（prop /
  两个渲染分支 / `renderOptimizeBlockedBy`）、`table-body.vue`（改用共享算法）、
  `docs/components/table.md`（「表尾合并」小节 + 属性表 + 条件降级表）、
  `src/components/data-display/table/README.md`、矩阵 A30 行与路线图。
- **测试**：`tests/table-merge-footer.test.ts`（12 例：普通模式 9 + 虚拟模式 3），
  并在 `tests/table-virtual-x.test.ts` 补 2 例降级护栏（含 `renderOptimize: true` 强制折叠的对照）。
- **证伪（三轮，均已恢复）**：① 覆盖集传 `undefined` → **8 红**，剩下的 4 条全是「无合并」对照组
  （不传 prop / 跨度 1 / 锚点列不存在 / 虚拟模式对照）；② 宽度求和不生效 → **精确 1 红**
  （「锚点宽度 = 各跨列宽度之和」）；③ 降级判据去掉 `mergeFooterItems` → **精确 1 红**
  （新增的降级护栏）。
  ⚠️ 其中「普通模式与虚拟模式渲染格数一致」一例在证伪 ① 下**仍是绿的** —— 两条分支都渲染 3 格时
  「数量一致」恒成立，是一条永远绿的假测试；已补钉「确实发生了合并（3 列 → 2 格）」后它才转红。

### 新增（国际化 · 第三种语言包 `zh-Hant` + 语言包列表去硬编码 · D8 · 2026-10-13）

> 补齐矩阵 D8。重点不在「多一个语言」，而在**把两处写死的语言列表拆掉** ——
> 它们各自都能让「第三种语言」静默失效。

- **新增 `src/locales/langs/zh-Hant.json`**（870 key，与基准包 `zh-CN` **完全一致**）：
  由简体包经 OpenCC **`s2t` 字符级转换**生成，**不含地区特定用词**，故用**文字**子标签
  （`zh-Hant`）而不是地区子标签（`zh-TW` / `zh-HK`）—— 文字标签才是对内容的准确描述；
  需要某地区用词请**另开地区包**，不要就地改它（它同时服务所有繁体使用者）。
  生成脚本**一次性使用、未入库**；产物已用「key 集合双向差集 + 占位符 `{label}` 原样保留」
  自证。
- **⚠️ `scripts/check-locales.js` 的语言包列表从写死改为发现**：此前硬编码
  `zh-CN` / `en-US` 两个文件 —— **新增第三种语言时守卫会自动漏掉它**（新包 key 少一半照样绿）。
  现改为 glob `src/locales/langs/*.json`，以 `zh-CN` 为基准做**双向**差集（缺 / 多都报），
  并逐语言打印 key 数；`zh-CN` 缺失时显式报错（它是基准）。
  反向检查（组件 `t("…")` 的 key 是否存在）同样改为「必须在**每一个**包里都存在」。
- **⚠️ `mergePacksFor` 不再只合并「当前语言 + 兜底语言」**：写死列表的代价是
  **宿主语言是第三种语言时那个包根本进不了宿主实例** —— 宿主切过去后文案全变 key 原文，
  而本库这边毫无信号。改为合并**全部**已加载的包（逐包写进各自的 locale store，幂等且互不覆盖）。
- `supportedLocales` 增 `{ label: "繁體中文", value: "zh-Hant" }`；
  `CODING_STANDARDS.md` §8.1 改为「**新增语言包 = 一个文件 + 一条登记**」并写明两处去硬编码的理由；
  `docs/guide/getting-started.md` 新增「内置语言包」表与 `changeLocale` 用法；矩阵 D8 行由 ⏸ 改 ✅。
- **测试**：`tests/locales-index.test.ts` 新增「D8 语言包」describe（5 例：语言包列表、
  **逐包** key 集合与基准一致、繁体验证 + 占位符保留、`changeLocale("zh-Hant")` 后真的解析出繁体
  并在 `finally` 里还原、宿主语言为 `zh-Hant` 时其包确实被合并）；
  `tests/branch-push-5.test.ts` 的 `supportedLocales` 断言由 2 改 3。
- **证伪（两轮，均已恢复）**：① `mergePacksFor` 换回写死的两语言列表 → **精确 1 红**
  （新增的「宿主语言是 zh-Hant」用例）；② 从 `zh-Hant.json` 删掉 `common.delete` →
  守卫报「key 仅存在于 zh-CN（zh-Hant 缺）: common.delete」并 **exit 1**，同时 **4 条用例红**。

### 变更（Node 版本声明对齐工具链 · 2026-10-13）

- `package.json` 的 `engines.node` 由 `">=18.0.0"` 改为 **`"^22.18.0 || ^24.11.0 || >=26.0.0"`**，
  与 `vite-plus@1.1.0` 自己的 `engines` **逐字一致**（照抄而非另写，防止再次漂移）；
  `.nvmrc` `18` → `22`；`README.md` 与 `docs/guide/getting-started.md` 的环境要求同步；
  `CODING_STANDARDS.md` §6.3 与 `agents.md` 的 CI 段落相应更新（原「将来接入 CI 前必须先修」的
  遗留项据此结案）。

### 文档（优化清单结案 · CSS 死代码扫描可行性实测 · 2026-10-13）

- `docs/optimization-plan.md` 的「第三轮（未来优化方向）」6 项**逐项结案**：路由死类型（第七轮 R7a）、
  `beforeLeave`（R7b）、`filterMenuItems`（R7c 保留）、`dompurify`（R7d 保留）、
  `tabs.vue !important`（第二轮 R6b 已清零，实测 `!important` 计数 = 0）。
- **PurgeCSS 式「全局 CSS 死代码扫描」→ 实测后判为「不采纳」**：`src/` 下 162 个 `.css` /
  23,419 行；BEM class 名由 `useNamespace` 在**运行时**拼装（`ns.e("th")` → `yd-table__th`，
  该字面量在源码中从不出现），按字面量扫描的误报率约 83%（1839/2219）；
  改成**命名空间感知**后仍有 1998 个「查无引用」—— 因为仓库刻意保留了面向使用者的公开工具类
  （`yd-button` / `yd-icon` / `yd-input--mini` / `yd-calendar` …），基于**名字**的扫描
  结构性地无法区分「真死代码」与「对外承诺的公开类」。要真做只能走渲染期覆盖（成本远高于收益）。
  一次性探针用完即删（**未提交**）。
- `docs/reviews/OPTIMIZATION_PLAN.md` 订正 4 条明细：P3-1 / P3-2 / P3-6 / P3-7 原先仍标 🟢 待办
  且引用**已迁移的旧路径** `src/components/table.vue`，与文末汇总表「✅ 已完成」自相矛盾。
  按实测逐条改为已完成并订正路径（P3-1 的实现其实**存在**且已做「按依赖字段增量重算」，
  并非文末所写的「文件不存在」）。

### 新增（YdTable · vxe-table 对标 · 渲染优化开关 B8 · 2026-10-13）

> vxe 的 `computeIsBodyRenderOptimize` 思路是**条件降级**：先判定「当前场景能不能安全优化」，
> 不能就退回完整渲染。本仓把它落到**横向虚拟滚动的折叠**上（`virtualXConfig.renderOptimize`）。

- **新增 `VirtualXConfig.renderOptimize`**（三态）：`undefined`（默认）= 自动判定；
  `true` = 跳过判定强制折叠；`false` = 永不折叠。
- **自动判定的两个「不可安全折叠」场景**（各自对应一条实测到的错误布局）：
  ① **单元格合并**（`spanMethod` / `mergeCells`）—— 合并格可能跨越被折叠的列，渲染出的
  `colspan` 会大于实际渲染的列数；② **非像素列宽**（`%` / `rem` / `calc()`）—— 占位列宽度
  只能按默认列宽回落，「占位列 + 渲染列」的总宽与实际不符 → 滚动条长度随滚动位置漂移。
  不安全时**自动降级为全量渲染**（只损失性能、不损失正确性），并经 `renderOptimizeBlockedBy`
  上报原因（硬开时也上报，便于诊断）。
- **⚠️ 顺带修掉一条既有缺陷（虚拟模式表头拿错列）**：`table-header.vue` 的虚拟模式分支是
  **单层**表头（按 `columns` 逐个出 `th`、只认叶子列），但接线传的是**列树** —— 于是
  「分组表头 + 虚拟滚动」渲染成 3 个组头 vs 15 个表体格，**整表错位**（实测 `expected 3 to be 15`）。
  已按**渲染路径**分流：虚拟模式 → 叶子列；普通 `<table>` 模式 → 列树（`buildHeaderRows`
  靠 `children` 生成多级表头）。⇒ 因此**分组表头不构成降级理由**（照搬 vxe 的「无分组表头」
  条件反而会制造错位），该条件已在实现中剔除并写明原因。
- **`enabled` 与「本次是否折叠」解耦**：子组件拿列的判据从 `getVirtualXEnabled` 改为
  `getVirtualXActive`（= `enabled && renderOptimize && 容器宽已知`）—— 否则「场景不安全而降级」
  会被下游误读成「用户没开虚拟滚动」，排查时去翻用户的配置而真因被藏起来。
- 改动：`use-table-virtual-x.ts`（新增 `RenderOptimizeBlockReason` / `renderOptimize` /
  `renderOptimizeBlockedBy` / `active`）、`table-column-width.ts`（新增 `isNonPixelColumnWidth`）、
  `use-table-sub-component-props.ts`（表头列来源分流 + 判据更名）、`table.vue`（安全判定装配）、
  `table/types.ts`（`renderOptimize`）、`docs/components/table.md`（新增「条件降级」小节）。
- **`auto` 列宽显式豁免**（`isNonPixelColumnWidth` 里的一条 `return false`，附理由）：
  `auto` 由实测回填像素值，且实测在 `onMounted` 里**同步**跑、容器尺寸要等 `ResizeObserver`
  异步回调 ⇒ 正常路径下实测先于切片完成。唯一例外是**数据晚于容器尺寸到位**（首帧无行可测
  → 该次测量被跳过），只有**一帧**占位列宽偏差、`onUpdated` 补测后自愈。
  **不把「auto 尚未实测」列为降级条件** —— 因为无法区分「还没测」与「测不出来」
  （容器零尺寸 / 隐藏标签页 / 无布局引擎的 jsdom），据此降级会让后一种情形**永久**关掉
  横向虚拟滚动，损失大于收益。该取舍已由护栏用例钉住（见下）。
- **测试**：`tests/table-virtual-x.test.ts` 31 → **47 例**（新增 16）。先写测试确认 **11 红**
  （5 条新 API 未定义 / 1 条判定缺失 / 5 条该降级却折叠），实现后全绿；每组场景均配
  **正对照**（`renderOptimize: true` 强制折叠），并以两条护栏防止一刀切关掉虚拟滚动：
  「普通宽表仍折叠」+「`auto` 列宽仍折叠」。
- **补共享层契约测试**：`isNonPixelColumnWidth` 是新的导出判据，其 JSDoc 声明的
  「三类豁免」（`undefined` / `auto` / 数字与 px）此前无任何测试覆盖 —— 而该判据判错的
  方向性后果不对称（误判成不安全 ⇒ 虚拟滚动被静默关掉；误判成安全 ⇒ 布局错误）。
  `tests/table-column-width-consistency.test.ts` 17 → **20 例**：豁免三类逐类单列、
  不安全取值成组断言（含 `true` 侧，否则 `() => false` 实现也能全绿），
  外加一条「`auto` 判据与 `table-column-auto-width.ts` **同源**」的不变式。

### 修复（mermaid 消毒真机审计链 · 2026-10-13）

> 本轮不动 `src/`，只修**验证工具自身**。三条缺陷同源：**验证工具抄了一份被测配置 /
> 抄了一份启动逻辑，抄的那份与实现漂移后，工具开始测空气。**

- **`scripts/audit-sanitize-allowlist.mjs` 永久报红（失效的审计）**：脚本在页内硬编码了
  `USE_PROFILES: { html: true, svg: true, svgFilters: true }`，而 `sanitizeMermaidSvg`
  早在审计 #8 时就已收紧为 `svg` 档 + `ADD_ATTR: ["role"]`；更糟的是 4 条 `foreignObject`
  案例的期望写着「应保留」—— 按收紧后的正确行为它们**必须被剥除**，于是这 4 条
  **永远报 ❌**。永久红的审计 = 报警疲劳，真回归会被淹没。
- **`scripts/audit-profile-tightening.mjs` 结论行与现状矛盾**：仍写「⚠️ 8 类图有差异 →
  需保留 html 档」。实测那 8 处差异**全部只是根 `<svg>` 上的 `role` 属性**
  （`lostTags` 全空、原始产物 HTML 标签数全 0）—— 按这个结论会为了一个属性
  保留整档 HTML 攻击面。正解（`svg` 档 + `ADD_ATTR: role`）其实早已落地。
  现在判据改成「**生产配置产物 === 宽档产物**（逐字节）」+「原始产物 0 个 HTML 标签」，
  两者都满足才判「收窄零代价」。
- **探针注入的是字符串，不是配置对象**（上一项的根因之一）：`JSON.stringify(objText)`
  把**源码文本**塞进了 `sanitize(svg, <string>)`，DOMPurify 收到字符串配置会**静默回落默认档**，
  而默认档恰好 ≈ 宽档 → 探针显示「生产档 == 宽档」全绿，实际测的是默认档。
  由 `sortConfig` 那句证伪抓到（注入 `FORBID_TAGS` 后探针仍绿）。
- **固定调试端口 → 偶连残留实例的旧页面**：`--remote-debugging-port=9223/9224/9225/9226`
  在上次异常退出后会连到**没有执行过 setup 的旧页面**，表现为莫名的
  `window.__xxx is not a function`。实测踩到过两次（其中一次被误判为「重构把脚本改坏了」）。

**结构性修复（共享实现，杜绝再抄一份）**：

- 新增 `scripts/lib/mermaid-sanitize-config.mjs` —— 从 `src/utils/mermaid-render.ts`
  **提取**真实消毒配置（花括号配对取具名函数体；剥注释器与「像一份真配置」两道自证；
  提取不出来一律 throw，宁可红不可测空气），并生成页内消毒函数源码
  （⚠️ 必须注入 `JSON.stringify(config)` 对象，理由见上）。
- 新增 `scripts/lib/cdp-browser.mjs` —— Edge headless + CDP 启动共享层：
  `--remote-debugging-port=0` 自选端口、从 `DevToolsActivePort` 读回、
  连上后由 `assertGlobals` 断言 setup 真的落地（连到旧页面时报人话）。
- 四个 `scripts/audit-*.mjs` 全部切到上述共享模块，删掉各自的 CDP 类与硬编码配置
  （合计净减约 500 行重复实现）。

**验证**：四个审计脚本全部复跑通过（结论见各自输出）；两次证伪记录在案 ——
摘掉 `ADD_ATTR` → 提取器自证抛错（退出码 2）；注入 `FORBID_TAGS: ["style"]` →
8/8 变红、退出码 1（修好注入前的同一个注入**不会**红，正是它暴露了「注入字符串」这个根因）；
停用 setup → 断言以可读报错拦下。另新增一次性探针
`scripts/_probe-dompurify-style.mjs`（真机确认 `<style>` 在各档下的去留与
`FORBID_TAGS` 是否被尊重；happy-dom 下 DOMPurify 直接返回空串，不可用）。

### 新增（YdTable · `sortConfig.chronological` 多列排序时序 · 2026-10-12）

- **`sortConfig.chronological`** —— 决定多列排序时**谁的优先级高**（即表头角标 `1` / `2`）。
  - `true`（**默认**）：按**点击先后** —— 先点的列先比（本仓历史行为，行为不变）；
  - `false`：按列在表格中的**左右顺序** —— 与点击先后无关。
  - ⚠️ 运行时切换会**立即重排**已有排序状态（排序顺序与角标同步更新），
    不是等下一次点击才生效。
  - 实现要点：点击先后单独存一份 `clickSeq`（`false` 会把数组排成列顺序，
    点击序就丢了 → 翻回 `true` 无法还原）；顺序与 `priority` 由 `applySortOrder` 统一落地，
    且**顺序与名次都没变时返回同一引用** —— `sortedData` 的 fast-path 靠引用相等短路，
    每次返回新数组会让它恒失效。
  - 无列信息（未传 `columns`）时 `false` 退回原顺序，不抛错、不丢列。
  - 文档：`docs/components/table.md` 的「排序配置（`sortConfig`）」节新增字段行 + 用法示例。
  - 测试：`tests/use-table-sort.test.ts`（10 条）+ `tests/table-sort-chronological.test.ts`
    （端到端 2 条，挂真实 `YdTable` 点表头后断言渲染行序）。两次证伪分别得 **5 红 / 2 红**，
    与预测逐条一致。

### 新增（YdTable · 表级 `sortMethod` · 2026-10-12）

- **表级 `sortMethod`** —— 列级 `Column.sortMethod` 的**兜底**，与表级 `filterMethod` 完全对称。
  解析顺序：**列级 `sortMethod` → 表级 `sortMethod` → 内置比较**（`localeCompare` + 数值感知）。
  - 语义：`sortMethod` 是**升序**比较器（返回负数 / `0` / 正数），降序由组件对结果取反 ——
    **不需要**在方法里判断方向。
  - ⚠️ 请传**稳定引用**（模块级常量）：函数身份参与「每个排序列只解析一次」的预解析，
    内联箭头函数会让预解析每次重建。
  - 性能约束不退化：比较器内**只查预解析出的 `Map`**（O1 的既有约定），
    故本项不引入 O(n·log n × 列数) 退化；实测「表级方法每个排序列只解析 1 次」。
  - 文档：`docs/components/table.md` 新增「自定义排序方法（`sortMethod`）」节 + 属性表行。

### 优化（YdTable · 删除三个从未生效的树形 prop + 补齐文档承诺的实例方法 · 2026-10-12）

- **删除 3 个「声明 → 传递 → 零读取」的死 prop**（`YdTableBody`）：
  `treeData` / `treeGetIndent` / `treeExpandedKeys`。
  它们一路从 `table.vue` → `useTableSubComponentProps` → `YdTableBody`，但**子组件从未读过**
  —— 典型 C 类静默缺陷（守卫 `config-consumers` 只抓「零读者」，抓不到「读到了但输入没有出口」）。
  最典型的是 `treeGetIndent`：看起来是「按层级算缩进」，实际模板把同样的算式**内联**了
  （`table-body.vue`：`row._treeLevel * (treeConfig.indent || 20)`）。
  同步删掉 `useTableSubComponentProps` 的对应选项与 `bodyProps` 字段、`table.vue` 的三个 getter，
  以及只被这条死链读过的 `useTableTree.getIndent`。
  **行为零变化**（这些 prop 从未生效），属 `0.x` 内的清理。
- **修复：文档承诺了却不存在的实例方法 `getTreeExpandedKeys()`**。
  `docs/components/table.md` 一直写「只想**读**当前展开集，用实例方法 `getTreeExpandedKeys()`」，
  但 `YdTable` 实例上从来没有它（第五类静默缺陷：文档承诺、类型里没有）。
  本轮补成真实 API：扁平方法 `getTreeExpandedKeys()` + 分组入口 `tree.getExpandedKeys`
  （**同一函数引用**），返回**副本**（非受控给内部展开集、受控给 `expandRowKeys` 快照，
  非树形表格返回 `[]`）。`TableInstance` 与 `defineExpose` 双向对齐，编译期契约零漂移。

### 新增（YdTable · vxe-table 对标 · 2026-10-10）

- **表级 `filterMethod` + 列级 `Column.filterMethod`** —— 业务自定义筛选匹配
  `(value, row) => boolean`。解析顺序：**列级 → 表级 → 内置匹配**。
  ⚠️ 某列一旦解析到 `filterMethod`，该列的**内置匹配（text/number/date/select）被整体短路**，
  包括 `filterType: 'select'` —— 此时不再按「选中值集合成员」判断，也不再走倒排索引快路径。
  ⚠️ 函数身份即缓存键：请传稳定引用，内联箭头函数会让筛选结果缓存反复失效。
- **表级 `sortConfig`**（`multiple` / `orders` / `remote`）—— 排序行为可配：
  免 Shift 多列排序、自定义点击循环顺序（`orders` 含 `null` 才循环到「取消排序」）、
  只派发事件不本地排序（`remote` 只影响排序，与表级 `remote` 的筛选/分页语义互不干扰）。
- **`Column.multipleSortable`** —— 点击本列时不清理其它列排序。
  ⚠️ 该字段此前只存在于 `docs/components/table.md` / `TableDemo.vue` / 组件 README，
  `Column` 类型里没有、也从未接线（「文档承诺了但功能不存在」），本次补全。
- **`CheckboxConfig.reserve`** —— 翻页 / 改每页条数时是否保留已选中行（默认 `false`）。
- **树形受控展开 `TreeConfig.expandRowKeys` + `tree-expand-change` 事件** ——
  传入 `expandRowKeys` 即进入**受控**模式：展开集只由该数组决定，组件不再自行修改内部状态，
  所有变更通过 `tree-expand-change` 上报，父组件回写该字段即可（`v-model` 风格的受控用法）。
  - **判据是「有没有传」而不是真值**：显式传 `[]` = 「受控且全部折叠」，与「不传」（非受控）是两种语义。
  - 受控模式下 `defaultExpandAll` **不生效**（避免「两个来源打架」），
    `expandAll()` / `collapseAll()` 也只派发事件、不改内部状态。
  - 事件载荷 `{ row, expanded, expandedKeys }`；`row` 为 `null` 表示「展开全部 / 折叠全部」，
    `expandedKeys` 是**完整**集合，可直接回写。
  - ⚠️ `initExpandState`（`defaultExpandAll` 落定）**不派发**该事件 —— 初始化不是用户操作。
  - ⚠️ 内部模块 `useTableTree` 的签名由 `(data, treeConfig)` 变为
    `(data, treeConfig, emit)`（emit 必填，与 `useTableExpand` 同范式）；该模块未从包根导出，
    对组件消费者无影响。
- **树形扁平数据 `TreeConfig.transform` + `TreeConfig.parentField`** —— `transform: true` 时
  `data` 是「每行带父 id」的**扁平**数组，组件先按 `rowField` + `parentField` 构建成树再渲染，
  **不修改用户数据**（内部浅拷贝构建）。默认 `false`（`childrenField` 嵌套结构，历史行为不变）。
  容错：父字段缺失 / 指向不存在的行 / 指向自身 → 归为根；父链成环 → 断开一条边
  （否则展开后 DFS 会死循环 = 页面假死）。与 `expandRowKeys` / `defaultExpandAll` 正交。
- **加载态自定义：`loading` 插槽** —— 加载遮罩内的内容可由插槽整体替换；不传时仍是
  `YdSpin` + `loadingText`（默认行为不变，状态优先级 `skeleton` > `loading` > `empty` > 数据行不变）。
  顺带补齐文档：`empty` 插槽**早已实现**却从未写进 `docs/components/table.md`
  （矩阵 B10 记的「仅 `emptyText`」不准确）→ 本轮新增「插槽」小节，把 `toolbar` / `empty` /
  `loading` / `footer` 与状态优先级一并写明（README 同步）。
- **树形懒加载 `TreeConfig.lazy` + `TreeConfig.loadMethod`** —— 树形最后一项高价值能力。
  `lazy: true` 时 `childrenField` 缺失的节点**不再被视为叶子**：展开它触发
  `loadMethod(row)`（返回 `TableRow[]` 或 `Promise<TableRow[]>`），把子节点写回该节点后子行自然出现，
  展开图标在请求期间显示 **loading 转圈**。
  - **开关两态的唯一差异**：`lazy: false`（默认）时 `childrenField` 缺失的节点按**叶子**处理
    （无展开图标 / 点击无效）；这是与历史行为完全一致的正对照。
  - `loadMethod` 返回非数组 / 抛错 → **只警告一次**、节点按「无子节点」处理、不阻塞展开，
    loading 自动清除、可再次点击重试（`warnedLoadFailed` 模块级去重，避免刷屏）。
  - **同一节点并发点击只发一次请求**（`loadingKeys` 去重）；已加载（`childrenField` 已是数组，含 `[]`）
    的节点再展开**不再**调用 `loadMethod`。
  - 写回路径与单元格编辑同源：嵌套树按 `rowField` 递归定位 + 不可变重建（`findTreePath` /
    `getAtPath` / `replaceAtPath`，已从 `use-table-cell-editing` 抽成 `table-tree-path` 复用）；
    `transform` 扁平树则把子行按 `parentField` 追加回数据。
  - 与受控展开正交：受控模式下 `toggleExpand` 仍只上报 `tree-expand-change`，但取数照常进行。
  - ⚠️ `useTableTree` 签名再扩一位：`(data, treeConfig, emit, onLoadChildren?)`，新增的
    `onLoadChildren` 是「取到子节点后写回」回调；该模块未从包根导出，对组件消费者无影响。
- **声明式单元格合并 `mergeCells`** —— `spanMethod` 的**数据版**：数组描述若干合并区，
  每条给出左上角锚点（`row` 行下标 + `col` 列 key）与跨度（`rowspan` / `colspan`，缺省 `1`）。
  组件自动隐藏被覆盖的单元格。
  - **与 `spanMethod` 二选一**：`spanMethod` 存在时优先，`mergeCells` 仅在未提供 `spanMethod` 时生效。
  - **修正既有 `isCellHidden` 的斜对角盲区**：原「同行回扫 colspan / 同列回扫 rowspan」的启发式
    抓不到 2×2 合并里**既不在锚点行、也不在锚点列**的那一格 → `mergeCells` 改为**一次性展开被覆盖集合**
    做 O(1) 判定（`spanMethod` 路径保持不变，既有合并语义与性能均未动）。
  - ⚠️ `row` 是**当前渲染数据**（排序 / 筛选 / 分页后）的行下标 —— 数据重排后同一份配置指向的行会变；
    动态数据请改用 `spanMethod`（可按 `rowKey` 计算）。`mergeCells` 与 `spanMethod` 均**支持运行期变更**
    （见下方「修复 · 子组件 props 运行期响应式」）。

### 新增（YdTable · 筛选重置 / 恢复 · 2026-10-11）

- **`Column.filterDefault` + `resetFilter` / `recoverFilter`** —— 对齐 vxe-table 4.22.3 的
  `filterResetMethod` / `filterRecoverMethod` 能力：把筛选**重置到声明的默认值**（而不是清空），
  并支持**撤销**上一次重置。
  - **`Column.filterDefault`**：该列「重置」的目标状态（`Partial<FilterState>`，不含 `key`；
    省略 `type` 时回落到列的 `filterType`）。声明后筛选面板底部出现「重置」按钮
    （i18n 新增 `table.filterReset`）；**未声明的列不显示该按钮** —— 此时「重置」与「清除」
    完全等价，摆两个只会误导。
  - **`tableRef.resetFilter(key?)`**：重置某列（省略 `key` 则所有列）到 `filterDefault`；
    该列无默认值时为清空 —— 即**默认行为与既有 `clearFilter` 完全一致**，属纯增量。
  - **`tableRef.recoverFilter(key?)`**：撤销上一次重置，回到重置前的状态。
    省略 `key` = 整体恢复且**消费**快照；带 `key` = 只恢复该列且**保留**快照（可逐列恢复）。
  - **深拷贝**：`filterDefault` 深拷贝进筛选状态（含 `dateRange` / `selectedValues`）——
    面板改动不会反向污染列声明，同一个默认值可反复重置。
  - **快照失效规则**：任何其它筛选变更（`applyFilter` / `clearFilter` / `clearAllFilters`）都会
    清空「重置前快照」，避免「恢复」把用户刚做的操作覆盖掉。
  - 两个方法同时进入扁平 expose（48 个）与 `filters` 分组（`reset` / `recover`），
    `TableInstance` 与编译期契约同步。
  - 新增 `tests/table-filter-reset.test.ts`（16 条：composable 语义 + 面板按钮 + 端到端）。
    证伪两轮：① `resetFilter` 空转 → **13 红 / 3 绿**（绿的是「无快照时空操作」与两条面板按钮
    用例，本就不依赖 `resetFilter`）；② 去掉嵌套深拷贝 → **5 红**（深拷贝用例 + 4 条被共享列声明
    污染的下游用例）。
  - ⚠️ 与 vxe 的实现路径不同：vxe 把两者做成**渲染器钩子**，绑定在其
    `filters: [{ label, value, checked, resetValue }]` 的「选项列表」模型上；本仓筛选模型是
    「每列一份 `FilterState`」，没有选项列表，故改为原生 API + 列级默认值。
- **顺带修正矩阵文档的两处陈旧行**：`A19`（树懒加载）实际已于 0.4.5 落地，但总表行仍写「无 / ➕」。

### 新增（YdTable · 树深度筛选 · 2026-10-11）

- **`TreeConfig.filterDeep`** —— 对齐 vxe-table 4.22.3 的 `filterConfig.isDeep`（`XEUtils.searchTree`）：
  树形模式下筛选**深入每一层**，而不是只筛根层级。默认 `false`（历史行为不变）。
  - **保留规则**：节点保留 ⟺ ① 自身命中 或 ② 有任一后代命中（作为通往命中项的路径保留）；
    自身命中的节点其**整棵子树**一并保留。语义取自 `searchTree` 的 `isEvery: false` +
    `original: true` 组合（读 `xe-utils@3.5.30/searchTree.js` 源码确认，非照搬文档）。
  - **两种数据形态各自实现**：嵌套（`childrenField`）用显式栈后序 DFS，扁平（`transform: true`）
    用 `parentField` 建索引后双向标记（自底向上标祖先 + 自顶向下标子树）；两者都不递归
    （树深由用户数据决定，递归会爆栈），扁平形态对父链成环 / 自引用按 key 去重天然免疫。
  - **不改动传入数据**：未命中但有后代命中的节点返回**浅拷贝**，自身命中的节点返回**原对象**
    —— 与 vxe 一致。
  - **筛选结果缓存键补上树配置判别段**（`deep:<off|nested|flat>:childrenField:rowField:parentField`）：
    运行期切换 `filterDeep` / `transform` / `childrenField` / `rowField` / `parentField` 会自动重算。
    ⚠️ 这一段是**语义必需**而非微优化：`filteredData` 的引用被 `watch(filteredData, …)` 的
    `initExpandState` 按 `Object.is` 比较，返回新引用会**重置树的展开状态**。
  - 实现落在 `use-table-data-pipeline.ts`，故 `total` / `totalPages` / `displayData` /
    树形扁平化 / 编辑写回**全部自动一致**，无需各消费点单独适配。
  - 新增 `tests/table-tree-filter-deep.test.ts`（22 条：嵌套 / 扁平两形态的保留规则、
    「自身命中保留整支」、不改动原数据 / 自身命中零拷贝、无命中为空、无筛选直通、
    父链成环与自引用不死循环、三条运行期缓存键切换、4 条端到端）。
    证伪三轮：① 关掉深度分支 → **9 红 / 11 绿**；② 从缓存键去掉树判别段 → **3 红**；
    ③ 去掉扁平形态的子树保留 → **2 红**。
    ⚠️ 第三轮**首测只红了 1 条**（假绿）：原用例用 `contains: "Alpha"`，子节点 `Alpha-1`/`Alpha-2`
    也被命中，于是「整支保留」在子树标记被删掉后依然成立 → 改用 `operator: "equals"` 的
    精确匹配重新构造，才稳定红 2 条。
  - ⚠️ vxe 的 `isDeep` 只对**虚拟树**（`treeConfig.transform: true`）有意义，`transform: false`
    时会告警 `reqSupportProp(['transform=false', 'filter-config.isDeep=false'])`；本仓两种形态都支持。

### 新增（YdTable · 树连接线 · 2026-10-11）

- **`TreeConfig.showLine`** —— 对齐 vxe-table 4.22.3 的 `tree-config.showLine`：为每个树节点
  渲染层级连接线（`├` / `└` / 竖线）。默认 `false`（历史行为不变）。
  - **槽位规则**：第 L 层节点有 L 个槽位（每个宽 `indent`）。末位槽位画 `├`（还有后续兄弟）
    或 `└`（最后一个）；更靠外的槽位在该层祖先还有后续兄弟时画**竖线**，否则**留空**。
    新增内部字段 `TreeNode._treeLineFlags`（**仅 `showLine` 时挂**）承载它：
    `_treeLineFlags[i]` = 「本行在第 `i+1` 层的祖先是否还有后续兄弟」，
    由 `useTableTree.flatData` 的 DFS 栈帧逐层追加（`父标记 ++ [自己是否还有后续兄弟]`）。
  - **几何完全不变**：缩进宽度仍为 `level × indent`、`_treeLevel` 不变、行高不变。
    连线是**绝对定位的覆盖层**（`.yd-table__tree-lines`），`.yd-table__tree-indent` 占位照旧存在。
  - **竖线纵向铺满整行**（`top: 0; bottom: 0`），相邻行的竖线首尾相接；接缝恰好是行分隔线，
    而两者用的是**同一个颜色令牌**（`--yd-color-border`），视觉上连续无断口。
  - **纯装饰**：`pointer-events: none` + `aria-hidden`，不挡单元格的点击 / 双击编辑 / 右键菜单。
  - 与 `transform` / `lazy` / `filterDeep` / 受控展开**正交**，可任意组合。
  - ⚠️ **不实现 vxe 的 `treeConfig.showRootLine`**（默认 `true`）—— 根节点无父可连，
    为其再画一条贯穿竖线只增加视觉噪声；本仓 `showLine: true` 的视觉等价于
    vxe 的 `showRootLine: false`。理由记入矩阵 A20 行与 `docs/components/table.md`。
  - 新增 `tests/table-tree-show-line.test.ts`（15 条：标记语义逐行核对、默认关闭正对照、
    两条独立闸门（槽位渲染 / 定位容器类）、扁平形态等价、运行期切换、槽位宽度与缩进几何、
    `aria-hidden` 与空元素、不改动用户数据）。
  - ⚠️⚠️ **本项的核心结论只能真机量**：新增 `scripts/browser-verify-tree-line.mjs`
    （`pnpm verify:browser:tree-line`），自带静态服务 + import map 直引 `dist`，
    同时挂 `showLine` 开 / 关两份表做对照，用 `getBoundingClientRect` /
    `getComputedStyle` 核验 13 项（行高不变、缩进不变、竖线铺满、接缝 = 行分隔线、
    `├/└` 横线在行中线、`└` 竖线只画上半段、槽位横向位置与宽度、`pointer-events: none`、
    关闭态零槽位……），并**先量两个「已知正确样本」自证测量链路**。
  - ⚠️⚠️ **真机当场推翻了一版实现**：最初用
    `.yd-table__tree-lines { display: inline-flex; height: 100%; padding-block: …; margin-block: -… }`
    想让竖线铺满行高 —— **真机量出来高度是 0**（td 的高度由表格布局决定，百分比高度不解析），
    竖线整条不显示，而 jsdom 没有布局引擎、单测全绿。改为 `position: absolute; top: 0; bottom: 0`
    后 13/13 通过。**这是「几何结论读 CSS 文本 / 靠单测一律不可信」的又一实例。**
  - 证伪三轮：① `_treeLineFlags` 末位恒为 `true`（永远「还有后续兄弟」）→ **3 红 / 11 绿**；
    ② 去掉槽位渲染的 `showLine` 闸门 → **1 红 / 14 绿**；③ 去掉定位容器类的 `showLine` 闸门
    → **1 红 / 14 绿**（②③ 落在**不同**用例上，证明两个闸门各自承重）。

### 新增（YdTable · 横向虚拟滚动 `virtualXConfig` · 2026-10-12）

- **`virtualXConfig`（横向虚拟滚动 / 列虚拟化）** —— 对齐 vxe-table 4.22.3 的 `virtualXConfig`：
  宽表横向滚动时**只渲染视口内的列**，视口左右两侧被折叠的列由**占位列**补足宽度。
  默认 `undefined`（自动：虚拟滚动已开 且 列数 > `threshold`）。
  - **`enabled` 是三态**：`true` 强制开 / `false` 强制关 / `undefined` 自动（`threshold` 默认 `20`）。
  - **宽度守恒是核心不变式**：占位列的宽度 = 被折叠列的宽度之和，因此
    **列位置、表头/表体对齐、`scrollWidth`（滚动条长度）与全量渲染逐像素一致**。
  - ⚠️⚠️ **占位列必须是真实元素，不能用 `margin`**：`margin` 只把后续 flex 项推位
    （列位置看着是对的），但它**不产生盒子、不计入滚动容器的可滚动溢出区** ——
    真机实测 `scrollWidth` 从 `3000` 掉到 `800`，横向滚动条随之变短且**滚不到末尾**。
    改用真实占位列后 `scrollWidth` 回到 `3000`。**jsdom 无布局引擎，这条缺陷单测一条都测不出来。**
  - 占位列的**身份用 `WeakSet` 判定**，不做 key 匹配 —— 用户自己声明一个同 key 的列不会被误当成占位。
  - **固定列不参与折叠**（`splitByFixed` → 表头 / 中间 / 表尾），始终渲染并钉在容器两侧。
  - **表头与表体吃同一份切片**（`use-table-sub-component-props` 单一来源），结构上不可能错列。
  - ⚠️ **视口 → 列坐标换算**：`viewLeft = max(0, scrollLeft - leadingOffset)`，
    `viewRight = viewLeft + max(0, containerWidth - 左固定宽 - 右固定宽)`。
    **左固定宽必须从 `viewLeft` 里去掉**（固定列与非固定块一起右移，两者相消）——
    早期把左固定宽加进左界，会**跳过一列**并留出一条空白。
    另有 `leadingOffset`（序号 60 / 勾选 50 / 单选 50 / 展开 40 的**字面宽度**）需扣掉，
    否则前几列滚动时 `viewLeft` 不为 0、首个数据列会被提前折叠。
  - ⚠️ **量不到容器宽度时（首帧 / SSR，`clientWidth === 0`）不切片**，退化为全量渲染 + 零占位，
    否则整表渲染成空白。
  - ⚠️ **只在虚拟滚动模式下生效**：普通 `<table>` 模式依赖浏览器原生横向滚动，不做列虚拟化。
  - 新增 `tests/table-virtual-x.test.ts`（31 条）：纯函数层（全量直通、单侧 / 双侧占位、`overscan`、
    零宽视口、全固定 / 空列、**`WeakSet` 身份**、固定列不切片、`leadingOffset` 相消、
    **宽度守恒扫描**（各滚动位置 / 各 `overscan` 下总宽恒定））+ composable 层（三态、阈值、
    容器宽为 0 的退化、容器宽变化、滚动驱动）+ 组件层（控制组、自动启用、表头/表体同切片、
    占位宽度、滚动后切换、固定列恒渲染、非虚拟模式不受影响）。
  - 证伪五轮：① 纯函数直接返回全量 → **13 红 / 16 绿**；② 占位宽度返回 `undefined` →
    **3 红 / 26 绿**；③ 表头改用未切片列（表头/表体不同切片）→ **4 红 / 25 绿**；
    ④ 左占位恒为 0 → **7 红 / 22 绿**；⑤ 固定列也参与切片 → **5 红 / 24 绿**。
  - 新增真机核验 `scripts/browser-verify-virtual-x.mjs`（`pnpm verify:browser:virtual-x`）：
    静态服务 + import map 直引 `dist`，同页挂 4 份表（全量基准 / 切片 / 固定列 / **未开横向虚拟滚动的宽表基线**），
    核验 17 项并**先量两个「已知正确样本」自证测量链路**。

### 修复（YdTable · 虚拟模式下宽表 + 固定列「钉不住」· 2026-10-12）

> 由上一项的真机核验**顺带照出来**的缺陷，与横向虚拟滚动**无关**（见下方基线对照）。

- **虚拟模式下，列总宽 > 视口宽时，固定列（`position: sticky`）会被内容一起带走** ——
  表头 `.yd-table__virtual-header` 与表体行都是 `display: flex; width: 100%`，
  而 `100%` 解析到的是**视口宽**（`.yd-table__virtual-container` 的宽），不是列总宽；
  列总宽 > 视口宽时这些列是**溢出**在盒子外面的，于是这两个盒子的**内容盒只有视口那么宽**。
  而 `sticky` 的活动范围 = 「最近包含块」∩「滚动视口」，横向滚到最右时二者**不再相交**，
  `sticky` 退化成「钉在包含块边缘」→ 固定列随内容滚走。
  - 真机实测（视口 676px、列总宽 3240px、滚到 `scrollLeft = 2564`）：
    **修复前 `L.left = -1996.0`**（= 包含块右缘 `-1876` − 列宽 `120`），容器左缘 `12.0`；修复后 `12.0`。
  - ⚠️ **`R` 列修复前「看起来正常」只是巧合**：滚到最右时末列的自然位置**恰好**落在容器右缘，
    并不能证明 `sticky` 生效 —— 只测右侧固定列会漏掉这条缺陷。
  - ⚠️⚠️ **该缺陷与横向虚拟滚动无关，是虚拟模式本来就有的**：探针里的 `#vxOff`
    （`virtualXConfig: { enabled: false }`、全量渲染 32 列）复现出**完全相同**的 `-1996.0`。
  - **修法**：`.yd-table__virtual-header` 与虚拟模式的行都补 `min-width: max-content`。
    用 `min-width` 而不是 `width: max-content` —— 列很少（内容比视口窄）时仍需撑满视口，
    否则表头底色 / 表体 hover 底色只铺到内容宽度。
  - ⚠️ 同一根因还有一个**未修**的旁支（本次不动，另记）：虚拟模式的展开行 `.yd-table__expand-row`
    也是 `width: 100%`，横向滚动时它的底色只铺到视口宽；它没有固定列、不是 flex，
    修它需要「表格总宽」这个量，属于另一轮的事。

### 新增（YdTable · 变高行 `autoRowHeight` · 2026-10-12）

- **`autoRowHeight`（变高行 / 自动行高）** —— 对齐 vxe-table 4.22.3 的
  `rowHeightStore` + `getRowMaxHeight()`：行内容换行 / 多行文本 / 自定义插槽导致行高不一致时，
  实测每一行的真实高度并按**前缀和**排布后续行。默认 `false`。
  - **语义：`rowHeight` 变成「最小行高」**（下界），数值上等价于 `max(实测, 配置)` ——
    与 vxe 的 `getRowMaxHeight()` 同语义。组件对自适应行写的是 `min-height: rowHeight`
    而非 `height`，因此**实测值必然 ≥ `rowHeight`**，矮内容行不会比关闭时更矮，
    两套模式共用同一视觉基线。
  - **`rowHeight` 是「下界」而不是「初值」**：未实测的行按 `rowHeight` 估位，实测行取实测值，
    两套数字不会互相矛盾。⚠️ 不要改成「实测优先、可以比 `rowHeight` 小」。
  - **行位置 = 前缀和**（`table-row-height.ts` 的 `buildRowOffsets`）：
    `offsets[i]` = 第 `i` 行（含）之前的高度之和，长度 `count + 1`，`offsets[0] === 0`。
  - **起始行 = 二分查找**（`findRowAtOffset`）：固定行高时「第几行」是一行除法，
    变高行时只能二分 —— 行数上万时线性扫描每帧跑不起。上取中位避免死循环。
    ⚠️ **非自适应路径保留原除法公式**（逐像素不变），只有自适应走二分：
    两种算法在「行高恰好整除 / 视口底部压在行边界」等相位上会差 1 行，
    统一成二分会让既有精确断言集体改数。
  - ⚠️ **滚动锚定**：测量会改变前缀和 → 视口内容整体跳动。做法是先记下「视口顶部那一行」
    在视口内的相对偏移，重算后把 `scrollTop` 补回去，让该行**原地不动**。
    锚定后**同步回写** `scrollTop.value`，否则下一帧 `handleScroll` 会用容器旧值把它冲掉。
  - **实测缓存按行下标**，`Map` 而非 `reactive`（滚动中高频写入，逐键建依赖收益为零）：
    偏移表记忆化键 = **(数据引用, 版本号, 行数, 回落行高)**。⚠️ 键里**必须**含数据引用 ——
    清空 `Map` 不改任何响应式状态，只按后三者做键会在换数据后（行数恰好相同）命中旧缓存。
  - ⚠️ **数据变更作废必须惰性判断**，不能写成 `watch(() => getDisplayData(), …)`：
    `watch` **创建时即求值**数据源，而 `useTableVirtual` 在 `table.vue` 中的调用点
    **早于** `displayData` 的声明（它要到 `useTableDataPipeline` 返回后才解构出来）→
    直接撞 TDZ（`ReferenceError: Cannot access 'displayData' before initialization`）。
    改为在取用偏移表时惰性比对数据引用（`syncMeasuredData`）。
  - ⚠️ **实测到 0 不能当成「这行没高度」**：行元素刚挂载 / `display: none` / 内容为空时
    `getBoundingClientRect()` 会给 0，当作真实高度会让偏移表**塌陷**（出现负偏移、后续行重叠）。
  - **0.5px 容差**：亚像素抖动（浏览器缩放 / 小数高度）会不断触发「测量 → 重算 → 重排」，
    表现为滚动时持续抖动；实测值稳定后必须停止上报。
  - ⚠️ **只在虚拟滚动模式下生效**（`autoRowHeight` 计算属性同时判「显式开启」与「虚拟滚动已开」）：
    非虚拟模式走浏览器原生流式布局，行本来就自适应。
  - **`measureRow` 传的是「高度」而不是「元素」**：测量时机（DOM 是否已接入文档、是否已布局）
    只有持有行元素的表体判断得准，故测量落在 `table-body.vue`，`table.vue` 只做转发。
  - ⚠️⚠️ **测量不能放在行元素的 `ref` 回调里**（本轮真机核验抓出的真实缺陷）：
    Vue 挂载 DOM 是**自底向上**插入的 —— 行元素 `ref` 触发时，它的祖先很可能**还没接入文档**
    （整棵树要等根节点插入才连通），此时 `getBoundingClientRect()` **恒为 0**。
    0 会被 `measureRow` 当成「还没布局」丢弃，而此后若没有别的重渲染就**再也不会补测** →
    变高行**静默失效**：容器总高停在 `行数 × rowHeight`，而行本身已按内容变高 → 行行重叠。
    真机实测：`ref` 回调里 **24 次测量全部返回 0**；修复前该核验 **6 红 / 18 绿**。
    **修法**：把测量移到 `onMounted` / `onUpdated` —— 两者都在「本次 DOM 更新完成且已接入文档」
    之后才跑，`getBoundingClientRect()` 必然拿到真实布局，且天然按帧合并（不会每行一次强制重排）。
    ⚠️ 单测**结构上抓不到**这条：`getBoundingClientRect` 被桩成非零时，`ref` 回调路径是「绿」的。
  - `scrollToRow` 改走 `getRowOffset()`（自适应取前缀和，非自适应退化为 `index × rowHeight`），
    变高行下用乘法会跳到错误位置。
  - 新增 `tests/table-row-height.test.ts`（34 条，三层）：纯函数层（前缀和哨兵 / 等差 / 混合 /
    长度不变式 / 0 与负数回落 / 单调不减；二分的边界 / 越界 / 负值 / 变高 / 零高行）+ composable 层
    （非自适应逐像素不变 / 总高 / 每行 top / 未开启时 `measureRow` 无操作 / 非虚拟下恒 `false` /
    实测后后续行下移 / 幂等 / 非法输入 / 二分区间 / `overscan` 外扩 / `getRowOffset` /
    换数据作废 / `rowHeight` 变化 / 滚动锚定）+ 组件层（对照组固定 `height`、自适应 `min-height`、
    实测进入偏移表、**不换数据时内容变高也会重新实测**、非虚拟模式不生效、`scrollToRow` 用前缀和）。
  - 证伪七轮（每项独立回退、独立跑，逐条记录）：① 自适应 `startIndex` 二分 → 除法 →
    **2 红 / 31 绿**；② 自适应行 `top` → `i × rowHeight` → **2 红 / 31 绿**；
    ③ 行 `min-height` → `height` → **1 红 / 32 绿**；④ `buildRowOffsets` 的 `> 0` 守卫 →
    **1 红 / 32 绿**（实测输出 `[0, 0, -5, 35]`，负偏移暴露塌陷）；⑤ `measureRow` 的滚动锚定 →
    **1 红 / 32 绿**（`scrollTop` 停在 400 未补正到 500）；⑥ 数据变更作废失效 →
    **1 红 / 32 绿**（总高 960 而非 800）；⑦ 偏移表缓存键去掉数据引用 → **1 红 / 32 绿**（同为 960）。
    另加两轮针对**测量时机**：⑧ 去掉 `onUpdated` → **1 红 / 33 绿**（不换数据的内容变高不再重测）；
    ⑨ 去掉 `onMounted` → **3 红 / 31 绿**（总高停在 160、`scrollToRow` 停在 120）。
  - 新增真机核验 `scripts/browser-verify-row-height.mjs`（`pnpm verify:browser:row-height`）：
    静态服务 + import map 直引 `dist`，同页挂**两张表、同一份数据**（固定行高作几何基准 / 变高行），
    行高由**列插槽**渲染的声明高度 `div` 产生（内容高是探针自己写下的已知量），核验 **24 项**并
    **先量三个「已知正确样本」自证测量链路**。⚠️ 两条探针自身的坑（都踩过并已内建断言）：
    ① 页面上有**两层** `.yd-table__virtual-container`（外层含 sticky 表头、内层含行），
    取错会让每行 top 都多算一个**表头高度**（实测恒定 `+31px`，极易误读成布局错乱）；
    ② 生产构建里 DOM 上没有 `__vueParentComponent`，取组件实例必须走探针自己的 `ref`。
  - ⚠️ **行高必须在真实浏览器里测量**：jsdom 无布局引擎、`getBoundingClientRect()` 恒为 0，
    该能力的正确性单测**结构上无法覆盖**（组件层用例靠 `getBoundingClientRect` 桩驱动）——
    本轮的测量时机缺陷正是单测全绿、真机全红。
  - ⚠️ 两个夹具层面的坑（都踩过）：`table.vue` 是 **default export**，写 `import { YdTable }`
    会拿到 `undefined`，而 VTU 报的是 `TypeError: Invalid value used as weak map key`（指不到病根）；
    `scrollContainer` 的赋值触发**异步 watcher** → 容器尺寸要 `await nextTick()` 才读得到，
    否则 `clientHeight` 恒为 0、`visibleCount` 静默回落到 400 的兜底值（断言照样「通过」，但是假绿）。

### 性能 + 修复（YdTable · 行索引兜底 / `auto` 误告警 · 2026-10-12）

> 承接 2026-10-10 的「性能（vxe-table 对标）」：当时收敛了**选择**侧的
> `getData().indexOf(row)`，但 `resolveRowKey` 的下标兜底被漏掉了；顺带修掉
> 列宽 `auto` 引入的一条**误导性告警**。

- **性能 · `resolveRowKey` 的下标兜底不再逐行线性扫描。**
  该函数被 `table.vue` 的 `getRowKey` **逐行**调用，而默认 `rowKey`（`__key`）通常并不存在于
  业务数据里 → 每行都会走下标兜底；原先每次都 `source.indexOf(row)`，一屏渲染即
  「行数 × 全集」→ 全表 `O(n²)`（1 万行 ≈ 1 亿次比较）。
  现改为**惰性索引**（`WeakMap<source, { map, length }>`）：以 `source` 的**数组引用**为键
  （写入侧一律整体替换新数组；`shallowRef` 同引用赋值本就不触发更新），另存 `length` 作纵深防御
  —— 万一有 `triggerRef` 配合原地 `push` / `splice`，长度不一致会强制重建，不会给出陈旧下标
  （陈旧下标会让新行退化成 `__row_unknown`，与其它定位失败的行撞 key → 勾选 / 高亮串行）。
  至此 `src/` 里已**无任何** `indexOf` 线性扫描（`grep -rn "indexOf" src/` 只剩注释）。
  ⚠️ 判别器刻意**不数 `indexOf` 调用次数**：把实现改成「每次调用都重建索引」同样是 `O(n²)`，
  却一次 `indexOf` 都不调 → 会假绿。改数**元素读取次数**：实测 200 行 = 20100 次（≈ n²/2），
  修后 < 800（≈ n）。
- **修复 · `width: "auto"` 不再打印「无法解析为像素值」告警。**
  `auto` 是**受支持**的列宽（实测自适应），像素值要等渲染后测量；测量就绪前按默认列宽回落是
  **预期行为**。但 `parseColumnWidthToPx` 原先会走告警分支，等于把一个正常用法报成配置错误 ——
  只在该列**同时固定**时才触发（此时 `computeFixedOffsets` 才会被求值），场景窄但提示完全误导。
  现由 `isAutoColumnWidth` 豁免；该判据**下沉到 `table-column-width.ts` 作单一实现**
  （`table-column-auto-width.ts` 再导出，公共引用路径不变），避免「解析器认的 `auto`」与
  「分配器认的 `auto`」两份实现漂移。告警文案同步去掉 `auto`。
- **文档 · 固定列偏移与 `auto` 的关系写明。** `useTableFixed` 收到的是 `leafColumns`
  （= `getLeafColumns(effectiveColumns)`，`auto` 已解析为**实测像素值**），故 `auto` 固定列的
  偏移**自动拿到实测宽**，不会回落 `100px`；仅「测量未就绪的首帧」短暂回落。
  真机新增 `#autofixed` 表（`auto` 列同时固定）钉死这条不变式：`w2.left` 期望 `容器宽 − 200`，
  而若误用原始声明会回落成 `80 + 100 = 180`（相差 320px，判别力充足）。

### 新增（YdTable · 列宽 `auto` 自适应 · 2026-10-12）

- **`Column.width: "auto"`（列宽内容自适应）** —— 对齐 vxe-table 4.22.3 的「实测 + 均值分配」：
  列宽由**内容固有宽**决定，剩余空间**均分**给各 `auto` 列（于是整行**撑满容器**）。无新增 prop。
  - **算法**（`src/composables/table-column-auto-width.ts`，纯函数）：① 各列取「表头 + 已渲染单元格」
    的**内容固有宽最大值**；② 若所有 `auto` 列固有宽之和 < 可用宽（= 容器宽 − 定宽列 − 行首特殊列），
    余量**均分**；③ 内容更宽时保持固有宽（横向滚动）；④ `minWidth` / `maxWidth`（可解析为像素时）
    为下界 / 上界，且**某列触顶后余量继续分给未触顶的列**（水位填充循环）—— 只分一轮会让整行
    短于容器、右端留白。
  - **只在虚拟模式实测**：普通（真实 `<table>`）模式由 `table-layout: auto` **原生**承担
    「按内容排 + 撑满容器」，组件**不写像素宽**（保持既有语义、零干预）。
    ⚠️ 虚拟模式的行是 flex 容器，**没有**浏览器那套算法 —— 每个单元格会按**自己那一行**的内容定宽。
    真机证伪实测（关掉本能力）：同一列各行宽度 = `[144,114,84,134]`（各自 = 本行内容 + padding）、
    表头 `47.7`、整行总宽 `175.4`（容器 700）—— 即**列与列跨行错位 + 不撑满容器**，本能力正是修它。
  - **测量技术：克隆真实单元格**（`use-table-auto-width.ts`）—— 深克隆单元格 → 抹掉行内样式 →
    置 `width: max-content` → 量 `getBoundingClientRect().width` → 取各列最大。
    ⚠️ **不用 `Range.getBoundingClientRect()`**：它对纯文本很准（真机自证：被 `overflow: hidden`
    裁到 86px 的单元格，Range 仍给出 252px 的内容宽，与未裁剪的对照单元格**逐像素一致**），
    但单元格里一旦是 `width: 100%` 的块级子元素，Range 量到的就是**单元格自身宽**
    → 自适应退化成「原样不变」且**不报错**。
    ⚠️ **不用 `scrollWidth`**：内容比列窄时 `scrollWidth === clientWidth`（真机：内容宽 14px 的
    单元格 `scrollWidth` 给 144），拿不到固有宽。
  - **测量时机刻意保守**：只在「容器宽 / 可用宽 / 各 `auto` 列的 `minWidth`·`maxWidth` / 数据引用」
    变化时重测，**滚动时绝不重测** —— 虚拟模式只渲染可视行，跟着滚动重测会让列宽随可视内容抖动。
    代价是「首屏没渲染到的超长内容不参与实测」，已在 `docs/components/table.md` 声明。
  - 被**拖拽调过宽**的 `auto` 列退出 `auto`（用户显式意图优先），此后按普通定宽列参与分配。
  - 实测宽度经 `effectiveColumns` 落到 `col.width`，于是**表头 / 表体 / 骨架屏 / 汇总行 / 表尾 /
    固定列偏移 / 横向虚拟滚动切片**全部同源生效（不再各自按「默认列宽 100px」回落）。
  - `data-col-key` 属性：`th` / `td` / 虚拟表头 `[role=columnheader]` / 虚拟单元格 `[role=cell]`
    都挂上列 key，作为测量的**锚点**（无此属性时测量会静默跳过）。
  - 新增测试 `tests/table-column-auto-width.test.ts`（**30 条**，三层：纯函数 16 / composable 9 / 端到端 5）。
  - 新增真机核验 `scripts/browser-verify-auto-width.mjs`（`pnpm verify:browser:auto-width`）：
    静态服务 + import map 直引 `dist`，同页挂**三张表、同一份数据**（全定宽作几何基准 / `auto` 列 /
    非虚拟模式），`auto` 列内容由**列插槽**渲染的**声明宽度** `div` 产生（内容固有宽是探针自己
    写下的已知量），核验 **14 项**，含 3 项自证与 1 项回归守卫。
  - **证伪十轮**（逐项独立回退、独立跑）：

    | #   | 改动                                           | 结果             |
    | --- | ---------------------------------------------- | ---------------- |
    | 1   | 关掉剩余均分                                   | 10 红 / 20 绿    |
    | 2   | `maxWidth` 触顶后不再分配（水位填充只跑一轮）  | 1 红 / 29 绿     |
    | 3   | 去掉防御性 `auto` 过滤（普通列也会被实测改写） | 1 红 / 29 绿     |
    | 4   | 去掉「首帧没有单元格就不记账」守卫             | 1 红 / 29 绿     |
    | 5   | 重测指纹去掉数据引用                           | 1 红 / 29 绿     |
    | 6   | 去掉卸载时的测量容器清理                       | 1 红 / 29 绿     |
    | 7   | 关掉 `auto` 实测解析（回落到列自身 `width`）   | 4 红 / 26 绿     |
    | 8   | 非虚拟模式也解析 `auto`                        | 1 红 / 29 绿     |
    | 9   | **真机**：关掉 `auto` 实测解析                 | **5 红 / 9 绿**  |
    | 10  | **真机**：关掉均分                             | **2 红 / 12 绿** |

  - ⚠️ 证伪 7 首轮只红 2 条（预测 4 条）→ 反查发现**两条测试自身有缺陷**并已修：
    ① `toContain("width: 40px")` 会被 `max-width: 40px` **假命中**（断言必须按 `;` 切分后比对
    属性名全等）；② 「跨行同宽」只断言「各行相同」，关掉能力后各行同样是 `auto`（照样绿）→
    补「确实是像素值」的断言。修完重跑证伪 7 → **4 红 / 26 绿**，与预测一致。
  - ⚠️ 夹具坑（已修）：用例在 `unmount()` 之前断言失败时组件不卸载 → 测量容器泄漏在 `body` 里 →
    **下一条**用例的 `document.querySelector` 查到它，出现「级联红」。改为 `afterEach` 兜底卸载。
  - ⚠️ 重命名（内部工具，不从 barrel 导出）：`parseColumnMaxWidthToPx` → `parseOptionalColumnWidthToPx`
    —— `auto` 列宽的分配需要同时解析 `minWidth` 与 `maxWidth`，原名只提「Max」会误导。

### 修复（测试 · `table-css-invariants` 守卫锚点脆弱 · 2026-10-12）

- **B2 留下的文本守卫 `虚拟模式的行必须同时有 width: '100%' 与 minWidth: 'max-content'` 由绿转红**，
  而它要守的修复（`virtualRowStyle` 里的 `minWidth: "max-content"`）**一直完好** —— 问题在守卫自身：
  它用 `source.indexOf("position: 'absolute'")` 当锚点取 900 字符窗口，有**两个**脆弱点：
  - ⚠️ **依赖字符串引号风格**：格式化把 `'` 规范成 `"` 就失配；
  - ⚠️ **取的是「首次出现」**：同一个字面量在别处也有（模板里**展开行**的 `:style`），
    虚拟行的内联样式被抽成 `virtualRowStyle` 之后，锚点就**静默漂到展开行**上，
    窗口里自然找不到 `minWidth`。**红的是守卫，不是代码。**
  - **修法**：锚「**具名函数体**」—— 按花括号配对取出 `function virtualRowStyle(...) { … }`，
    再做**引号无关**匹配（`/minWidth:\s*["']max-content["']/`）。与引号风格、与函数在文件中的
    位置都无关。同时补齐 `position` / `display` / `width` 的自证，避免「函数体取空 → 空转全绿」。
  - 证伪：把 `minWidth: "max-content",` 注释掉 → **1 红 / 9 绿**（守卫仍承重）。
  - 教训：**文本守卫的锚点必须锚在「语义结构」上，不能锚在「字面量 + 首次出现位置」上**；
    否则格式化或一次无害的代码抽取就能让它静默失效（或反过来误报）。

### 修复（YdTable · 子组件 props 运行期响应式 · 2026-10-11）

- **一批「表级 prop」运行期变更不生效（静默缺陷）** —— `table.vue` 曾把
  `useTableSubComponentProps` 的选项写成**取值快照**（`hover: props.hover`），
  而 `headerProps` / `bodyProps` 是 `computed` —— 快照对 computed 不构成依赖，
  于是**运行期改这些 prop 子组件不重算**：`columns` / `stripe` / `hover` / `rowHeight` /
  `showOverflowTooltip` / `rowClassName` / `cellClassName` / `rowStyle` / `headerClassName` /
  `headerStyle` / `headerHeight` / `cellHeight` / `seqColumn` / `checkboxColumn` / `radioColumn` /
  `checkboxConfig` / `footerData` / `spanMethod` / `mergeCells` / `editConfig` / `editRules` /
  `treeConfig` / `customConfig` / `keyboardConfig` / `rowDrag` / `size` / `stickyHeader` / `expandable`
  全部受影响（`data` / 筛选 / 排序 / 选择等走 getter 的项不受影响）。
  - **修法**：把上述选项在 `table.vue` 一律写成 **getter 属性**（`get hover() { return props.hover; }`），
    computed 读取 `options.x` 时才惰性求值 → 追踪到 `props`（或 `resolvedXxx` computed）。
    `useTableSubComponentProps` 的接口与既有测试**均无需改动**。
  - 新增 `tests/table-props-reactivity.test.ts`（7 条，含 `data` 正对照）：改 prop → 断言子组件重算；
    证伪：把 getter 还原成快照 → **6 条红、正对照绿**。
- **同类缺陷：另 4 处 composable 选项也是取值快照** —— 同样改为 getter（读取时才求值）：
  - `useTableExpand.expandable`（在 `isAllExpanded` computed 里读）、
  - `useTableCellEditing.rowKey` / `editConfig`（在编辑回调里读）、
  - `useTableRowHandlers.editConfig` / `rowDrag`（在事件回调里读）、
  - `useTableExport.filename`：该 composable **在 setup 里解构** `const { filename } = options`，
    单纯传 getter 无效 → 改为**不解构 `filename`**、在导出方法调用时读 `options.filename`。
  - 新增 `tests/use-table-export.test.ts` 用例（filename 运行期变更 → 导出用最新值）；
    证伪：还原解构 → 该用例红。

### 变更（YdTable · vxe-table 对标 · 2026-10-10）

- **`CheckboxConfig.reserve` 默认 `false`（对齐 vxe-table / Element Plus）：翻页即清空选中。**
  此前选中 key 会静默跨页残留 —— 而 `getSelectedRows()` 只返回**当前页**内的行，
  残留 key 既不显示也无法取回，属于「看不见的状态」。需要跨页保留请显式写 `reserve: true`。
  ⚠️ 这是本批唯一的**行为变更**。
- **`sortConfig` 未传时排序行为与历史版本完全一致**（单列、多列需按 Shift、`asc → desc → 取消`）。
  `sortConfig.orders` 显式给出时才改变循环；`orders` 为空数组视为未配置。
- ⚠️ **「取消排序」的边界**：`sortStates` 中出现 `order: null` 的条目时，单列模式下的处理
  由「移除」改为「推进到 `orders` 的下一项」。该状态在本库内不可达（`useTableSort` 只写入
  `asc` / `desc`，且 `sortStates` 未对外暴露写入通道），故无实际影响。

### 性能（YdTable · vxe-table 对标 · 2026-10-10）

- **排序**：`sortMethod` 解析移出比较器 —— 排序前一次性建 `Map<key, SortMethod>`，
  比较器内 O(1) 查表。原先在比较器里递归遍历列树 → 整体退化为 `O(n·log n × 列数)`。
- **筛选**：唯一值枚举范围收敛到「可筛选列」（未声明可筛选列时保留原有退化分支）；
  `filterMethod` 每个激活筛选列**只解析一次**（若放进逐行扫描会退化成 `O(行数 × 列树遍历)`）。
- **选择**：`getData().indexOf(row)` 改为一次性建 `WeakMap<row, index>` 索引
  （`isRowDisabled` / `isRowRadioDisabled` 在模板里逐行调用 → 原先全表 `O(n²)`）。

### 修复（YdTable · 固定列宽度 · 2026-10-10）

- **固定列的 `%` / `auto` 宽度不再被当成「同数字的 px」**
  （`use-table-fixed.ts` / `use-table-column-resize.ts`）。
  旧实现用 `parseFloat(width.replace("px", ""))` 求像素宽：`"50%"` → 50、`"1.5rem"` → 1.5、
  `"Infinitypx"` → `Infinity`。这些值一旦进入固定列偏移的**累加**，就会让其后的每一列错位，
  且**没有任何信号**（`"Infinitypx"` 更会把其后所有列的偏移污染成 `Infinity`）。
  现语义：只有「宽度字符串本身能确定的像素值」（有限非负数字 / `120` / `120px`，大小写与首尾空白容错）
  才参与累加，其余一律回落默认列宽 `100px`，并在开发期提示一次（同一取值只提示一次，避免多实例刷屏）。
  ⚠️ **这是行为变更**：`width: '50%'` 的固定列，其偏移由 `50` 变为 `100`
  （两者都是近似值，但后者确定、可解释、且与「未声明宽度」一致）。
  ⚠️ **约束**：固定列请使用数字或 `px` 字符串 —— `%` / `auto` / `rem` / `calc()` 的真实像素宽
  取决于容器宽度与字号，必须渲染后测量才能得知，composable 层拿不到。
  已写入 `docs/components/table.md`（「固定列宽度约束」）。
  **非固定列不受影响**：宽度仍原样透传给样式，浏览器照常渲染 `%`。
- **拖拽调宽的起点**同样改用该解析（列 `resizable`）：`%` 列拖动时以默认列宽 `100px` 为起点，
  而不是被误当作 50px。

### 修复（YdTable · 固定列在骨架屏 / 汇总行 / 表尾未钉住 + 两条真机才暴露的 CSS 覆盖缺陷 · 2026-10-12）

> 承接上一条优化：把「固定列」这条链上**剩下三处没接线的单元格**补齐，并修掉两条
> **只有真机才暴露**的 CSS 覆盖缺陷（jsdom 没有布局引擎 → 单测全绿也看不出来）。

- **骨架屏 / 汇总行 / 表尾的固定列此前完全没有 `position: sticky`。**
  `getFixedStyle(col)` 只产出 `left` / `right` 偏移，`sticky` 全靠 `.yd-table__{th,td}--fixed-*` 这个类；
  而这三处的单元格用的是自己的类（`skeleton-cell` / `summary-cell` / `footer-cell`），
  **没有任何一处声明 `sticky`** → 偏移写进去也无效，横向滚动时它们跟着表体一起滑走
  （表头 / 表体正常）。现补 `position: sticky` + 层级，并各自带上**不透明底色**
  （sticky 元素必须有底色，否则横向滚动时下层内容会透上来；汇总行的底色原本在**行**上，
  固定单元格必须自带同色）。**不复用 `td--fixed-*`**：那个类的 `background: var(--yd-color-bg)`
  会把汇总行 / 表尾的 muted 冲成白的。
- **⚠️ 修复：后置的 `position: relative` 规则把固定列的 `sticky` 静默覆盖。**
  `.yd-table__th--resizable`（拖拽手柄）、`.yd-table__th`（筛选下拉定位）、
  `.yd-table__virtual-header .yd-table__th`（虚拟表头）、`.yd-table__td--modified`（修改标记）
  这四条都要为「绝对定位的装饰层」建立定位上下文，与 `.yd-table__*-fixed-*` **特异性相同或更高**、
  声明更靠后 → `sticky` 被覆盖成 `relative`，`left` 退化成「相对自身平移」，
  表头 / 表体固定列**整体错位**（真机实测 `th` 的计算值就是 `relative`）。
  四条统一加 `:not(.yd-table__*-fixed-left):not(.yd-table__*-fixed-right)` 排除固定列
  （装饰层锚定 `sticky` 元素同样成立，无副作用）。**默认路径即中招**（`stickyHeader` 默认 `false`）。
- **⚠️ 修复：真实 `<table>` 内汇总行 / 表尾行的盒类型写错，把整张表撑爆。**
  `.yd-table__summary-row` / `.yd-table__footer-row` 的 `display: flex` 是为**虚拟模式**
  （同一个 class 挂在 `<div>` 上）准备的；普通模式下它们分别挂在 `<tfoot>` 与 `<tr>` 上。
  - `table .yd-table__summary-row { display: table-row }` 用在 `<tfoot>` 上是错的
    （`<tfoot>` 的正确盒类型是 `table-row-group`）→ `<tfoot>` 变成「行」、其子 `<tr>` 被包进匿名单元格；
  - `<tr class="yd-table__footer-row">` 直接吃到了 `display: flex`，且**没有**对应的 `table` 作用域覆盖。
    两者都会让浏览器包出「只有 1 个单元格」的匿名行 → 第 0 列被迫吞掉全部余量。
    **真机实测**：600px 的表被撑到 1100px、col0 由 100px 变 600px、`scrollWidth` 600 → 1100；
    汇总行 / 表尾与表体**按列全部错位**，且**固定列的 `left` 偏移一并失效**
    （固定列不再钉住、随滚动一起走）。现按 `table` 作用域纠正为 `table-row-group` / `table-row`；
    虚拟模式不在 `<table>` 内 → 两个模式互不干扰。
- **测试**：
  - 新增 `tests/table-css-invariants.test.ts`（6 例）—— 静态解析 `table.css` 的**文本守卫**：
    ① 每条作用于单元格的 `position: relative` 规则必须排除固定列、或有更高特异性的 `sticky` 兜底；
    ② 骨架屏 / 汇总行 / 表尾的固定列类必须声明 `sticky`；
    ③ `table` 作用域内汇总行 / 表尾行的盒类型必须是 `table-row-group` / `table-row`（虚拟模式仍是 `flex`）。
    ⚠️ 它只能拦「被改回去」，**替代不了真机验证**（jsdom 没有布局引擎）。
  - 新增 `scripts/browser-verify-table-fixed.mjs`（`pnpm verify:browser:table-fixed`）——
    挂**真实 `YdTable`**（普通模式 + 骨架屏各一份），CDP 读回几何，13 项断言：
    五类固定单元格的 `position` 必须都是 `sticky`、横向滚动 150px 后**都不动**、
    第 2 列相对第 1 列的偏移必须等于列宽、非固定列必须精确位移 −150、
    汇总行 / 表尾与表体**按列对齐**、表宽必须等于列宽合计。含 2 个**已知正确样本**自证测量链路。
    **证伪记录**：把两条修复还原成缺陷形态 → 13 项中 6 项变红（含 `th0/th1 = relative`、
    表宽 1100、col0 = 600、固定列漂移、汇总/表尾错位），自证对照组保持绿。

### 优化（YdTable · 宽度样式单一实现 + 死代码清理 + `maxWidth` / `tableLayout` · 2026-10-12）

> 承接下一条修复：把「列宽」这条链上**残留的重复实现**一并收敛，并补齐 issue ② 的配置能力。

- **宽度样式收敛为单一实现** `columnWidthStyle(col)`（`table-column-width.ts`）：
  表头 `th`、表体 `td`、骨架屏、汇总行、表尾、虚拟表头**全部**改用它。
  此前存在两条并行实现且语义不一致：
  - `minWidth`：表体用 `col.minWidth`、**其余全部忽略**（改用 `col.width`）——
    同一个 `{ width: 100, minWidth: 200 }` 的列，表头 `min-width: 100px`、表体 `min-width: 200px`；
  - **普通模式的汇总行单元格完全没有宽度样式**（虚拟模式有）——「同一功能两处实现、其中一处漏写」。
  - ⚠️ **行为变更**：`minWidth` 现在在表头 / 骨架屏 / 汇总行 / 表尾**也生效**（此前被忽略）。
- **删除死代码 `useTableFixed.getVirtualHeaderStyle`**：它被返回，却**没有任何产品消费者**
  （表头自己实现了 `virtualHeaderWidthStyle`），只有 3 个测试在直接调用它 —— 测试在测死代码。
  相关测试改走等价入口 `getVirtualCellStyle`，保留分支覆盖。该 composable 未从包根导出，**对消费者无影响**。
- **新增 `Column.maxWidth`**（与 `minWidth` 对称）：
  - 渲染时写入 `max-width`，与 `width` / `minWidth` 同源；
  - **拖拽调宽会被钳制**在可解析为像素的 `maxWidth` 以内（`%` / `auto` 表达不出像素上限 → 不钳制，交给 CSS）。
- **新增表级令牌 `--yd-table-layout`**（默认 `auto`）：在任意祖先元素上覆盖为 `fixed`，
  即可让列宽严格按 `Column.width` 分配（`table-layout: var(--yd-table-layout, auto)`）。
  走**令牌**而非新增 prop —— 纯样式开关，符合本库既有约定。
- **拖拽热路径**：`mousemove` 每帧不再无条件写入覆盖表 ——
  取整后与上一帧同宽时跳过写入，避免鼠标静止时的整链空转重算。
- **文档**：`docs/components/table.md` 新增「宽度约束（`minWidth` / `maxWidth`）」与
  「表格布局（`--yd-table-layout`）」两节；`Column` 参数表补 `maxWidth`。

### 修复（YdTable · 列宽拖拽未接入渲染 + 表头/表体偏移双实现 · 2026-10-11）

- **拖拽调宽（`resizable`）此前完全没进入渲染链路**：拖拽结果只写进
  `useTableColumnResize` 的内部状态、且**仅被固定列偏移的累加读取**，
  而 `th` / `td` 的宽度一律读 `Column.width`。后果：
  ① 普通列拖拽**零视觉反馈**（只有 `mouseup` 时发出 `column-resize`）；
  ② 拖**固定列**时，被拖列自身宽度不变、但**其后固定列的表体偏移**按新宽度累加
  → 表头与表体错位（实测 100px → 220px 时错位 120px）。
  现由 `table.vue` 的 `effectiveColumns` 把拖拽覆盖落到列定义上，
  **所有**宽度消费者（表头 th / 表体 td / 骨架屏 / 汇总行 / 表尾 / 固定列偏移）
  自动生效 —— 单一入口，不再有「改了没反应」的分支。
- **表头自带一套固定列偏移解析**（`parseFloat(width.replace("px",""))`）：
  0.4.5 的固定列宽度修复只迁移了 `use-table-fixed.ts`、**漏了表头**。
  同一个 `"50%"` 固定列在表头按 **50px**、表体按 **100px** 累加 → 表头表体错位 50px，
  且只有表体打印了回落告警。现两处共用 `computeFixedOffsets`（唯一实现），
  并统一传**叶子列 + 有效列**，从结构上保证表头与表体偏移一致。
- **虚拟模式汇总行的宽度拼接非法**：`col.width + 'px'` 对字符串宽度会产出
  `"50%px"` / `"120pxpx"`，整条声明被浏览器丢弃（宽度失效）。改用统一的 `columnWidthStyle()`。
- **拖拽覆盖的失效规则**（避免引入新的陈旧状态）：覆盖记录「起点声明宽度 → 拖拽后宽度」，
  外部把 `Column.width` 改成与起点不同的值即视为外部接管、覆盖失效；
  外部回写 `column-resize` 给出的宽度则渲染值不变（无跳变）。
- **测试**：`tests/table-body-deep.test.ts` 的 resize 用例此前是**假绿**
  （`expect(wrapper.emitted("column-resize") || true).toBeTruthy()` —— `|| true` 恒真），
  这正是本缺陷长期漏网的原因；已改为真拖一次并断言事件载荷。
  新增 `tests/table-column-width-consistency.test.ts`（13 例）：拖拽后 th/td 同步且一致、
  px / `%` / 拖拽后三种情形下**表头与表体固定列偏移相等**、多级表头一致、
  未声明宽度不设置宽度、虚拟汇总行宽度合法。
- **语义变更（需注意）**：拖拽现在是**非受控**的 —— 不接 `column-resize` 也会生效。
  需要持久化请回写 `Column.width`；不希望可拖拽则不要声明 `resizable`。

### 修复（YdTable · 树形 `defaultExpandAll` 生效时机 · 2026-10-10）

- **`TreeConfig.defaultExpandAll` 在异步数据下静默失效**：`initExpandState()` 只在 `onMounted`
  调用一次，而 `expandAll()` 是「按**当时**的数据收集所有父节点 key」——挂载那一刻数据通常还是 `[]`，
  于是收集到空集合、展开态为空，**数据到达后再也不会展开**（而异步加载恰恰是树形表格的常态）。
  现改为「**树数据首次非空时**应用一次」：
  - `table.vue` 新增 `watch(filteredData, () => treeCtx.initExpandState())`。
    ⚠️ 必须放在 `useTableDataPipeline` **之后** —— `watch` 会在创建时立即求值数据源，
    放在 `useTableTree` 附近会撞上「`filteredData` 尚未初始化」的循环依赖（挂载即抛
    `ReferenceError`）。⚠️ 监听 `filteredData` 而非 `internalData`：数据已到达但被筛选
    临时清空时，清除筛选后 `internalData` 不再变化、只有 `filteredData` 会变，此时仍需展开。
  - `useTableTree.initExpandState` 内加**一次性落定**标志（数据为空时不落定），
    保证「只应用一次」——用户手动折叠后刷新数据**不会**被强行重新展开；
    需要重新全展开请显式调 `expandAll()`。
- **文档修正**：`TreeConfig.expandIconSize` 文档写 `12`、实现为 `14`；`expandIcon` 文档写 `-`、
  实现默认 `'expand-right'`。已按实现改正，并补「`defaultExpandAll` 的生效时机」小节。

### 修复（YdTable · 日期筛选语义 · 2026-10-10）

- **日期筛选由「字符串包含」改为「区间 + 日期语义比较」**。
  旧实现是 `strValue.includes(String(filter.value))`，两个方向都错：
  - **假阴性**：`2026-1-1` 的单元格匹配不到筛选值 `2026-01-01`（字面格式不同即失配）；
  - **假阳性**：筛选值 `"1"` 会命中所有含 `1` 的日期。
    实际只在「单元格与筛选值字面完全一致」这一种情况下可用。
- **`FilterState` 新增 `dateRange?: { start?: string; end?: string }`**，日期筛选改为**区间**：
  只填一端即只约束该端，两端同一天即「精确到该天」。下拉由单值输入改为 `起 ~ 止` 两个
  `input[type=date]`（复用数值筛选的 `.filter-range` 布局），并补 `aria-label`（新增
  `table.filterDateStart` / `table.filterDateEnd` 两个 key，中英同步）。
- **匹配语义**（新内部模块 `src/composables/table-date-value.ts`，不从 barrel 导出）：
  - 单元格值支持 `Date` / 毫秒时间戳 / 十位秒级时间戳串 / `YYYY-M-D`（`-` `.` `/` 分隔，
    可带 `HH:mm[:ss]`）/ 八位 `YYYYMMDD` / 任何 `Date.parse` 认得的串；
  - 边界**不含**时间部分 → 按**本地日历日**比较，**含边界日**；
    边界**含**时间部分 → 按**毫秒**比较；
  - 单元格值不是日期 → **不**命中；
  - 边界无法解析 → 忽略该边界并 DEV 告警一次（同一值只提示一次）；
    **两端都无法解析 ≡ 未设置筛选**（不误滤非日期行）。
- ⚠️ **行为变更**：`type: "date"` 的匹配**只读 `dateRange`，不再读 `value`**。
  远程模式下 `filter-change` 载荷中日期列由 `value` 变为 `dateRange`，请相应调整取值路径
  （`filters.<key>.dateRange`）。这是本批第二个**行为变更**。
- ⚠️ 三处容易连带出错的接线已一并修正（每一处都足以让「改了没反应」）：
  1. `filteredData` 的 `activeFilters` 闸门原先按 `value` 判定日期筛选是否激活 ——
     不改则「闸门说激活、匹配器不读 `value`」错位，空转一轮逐行扫描却过滤不掉任何行；
  2. **筛选结果缓存键**原先对日期列拼的是 `f.value`（恒 `undefined`）——
     不改则**只改区间会命中旧缓存**，返回上一次的结果（已补用例钉死）；
  3. `useTableFilter.isColumnFiltered` 原先按 `value` 判定 ——
     不改则区间筛选不计入「已启用 N 个筛选条件」徽标、`getActiveFilterCount()` 少算。
- ⚠️ **时区**：`YYYY-M-D` 形态一律用 `new Date(y, m - 1, d, …)` 按**本地时区**构造，
  不用 `new Date("2026-01-01")`（后者是 **UTC** 零点，在 UTC-5 这类负时区会落到前一天）。
  另：`Date` 构造函数会把越界值**静默进位**（`2026-02-30` → 3 月 2 日），
  故解析后回读分量核对，不存在的日期一律判为不可解析。
- **新增测试**：`tests/table-date-value.test.ts`（35 条，含「本地时区而非 UTC」「不存在的日期」
  「短数字不得被 `Date.parse` 宽松当成日期」等）、`tests/table-date-filter-integration.test.ts`
  （9 条，挂真实 `YdTable` 走完 下拉 → 表头 → 表 → handler 四段事件链，防「监听不存在的事件」静默 no-op）。
  证伪记录：新用例在旧实现下 **9 红 / 58 绿**（管线层），红值与我预测一致。

### 性能（YdTable · 日期筛选边界只解析一次 · 2026-10-10）

- **解析与匹配拆成两步 API**，把「不许在逐行扫描里重复解析边界」从注释约定升级为**类型约束**：
  - `resolveDateRange(range)` —— **每个筛选列调用一次**，产出 `ResolvedDateRange`
    （`constrained` / `startTime` / `endTime` / `startHasTime` / `endHasTime` / 两端的本地日键）；
  - `matchDateFilter(cellValue, resolved)` —— **逐行调用**，只接受**已解析**对象，
    单元格值只解析一次，日键惰性求值（`??=`）。
- **原因**：把边界解析写在逐行匹配里，1 万行 × 2 边界 = 2 万次正则 + 2 万次 `Date` 构造 +
  2 万次边界日键字符串拼接。`useTableDataPipeline` 现在在 fast-path **之后**、逐行扫描**之前**
  按列预解析（缓存命中时一次都不解析）。
- **证伪**：`tests/table-date-filter-resolve-once.test.ts` 用模块级调用计数钉死调用次数 ——
  把解析挪回逐行路径后，500 行 → **501** 次（预测 1+500）、两列 × 200 行 → **402** 次（预测 2+400）；
  还原后 4/4 复绿。非日期筛选 / 空 `dateRange` → **0** 次。

### 性能（YdTable · 筛选热路径惰性求值 · 2026-10-10）

- **`matchesFilter` 不再在谓词开头无条件做「字符串化 + 数值转换」**，改为**只在对应分支内**求值。
  该谓词**逐行**调用，而 `stringifyCellValue` 只有 `text` 分支用、`Number()` 只有 `number` 分支用 ——
  只启用 `number` / `date` 筛选时，原先每行都白做一次 `String()`（单元格是对象则 `JSON.stringify`），
  1 万行即 1 万次无用序列化。
- **可失败的断言**：`tests/table-data-pipeline-hotpath.test.ts`（模块 mock 计数）——
  日期筛选 500 行 / 数值筛选 500 行 / 日期+数值 300 行 → **0 次**；
  文本+数值 100 行 → **100 次**（只有文本列那次需要字符串化）；文本筛选 50 行 → 50 次（**正对照**，
  证明计数真的有效）。**证伪记录**：改动前跑该文件 **4 红 / 4 绿**，红值与预测一致
  （500 / 500 / 600 / 200）；正对照与「远程短路」「filterMethod 短路」三条本来就绿。
- **顺带修掉一条假绿用例**：`tests/use-table-data-pipeline.test.ts` 的
  `"repeated reads return the cached result reference"` 连读两次，命中的其实是 Vue `computed`
  自身的备忘，**对闭包缓存无区分力**。已补真判别器「筛选状态换成**等价新对象**触发重算后仍返回
  同一数组引用」（语义前提：`table.vue` 的 `watch(filteredData, () => treeCtx.initExpandState())`
  按 `Object.is` 比较，重算返回新数组会让树的展开状态反复重置）。
  证伪：注入 `false &&` 让 fast-path 永不命中 → 新用例 **1 红 / 40 绿**，而旧的假绿用例**仍绿**。

### 修复（YdTable · 筛选下拉区间布局 · 2026-10-10）

- **`.yd-table__filter-range` 此前只有 `--mini/--small/--large` 覆盖、没有基础规则**，
  真机 `getComputedStyle` 实测 `display: block`、`.filter-input` 无宽度约束 →
  区间两栏**上下换行**（日期 `top` 差 25px、数值筛选同样中招），`~` 分隔符孤立在第一行末。
  已补基础样式：`display: flex` + `gap` + **`min-width: 0`**
  （flex 子项默认 `min-width: auto` 等于内容固有宽度，`input` 的 `size=20` ≈ 177px 会顶住不让收缩）。
- 真机复测（Edge headless + CDP 读 `getBoundingClientRect`，探针
  `scripts/_probe-filter-range-layout.mjs`，可用 `PROBE_TABLE_CSS` 复现修复前）：

  |                    | 修复前                | 修复后      |
  | ------------------ | --------------------- | ----------- |
  | 区间容器 `display` | `block`               | `flex`      |
  | 日期两栏 `top`     | 78.8 / 104（换行）    | 76.3 / 76.3 |
  | 数值两栏 `top`     | 93 / 118（换行）      | 90.5 / 90.5 |
  | 区间输入宽         | 日期 112.3 / 数值 177 | 均 125.5    |
  | 区间下拉宽         | 220px                 | 294px       |

- ⚠️ 这是**既有缺陷**（数值筛选一直如此），修法同时改变数值筛选的布局。属**使用效果变更**。
- ⚠️ 顺带补的 `.filter-input / .filter-select { width: 100%; min-width: 0 }` 还会让**文本筛选**
  的两个控件由「参差宽」（`select` 49px、`input` 177px）变为**等宽铺满**（均 194px，下拉宽不变 220px）。
  真机实测无溢出；这是**使用效果变更**，一并记录。

### 新增

- **`YdPagination` 增加语义事件 `page-change(page, pageSize)` / `size-change(pageSize, page)`**。
  与既有 `update:currentPage` / `update:pageSize`（v-model 通道）**在同一次交互中同时触发**。
  语义通道给业务查询用，v-model 通道给受控绑定用 —— **同一件事请二选一监听，同时监听会导致重复请求**。
  改每页条数时页码会重置为 `1`，故 `size-change` 携带的 `page` 恒为 `1`。

### 修复

- **`YdCrudPage` 的 `@size-change` 是一条死接线**：`YdPagination` 从未声明该事件，
  监听器落进 `$attrs`、被当成**原生 DOM 事件**挂到根元素 → **永不触发**。
  实测后果：改每页条数后 `internalPageSize` 不变、`change` 不触发（选择器视觉上变了、数据没变）。
  现改用语义事件接线；并让 `useCrudPagePagination.handlePageSizeChange` 补发 `update:pageSize`
  （该事件在 `YdCrudPage` 上此前**声明了却不可达** —— `internalPageSize` setter 从无人调用，
  受控 prop 因此不回写、分页器会回弹旧值）。
- **`vp lint` / `vp check` 完全不读根目录 `oxlintrc.json`** → 整套 lint 规则（含 vue 插件）
  **从未生效过**。实测：一个含 `any`（本应 error）与 `console.log`（本应 warn）的 `.ts` 文件报 **0 问题**；
  把同样的规则写进 `vite.config.ts` 的 `lint` 字段后立即生效。
  配置已迁入 `vite.config.ts`，`oxlintrc.json` 删除。

- **收口 5 个「文档已承诺、但全库从未发射」的死事件**（emits 审计的延续；基线 9 → 4）：
  - `YdTable` 4 个事件在**自然完成点**补发真实 emit，由对应 composable 的**可选回调**驱动，
    不破坏既有调用方（既有调用用 2~3 参形式，新增的第 3/N 参皆可选）：
    - `cell-focus` ← `useTableKeyboard` 新增 `onCellFocus`，`focusCell` 落焦时触发；
    - `cell-validate` ← `useTableValidation` 新增 `onCellValidated`，`validateCell` 完成某格校验时触发；
    - `import` ← `useTableImport` 新增 `onImported`，`importFromString` 解析完成时触发；
    - `proxy-data-load` ← `useTableProxy` 新增 `onLoaded`，`loadData` 落库（setData/setTotal）时触发。
  - `chat-page.update-conversation` **从 API 与文档下线**：该组件是受控透传（不持有会话数据），
    无自然发射点、零消费方、零 demo。按「不造假事件」原则，不补发假事件，改为删 `Emits` 声明
    - 删 `docs/components/chat-page.md` 事件表对应行。
  - 守卫同步（两条 emit 守卫经 `pnpm guard` 串联）：`audit-emits.mjs --check`（声明 → 发射，
    查死事件）+ `check-event-listeners.js --check`（监听 → 声明，专抓 `@size-change` 这类落到
    `$attrs` 的死监听）**全绿**：164 组件 / 500 非原生监听 / 0 漂移；基线收敛到 4 条**未文档化**的
    历史遗留（`cascader::clear` / `login::tab-change` / `login-centered::captcha-click` /
    `schema-form::reset`），用户明确选择暂不处理。
  - 新增回归测试 `tests/table-dead-events-emit.test.ts`（4 例，经 `wrapper.vm` 真实挂载 `YdTable`
    并断言 `emitted()`）。全量 `vp test` 由 8190 升至 **8194 passed / 8194**，EXIT 0；
    `vue-tsc`（src / demo / docs）三项门禁均 EXIT 0。

### 变更

- **lint 生效范围收敛为库源码 `src/**`**（与既有守卫边界一致：`check-naming` 等也只扫
  `src/components` + `docs/components`）。`tests/**` / `apps/**` / `docs/**` / `scripts/**`
  暂不纳入 —— 它们在配置生效前积累了 **1427 处 `no-explicit-any`**（占全库 error 的 78%），
  一次性清理会把「启用 lint」变成全库重构。启用后 `src/**` 余 134 条 warning（0 error），作为可见债务保留。
- **删掉 7 条 oxlint 1.85 里不存在的 vue 规则**：`no-unused-emit-declarations` /
  `no-mutating-props` / `no-undef-components` / `no-useless-v-bind` /
  `require-toggle-inside-transition` / `no-multi-spaces` / `prefer-true-attribute-shorthand`。
  oxlint 1.85 的 vue 插件共 46 条规则，原配置 9 条里只有 `define-emits-declaration` /
  `define-props-declaration` 真实存在；**写在生效配置里会让 oxlint 直接
  `Failed to parse oxlint configuration file` 整体失败**（此前不生效反而掩盖了这一点）。
  「声明了但从未 emit」这类改由 `scripts/audit-emits.mjs --check` 兜底。
- 修掉 5 处 `no-explicit-any`：`use-node-interaction.ts` 的 `connectionRenderData: Ref<any[]>` →
  结构化 `ConnectionRenderItem[]`；`code-block.vue` 的 `shallowRef<any>` →
  `typeof import("highlight.js").default`；`use-mcp.ts` 的 `rpc(): Promise<any>` → 泛型 `rpc<T>()`。

### 文档

- **`stepper.md` 整页重写**：原文档描述的是一个**不存在的数字步进器**（`v-model` / `min` / `max` /
  `step` / `disabled`，事件 `update:modelValue`）。真实 `YdStepper` 是**步骤条**
  （`items` / `current` / `direction` / `clickable` / `readonly`，emit `change` / `click`），
  原 demo `<YdStepper v-model="stepperValue" />` 只会渲染空步骤条。
- **`layout-sidebar.md` 属性表整体漂移**：真实 prop 是 `menuItems` / `expandedWidth` /
  `collapsedWidth` / `activeKey`…，原文档写的 `items` / `width` / `sider-width` / `show-title`
  大多不存在；demo 的 `:items` 也因此渲染不出菜单 —— 属性表、事件表、demo 一并重写。
- `login.md` / `login-centered.md`：`@login` → `@submit`（`login` 是死监听，demo 点了没反应），事件表补全。
- `table.md`：`update:pageSize` → `update:currentPageSize`（与实现一致）。
- `pagination.md`：补「事件」章节与完整属性表；demo 的 `v-model` 修正为 `v-model:current-page`
  （组件只有 `update:currentPage`，`v-model` 不成立）。

### 门禁

- 新增 `scripts/audit-emits.mjs --check`（`pnpm guard` / `pnpm guard:emits`）+
  `scripts/emits-baseline.json`：把「`defineEmits` 声明了但全库零发射」的**死事件**钉成
  **只能收缩**的基线（当前 9 条）。已证伪：注入一个死事件 → 退出码 1。
- 新增 `tests/pagination-semantic-events.test.ts`：用**真实** `YdPagination` 挂载 `YdCrudPage`
  （既有 `crud-page.test.ts` 把 `YdPagination` 整个 stub 掉，**这正是死接线长期无人发现的原因**），
  并含「改条数只发一次 `change`」的次数断言（证伪实验确认旧接线会发 **2 次**，其中一次带过期 `pageSize`）。

> 本轮主题：**把「手写实例类型」这条门禁盲区彻底封掉**。
>
> 此前只给 4 个接口加了编译期契约。验收复查时用一次性探针**实测全部 23 个 `*Instance`**，
> 结果 **11 个有漂移** —— 而且漂移分两类，**只有一类能用类型系统抓**：
>
> - **A 类「声明了，但运行时不存在」**（高危）：消费者按类型写 `ref.value.xxx()` 能编译，
>   运行时拿到 `undefined`。→ 编译期契约可抓。
> - **B 类「运行时存在，但类型没声明」**：消费者拿不到类型。→ **类型系统抓不到**
>   （`keyof InstanceType<typeof Comp>` 混入 `$attrs` / `$props` / `DefaultKeys<…>` /
>   `keyof ComponentCustomProperties`，无法与「expose 的键」区分）→ 改用文本守卫。
>
> 本轮同时暴露并修掉了上述契约的两个能力边界（见下「方法论增量」）。

### 破坏性变更（`0.x` 内按 patch 发布）

- **`TreeInstance` 删除 4 个从未生效的数据成员**：`selectedKeys` / `checkedKeys` /
  `expandedKeys` / `indeterminateKeys`。它们**从未被 `defineExpose` 暴露过** ——
  声明里有、运行时取到 `undefined`。请改用 `getSelectedKeys()` / `getCheckedKeys()` /
  `getExpandedKeys()` / `getIndeterminateKeys()`。
- **`BackTopInstance.visible` 类型由 `Ref<boolean>` 改为 `boolean`**。组件此前**从未 expose** 它；
  本轮选择**补 expose**（而不是删声明），而实例代理解包 `ref`，故类型是**快照值** `boolean`
  （与 `TableInstance.isZoomed` 同一约定）。⚠️ 它不是响应式引用。
- **`ConversationInstance.isAtBottom: Ref<boolean>` 删除** —— 从未 expose，实际是
  `getIsAtBottom(): boolean`。
- **`SelectInstance.getValue` 由 `() => unknown` 收紧为
  `() => string | number | (string | number)[] | undefined`**（与 `props.modelValue` 实际类型一致）。

### 新增

- **`src/types/instance-contracts.ts` 覆盖范围由 4 个扩到全部 23 个 `*Instance`**。
  新增 19 个契约（`LoginInstance` / `InputInstance` / `SelectInstance` / `TextareaInstance` /
  `AutoCompleteInstance` / `PinInputInstance` / `DatePickerInstance` / `CalendarInstance` /
  `UploadInstance` / `ConversationInstance` / `ModalInstance` / `DrawerInstance` /
  `PopoverInstance` / `LoadingBarInstance` / `TabsInstance` / `BackTopInstance` /
  `LayoutInstance` / `TreeInstance` / `ListInstance`），加上原有的
  `TableInstance`（在 `table-instance-contract.ts`）共 23 个。
- **`scripts/check-instance-expose.js`（新建，已并入 `pnpm guard` → 12 项）**：
  文本层**双向**键集合比对（声明 ↔ `defineExpose`）。
  它从两个契约文件里**解析出「接口 ↔ 组件」映射**，因此「新增 `*Instance` 但忘写契约」本身也会报错。

### 修复

**A 类（声明了但运行时不存在）—— 6 处：**

| 接口                   | 假成员                                                                | 处置                           |
| ---------------------- | --------------------------------------------------------------------- | ------------------------------ |
| `TreeInstance`         | `selectedKeys` / `checkedKeys` / `expandedKeys` / `indeterminateKeys` | 删除（改用 `get*Keys()`）      |
| `ConversationInstance` | `isAtBottom`                                                          | 删除（改用 `getIsAtBottom()`） |
| `BackTopInstance`      | `visible`                                                             | **补 expose**（不是删声明）    |

**B 类（运行时存在但类型没声明）—— 13 处：**

| 接口                   | 补上的成员                                                                 |
| ---------------------- | -------------------------------------------------------------------------- |
| `ConversationInstance` | `followIfAtBottom` · `getIsAtBottom` · `preserveScroll`                    |
| `ModalInstance`        | `getDragOffset` · `getFullscreen`                                          |
| `DrawerInstance`       | `focusFirst`                                                               |
| `LoadingBarInstance`   | `getSize` · `getColor`                                                     |
| `LayoutInstance`       | `enterFullscreen` · `exitFullscreen` · `isFullscreen` · `fullscreenTabKey` |
| `TreeInstance`         | `getIndeterminateKeys`                                                     |

**签名级漂移 —— 9 处（⚠️ 这一层探针看不到，只有编译器能抓）：**

| 接口               | 声明                                           | 实现实际                                                                 | 处置                                          |
| ------------------ | ---------------------------------------------- | ------------------------------------------------------------------------ | --------------------------------------------- |
| `InputInstance`    | `focus` / `blur` / `select: () => void`        | `() => void \| undefined`（箭头简写 + 可选链的副产物）                   | 改组件为**块体**（公开契约保持 `() => void`） |
| `TextareaInstance` | `focus` / `blur: () => void`                   | 同上                                                                     | 同上                                          |
| `SelectInstance`   | `getValue: () => unknown`                      | `() => string \| number \| (string \| number)[] \| undefined`            | 对齐声明                                      |
| `TreeInstance`     | `scrollToNode: (key: string) => void`          | `(key: string) => Promise<void>`（内部要 `await nextTick`）              | 对齐声明                                      |
| `TreeInstance`     | `setSelectedKeys: (keys: string[]) => void`    | `(keys, options?) => Promise<void>`（`expandParents` / `scroll`）        | 对齐声明                                      |
| `ListInstance`     | `scrollTo: (options: ScrollToOptions) => void` | 实现多写了个冗余联合 `\| { top?, left? }`（是 `ScrollToOptions` 的子集） | 简化组件签名（行为中性）                      |

**顺带订正（同批文档/守卫）：**

- `docs/components/back-top.md` / `tree.md` / `loading-bar.md` / `list.md` 的实例方法表与实现对齐。
- `docs/components/loading-bar.md` 的 `dispose()` 行**原本就错**：它是 composable `useLoadingBar`
  的返回值，**不是组件实例方法** → 移出实例表并加说明。
- `agents.md` 的 `pnpm guard` 计数由 `10`（早已过期）更新为 `12`，并补 `check-instance-expose` 的说明。

### 验证

- `npx vue-tsc --noEmit` **EXIT 0 / 0 error**（23 个契约全部零漂移）。
- 一次性探针复测：**23 个接口 / 23 一致 / 0 漂移**。
- `pnpm guard` **12/12 全绿**；config-consumers `4234 处字段声明，1806 个字段名，2 个已知无消费者 = 基线，0 个新增`。
- **新增运行时集成测试 `tests/instance-expose-runtime.test.ts`（11 个用例）**：
  静态门禁过 ≠ 功能可用 —— 用**父组件模板 ref**（`h(Comp, { ref })` → `child.value`）真实挂载
  本轮改动的 11 个组件，逐个调用修正后的成员。断言落在「因该行为而改变」的量上
  （`focus()` 返回 `undefined` 且 `document.activeElement` 真变、`scrollToNode()` 真是 `Promise`、
  3 条回归防线断言已删的假成员 `in api === false`）。
  **⚠️ 关键陷阱：`wrapper.vm.xxx` 是假绿** —— VTU 的 `vm` 直接暴露 `<script setup>` 的 setup 状态，
  即便组件**完全没有** `defineExpose` 也能读到；这正是 `BackTopInstance.visible`
  「声明很久、`tests/back-top.test.ts` 一直绿、却从未 expose」的根因。
- **该测试的证伪实验**：删掉 `back-top.vue` 的 `defineExpose` 里的 `visible,` →
  **恰好只有 back-top 那一条红**（`expected false to be true`），其余 10 条保持绿；
  同缺陷下 `check-instance-expose.js` 点名 `BackTopInstance.visible` 且 **EXIT=1**。
  ⇒ 证明 harness 真的读 `defineExpose`（不是假绿），且运行时测试与文本守卫**交叉一致**。还原后 `diff` 为空。
- 全量回归：`vp check` **1352 文件**格式全对（0 error / 2 warning，余 2 条预存于 `check-prop-drift.js`）；
  `vp test` **400 文件 / 8182 用例**全绿；`validate:types:docs` EXIT 0。
- **新守卫的证伪实验 9/9 符合预期**（6 个红例全红 / 3 个负对照保持绿 / 每轮还原后 `diff` 核验）：
  红例 = 注入假成员、删掉已 expose 的声明、`...标识符` 展开、`...({})` 展开、漏写契约、计算键；
  负对照 = 接口内多行泛型 `Map<\n string,\n boolean\n>`、多行方法参数、`defineExpose` 加注释与调序。

### 方法论增量

- **「探针只比键集合」是能力边界，不是等价物**：本轮 7 个键集合漂移之外，
  **另有 5 个接口只有签名漂移**（`Input` / `Select` / `Textarea` / `Tree` / `List`），
  探针全报 ✅。⇒ 键集合守卫与编译期契约**必须成对存在**，不能互相替代。
- **编译器的报错不会一次列全漂移键**：`DriftedKeys` 是联合类型，TS2344 只点名其中一个
  （`InputInstance` 实际 `focus`/`blur`/`select` 三处都漂，只报了 `select`）。
  ⇒ **不能把「修完这一条就绿了」当成「只剩这一条」**，要按接口逐个打印真实类型核对。
- **一次性探针必须先拿「已知正确样本」自证**：本轮探针错了两次（先漏简写属性 `scrollToNode,`，
  再漏单行 `defineExpose`），两次都是**假阳性** —— 差点去改本来正确的代码。
  靠「4 个已被契约覆盖的接口应报 ✅」这条正对照才发现。**假阳性比漏报更危险。**
- **静态解析源码结构的守卫，必须对语法变体做穷举**：简写属性 / 单行字面量 / 展开运算符 /
  嵌套对象 / 注释 / **多行泛型** / **多行参数**。漏任何一种都会产生系统性偏差。
  本轮证伪时抓到守卫自身一个真缺陷：`...({})` 曾被**静默丢弃**（正则只认 `...标识符`）→
  注入该缺陷后守卫照样报绿。**修法 = 认不出来的段一律报错，绝不静默跳过。**
- **接口体要跟踪 `<>` 深度，对象字面量不能**：接口里方法签名会多行换行
  （`Map<\n string,\n FilterState\n>`、`foo: (\n a: number,\n) => void`），不跟踪 `<>`
  就会被换行切碎；而对象字面量里有运行时比较运算符（`if (a < b)`），跟踪 `<>` 会让深度永久卡死。
- **⚠️⚠️ `wrapper.vm.xxx` 是假绿陷阱，验证实例 API 必须用父组件模板 ref**：
  VTU 的 `vm` 直接暴露 `<script setup>` 的 setup 状态，**即便组件完全没有 `defineExpose` 也能读到**。
  ⇒ 一条断言「某实例成员可用」的用例，如果走 `wrapper.vm`，在 `defineExpose` 缺失时**照样绿**。
  唯一可靠路径 = `h(Comp, { ref: child })` 的 `child.value`（`defineExpose` 的公开代理）。
  **且 harness 本身必须先证伪**：注入「删掉 expose」的缺陷，确认该断言**真的会红** ——
  否则「11/11 通过」可能只是 11 条假绿。

> 本轮主题：**收掉此前结尾列的「记录但未修」三项** —— ① `keyboardConfig` 整组不可达；
> ② `selection-change` / `radio-change` 重复发射；③ 基线里 29 项库内遗留死配置。
> 三项都按「穷尽核实 → 判定 → 实现或删除 → 补回归测试 → 同步文档与守卫基线」走完，
> 且**每一项都做了证伪**（注入缺陷 → 确认该红的是否真的红了 → 还原）。
>
> 核心判据仍是此前提出的四分类：**A 零读取 + 功能不存在（删）· B 零读取 + 功能恒开（接线「关掉」开关）·
> C 有读取点但输入恒为字面 `undefined`（接线）· D 零读取 + 子系统整体不可达（接线或删）**。
> 本轮新增**第三类守卫误判**的识别：**透传字段**与**外部协议载荷**（见下）。

### 新增

- **`useTableKeyboard` 暴露 `isEnabled()` / `focusFirstCell()`**，供组件侧接线
  （前者决定根元素是否可聚焦，后者供「无焦点格时按 Enter 进入」）。
- **`tests/table-keyboard-wiring.test.ts`（11 例，组件级接线测试）**。**为什么必须有它**：
  `useTableKeyboard` 的单元测试在此前就一直存在且全绿 —— 因为缺陷根本不在 composable 里，
  而在「`handleKeydown` 从未被绑到任何 DOM 事件上」。单元测试测不到「有没有接线」，
  只有挂载真实组件、断言 `document.activeElement` 与 `tabindex` 才能发现。
  覆盖：默认不可聚焦（负例**带正对照**）/ `enabled: true` 时 `tabindex="0"` /
  点击单元格后 `document.activeElement === 根元素` / 未启用时不产生焦点环 /
  ArrowRight 右移 / ArrowDown 下移 / 无焦点格时方向键**不** `preventDefault` /
  **Tab 不被拦截** / Escape 退出 / Enter 进入 / `loop: true` 首列左绕末行末列。
- **`src/types/instance-contracts.ts`（新建）**：编译期契约，钉死 `DropdownInstance` /
  `SplitInstance` / `FlowChartInstance` 三个手写公开类型与组件实际 `defineExpose` 形状**逐成员一致**
  （键存在 + 类型等价 + **参数个数一致**）。复用 `table-instance-contract.ts` 的 `Equals` 惯用法。
  该文件不导出任何被消费的东西，唯一产物是 `vue-tsc` 的报错。
- `src/types/table-instance-contract.ts` 的 `Equals` / `DriftedKeys` / `AssertNoDrift` 由 `type` 改 `export type`（供新契约复用）。

### 修复

#### 1. `keyboardConfig` 整组接线（此前「未修但已标注」）

此前核实到 `handleKeydown` 被当 prop 传给 `YdTableBody` 却**从未绑定到任何 DOM 事件**。
本轮接线，并在过程中定清了此前留下的四个待定问题：

- **焦点如何进入**：单元格是普通 `<div>`，点击**不设焦点** → keydown 事件目标是 `body`，
  冒泡不到根元素。⇒ 绑定改到 `table.vue` 的**根元素**（不是 body 内部），
  并在 `handleCellClickWithFocus` 里 `focus()` 根元素。**焦点进入是接线的必要条件**。
- **`enabled` 默认值改为 opt-in（`=== true`）**：原判 `!== false`（默认开），但那条路径
  从未接线 → 「默认开」只是纸面语义。若保持默认开，接线后所有用户的方向键 / 滚动都会被拦。
- **刻意不处理 `Tab`**：吞掉 Tab 会让表格变成**键盘陷阱**（WCAG 2.1.2），用户无法再用 Tab 离开。
  标准 grid 语义是「Tab 进出、方向键在内部移动」。⇒ 删掉整个 `case "Tab"`。
- **子控件放行**：容器 `@keydown` 会收到内联编辑器 / 表头按钮冒泡上来的事件 →
  用 `target.closest("input, textarea, select, button, a[href], [contenteditable]")` 在最前面放行。
- **无焦点格时方向键一律不 `preventDefault`**（只有 Enter 会 `focusFirstCell()`），
  避免「没进导航态却吞掉页面滚动」。

**同步更新了两个「把缺陷写成期望行为」的既有测试文件**（它们断言的是旧语义）：

- `tests/composables-max.test.ts`（`use-table-keyboard — uncovered branches`）：
  4 例用 `setup()` **不传 config**，即依赖旧的「未配置 = 默认开」。改为显式
  `config: { enabled: true }`，并补 1 例**负例正对照**（未开启时方向键不被拦截）。
- `tests/ts-branch-push-3.test.ts`（`useTableKeyboard branch coverage`）：
  2 例断言「`Tab` 横向移动焦点 + 跨行环绕」。该行为不仅**从未在组件里可达**
  （handler 没绑 DOM），而且**接上去就是键盘陷阱**。改为断言**新语义**
  （`Tab` / `Shift+Tab` 焦点不动、`preventDefault` 不被调用），并把原本由它们覆盖的
  `moveFocusRight` / `moveFocusLeft` **跨行环绕分支**改用 `ArrowRight` / `ArrowLeft` 保留覆盖。

#### 2. `selection-change` / `radio-change` 重复发射

`use-table-selection.ts` 内部 emit 一次，`use-table-selection-handlers.ts` 的 wrapper **又 emit 一次**
→ 一次成功勾选收到 **2 条**完全相同的事件；被 `disabled` / `beforeCheck` 拦下的点击
composable 提前 return（不发），wrapper 却**无条件照发 1 条**（payload 是未变化的集合）。

修法 = **发射点唯一原则**：事件必须在「真的知道状态变了没有」的那一层（`useTableSelection`）发射，
包装层只做委托。wrapper 删掉 `emit` 参数与 `isAllChecked` / `selectedKeys` / `radioValue`
三个「不再需要读」的状态入参（函数签名由 2 参变 1 参）。
`tests/table-config-consumers.test.ts` 从「取最后一次 payload」升级为 `toHaveLength(1)`，
并新增 describe「YdTable 选择事件发射点唯一」3 例（勾选 1 条 / 全选 1 条 / `beforeCheck` 拦下 **0 条**）。

#### 3. `CheckConfig.showIndeterminate` 接线

`tree-node.ts` 的 `checkbox.indeterminate` 此前恒被写入 → 开关无效。
接线后 `visibleIndeterminate = showIndeterminate && isIndeterminate`，三处消费点统一改用它
（`checkboxRef.indeterminate` 赋值 / `watch` 源 / `slots.checkbox` 的 `indeterminate` 入参）。
⚠️ 只影响**渲染**，不改 `checkedKeys` 的实际状态。

#### 4. 四个实例接口与实现对齐（类型撒谎）

`src/components/types.ts` 里这些接口是**手写**的公开类型，`validate:types` 只保证自身语法合法，
不会发现它们与实现脱节 —— 按类型写能编译，运行时拿到 `undefined` 或行为完全不同：

| 声明（旧）                                                                       | 实现实际                                                            |
| -------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| `DropdownInstance.isOpen: Ref<boolean>`                                          | `getVisible: () => boolean`                                         |
| `SplitInstance.isCollapsedFirst/Second: ComputedRef<boolean>`                    | `getCollapsedFirst/Second: () => boolean`                           |
| `FlowChartInstance.exportPng/exportSvg: () => void`                              | `() => Promise<boolean>`                                            |
| `FlowChartInstance.layoutNodes/applyForceLayout/applyCircularLayout: () => void` | `() => FlowNode[]`                                                  |
| `FlowChartInstance.getSelectedNodes/getSelectedConnections: () => FlowNode[]`    | `() => string[]`（实为 **id 数组**）                                |
| `FlowChartInstance.addNodeFromStencil: (stencilNode: unknown) => void`           | `(template: StencilNode, x: number, y: number) => FlowNode \| null` |
| `FlowChartInstance.pasteClipboard: () => void`                                   | `() => string[]`                                                    |
| `FlowChartInstance.importJSON: (json: string) => void`                           | `() => void`（**参数从未被读取**，实际是弹文件选择器）              |
| `FlowChartInstance.clipboardHasContent`                                          | `getClipboardHasContent`                                            |
| `FlowChartInstance.canUndo` / `canRedo`                                          | `getCanUndo` / `getCanRedo`                                         |
| `FlowChartInstance.isVirtualRendering`                                           | `getIsVirtualRendering`                                             |

其中 `importJSON` 最典型：文档与类型都说「传入 JSON 字符串即可导入」，实现却是零参的
`handleJsonImport`（打开文件对话框）—— 传进去的字符串被**静默丢弃**。
已对齐实现并在 JSDoc 注明「需要从内存字符串导入请直接用 `useJsonSerializer().deserialize()`」。
`flow-chart/README.md` 与 `docs/components/flow-chart.md` 的过期返回类型注释（`// string[] | null`）同步修正。

#### 5. `table/README.md` 虚构 composable 入口

文档写 `import { useTableKeyboard } from "yd-admin/composables"` —— 该子路径在
`package.json` 的 `exports` 里**根本不存在**，`src/composables/index.ts` 也不含任何 `useTable*`。
⇒ 改为 23 行「职责表」并加 `::: warning 它们不是公开 API :::` 块（按图索骥会直接 import 失败）。

### ⚠️ 破坏性变更（基线 29 → 2）

`config-consumers-baseline.json` 从 **29 项收缩到 2 项**。逐项核实后分四类处置：

**A. 真删除（基线 22 项 + 顺带 1 项非基线）** —— 零读取且功能不存在，按旧写法写会**在 `vue-tsc` 阶段报错**：

| 已删除                                                                                                  | 理由                                                                                                                                                                                                                   |
| ------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `TableRow.__expanded` / `__level` / `__children`                                                        | 树形实际用 `_treeLevel` / `_treeParentKey` / `_treeIsLeaf` / `_treeExpanded`（保留 `__key` / `__virtualIndex`）                                                                                                        |
| `TableRow<T>` 的**类型参数 `T`**（非基线项，顺带）                                                      | 它此前只被 `__children?: TableRow<T>[]` 使用，该字段删除后已无作用；而 `TableRow<MyRow>` 会让人误以为行字段被约束成 `MyRow`，**实际不产生任何约束**。需要行类型请用 `TableColumn<T>` 的 `render(value, row: T, index)` |
| `PaginationConfig.pageSizeRender`                                                                       | 无渲染点                                                                                                                                                                                                               |
| `ModalConfig.okLoading` / `DrawerConfig.nested`                                                         | 无读取点                                                                                                                                                                                                               |
| `MenuItem.defaultOpen`                                                                                  | 无读取点                                                                                                                                                                                                               |
| `TabsProps.persistHandler`                                                                              | 无读取点                                                                                                                                                                                                               |
| `RouteMeta.tabAffix`、`CreateRouterOptions.publicPath` / `notFoundPath`、**整个 `ResolverConfig` 接口** | 无读取点（`ResolverConfig` 三个成员全无消费者，连同接口与 `src/router/index.ts` 的导出一并删）                                                                                                                         |
| `BaseFieldSchema.colProps` / `GroupSchema.defaultCollapsed`                                             | 无读取点                                                                                                                                                                                                               |
| `FormValidateResult.failedFields`                                                                       | 无读取点                                                                                                                                                                                                               |
| `DataZoomOptions.maxSpan`                                                                               | 无读取点                                                                                                                                                                                                               |
| `TreeConfig.parentField` / `hasChildField`、`SelectConfig.highlightCurrentRow`、`DragConfig.onDrag`     | 无读取点                                                                                                                                                                                                               |

**B. 接线（1 项）**：`CheckConfig.showIndeterminate`（见上）。

**C. 改名对齐（4 项，非删除）**：`DropdownInstance.isOpen`、`SplitInstance.isCollapsedFirst` /
`isCollapsedSecond`、`FlowChartInstance.clipboardHasContent` —— 基线点的是**旧名**，
实现早已用 `getXxx` 形态，属「声明未跟上改名」。

**D. 有意保留（2 项，**不是**待办）** —— 它们是守卫的**已知结构性盲区**，删掉才是错的：

- `FormRuleExtra.whitespace`：整对象透传给 `async-validator`，**无属性读取 → 实际生效但守卫看不到**。
- `McpTool.inputSchema`：由 MCP 服务端下发的**外部协议载荷**，删掉会让类型与真实载荷不符。

⇒ `scripts/check-config-consumers.js` 头部新增「第三类已知误判：数据形状字段 / 透传字段」，
判据 = **「这个字段是『我们承诺的行为』还是『我们搬运的数据』？」**
两条保留项均补 `@remarks` 说明，避免后人当死配置误删。

### 顺带修复（核实过程中发现）

- `tests/tree-deep.test.ts` 有一例名为 `"highlightCurrentRow highlights active node"` 的测试，
  标题指向一个**已被删除的配置**（`SelectConfig.highlightCurrentRow`），实际断言的是
  `defaultSelectedKeys` 产生的 `--selected` 类 —— **用例名撒谎**。已改名并新增
  `"checkConfig.showIndeterminate 默认开、可关（此前接线）"`（含 `expect("indeterminate" in el)` 防假绿）。

### 证伪记录（逐条注入缺陷 → 跑 → 记录哪条红 → 还原）

| 注入的缺陷                                                      | 结果                                                                 |
| --------------------------------------------------------------- | -------------------------------------------------------------------- |
| 根元素删掉 `:tabindex`                                          | ✅ 红：`enabled: true` 时无可聚焦属性                                |
| `handleCellClickWithFocus` 不调 `focus()`                       | ✅ 红：`document.activeElement` 不是根元素                           |
| `isEnabled` 改回 `!== false`（默认开）                          | ✅ 红：未配置时方向键被 `preventDefault`                             |
| wrapper 恢复 `emit`（原缺陷形态）                               | ✅ 红 3 例：`selection-change` 变 2 条 / `beforeCheck` 拦下仍发 1 条 |
| `showIndeterminate` 恒 `true`                                   | ✅ 红：`false` 时仍写 `indeterminate`                                |
| `instance-contracts.ts` 换回旧声明（`isOpen: Ref<boolean>` 等） | ✅ 红：TS2344 逐个报出漂移键名                                       |

还原核验：涉及文件逐一 `grep -c` 均回到预期值；`npx vue-tsc --noEmit` **EXIT=0 / 0 error**。

### 验证

- `pnpm check`（`vp check && pnpm guard`）**完整通过**：格式 `All 1348 files are correctly
  formatted`，lint **0 error / 2 warning**（余 2 条均在 `scripts/check-prop-drift.js`，
  属**预存**，非本轮引入）。
- `pnpm guard` **11/11 全绿**；config-consumers 输出
  `4226 处字段声明，1797 个字段名，2 个已知无消费者 = 基线，0 个新增`。
- `npx vue-tsc --noEmit` 零 error（含新契约文件）；`validate:types:demo` 零 error。
- `vp test` **399 文件 / 8171 用例全绿**（对比此前基线 398/8147：**+1 文件、+24 用例**）。
- `vp pack --clean` **82 files / 3.59 MB**，磁盘实为 **82**（= 报告数，本次 `--clean` 已清干净）。
- `validate:exports` ✅ / `validate:size` ✅（82 files / 3504.96 kB raw / 789.63 kB gz，
  较此前基线的 3500.67/786.88 微增 —— 来自 `components/types.ts` 的实例类型对齐与新契约）。

### 附带：清掉了仓库预存的格式债

`vp check` 报出 **19 个**格式问题文件，**逐个单跑确认全部为真**（判据：同目录
`check-tokens.js` / `check-naming.js` 同为 CRLF 却未被报 → 不是行尾假阳性）。
对 19 个**显式路径** `--fix`（**不是**全库 `--fix` —— 那会改写全库行尾），
逐个 `diff` 审查确认**纯格式**（表格对齐 / 换行 / 引号 / JSON 单行化），
并逐文件核验 **CRLF 数 == 总行数**（行尾零污染）。
其中 7 个是本轮改动文件；另外 12 个是此前明确「未动」的预存问题 ——
本轮一并修掉，使 `pnpm check` 的格式步骤转绿（此前长期为红，而它是验证链第一步）。

> 本轮主题：**消灭 YdTable 里「声明了但不生效」的配置**，并加一道守卫防复发。
> 起因是此前遗留的「5 个死配置」待决策项；穷尽复核后发现实际是
> **11 个字段 + 3 个非字段缺陷**，且原清单漏掉了最严重的一类。
> 完整核实过程与判据见 [`docs/analysis/table-config-audit-2026-10-09.md`](./analysis/table-config-audit-2026-10-09.md)。

### 新增

- **表级 `checkboxConfig` / `radioConfig` 两个 prop**（配合 `checkboxColumn` / `radioColumn`）。
  此前 `table.vue` 给 `useTableSelection` 传的是**字面 `undefined`**，注释写着
  「Will be passed via column config」—— 那个 TODO 从未实现。后果是
  **`disabled`（禁用行选择）/ `beforeCheck`（勾选前拦截）两个文档功能根本不存在**，
  `RadioConfig.disabled` 同理，且全程零警告。
  复选框/单选框列由布尔 prop 开关、**不在 `columns` 数组里**，所以配置只能在表级给。

- `scripts/check-config-consumers.js`（已接入 `pnpm guard`，共 11 项）：扫描 `src/**` 所有
  `interface` 的顶层字段，要求「声明处之外至少 1 个读取点」（**先剥注释** ——
  否则注释里的谎言本身就成了消费）。库内历史遗留 29 项写入基线
  `config-consumers-baseline.json`，**只允许收缩**（同 `check-naming` 的做法）。
  新增 `guard:config` / `guard:config:update` 两个 script。

- `tests/table-config-consumers.test.ts`（9 例）。**为什么必须有行为测试**：新守卫只能抓
  「零读者」，抓不到「有读者、输入恒 `undefined`」这一类（需要数据流分析）——
  本轮最严重的缺陷恰属后者。

### 修复

- **`checkboxConfig.showAll` 从不生效**：全选复选框恒渲染，缺的是「关掉」的开关。
  接线后 `showAll: false` 只关表头全选，**行复选框保留**（不是关掉整列）。
- **`editConfig.showInsertStatus` 从不生效**：`td--inserted` 恒渲染。接线后可用 `false` 关闭。
  ⚠️ 只拦**渲染**，`markInserted` 记录的行 key 仍由 `getInsertedRows()` / `getEditRecords()` 返回
  —— 关高亮不等于抹掉「这是新增行」这个事实。
- `useTableSelection` 的 `checkboxConfig` / `radioConfig` 改为 `MaybeRefOrGetter`。
  原本在 setup 里 `const { checkboxConfig } = options` 解构 → 拿到的是**快照**，
  父组件之后替换 `disabled` / `beforeCheck` 函数永远看不到。组件侧改为传
  `() => props.checkboxConfig`。

### ⚠️ 破坏性变更（删除从未生效的字段）

以下字段在 `types.ts` 里声明、在文档里被写成可用功能，但**整条链路零读取**。删除后
按旧写法写会**在 `vue-tsc` 阶段报错**（好过静默失效）：

| 已删除                                         | 替代 / 理由                                                                                                                          |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `Column.defaultSortOrder`                      | 表级 `defaultSort: { key, order }`（本就在用，功能完整、有测试）——再实现逐列入口等于制造第二套入口                                   |
| `Column.checkboxConfig` / `Column.radioConfig` | 改为表级 `checkboxConfig` / `radioConfig`（原声明错位：复选框列不在 `columns` 里）                                                   |
| `Column._rowSpan`                              | 无替代。注释声称「由组件内部计算」，实测多级表头跨行用的是**局部对象**（`table-header.vue:531/534`），从未写回列定义 —— 注释也是假的 |
| `EditConfig.editLock`                          | 无替代。「不并发编辑」是现状（单个 `editingCell` ref），不存在可关的开关；唯一有意义的值 `false` 需要另一套多编辑器架构              |
| `KeyboardConfig.editOnNavigate`                | 无替代。见下                                                                                                                         |

### ⚠️ 未修但已标注：`keyboardConfig` 整组不可达

核实过程中发现：`useTableKeyboard` 的 `handleKeydown` 被 `table.vue` 当作
`keyboardHandleKeydown` prop 传给 `YdTableBody`，但 **`table-body.vue` 从未把它绑定到任何
DOM 事件上**（全库 grep 只有「传入」与「声明 prop」两处，没有任何 `@keydown`）。
⇒ 方向键 / Enter / Tab / Escape 都不触发，`enabled` / `loop` / `enterAction` 在组件内
**同样观察不到效果**。

第一版实现曾把 `editOnNavigate` 接进 `handleKeydown`，核实后**回退并删除该字段** ——
给一个不可达的 handler 再挂一条配置，只会制造第二条「读得到但跑不到」的路径。

修它需先定清：焦点如何进入（点击单元格目前**不**设焦点）、根元素是否 `tabindex`、
单元格 a11y role、`preventDefault` 作用范围（`enabled` 实际默认是**开**，与文档写的
`false` 相反）。属子系统级改动，已在 `types.ts` 的 `KeyboardConfig` 与文档中留显式警告。

### 文档

- `docs/components/table.md`：修正 `EditConfig` / `KeyboardConfig` / `Column` 三张表；
  新增表级 `checkboxConfig` / `radioConfig` 两行；`showInsertStatus` 的「仅登记，未参与渲染」
  已过时（功能一直在渲染，只是关不掉）→ 改为准确描述；顶部加迁移警告块。
- `table/README.md`：**Props 表此前列出 7 个组件里根本不存在的 prop**
  （`sortConfig` / `filterConfig` / `exportConfig` / `tooltipConfig` / `contextMenuConfig` /
  `columnResizeConfig` / `fixedConfig`），另有 `field`（真名 `key`）、
  `editor?: "text" | "number"`、`type?: … | "expand"`、composable 数量 16（实际 23）等错误
  → 重写为「分组入口 + 指向 `docs/components/table.md`」，不再复制整张表（消除漂移源）。

### 记录但未修（留给独立立项）

- **`selection-change` / `radio-change` 重复发射**：`use-table-selection.ts` 内部发一次，
  `use-table-selection-handlers.ts` 的 wrapper **又发一次** → 一次成功勾选收到 **2 条**完全相同的事件；
  被 `beforeCheck` 拦下的点击**仍会发 1 条**（payload 是未变化的集合）。
  它有自己的契约决策（emit 该归哪一层）与独立测试，本轮不动；
  新测试**改用可观察状态断言**（`selection.getRow()`），避免把「发 2 条」固化成期望行为。

### 证伪记录（逐条注入缺陷 → 跑 → 记录哪条红 → 还原）

| 注入的缺陷                                          | 结果                                                                        |
| --------------------------------------------------- | --------------------------------------------------------------------------- |
| `checkboxConfig` 改回字面 `undefined`（原缺陷形态） | ✅ 红 3 例：`disabled` 行未置灰 / `beforeCheck` 未被调用 / 换 prop 后不生效 |
| `showAllCheckbox` 改成恒 `true`                     | ✅ 红 1 例：`showAll: false` 仍渲染全选                                     |
| 去掉 `showInsertStatus !== false` 守卫              | ✅ 红 1 例：`showInsertStatus: false` 仍渲染 `td--inserted`                 |
| getter 换成裸值（快照，丢响应性）                   | ✅ 红 1 例：挂载后替换 `checkboxConfig` 不生效                              |
| `headerProps` 不转发 `checkboxConfig`               | ✅ 红 1 例：`showAll: false` 仍渲染全选                                     |

还原核验：四个文件逐一 `grep -c` 均回到 1；重跑本文件 9/9 绿。

### 已知守卫盲区（写进脚本头部，避免误以为「全覆盖」）

1. **常见词字段名**：判据是 `\b<名>\b` 计数，`type` / `order` / `key` / `disabled` /
   `showAll` 这类名字会被无关命中淹没。实证：`Column.type` **是活的**（4 处读取），
   本轮一度打算连它一起删，全库 grep 后撤回。
2. **「有读者、输入恒 `undefined`」**（即本轮 C 类）：静态判定需要数据流分析，做不到，
   只能靠行为测试兜底。

**结论：守卫过了 ≠ 配置都生效了。**

> 本轮主题：**`useTableProxy` 服务端模式的三个 P1 缺陷**（重复请求 / 卸载后仍请求 / 乱序覆盖）。
> 三条都是运行时行为修正，`proxyConfig` 用户可直接受益；非 proxy 用户不受影响。

### 修复

- **⚠️ 改 `pageSize` 会发出两次参数完全相同的请求**。
  根因：`use-table-data-pipeline` 的 `handlePageSizeChange` 先写 `localPageSize`
  再**同步**写 `currentPage = 1`，而 `useTableProxy` 用**两个独立 watcher**分别监听这两者
  → 同一 tick 各触发一次。修法：合并为 `watch([currentPage, localPageSize], debouncedLoad)`，
  靠 Vue 的批处理收敛成一次回调。

  实测：`pageSize` 从 10 改到 50，修复前 `请求次数=2`（两次参数完全一致），修复后 `=1`。

  ⚠️ 附带的行为变化：改 `pageSize` 现在也走 `debounce`（此前该分支绕过防抖、立即请求）。
  设了 `debounce` 的项目会看到这一次请求被延迟到防抖窗口结束 —— 与翻页/排序/筛选一致。

- **⚠️ 组件卸载后防抖计时器仍会到期并发请求**。`useTableProxy` 缺 `onUnmounted` 清理，
  卸载前 100ms 内改过分页 → 计时器到期仍会打接口。修法：`onUnmounted` 里清掉计时器，
  并把请求序号 +1 让在途请求的结果失效（不再往已销毁组件的状态里写数据）。

- **⚠️ 乱序返回时慢的旧请求会覆盖新请求的结果**。没有请求序号，用户翻到第 3 页后
  第 2 页的响应后到 → 界面停在第 2 页的数据上。修法：每次发起 `const seq = ++requestSeq`，
  `await` 之后 `if (seq !== requestSeq) return` 丢弃整批结果。

  附带修掉一个更隐蔽的：**`finally` 里也必须判 seq**。否则旧请求返回时会关掉
  **新请求**的 `loading` —— 界面闪一下「加载完成」，而新请求其实还在飞。
  实测（旧请求先返回）：修复前 `proxyLoading = false`，修复后仍为 `true`，直到新请求落地。

### 内部

- 新增 `tests/use-table-proxy-lifecycle.test.ts`（5 例）。**为什么必须新开一个文件**：
  原 `tests/use-table-proxy.test.ts` 只断言 `toHaveBeenCalledWith`（**不断言调用次数**），
  也不测卸载与乱序返回 —— 上面三个缺陷都能在它 12 例全绿的情况下存在。
  判据：**验证「不该发生的事」必须断言次数 / 序列，而不是「调用过」**。
- 新用例的每个「不该发生」断言都带**正对照**，否则「没发生」可能只是因为前置条件
  压根没建立：卸载用例先断言 `vi.getTimerCount() === 1`（证明计时器确实挂上了）；
  竞态用例先断言 `query` 确实被调用了 2 次（证明真有两个在途请求）。

### 证伪记录（逐条还原 → 跑 → 记录哪条红）

| 还原哪一处                             | 结果                                                                                                                                  |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| 拆回两个独立 watcher                   | ✅ 红 2 例，均为 `expected 1 times, but got 2 times`；其余 3 例保持绿                                                                 |
| 去掉 `onUnmounted` 里的 `clearTimeout` | ✅ 红 1 例，`expected 1 to be +0`（卸载后 `getTimerCount()` 仍为 1）                                                                  |
| 去掉两处 `seq` 判定 + `finally` 守卫   | ✅ 红 2 例：`expected [ 'NEW', 'OLD' ] to deeply equal [ 'NEW' ]`（覆盖新结果）与 `expected false to be true`（loading 被旧请求关掉） |

> 本轮主题：**YdTable 结构优化（阶段 1）+ 修正一处大规模类型契约漂移**。
> ① 为 table 加独立子路径入口，非 table 用户 gzip 体积 68.47 → 23.96 kB；
> ② `defineExpose` 追加 12 个分组视图；
> ③ 发现并修正 `TableInstance` 与实现脱节的 24 处签名，并加编译期守卫防复发。

### ⚠️ 破坏性变更（仅类型层，运行时行为不变）

- **`TableInstance` 修正 24 处与实现不符的签名**。该接口是手写的，此前从未与组件实际
  `defineExpose` 对齐过 —— 按旧类型写代码能编译，运行时行为完全不同：

  | 旧声明                                                          | 实际                                                                   |
  | --------------------------------------------------------------- | ---------------------------------------------------------------------- |
  | `validateAll: () => Promise<boolean>`                           | `() => ValidationError[]`（**同步**返回，`await` 得到的是数组）        |
  | `validateRow(row)` / `validateCell(row, col)`                   | 均以 `rowIndex: number` 开头，返回 `ValidationError[]`                 |
  | `getCellErrors(row, col) => string[]`                           | `(rowIndex, col) => ValidationError[]`                                 |
  | `startRowEdit(row)` / `cancelRowEdit(row)` / `saveRowEdit(row)` | `startRowEdit(rowIndex: number)` / 后两者**无参**                      |
  | `focusCell(row, col)` / `startEdit(row, col)`                   | `focusCell(rowIndex, col)` / `startEdit()`（**无参**，编辑当前聚焦格） |
  | `pickAndImport(file: File) => Promise<void>`                    | `() => Promise<TableRow[]>`（**无参**，组件自开选择器）                |
  | `importFromString(data)`                                        | `(content: string, type: "csv" \| "json") => TableRow[]`               |
  | `isZoomed: () => boolean`                                       | `boolean`（组件暴露 `Ref`，实例代理已解包）                            |
  | `filterStates: Ref<...>`                                        | `getFilterStates: () => Record<string, FilterState>`                   |
  | `loadData(data: unknown[]) => void`                             | `() => Promise<void>`（**无参**，走 `proxyConfig` 服务端查询）         |
  | `setSelection(rows: unknown[])`                                 | `(keys: (string \| number)[])`（**行 key，不是行对象**）               |
  | `exportToCSV/Excel/JSON: () => void`                            | 均接受可选 `customFilename?: string`                                   |
  | `getData/getDisplayData/setData` 用 `Record<string, unknown>[]` | 实际是 `TableRow[]`                                                    |

  最危险的是 `isZoomed`：旧类型 `() => boolean`，实际是布尔值 → `t.isZoomed()` 直接抛
  「isZoomed is not a function」。以及 `startRowEdit(row)`：传对象进去，实现按 `rowIndex`
  索引，会**静默编辑到错误的那一行**。

### 新增

- **`yd-admin/data-display/table` 子路径入口**。table 是 `data-display` 内体积最大的单体
  （23 个 `use-table-*` composable），此前未拆包。实测：`dist/data-display-*.js`
  **319.97 kB → 115.76 kB**，gzip **68.47 → 23.96 kB**（-65%）；table 独立成
  `table-*.js`（205.01 kB / 45.07 kB gz）。`data-display/index.ts` 仍原样导出 `YdTable`，
  **现有用法零影响**。

  ```diff
  - import { YdTable } from "yd-admin/data-display"        // 仍可用
  + import { YdTable } from "yd-admin/data-display/table"  // 只拉 table
    import { YdCard }  from "yd-admin/data-display"        // 不再连带 table
  ```

- **`defineExpose` 追加 12 个分组视图**（纯追加，46 个扁平方法全部保留且未改名）：
  `selection` / `edit` / `rows` / `cols` / `sort` / `filters` / `tree` / `validation` /
  `keyboard` / `export` / `import` / `view`。每个成员与对应扁平方法是**同一函数引用**
  （`t.selection.clear === t.clearSelection`），仅用于按域发现 API。

  ```ts
  tableRef.value.selection.getRows(); // === getSelectedRows()
  tableRef.value.edit.getModified(); // === getModifiedRecords()
  tableRef.value.rows.set(next); // === setData(next)
  ```

  ⚠️ 分组名**不得与 prop 同名**：数据域叫 `rows`、列域叫 `cols`，因为 `data` / `columns`
  已被 prop 占用 —— 同名会让实例类型变成 `TableRow[] & {...}` 这种交集，
  消费者写 `t.data.map()` 能编译、运行时报错。

### 修复

- **`getFilterStates` 与 `filters.getStates` 统一为同一函数引用**（原先两处各写一个
  箭头函数，`t.getFilterStates !== t.filters.getStates`，「指向同一实现」无从断言）。

### 内部

- 新增编译期契约 `src/types/table-instance-contract.ts`：用严格相等
  （`(<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2)`）逐成员比对
  `TableInstance` 与 `InstanceType<typeof YdTable>`，**零漂移才算过**。比双向 `extends`
  更严 —— 后者会放过「参数个数不同但互相可赋值」这类漂移（`loadData` 正是如此）。
  该文件不导出任何被消费的东西、不被任何模块导入，唯一产物是 `vue-tsc` 的报错；
  放在 `src/` 下是因为主 `tsconfig.json` 的 `include` 只有 `["src", "docs/.vitepress/theme"]`，
  `tests/**` 不在其中 —— **「在测试里写断言」根本拦不住类型漂移**。
- 新增 `tests/table-expose-groups.test.ts`（3 例）：分组存在性 / 成员与扁平方法引用相等 /
  分组覆盖全部方法（未覆盖者须显式登记）。用引用相等而非「是函数」，
  因为后者区分不出「指向另一个同签名的函数」。

### 证伪记录

| 实验                                            | 预期         | 结果                                                                                    |
| ----------------------------------------------- | ------------ | --------------------------------------------------------------------------------------- |
| `validateAll` 改回 `() => Promise<boolean>`     | 类型检查变红 | ✅ 红，错误信息直接点名 `"validateAll"`                                                 |
| `loadData` 改回 `(data: unknown[]) => void`     | 类型检查变红 | ✅ 红，点名 `"loadData"`（普通 `extends` 会漏掉这条）                                   |
| `filters.getStates` 指向 `getActiveFilterCount` | 分组测试变红 | ✅ 红，报 `filters.getStates !== getFilterStates`；覆盖测试保持绿（两条断言测不同性质） |
| 新增 `zzFakeFlatMethod` 但不进分组              | 覆盖测试变红 | ✅ 红，报 `["zzFakeFlatMethod"]`                                                        |
| 分组名沿用 `data` / `columns`                   | 类型检查变红 | ✅ 红，实例类型变成 `TableRow[] & {...}`                                                |

> 本轮主题：**YdTable 数据回传 API 对齐主流组件库**。把上一轮新增的 `syncData` 开关去掉，
> 改为 Vue 原生的 `v-model:data` 语义；并补上 `dataIsolation` 解决「嵌套引用共享导致父子
> 静默不一致」这个真实缺陷。

### ⚠️ 破坏性变更

- **移除 `syncData` prop**。此前引入的布尔开关在主流组件库里没有对应物：
  antd / Element / PrimeVue 一律是「绑了 `v-model:xxx` 就是双向，不绑就是单向」，
  不需要额外开关。现在**直接绑 `v-model:data`（或监听 `@update:data`）即可**：

  ```diff
  - <YdTable v-model:data="rows" :columns="columns" sync-data />
  + <YdTable v-model:data="rows" :columns="columns" />
  ```

  内部改为「emit 前检查 `vnode.props["onUpdate:data"]` 是否存在」——未绑定时不触发，
  也不产生拷贝开销。`update:data` 事件名本身未变。

### 新增

- **`dataIsolation?: 'shared' | 'deep'` prop（默认 `'shared'`）**：控制内部副本的拷贝深度。
  - `'shared'`：维持浅拷贝（只复制顶层行对象），嵌套对象 / 数组与父组件共享引用，
    对齐 antd / vxe-table / PrimeVue 的通行契约 —— 父组件须用不可变更新。
  - `'deep'`：递归深拷贝，两侧完全隔离，就地修改嵌套字段不再互相影响。
- 新增模块 `components/data-display/table/clone-rows.ts`（`deepCloneRows`）：递归剥掉
  Vue 响应式代理后复制所有容器；`Date` / `RegExp` / `Map` / `Set` / `ArrayBuffer` /
  循环引用按 `structuredClone` 语义还原；类实例保留原型；稀疏数组的洞原样保留；
  遇到函数 / DOM 节点等不可复制值时**保留原引用并标记降级**，而不是让整份数据拷贝失败。
  （`structuredClone` 不能直接吃 Vue 的响应式 `Proxy`，实测抛 `DataCloneError`。）

### 修复

- **⚠️ 嵌套引用共享导致「数据变了但界面没变」**：内部副本是浅拷贝，父组件对嵌套字段做
  就地修改（`row.children.push(...)`）会**静默穿透**进组件内部；而内部是 `shallowRef`
  - 非深度 watch，感知不到变更 → 表格不重渲染，父子状态静默不一致。
    **对照实验**（同一份树形数据）：改顶层字段 `data[0].name` 不穿透（浅拷贝挡住）；改嵌套
    `data[0].children.push(...)` 后内部 `getData()` 的 `children.length` 由 1 变 2，但 DOM
    行数不变。`dataIsolation="deep"` 可彻底消除该缺口；默认 `'shared'` 保留契约行为
    （对齐主流），并在文档中明确写出。
- `getData()` 的拷贝深度现在跟随 `dataIsolation`（原先恒为浅拷贝）。

### 测试

- 新增 `tests/table-data-isolation.test.ts`（13 例）：`deepCloneRows` 单元 7 例（嵌套复制 /
  `Date`·`RegExp`·`Map`·`Set` 原语义 / 循环引用 / `NaN`·`Infinity`·`undefined` / 类实例原型 /
  函数降级 / 稀疏数组）+ `dataIsolation` 集成 6 例（shared 穿透契约、shared 顶层不穿透、
  deep 嵌套隔离、deep 的 `getData()` 隔离、deep 的回抛载荷隔离、deep 编辑链路完整）。
- `tests/table-edit-sync.test.ts`：`syncData` 相关 3 例改为「绑定 `update:data` 即双向」。
- **证伪记录**：① 把 `deriveRows` 的 deep 分支短路成浅拷贝 → 3 条 deep 隔离用例立刻红
  （`expected 2 to be 1`），shared 与单元用例不受影响；② 反向短路成永远深拷贝 → shared
  契约用例红（引用断言失败）。两轮证伪确认断言能区分两种模式。另发现原「deep 编辑写回」
  用例**两轮证伪都不红**（只断言写回的话浅拷贝下同样成立，属恒真断言）→ 补上「嵌套仍隔离」
  断言后才具备区分能力。

> 本轮主题：**YdTable 单元格编辑的数据回传链路修复 + 双向同步能力**。全部结论均由
> 真实组件 `mount` 实测得到（不是读代码推断），并逐条做了证伪实验。

### 新增

- **`syncData` prop（默认 `false`）与 `update:data` 事件**：开启后任何内部数据变更
  （单元格编辑、行拖拽、插入、删除、`setData()`、代理加载）都会回抛最新完整数组的
  **浅拷贝**，配合 `v-model:data` 即可让绑定变量自动跟随。内部通过「最近一次由 props
  派生的数组引用」区分外部变更与内部编辑，前者不回抛，因此不会形成
  `props → 内部 → emit → props` 更新回环（已用测试断言回抛恰好一次）。
- **数据读取方法**（`defineExpose`）：`getData()`（全量浅拷贝，未排序/筛选/分页/树扁平化）、
  `getDisplayData()`（当前显示顺序）、`setData(rows)`、`getModifiedRecords()`
  （含 `oldValue` / `value` / 整行）、`getInsertedRows()`。
  `getEditRecords()` 扩展为返回 `{ editingCell, editingRow, modified, inserted }`
  （原 `editingCell` 字段保留，向后兼容）。
- 新增类型 `ModifiedRecord` / `TableEditRecords`（`yd-admin/data-display` 类型链可用）。
- 新增导出工具 `pickExplicitKey` / `resolveRowKey`（行唯一标识解析的单一实现）。

### 修复

- **⚠️ 树形表格完全不可用（挂载即抛错）**：`displayData ⇄ treeCtx.flatData` 构成循环依赖，
  Vue 的 computed 在重入时返回初始 `undefined`，`use-table-tree.ts` 里 `data.value.length`
  抛 `TypeError: Cannot read properties of undefined (reading 'length')`。
  修法 = 把 `useTableTree` 的数据源从 `displayData` 换成 pipeline 上游的 `filteredData`。
  **证伪记录**：回退该行后，新增的树形用例立刻红在
  `use-table-tree.ts:49`，调用栈清晰显示 `table.vue → data-pipeline → table.vue` 的环。
- **⚠️ 树形子节点编辑写不进数据**：`displayData` 是扁平化副本，而写回只在**顶层数组**
  做 `findIndex`，子节点 `idx === -1` 被静默丢弃；且扁平副本携带的
  `_treeLevel` / `_treeParentKey` / `_treeIsLeaf` / `_treeExpanded` 会一起写进数据、
  并泄漏到 `edit` 事件载荷。修法 = 按 `rowField` 在嵌套结构里递归定位 + 沿路径重建数组，
  以**命中的原节点**为基底构造新行。
- **⚠️ `rowKey` 字段缺失时编辑写错行**：`getRowKeyStr` 无兜底，字段不存在时所有行的
  key 都是 `undefined`，`findIndex` 恒命中 **0** —— 编辑第 3 行会改写第 1 行。
  修法 = 行定位改为「显式 key → 对象引用」两级，**绝不用 `undefined` 参与比对**；
  并把 `table.vue` 的 `getRowKey` 与编辑标记 key 收敛到同一个 `resolveRowKey`，
  消除两套实现的漂移。开发环境下对缺失 rowKey 给一次性提示。
- **⚠️ 切换单元格时静默丢弃已输入内容**：`autoClear` 原先传的是**旧值**
  （`curRow[curCol.key]`），编辑器里的草稿只存在于子组件局部状态，直接关闭编辑态即丢值。
  修法 = 子组件暴露 `commitPendingEdit()`，切换前先落库；`autoClear` 语义细化为
  `'commit'`（默认）/ `'discard'` / `false`。
- **编辑器取值类型不保真**：`select` 的数值型 `option.value` 经 DOM 回写成字符串
  （实测 `2` → `"2"`）；`number` 清空因 `Number("") === 0` 而永远清不空（实测回传 `0`）。
  修法 = 草稿一律存 DOM 原样字符串，提交时按列类型还原（`select` 反查原始类型，
  `number` 空串/非法值 → `null`），同时顺带修掉「输入 `1.` 中间态被提前抹平」。
- **整行编辑（`editConfig.mode === 'row'`）整行显示空值**：所有格子共用同一个
  `editorValue` ref。修法 = 草稿按 `行下标:列key` 分别保存。

### 测试

- 新增 `tests/table-edit-sync.test.ts`（16 例）：树形挂载/扁平化、树形子节点写回、
  无 rowKey 时的写回定位、`autoClear` 三态、Escape 放弃、`select`/`number` 取值保真、
  整行编辑取值、`syncData` 回抛与回环防护、`getData`/`setData`/`getModifiedRecords`。
- `tests/use-table-cell-editing.test.ts` 增补 9 例：行标识解析、无 rowKey 写回定位、
  树形递归写回与 `_tree*` 不泄漏、`modifiedRecords` 明细。
- **移除 2 处「缺陷纪念碑」**：`tests/branch-push-8.test.ts` 的 treeConfig 用例原先用
  `try { mount } catch { /* circular dependency may throw *\/ }` 把挂载失败吞掉，
  断言永不执行、用例恒绿。现改为真实断言（3 行 / 2 行）。

## [0.4.3] - 2026-09-29

> 本轮主题：**给 `apps/demo` 补上类型检查门禁**。此前 `apps/demo/**` 不在任何
> tsconfig 的 `include` 内，模板里写错 `Yd*` 标签、传错 prop、类型漂移都不会有任何反馈
> —— 这是「demo 一直渲染成空壳」那类缺陷能长期存活的根本原因。
> 接上 `validate:types:demo` 后**当场暴露 41 个真实类型错误**，全部修完。

### 新增

- **`pnpm validate:types:demo`** = `vue-tsc -p apps/demo/tsconfig.json --noEmit`。
  补齐「`apps/demo` 不在任何类型检查覆盖内」这个长期缺口。已并入验证链（`AGENTS.md`）。
- **`pnpm guard:demo-tags`** = `scripts/check-demo-tags.js`（第 9 项守卫，已并入 `pnpm guard`）。
  纯 Node、不依赖 `vp`，静态核对 demo 模板里每个 `Yd*` 标签是否可解析
  （`<script setup>` 导入，或被 `components.d.ts` 声明），并反向报出「导入但未用」
  （`noUnusedLocals` 会报 `TS6133` 的那类）。**背景**：`apps/demo/components.d.ts`
  只声明**无前缀**名（`Button` / `Table`…），**不声明 `YdButton`** —— 所以 demo 模板里的
  `<YdXxx>` 只能靠显式 import 解析。这是接入类型检查后第一个必须解释清楚的坑。
- **新增类型导出**：`UploadFile`（`base`）· `CalendarEvent`（`base`）·
  `ContextMenuActionItem` / `ContextMenuSeparatorItem`（`feedback`）。

### 修复

- **补齐 2 个缺失的 barrel 类型导出**（`import type { X } from "yd-admin"` 此前不可达）：
  - `src/components/feedback/index.ts` 新增 `export type { ContextMenuItem }`。
    原因：`YdContextMenu` 组件导出了，但它的 `types.ts` 类型没有。
    **「组件可从 barrel 导入」≠「其 types 也可从 barrel 导入」是两条独立门禁。**
  - `src/components/navigation/index.ts` 新增 `export type { MenuRenderItem }`。
    原因：`YdMenu.items` 的 prop 类型此前完全不可达。⚠️ 该类型内部名叫 `MenuItem`，
    与 `layout/types.ts` 的 `MenuItem` **同名不同构**（menu 的多 `badge`/`badgeType`/`image`）
    —— 两者若同时经 `export *` 透出，会因同名冲突**静默丢符号**（TS 不报错）。
    故对外改名 `MenuRenderItem`（内部名保留），在 `use-menu-renderer.ts` 加文档说明。

### 修复（首轮收口：`validate:types:demo` 实跑又抓出 7 个）

首轮 41 个修完后，用户本地实跑 `node .\node_modules\vue-tsc\bin\vue-tsc.js -p apps/demo/tsconfig.json --noEmit`
又抓出 7 个 —— 全部是**接入门禁前 100% 隐形**的真实缺陷。

- **`App.vue` 用了 `<YdArtifactsPanel>` 但从未 import**（模板 @4293）。
  该 tag 能显示，是因为 `apps/demo/vite.config.ts` 的 `YdAdminResolver` **把任意 `Yd*` 名
  都映射到 `yd-admin`** —— 运行时正常，但**类型检查完全失守**（`components.d.ts` 是生成物，
  只声明实际扫到的无前缀名）。这正是 `check-demo-tags` 存在的理由，也是它**唯一的真阳性**。
  修法 = 显式 import（与 `AIComponentsDemo.vue` 的既有写法一致）。
- **`layout` 的 `MenuItem` 漏声明 `badge` / `badgeType`** —— 导致「运行时能渲染、
  编译期 TS2353 拦截」的类型盲区。渲染链 `YdMenu` → `menu-item-content.vue`
  （`ns.e('badge--' + (item.badgeType || 'primary'))`）**本来就完整支持**，
  且 `layout-sidebar.vue` 早已用 `as` 断言把 layout items 硬转给 YdMenu。
  修法 = 补齐这两个字段，让 layout 类型与它实际委派的 `YdMenu.MenuItem` 对齐。
- **`UploadFile` 未从 barrel 透出**，demo 自建了同形字面量
  `{ name; status?; url? }` → 漏掉必填的 `uid` / `size` → `v-model:file-list` 报 TS2322。
  修法 = `upload.vue` 的 `UploadFile` 加 `export`，经 `base/index.ts` 与
  `upload/index.ts` 透出，demo 改用官方类型。（自建副本会随组件演进静默漂移。）
- **`CalendarEvent` / `CalendarDay` 未从 barrel 透出**。补时发现：`CalendarEvent` 无冲突，
  可直接透出；**`CalendarDay` 会撞名** —— `composables/use-calendar-grid.ts` 另有一份
  同形声明，且该文件也经 composables barrel 到达根 barrel → **两条 `export *` 链同名冲突
  → TS 静默丢符号**。故只透出 `CalendarEvent`，demo 的 `CalendarDay` 走深路径
  （与 `Column` / `SuggestionItem` 同一约定）。
- **`ContextMenuItem` 的 `label` 用判别联合重构**：分隔线不渲染文字
  （`v-if="item.separator"` 只输出一个 `<div>`），但 `label: string` 是必填 →
  `{ separator: true }` 报 TS2741、而 `{ separator: true, label: "" }` 才是「合法但撒谎」的写法。
  改为 `ContextMenuActionItem | ContextMenuSeparatorItem`（以 `separator` 判别）：
  分隔线写 `{ separator: true }`，普通项仍必须给 `label`。
  ⚠️ 联合类型使 5 处既有 `{ separator: true, label: "" }` 变成 excess-property 错误
  （`flow-chart/use-context-menu.ts` 4 处 + 1 处 `mergeItems`），已一并改为裸分隔线。
  同文件删掉了与 `types.ts` 重复的本地 `ContextMenuItem` 声明（会漂移）。
- **`context-menu.vue` 新增 `renderItems` 归一化层**：判别联合改成 `separator?: false` 之后，
  模板侧遇到一个 TS 的细节 —— **可选**的判别属性在 `v-if/v-else` 里**不做成员收窄**
  （只有必选判别属性才行）。于是 `<div v-if="item.children?.length">` 这类「已出 `v-else`
  作用域」的位置拿不到收窄，第一版方案是给每处字段访问都补 `asActionItem(item)!`
  —— 同一表达式在模板里出现 12 次，且每次都是「人肉保证非空」。
  改为在 `computed` 里一次性归一化：`{ key, separator: boolean, action? }`，
  模板只遍历 `renderItems`、字段全部定型；`interactableItems` 与 `ArrowRight`
  分支也统一从它派生。
  ⚠️ 顺带修正一处**既有索引基准 bug**：`ArrowRight` 原用
  `props.items.filter(i => !i.separator)`（**未排除 disabled**），而 `focusedIndex`
  是按 `interactableItems`（**排除 disabled**）推进的 —— 两套基准 → 有 disabled 项时
  ArrowRight 会张冠李戴。现统一到 `interactableItems`。
  ⚠️ 连带收紧两个函数签名：`isSubmenuOpen(item: ContextMenuActionItem)`（原收
  `ContextMenuItem` 却访问 `item.key`，靠可选字段侥幸通过）、`getSubmenuStyle()`
  改无参（原形参 `_item` 从未使用，签名却在声称「按项定位」）。
- **新增 `tests/context-menu-render-items-wiring.test.ts`**：`renderItems` 是纯中间层，
  删掉它不会让**任何既有测试**变红（渲染结果恰好一致）。该文件用 `ArrowRight`
  这个唯一能区分两种实现的观察面做**端到端接线断言**，并配一条负向对照
  （同在非末项按 ArrowRight 必须不开子菜单）。
  ⚠️ 写入时排除了两个假绿陷阱：① `ArrowDown` 后的 `document.activeElement`
  **不能**用来验证 `interactableItems` —— `focusItem()` 会用 DOM 再过滤一遍，
  集合被污染时落点看不出区别；② 不能用 `if (active) { expect(...) }` 包断言 ——
  focus 失败时会整体跳过、恒真。
  ⚠️ 该文件已通过**两轮证伪实验**：把 `interactableItems` 的 disabled 过滤删掉 →
  只有 ArrowRight 那条红（`expected null not to be null`），其余 4 条绿 ——
  同时证实了①断言有效 ②另外 4 条**确实不能**捕捉这类回退（文件头已如实标注，
  不假装覆盖）；把 `renderItems` 的 `key: item.key` 改成 `key: undefined` →
  **全绿**，说明 `RenderEntry.key` 在当前实现下**不可观察**（子菜单开合读的是
  `entry.action.key`；`entry.key` 只喂模板 `:key`，而菜单项是纯静态 `div`，
  按 key / 按 index 复用无差异）→ 已把一条**自称验证「key 透传」但实际没验证到的用例**
  改名并加注，不留撒谎的用例名。
- **`tree.vue` 的 `ContextMenuItem` 导入路径修正**（TS2614）：上一轮删掉
  `context-menu.vue` 里与 `types.ts` 重复的类型声明后，`tree.vue` 那条
  `import { ContextMenuItem } from ".../context-menu.vue"` 立刻失效 ——
  它在删除之前完全正常，属**重构引入的新错**。改从 `.../context-menu/types` 导入。
  **判据 = 删任何重复声明的同一轮，就要列出「谁从这个位置导入它」（grep 的是导入路径，不是词）。**

### 修复（首轮 41 个）

- **`apps/demo` 41 个类型错误全清零**（`App.vue` 29 / `ChatDemo.vue` 11 / `KnowledgeGraphDemo.vue` 1），
  归为 8 类：`noUncheckedIndexedAccess` 取模索引（5）· `noUnusedLocals` 死变量（3）·
  字面量宽化未标类型（~15）· 缺必填字段（`Column` 无 `field`，数据键就是 `key`）·
  用了不存在的字段（`Column.field` / `CrudPageAction.type`，真实为 `key` / `variant`）·
  枚举值非法（`KgEntityShape` 无 `"rounded-rect"`）· 跨类型不兼容（`ChatDemo` 的 `#message` slot）·
  slot 解构不存在的 prop（表格 action slot 无 `size`）。
- **`apps/demo` 的显式 `any` 全清零**（`App.vue` 12 处 + `ChatDemo.vue` helper 收窄）：
  登录 4 handler → `interface LoginSubmitData`；表格 2 handler → `TableRow` + `Column` + `unknown`；
  日历 2 handler → `CalendarEvent` / `CalendarDay`（签名与 `calendar.vue` 逐字核对）；
  `(Message as any)[type]` / `(Notification as any)[type]` → `Record<MessageType, …>` 具名分派；
  树异步加载 / 上传文件 / `@select` 内联回调各自补齐形状。
  ⚠️ 这些 `any` 此前 `vue-tsc` 不报（`any` 合法），但 **oxlint 的 `no-explicit-any` 必须报**
  —— 它们是靠 `validate:types:demo` 接入后才被看见的。
- **`ChatDemo.vue` 的 `#message` slot 适配**：`AiChatMessage` 与 `YdChatMessage` 契约不同
  （role 含 `tool`、content 是 `string | AiMessagePart[]`）→ 新增
  `toChatMessageRole` / `toMessageText` / `toChatMessageToolCalls` 三个收窄 helper。
  其中 `toChatMessageToolCalls` 的 `status` 原写成 `string`，与 `ToolCallStatus`
  （`"pending" | "running" | "success" | "error" | "approval"`）不可赋值 →
  改为 `const` 数组 + `find()` 收窄。另复用官方 `TableRow<T>`，删掉 demo 里自建的同名副本。
- **顺手修掉 `check-demo-tags.js` 的一个假阳性**：`extractTemplateTags` 原用
  **贪婪** `/<template>([\s\S]*)<\/template>/` —— demo 模板内有大量 `<template #slot>`
  / `</template>` 对，贪婪匹配会一路吃到**最后一个** `</template>`，把 `<script>` 区
  也卷进扫描。改为带 `m` 标志的**锚定 + 非贪婪**：`/^<template(?:\s[^>]*)?>([\s\S]*?)^<\/template>/m`
  （顶层 `<template>` / `</template>` 恒在行首 column 0），并给标签正则加
  `(?=[\s/>])` 前瞻、跳过 HTML 注释内的匹配。
  **教训**：「文本级替代编译器」的守卫必须用**编译器的结论**做一次交叉验证 ——
  本次就是守卫报 1 项、`vue-tsc` 报 0 项，顺着矛盾查下去查出的是守卫自己错。

### 文档

- `AGENTS.md` Architecture 节新增「**Type exports are a separate gate from component exports**」，
  记录三种缺口形态：`export *` 同名类型静默不可达（改名避让）· `.vue` `<script>` 内定义的
  类型必须手工 re-export（如 `SuggestionItem` / `UploadFile`）· 新增类型后必须验证它
  **经 `export *` 仍存活**。
- `AGENTS.md` Architecture 节另补两条：**同名不同构的菜单项类型**（layout 与 menu 各一份，
  `layout-sidebar.vue` 用 `as` 桥接 → 给一侧加字段会造成「运行时能渲染、编译期报错」）；
  **判别联合的字段不可传空串**（`{ separator: true, label: "" }` 应为 `{ separator: true }`）。
- `AGENTS.md` Notes 节补明：resolver 在运行时映射**任意** `Yd*` 名，所以漏 import
  **不会**让 demo 在浏览器里坏掉，只会静默丢掉类型检查 —— 这正是 `guard:demo-tags` 的立足点。
- `AGENTS.md` Commands 节补入 `validate:types:demo` 与 `guard:demo-tags`，验证链更新为
  `vp check` → `vp test` → `vp pack` → `validate:exports` → `validate:types` → `validate:types:demo`。

## [0.4.2] - 2026-09-28

> 本轮主题：**AI 族收敛版**（对标 Ant Design X 的 RICH 范式，做「补全 / 增强 / 优化」）。
> 完成六批：i18n 与幻影 prop 修复 → 键盘可达性 → 类型收紧 → 令牌迁移 → emit 收敛 → 文档与增强。
> **含 3 处破坏性变更**（下面已单独标注）。

### 审计修复（2026-09-28 全量审计复检）

> 审计报告：`docs/analysis/code-audit-2026-09-28.md`。以下修复均**真机或测试证伪**过。

- **🔒 安全**：`normalizeSvgViewBox` 此前把**未消毒**的 SVG 直接写入 `innerHTML` 再挂到
  `document.body`。真机 CDP 实证 `img-onerror` / `fo-img-onerror` / `animate-onbegin`
  三类载荷可执行。现改为**赋值前先 `sanitizeMermaidSvg`**，把安全性收进函数内部
  （与库内「判断与取值必须同一次调用」同源）。新增 `tests/mermaid-sanitize-order.test.ts`。
- **⚡ 性能**：`YdChatPage` 的虚拟滚动 `keys` 由 `computed(() => allMessages.map(m => m.id))`
  改为**身份稳定**实现。原写法在流式输出时（只改最后一条正文）每次也返回新数组，
  导致前缀和 `prefix` 每个 token 全量重算 **O(n²)**。实测 30 次纯正文更新产生 30 个
  不同数组引用。新增 `tests/chat-page-keys-stability.test.ts` 并证伪。
- **🐛 响应式**：4 处 `watch(() => [a, b], cb)` 恒触发/恒失效修正为多源数组形式
  `watch([() => a, () => b], cb)`（`YdLogin`、`YdLoginCentered`、`YdCaptcha`、`YdWatermark`）。
  其中 `YdLogin` / `YdLoginCentered` 属**功能静默失效**（登录方式切换不生效）。
- **📄 文档 prop 漂移**：`form`（`:model`→`:model-value`）、`progress`（`:percentage`→`:percent`）、
  `context-menu`（`:menus`→`:items`）、`auto-complete`（`:suggestions`→`:options`）、
  `steps`（`:active`+幻觉 slot → `:items`）、`tabs`（`:tabs`→`:items`）、
  `statistic`（幻觉 `:formatter` → 真实的 `precision`/`groupSeparator`）。
- **📄 demo prop 漂移**：`YdStreamingText`（`:text`/`:speed` 幻影 prop → 默认 slot）、
  `YdReasoning`（`:loading`→`:streaming`）、`YdSuggestion`（`:items`→`:suggestions`）、
  `YdUpload`（移除无效 `:auto-upload`）、`YdColorPicker`（`:predefined-colors`→`:preset-colors`）、
  `YdTreeSelect`（移除无效 `:filter-debounce`）、`YdChatBubble`（正文改 slot）、
  `YdConversation`（`:items`/`v-model:active` 幻影 → slot）。
- **🛡️ 新增第 8 项守卫 `check-prop-drift.js`**：扫描 `docs/**` 与 `apps/demo/**` 中所有
  `<YdXxx :prop>` 用法，与组件 `interface Props` 成员比对，拦截「传了组件不认的 prop」
  这类静默空壳缺陷。已并入 `pnpm guard`，另提供 `pnpm guard:prop-drift` 单跑。
  守卫落地后**又当场发现 8 处人工审计漏报的漂移**（见上条）。
- **🧩 `YdLogin` / `YdLoginCentered` 新增受控 `loading` / `error` prop**：
  此前这两个 prop **未声明**，模板里的裸 `loading` 是靠在 `$attrs` 透传里"恰好"取到
  —— 能跑，但无类型检查、`error` 会作为原生 DOM 属性渲染出去、文档无从描述。
  现改为显式声明的受控 prop，并**单向同步**进内部表单状态（`immediate: true`，
  保证挂载时的初值生效）。新增 `tests/login-controlled-state.test.ts`（10 用例）并证伪。
- **🧪 修正一个「把缺陷写成期望行为」的测试**：`tests/login-components.test.ts` 原有用例
  `"error prop is accepted but not rendered in template"` **明确断言 `error` 不生效** ——
  即该缺陷被测试固化了，修好反而变红。已改写为断言正确行为（`error` 渲染 + 空串清除）。
- **⏱️ 修正一处全量并发下的假超时**：`tests/i18n-hardcode.test.ts` 的 markdown 用例内层
  `waitForCondition` 允许 60s，但全局 `testTimeout` 是 30s，全量并发时先在 30s 被 kill
  （单跑仅 6.7s 通过）。已按项目惯例补 per-test `}, 60000)`。

### 审计修复（2026-09-29 收尾：审计报告 #8 / #9 / #10）

- **🔒 安全 + ♿ 无障碍：`sanitizeMermaidSvg` 白名单收窄为 SVG 档**。
  原配置 `USE_PROFILES: { html, svg, svgFilters }`，注释理由是「边标签可能产出
  `foreignObject`，故保留 html 档」。真机 CDP 实测（`scripts/audit-foreignobject-impact.mjs`）
  **该假设不成立**：`htmlLabels:false` 下 **12 类图**（flowchart / sequence / pie /
  class / state / er / gantt / journey / mindmap / quadrant / gitgraph）的
  `foreignObject` 计数恒为 **0**，源码 HTML 元素计数恒为 **0**
  → html 档带来的是纯攻击面（可放行 `<iframe>` / `<form>` / `<input>` / `<object>` /
  `<embed>` / `<table>`）。
  **但不能直接改成 svg-only**：真机核验（`scripts/audit-profile-tightening.mjs`）发现
  svg-only 会连带丢掉 mermaid 写在 `<svg>` 上的 ARIA `role="graphics-document document"`
  —— html 档的**唯一实际作用**就是顺带保住它。
  现改为 `{ svg: true, svgFilters: true }` + `ADD_ATTR: ["role"]`；
  `scripts/audit-allowlist-role-fix.mjs` 实测 **12 类图 ARIA 逐字节等价、HTML 放行数 0、
  6 类 XSS 载荷（on\* 事件 / `javascript:` URI / `foreignObject` 内 img、iframe、script）
  全部剥除且零执行**。新增 `tests/mermaid-sanitize-allowlist.test.ts`（7 用例，逐条证伪）。
- **🛡️ `check-registration` 增加「未导出组件」反向检测**：原守卫从类别 barrel 出发，
  **一个组件目录若压根没写进 barrel 就不在检查集合里** —— 新增组件忘加 `index.ts`
  导出时静默放过。现从文件系统反向核对「顶层组件文件（`<类>/<目录>/<目录>.vue`）
  是否被任何 barrel 可达」。**证伪对照**：把 `YdAvatar` 从 `base/index.ts` 移除后，
  旧守卫报告 `EXIT=0` 通过、新守卫 `EXIT=1` 准确报出该文件。
  （顺带修掉一个自身缺陷：解析 `./x/index.js` 这类 **TS 的 ESM 风格说明符**时，
  实际文件是 `index.ts`，原解析器会拼成 `index.js.ts` 而误判「未导出」。）
- **🛡️ `check-contrast` 增加检查项自动发现**：`CHECKS` 原为手工枚举，
  新加一对 `--yd-*-fg` / `-bg` 配色**永不被覆盖**。现自动扫描令牌文件发现
  fg/bg 兄弟对，未覆盖即报错（宁严勿宽：默认报错而非放行）。
  上线后当场发现 **9 组从未被检查的真实配色对**（`--yd-code-*`、`--yd-tooltip-*`、
  `--yd-popover-*`、`--yd-layout-sidebar-*`、`--yd-layout-sidebar-active-*`、
  `--yd-chat-assistant-avatar-*`、`--yd-ai-code-*`、`--yd-prompt-input-selection-*`）。
  已全部补为正式断言防回归。
- **♿ 自动发现当场抓出 3 处真实 a11y 失败**（此前从未被任何断言检查过）：
  - **`--yd-chat-assistant-avatar`（浅 4.50:1 / 暗 4.52:1，均贴着 AA 4.5 边缘）**。
    根因是**级联**：`component.css` 里该对是 `#2563eb` on `#eff6ff`（4.75，达标），
    但 `ai.css` 的别名层加载更晚（component → legacy → ai），`:root` 特异性相同时
    **后声明者赢** → 实际生效的是 `var(--yd-ai-accent-soft)`（浅 `rgba(37,99,235,0.1)`
    / 暗 `rgba(96,165,250,0.14)`），混底后比不透明底**更浅**，于是对比度被压到门槛下。
    修法：前景改指 `--yd-ai-accent-strong` → **浅 5.83:1 / 暗 6.38:1**。
  - **`--yd-layout-sidebar-active`（浅色 4.24:1 / 暗色 4.42:1，两态皆不达标）**：
    侧边栏**当前选中项**的菜单文字一直不可读。此前「侧边栏」那对
    （`--yd-layout-sidebar-fg/-bg`）管的是常态文字，激活态是**另一对配色**，从未被检查。
    修法：浅色前景 `primary-600`→`primary-700`、暗色 `#60a5fa`→`primary-300`（`#93c5fd`）
    → 实测 **5.49 / 6.26**。
  - **`check-contrast` 现支持 `color-mix()`**：`--yd-prompt-input-selection-bg` 写作
    `color-mix(in srgb, var(--yd-color-primary) 20%, transparent)`。原解析器只认
    `#hex` / `rgb()`，遇到 `color-mix` 会把内层 `var()` 单独抠出来并 `return`，
    **静默丢掉 20% 的混合比例**（真实值 ≈ `#d8e6fd` 亮度 0.783 vs 漏算值 `#3b82f6`
    亮度 0.261，对比度差 3 倍以上）→ 可能假失败也可能假通过。
    已加 `color-mix` 分支（支持 `in srgb` + `transparent` 形态，其它形态返回
    「无法解析」而非给出错误数字）。该对实测 浅 14.07 / 暗 9.83，达标。
- **♿ 顺带修 `corporate` 主题同款缺陷（4.24 → 8.65）**：该主题不在守卫扫描范围
  （守卫只判 root/dark）。其侧边栏激活态是白字压在 `rgba(255,255,255,0.2)` 混
  `#0060ab` 上，实测 4.24:1。**修法反直觉 —— 不能加大白色 alpha**
  （白底高亮让底更亮：0.2 → 4.24、0.3 → **3.44**，越改越差），
  正解 = 改用**更深的实心品牌色** `#004d8a`。

### 破坏性变更

- **`YdChatPage` / `YdCopilot` 的 `size` 收窄为 `ComponentSize`**：
  由裸 `string` 改为 `"mini" | "small" | "medium" | "large"`。非法值（如 `size="tiny"`）
  此前会静默落空（类名生成但无对应样式），**现在是编译错误**。
- **`YdChatPage` / `YdChatBubble` 已直连 `--yd-ai-*` 令牌**：
  两文件对 `--yd-chat-*` 的引用已清零（`user-bubble-*` 9 处除外，其语义无 1:1 对应）。
  用 `--yd-chat-bg` / `--yd-chat-sidebar-bg` / `--yd-chat-assistant-msg-bg` 覆盖样式的项目，
  请改用 `--yd-ai-surface-elevated` / `--yd-ai-surface` / `--yd-ai-border`
  （`--yd-chat-*` 别名保留一个版本）。**已用真机 CDP 实测新旧计算样式逐字节相同，零色差。**
- **`YdModelSelector` 的 `change` 载荷由 `ModelOption` 改为 `string`**：
  与 `YdSelect` / `YdCheckbox` 等库内其余组件统一。需要完整 `ModelOption`
  （含 `provider` / `meta`）请改用**新增的 `option-change`** 事件。

### 新增

- `--yd-ai-content-width`（消息流 / 输入区阅读列宽，768px）与
  `--yd-ai-workspace-width`（工作区右列宽 `minmax(360px, 42%)`）两个**主题无关**的
  AI 布局令牌，由 `--yd-chat-*` 收编而来，使 AI 尺寸命名空间自洽。
- `YdModelSelector` 的 `option-change` 事件。
- `YdChatWelcome` 的 `suggestionIcon` / `suggestionDisabled` 属性（透传给 `YdButton`）。
- 语言键 `chatWelcome.suggestionsLabel`（zh「建议问题」/ en「Suggested prompts」）。

### 修复

- **`YdChatMessage` 传了不存在的 prop**：`:show-copy="true"` → `:copyable="true"`
  （`YdCodeBlock` 只认 `copyable`）。属「声明了但没渲染」类静默缺陷。
- **`YdToolUi` 折叠头无法键盘操作**：`<div @click>` → 原生 `<button>`，
  补齐 `aria-expanded` / `aria-controls` 与 `:focus-visible` 样式。
- **`YdThoughtChain` 的折叠按钮 aria-label 硬编码英文且无状态**：
  改为 i18n（`thoughtChain.expand` / `collapse`）并补 `aria-expanded`。
- **`YdChatPage` 消息选择按钮的 aria-label 只截 20 字**：改为 i18n 化并放到 60 字，
  读屏用户能听到更有区分度的预览。
- **`YdCopilot` 文档/注释提到不存在的 `#body` 插槽**：实为默认插槽，已改正。

### 无障碍

- `YdChatWelcome` 建议区改为 `role="list"` + `aria-label` 分组，卡片 `role="listitem"`，
  读屏可定位该组并得知建议条数。
- `YdThoughtChain` 折叠按钮、`YdToolUi` 折叠头补齐展开态语义（`aria-expanded`）。

### 文档

- `docs/ai/index.md` 新增「混合界面（Hybrid UI）的取舍」节：
  给出「对话流 / 工作区 / 内联生成式 UI / 可中断任务」四级落点表与判断法则；
  RICH 表的 **Role** 行据实校正为「部分」（`YdChatWelcome` 可表达身份与开场，
  但无 persona / system prompt 组件 API）。

### Mermaid 图表展示优化（`YdMermaid` / `YdMarkdown`）

> 用户反馈：「图形分割太开，看不出整体」。根因不在 CSS，而在 mermaid 的输出。

- **根因：mermaid 每个 SVG 都带内联 `style="max-width: Npx;"`**。
  内联样式优先级高于任何样式表，组件里写的 `width:100%` / `min-width` / `max-width:100%`
  **全部失效** —— SVG 宽度被永久钉死在自身固有宽度上。实测：108px 的图放进 720px 容器，
  宽度利用率只有 **0.14**（宽图时序图 0.90 正常，窄图 TD 流程图 0.12~0.15 异常）。
  真机 dump 证实 `useMaxWidth` 传 true/false/不传**三者输出完全相同**
  （mermaid 11.x flowchart 里该配置已不生效），只能由渲染层剥离。
- **新增 `stripMermaidInlineMaxWidth`**（`src/utils/mermaid-render.ts`）：在 sanitize 之后
  剥掉根 `<svg>` 的内联 `max-width` 与空 `style=""`。此改动落在 JS 字符串通道，
  **同时覆盖 `YdMermaid` 与 `YdMarkdown` 的 v-html 两条渲染路径**。
- **新增按宽高比自适应的尺寸计算**（`resolvePresentSize` / `applyPresentSize`）：
  纯 CSS 读不到图的宽高比 —— 单写 `width:100%` 会让高度飙到 1956px，
  单写 `max-height` 会让宽度塌成 96px，`min-width`+`max-height` 又会裁切。
  改为从 `viewBox` 读原始尺寸，按 `maxWidth: 640 / maxHeight: 520` 等比缩放后
  写死 `width`/`height` 属性，**保证永不被裁切**；窄图（宽高比 < 0.6）放宽到 260px。
  ⚠️ 缩放比例**不做 `min(...,1)` 上界** —— 那会禁止放大，窄图永远救不回来（已有测试钉死）。
- **新增放大层**：图表右上角新增「放大」按钮，点击后 Teleport 到 `body` 全屏查看，
  复用 code-block 全屏范式（ESC / 退出按钮 / `useBodyScrollLock` 滚动锁）。
  新增 `zoomable` 属性（默认 `true`）可关闭。
- `src/components/base/mermaid/mermaid.css` 与 `markdown.css` 移除硬编码
  `max-height: 560px`，改为容器 `max-height: 70vh`；SVG 尺寸交由 JS 属性控制。
- 新增语言键 `mermaid.zoom` / `mermaid.exitZoom`（zh「放大 / 退出放大」，en「Zoom in / Exit zoom」）。
- **真机实测改进**：`YdMarkdown` 四张图的宽度利用率 `0.15/0.12/0.90/0.14`
  → `0.23/0.36/0.89/0.13`，裁切图数 `1/4` → `0/4`。
  demo 流程图 110px → 165px，小图 89px → 260px，时序图封顶 640px，均无裁切。

### 修复：demo 里图表「显示不全」的真因

> 用户反馈：「demo 中 Mermaid 图表显示不全，分析一下是组件问题还是展示问题」。
> 逐个证伪后落到**三个组件缺陷 + 一个内容形态问题**，与上一节的展示层优化互补。

- **⚠️⚠️ 组件缺陷 ①（最关键）：mermaid 自己把 `viewBox` 算小了，右侧/下侧内容被硬切**
  （`src/utils/mermaid-render.ts` 新增 `normalizeSvgViewBox` / `expandViewBox`）。
  真机实测（mermaid 11.17.2，`htmlLabels: false`）——**声明值系统性地小于真实内容**：
  `graph LR` 3 节点声明右边 `332`、内容实际到 `421`（漏 **89**）；
  `graph TD` 3 节点声明右边 `75.5`、内容到 `102`（漏 **26.5**）。
  与是否有回边、方向均无关，**是 mermaid 的普遍行为**。
  后果很隐蔽：`resolvePresentSize` 忠实地按这个「小了」的 viewBox 等比缩放，
  于是**在任何尺寸下右侧都被切掉** —— 观感是「图显示不全」，但**问题不在尺寸、在 viewBox 本身**。
  修法：把 SVG 挂进隐藏但有尺寸约束的容器，读 `getBBox()`（用户坐标系真实内容盒），
  与声明 viewBox **取并集**后写回。**并集语义保证正常图是 no-op**：
  时序图 `450×271`、饼图 `526×450` 实测**逐字节不变**，只在 mermaid 漏算时扩张。
  ⚠️ 必须「已挂载 + 有尺寸」才量 —— detached 节点 `getBBox()` 返回全 0；
  `getBBox()` 不含 `diagramPadding`，故**只能取并集、不能覆盖**。
- **组件缺陷 ②：`extractMermaidFence` 不兼容 CRLF 行尾**（`src/utils/mermaid-render.ts`）。
  `content` prop 里带 `\r\n` 时按 `\n` 切分，每行都尾随 `\r`，而闭合围栏判定写成
  `^ {0,3}```` {n,}[ \t]*$` —— ` ```\r ` 匹配失败 → 整块被判「未闭合」→
  **明明闭合的 mermaid 围栏退化成普通 `<pre>` 代码块，图表根本不出现**。
  实测 `#streamingmarkdown` 的 `mermaidTotal` 恒为 0。修法 = 提取前先 `normalizeEol`
  （`\r\n?` → `\n`），一次性解决「开栏行结尾 / 闭合行结尾 / 正文混入 `\r`」三处。
  ⚠️ 块切分器（`streaming-block-split.ts` 的 `isFenceClosing`）用的是 `\s*`，本就 CRLF 安全，
  所以这个 bug 只在「围栏识别」这一层，**不是切分层的锅**。
- **组件缺陷 ③：`.yd-markdown__content` 缺 `flex: 1`，内容列收缩包裹**（`markdown.css`）。
  该列是 flex 子项却写成 `flex: 0 1 auto` → 在 860px 的容器里**只撑到固有宽度 490px**，
  图表列最多只能到 458px，**连组件自己的 640px 呈现上限都够不着**。
  实测：补 `flex: 1 1 auto; min-width: 0` 后内容列 490 → 860，图表宽 458 → 828。
- **内容形态问题（非缺陷）：窄高图的真实约束是高度，不是宽度**。
  `graph TD` 的 3 节点图宽高比 0.381，`maxWidth` 给 260 / 640 / 802 **结果完全相同**
  （都是 `198×520`）—— 宽度上限根本没参与计算，是 `maxHeight` 在定尺寸。
  因此把 `PRESENT_DEFAULTS.maxHeight` 由 `520` 提到 `600`，并把 demo 的
  `graph TD` 改成 `graph LR`（源码形状决定图形状，`TD` 竖排 → 108×366；
  `LR` 横排 → 426×102），从根上让 3 节点流程横向铺开、宽度利用率回到可用区间。
  新增两条测试钉死该约束（`maxWidth` 三档结果相同 / 抬 `maxHeight` 才变宽）。
- **真机实测改进**：`#markdown` 宽度利用率 `0.25` → **`0.77`**（viewBox `387` → `457`，
  内容溢出 `89` → **`0`**）；`#streamingmarkdown` 由「渲染成 `<pre>`、0 张图」
  → **`0.74`、正常出图**。两个节点/路径 / 内容均**完整落在 viewBox 内**（`fits: true`）。
- **测试补强**：新增 `tests/mermaid-viewbox-wiring.test.ts`，专门覆盖
  「`renderMermaidSvg` → `normalizeSvgViewBox` 是否真被调用」——
  已验证：删掉这行调用时，**其余 74 个用例全部照过**（「声明了但没接线」类静默缺陷），
  该文件的断言是唯一能抓住它的。`expandViewBox` 的并集 / no-op / 浮点阈值另有 8 条单测。

## [0.6.4] - 2026-09-28

> 本轮主题：**Mermaid 图表布局畸变根因修复**。
> 用户反馈：「Mermaid 图表这个显示感觉有问题，综合分析一下，看看怎么优化」。
> 用 21 个 CDP 诊断脚本逐层二分，定位到 mermaid `htmlLabels` 在 Chromium 下的
> `foreignObject` 默认视口缺陷，修完又在真实浏览器复核了三种图类型。

### 修复

- **Mermaid 图表被撑成竖直长条（`viewBox` 高度数千 px）**：
  一个 4 节点 TD 流程图实测产出 `viewBox="-54 -51 2062 4281"`，容器高 897px、
  节点纵向间距 ~2109（本应约 130×342、间距 ~140）。逐层定位结论：

  1. mermaid 的 dagre 布局按 `getBBox()` 量出的**节点尺寸**决定间距；
  2. `htmlLabels: true`（默认）时节点文字放在
     `<foreignObject><div style="display:table-cell">`，mermaid 用
     `div.getBoundingClientRect()` 量它，再把结果写回 `graph.setNode(width/height)`；
  3. mermaid 渲染时把 SVG 挂进临时容器 `<div id="d{id}">`——**无 `width`/`height`、
     无 `viewBox`**，此时 Chromium 把该 `foreignObject` 解析成 **SVG 默认视口
     2000×2000**（已实测 `getComputedStyle(fo).width === "2000px"`），
     于是每个节点被测成 ~2042×2043；
  4. dagre 据此排布 → 间距被放大到 ~2109。

  **修复**：`utils/mermaid-render.ts` 的 `initialize` 显式下发 `htmlLabels: false`，
  让 mermaid 改走 `text.getBBox()`（SVG 文本测量，不经过 `foreignObject` 的默认视口）。
  实测 viewBox 恢复 `-55 -49.5 130.5 342.5`。

  ⚠️ 同批修掉一个**静默失效**：原 `applyTheme` 按 `theme === currentTheme` 去重，
  而 `initialize` 是全局单例状态——首次之外的 render 根本拿不到新配置（改完不改观、
  但也不报错）。现改为 `initialized` 标志，确保**至少下发一次**。
  已加回归守卫测试（改坏 `htmlLabels` → 精确报 `expected true to be false`）。

- **纵深防御**：`.yd-mermaid__svg` / `.yd-md-mermaid__svg` 内的 `svg` 增加
  `max-height: 560px` + `width/height: auto`。根因已在渲染层修掉，这一层保证
  任何未来的异常产物都不会把消息流撑爆（超限由容器 `overflow:auto` 接管滚动）。

### 变更

- `YdMermaid` 的 `src-btn` / `error-msg` 硬编码 `font-size: 13px` 收敛为
  `var(--yd-font-size-sm)`，与组件库字号口径一致。

## [0.6.3] - 2026-09-27

> 本轮主题：**聚焦特效移除 · 输入区高度回调 · ModelSelector 对标重做 · AgentWorkflow 字号收敛**。
> 用户第四轮反馈：「提示输入框能不能不要有聚焦后的特效……高度是不是也可以设置高一些；
> 里面的模型选择的大小与其他一行上的图标也要保持一致；ModelSelector……对标一下呢，现在太丑了；
> AgentWorkflow……相关展示的字体是不是应该小一些更好」。
> 全部改动先用真机 CDP 读到计算样式/几何再落笔，改完再读一次复核。

### 修复

- **`YdSelect` 的 `prefix` 插槽此前完全不渲染**（模板里根本没这一段，`<template #prefix>`
  被静默吞掉）：不报错、不警告，宿主只看到「图标没出现」。`YdModelSelector` 的模型图标
  与提供商品牌圆点因此一直没显示过。现补上插槽与 `.yd-select__prefix` 样式
  （带前缀时输入框左内边距自动收窄），并加两条 DOM 断言测试钉死
  （已逐条证伪：去掉插槽 → 精确报 `expected false to be true`）。

### 变更

- **`YdPromptInput` 移除容器聚焦特效**：删除 `.yd-prompt-input__container:focus-within`
  的主色混合描边与半透明 ring（上一版加的「柔和 ring」用户仍认为是有特效）。
  键盘可达性下放到文本域自身的 `:focus-visible`——**鼠标点击不出现，Tab 进入才出现**。
  真机实测聚焦前后 `border-color` 与 `box-shadow` 完全一致。
- **`YdPromptInput` 文本域高度 `24px` → `40px`**：上一版收到 24px 后单行态过于扁平
  （像一条细缝）。现回到约两行呼吸感；容器总高约 `86px`（4 + 40 + 4 + 32 + 4 + 2），
  真机分解实测确认。
- **`YdModelSelector` 触发区高度按尺寸档位钉死**：`mini`/`small` → 28px、
  `medium` → 32px、`large` → 40px，直接复用 `--yd-ai-control-*`，
  与同行图标按钮同一把尺子，且不再因选中项文字变长而长高。
- **`YdModelSelector` 信息卡与参数区重做**：由「无边界的纯灰块 + 8px 圆角」
  改为「`--yd-ai-surface` 低对比表面 + 发丝描边 + `--yd-ai-radius`」；
  能力标签改胶囊（`--yd-ai-radius-pill`）并与 `YdChatPage` 的 tag 观感统一。
- **`YdModelSelector` 去硬编码**：`gap: 8px` / `padding: 12px` / `border-radius: 4px`
  等一律换成 `--yd-spacing-*` / `--yd-ai-radius-*` 令牌（改主题标尺时不再漏掉这里）。
- **`YdAgentWorkflow` 展示字号整体下调一档并令牌化**：步骤标题 `14px` → `--yd-font-size-sm`(12px)、
  步骤摘要/描述 `12px` → `--yd-font-size-xs`(11px)、概览标题 `14px` → 12px、
  状态徽标 `11px` → 11px（改走令牌）、时间线标签与错误块同步收敛。
  尺寸变体跟着下移（`--small` 不再大于 base），同时把残留的硬编码 `font-size` 全部清掉。

### 文档

- `docs/components/prompt-input.md`：视觉规范表更新（文本域 40px / 单行约 86px / 聚焦表现为「无」），
  新增「工具栏内放 ModelSelector」用法（`size="small"` + 关闭信息区）。
- `docs/components/model-selector.md`：新增「视觉规范」段（触发区高度档位表 + 构成说明）。
- demo：`ModelSelector` 演示处 `:models` → `:options`（**该 prop 不存在，此前 demo 渲染为空**），
  并补齐 `provider` / `description` / `meta` 以展示分组、品牌圆点与信息卡。

## [0.6.2] - 2026-09-27

> 本轮主题：**`YdPromptInput` 视觉打磨 —— 圆角体系、卡片高度、聚焦表现、文字选中高亮**。
> 用户第三轮反馈：「这个组件样式有点丑……边框圆角；输入框展示不要出现选中后的效果，
> 相关图标大小位置，整体都要优化」。
> 本轮不再改结构（v0.6.1 已定布局），只做**几何与视觉精修**，全部有真机截图对比。

### Changed

- 🎨 **圆角建立内外层级关系**：容器 `12px → 10px`，内部控件（附件按钮 / 附件条 /
  命令菜单项）统一走 `--yd-prompt-input-radius-inner`(6px)。
  - **原问题**：容器 12px 与内部按钮 6px 差一倍，内部控件像"贴上去的方块"，不成体系。
  - **对标**：与 Ant Design v5「容器 `border-radius-lg`(8) / 内部按钮 6」同一层级法 ——
    **内外差一档**而非差一倍。
- 🎨 **卡片高度大幅收紧（真机实测 105px → 70px）**：`textarea` 的 `min-height`
  `44px → 24px`（= 一行的 `line-height` 1.5 × 16px）。
  - **原问题**：`min-height: 44px` 是按「两行」给的，单行态在文字下方留下约 20px 死区，
    整张卡片下半大片空白 —— 这是"丑"的最主要来源。
  - 呼吸感改由容器 `padding` 提供；`__main` 的 `align-items` 由 `flex-end` 改 `stretch`
    （单行时不再把文本框压到底部）。
- 🎨 **聚焦表现由「亮蓝硬描边」改「柔和 ring」**：`border-color: primary` →
  `color-mix(primary 45%, border)` + `box-shadow: 0 0 0 3px color-mix(primary 14%, transparent)`。
  - **原问题**：饱和品牌色 1px 描边在浅色卡片上过于生硬，且与柔和的投影语言打架。
  - **对标**：Ant v5（`box-shadow: 0 0 0 2px rgba(primary,.1)`）与 shadcn/ui（`ring-2`）
    都是用**半透明外扩环**表达聚焦，而非换掉描边颜色。
- 🎨 **文字选中高亮统一为主色低饱和底**：新增 `::selection` 样式
  （`--yd-prompt-input-selection-bg` = `color-mix(primary 20%, transparent)`）。
  - **原问题**：全库此前**没有任何 `::selection` 规则**，选中文字用的是**各端不一致的系统蓝**
    （用户反馈「输入框展示不要出现选中后的效果」）。现统一为主色 20% 半透明底 + 常规字色，
    明暗自动适配（`primary` 与 `text-primary` 都已随主题覆盖，无需额外 dark 分支）。
- 🎨 **光标色**：`caret-color` 由系统黑改主色。
- 🎨 **图标尺寸与颜色**：附件图标 `14px → 16px`（14px 在 28px 按钮里视觉偏小、四周显空）；
  常态字色由 `text-tertiary` 提到 `text-secondary`（原太浅，看着像"禁用"）。
- 🎨 **按钮间距**：工具行 `gap: --yd-spacing-xs(2px) → --yd-spacing-sm(4px)`
  （原先图标与相邻文字几乎贴在一起）；`__controls`(发送区) 同步 `xs → sm`。

## [0.6.1] - 2026-09-27

> 本轮主题：**`YdPromptInput` 布局重排 —— 所有按钮统一收敛到最底一行、整体尺寸再收一档**。
> 起因是用户连续两轮反馈「提示词输入组件太丑」→「按钮能不能统一放最底部，尺寸默认也小一些」，
> 是 v0.6.0 输入器重新设计的**收尾**（v0.6.0 解决了配色与容器质感，本轮解决结构与尺度）。

### Changed

- 🎨 **`YdPromptInput` 按钮全部收敛到底部一行**：附件按钮**从输入区移入底部工具行**，与业务插槽同级。
  - **原结构的问题**：附件按钮挂在 `.main`（`align-items: flex-end` 的大文本行）里，形成「上半区一个大按钮 / 下半区一堆小按钮」的**重心失衡**；且它跨在输入区上，视觉上像是文本域的一部分。
  - **新结构**：文本域**独占上方全宽**；底部一行 = `[附件] + 业务工具栏(插槽)` … `[发送/停止]`。附件按钮成为工具行的**第一个**控件，语义上也更准确（它与模型/权限选择器同属「给这次提问加料」的动作族）。
  - 顺带清掉 `hasToolbar` 判空（工具行现在恒在——至少要放附件按钮），移除不再使用的 `useSlots`。
  - **真机核验**：新增 `scripts/_verify-prompt-input.mjs`（CDP 读几何 + 计算样式），**10/10 通过**，断言含「附件按钮位于底部操作栏内」「不再位于输入区内」「与提交按钮同一水平带（中心差 0px）」「文本域独占输入区」等结构不变量。
- 🎨 **输入器同区尺寸统一为一档**：原先同一底座混排三档 —— 附件按钮 `32px`(`--yd-ai-control`)、发送按钮 `36px`、业务工具按钮 `28px`（chat-page 工具栏），**这是「组件都偏大、不协调」的直接来源**。
  - 附件按钮 `32px → 28px`（`--yd-ai-control-sm`），图标 `16 → 14px`，圆角 `radius-md(6)` → `ai-radius-sm(6)`，与 chat-page 工具栏**同一尺度**；
  - 发送/停止圆钮 `36px → 32px`（`--yd-ai-control`）—— 主操作靠「实心主色 + 圆形」表达，不再靠比邻居大一圈；图标 `18 → 16px`；
  - 文本域 `min-height: 52px → 44px`；底部操作栏 `min-height: 32px → var(--yd-ai-control-sm)`（给到 28px 基准，实际由 32px 主操作决定）；
  - 操作栏左内边距用 `-2px` 抵消图标按钮自身的视觉内边距，使**附件图标左缘与文本域文字左缘对齐**。
- 🎨 **附带的观感微调**：容器纵向 `gap` 与内边距统一为 `--yd-spacing-sm(4px)`、左内边距给到 `--yd-spacing-base(12px)`（与文本域首行对齐）；工具行与发送区之间 `gap` 给到 `--yd-spacing-md(8px)`。

## [0.6.0] - 2026-09-27

> 本轮主题：**「令牌名撒谎」与「Shiki/Mermaid 主题脱钩」两类静默缺陷的集中清算**，
> 外加用户反馈的一批视觉协调问题。所有改动都有守卫或测试钉死。

### Fixed

- 🐛 **`--yd-color-bg-primary` 名字撒谎，导致 5 处组件渲染成蓝色实心块（本轮最高杠杆的修复）**：该令牌的 `bg` 后缀明确表示「背景/表面」，与同族的 `--yd-color-bg-secondary`(elevated 白) / `--yd-color-bg-tertiary`(overlay 灰) 同类；但 `legacy.css` 把它指向了 `--yd-color-primary-500`（**#3b82f6 纯蓝**）。于是 5 处「当成白色表面消费」的组件全部变成蓝块：
  - `YdAttachmentPreview` 的 chip 胶囊与删除圆钮 → 用户反馈的**「附件删除按钮全是蓝色，看不出图标」**（图标 `color: inherit` 继承蓝字，压在蓝底上）。
  - `YdToolCall` 的**审批按钮** → 用户反馈的**「审批按钮深蓝色背景很奇怪」**（蓝底 + 绿/红字，语义全无、对比度不达标）。
  - `YdPromptInput` 命令菜单、`YdConversation` 回底浮钮、`YdAiFeedbackPanel` 浮层 → 蓝色面板/浮钮。
  - **修法**：把 `--yd-color-bg-primary` 改指 `--yd-color-bg-elevated`（一次纠正全部 5 处），并把消费侧改为**显式**的表面令牌（`--yd-color-bg-elevated` / `--yd-ai-surface-elevated`）。
  - **新增守卫**：`check-contrast.js` 增加「令牌语义」断言——以 `-bg-` 为语义片的令牌，解析结果对白底对比度必须 < 1.5（blue-500 = 3.68 必触发）。**已证伪**：改回 `primary-500` → 精确报 `3.68:1 —— 这是品牌色，不是表面色`。
- 🐛 **Shiki 高亮「亮一大片」**：`streaming-markdown.css` / `markdown.css` 的 `.yd-shiki pre` 用了 `background-color: var(--shiki-*-bg)` —— 那是 Shiki **编辑器整块底色**（github-light `#fff`、github-dark `#24292e`），叠在代码块容器自身的 `--yd-ai-code-block-bg` 上会**盖掉容器底色**，暗色下就是一整块 `#24292e`。附带缺陷：暗色块里 `background: transparent` 被紧随的 `background-color: var(--shiki-dark-bg)` **覆盖**（死声明）。**修法**：背景统一 `transparent`，让 Shiki 只贡献 **token 字色**，底色交回外层容器令牌。
- 🐛 **代码块行号贴左边界**：`.yd-code-block__lines` 只有 `padding-right` 而无**宽度**，被行号内容撑成最小宽并贴合左边缘；`text-align: right` 只能在那个极窄盒内右对齐。**修法**：行号列**定宽 44px**（容 4 位数字的等宽字宽 + 左右呼吸）+ `text-align: center` + `tabular-nums`，位数变化不顶动布局。
- 🐛 **Mermaid 图表在暗色主题下显示异常**：`mermaid-render.ts` 恒用 `initialize({ theme: "default" })`（浅色）—— mermaid 的主题是**渲染期烘焙进 SVG 的硬编码颜色**，CSS **覆盖不到**，暗色页面里就会出现一块刺眼的浅色图。**修法**：① `renderMermaidSvg` / `renderMermaidSvgCached` 接受 theme 参数，按当前主题在 `default` / `dark` 间切换（`applyTheme` 全局下发）；② 缓存键**带上 theme**（否则切主题后命中旧主题的图，静默串色）；③ `YdMermaid` 与 `markdown.vue` 水合均解析当前主题态（显式 `data-theme=dark` / OS 暗色 / 浅色三态）后传入；④ `YdMermaid` 监听 `[data-theme]` 属性与系统暗色偏好的变化**重渲染**；⑤ 给 SVG 容器补**卡片表面**（底色 + 描边 + 内边距 + 居中），不再是漂在页面上的零碎线框。
- 🐛 **隐藏的附件删除按钮可聚焦**：`YdAttachmentPreview` card 变体的 `.remove-btn` 默认 `opacity: 0`，仅靠父级 `:hover` 显形——键盘 Tab 会聚焦到「看不见」的按钮。补 `:focus-within` 与 `:focus-visible` 分支（既有 a11y 约定）。

### Changed

- 🎨 **用户气泡由「饱和实心底」再调为「浅底深字」**：v0.5.0 为修对比度把气泡压成实心 `#2563eb`（白字 5.17 ✅），但**深蓝实心块在浅色页面里过于抢眼**（用户反馈「深蓝色作为部分对话背景太突兀，浅蓝色更好」）。改 **`blue-50 #eff6ff` 底 + `blue-800 #1e40af` 字 = 8.01:1**（暗色侧 `rgba(37,99,235,0.18)` 底 + `#bfdbfe` 字 = 8.79:1），对比度富余且视觉重量轻。新增 `--yd-chat-user-bubble-fg` / `-border`；`--yd-chat-user-bubble-start/end` 保留为同值别名。守卫检查项的 `fg` 同步从 `--yd-ai-on-accent` 改为 `--yd-chat-user-bubble-fg`。
- 🎨 **`YdPromptInput` 重新设计（对标 ChatGPT / Claude / Qoder 输入器）**：① 容器由**灰底**改**白卡**（灰底让人以为"还不可用"）+ 细描边 + 柔和投影；② 悬停与聚焦分态（常态极淡描边、聚焦才显主色 + 光晕），层级靠投影而非一根常驻醒目边框；③ **去掉上下行之间的硬分隔线**（改为自然留白分区，减少线条噪声）；④ 发送/停止圆钮由 40px 收到 **36px**、去掉 `transform: scale(1.05)` 悬停放大（会顶动相邻元素），改用加深底色表达悬停；⑤ 命令菜单与附件条底色收敛到显式表面令牌。新增 `--yd-prompt-input-*` 令牌组。
- 🎨 **审批按钮配色重构**：由「蓝实心 + 语义字」改为 **muted 语义底 + 深/浅语义字**（复用 `--yd-tool-status-{success,error}-{bg,fg}`），与 `YdToolUi` 状态胶囊**同一模式**、天然主题感知。守卫新增 4 对检查（批准/拒绝 × 明暗），**已证伪**。
- 🎨 **ChatPage 底部工具行尺寸收敛**：工具行按钮 32px → **28px**（`--yd-ai-control-sm` 档）、间距收紧、字号 `sm` → `xs`——原 32px 高 + 宽间距在输入器底部块头偏大，且与发送钮比例失调（用户反馈「图标和组件都比较大」）。

### Added

- ✨ **对比度守卫扩至 18 对 + 新增「令牌语义」断言**：见上文 Fixed 首条与 Changed。守卫现覆盖用户气泡（明暗）、审批按钮（明暗）、Copilot 悬浮球、工具状态胶囊（5 态 × 明暗）。守卫扫描器补读 `legacy.css`（否则兼容别名会被误报为"无法解析"）。

## [0.5.0] - 2026-09-27

> ⚠️ **此版本从未发布到 npm**（内部迭代号；紧随其后的 0.6.0–0.6.4 系列同样未发布，版本号随后回退到 0.4.x 线继续）。实际发布的 0.5.0 见本文件顶部 [0.5.0] - 2026-11-01。

### Added

- ✨ **对比度守卫 `scripts/check-contrast.js`（已接入 `pnpm guard`，第 6 项）**：把「文字色 vs 背景色」的 WCAG 2.1 对比度检查提前到构建期，当前 **14 对全部 ≥ AA**。**为什么必须有这一层**：`tests/` 里此前**零对比度断言**（无 visual / snapshot 回归），而 `happy-dom` 不计算样式——把白字放到浅紫底上，**没有任何测试会变红**，这类 a11y 缺陷可以静默存活到生产。
  - **设计原则：绝不恒真自证。** 反例（错误做法）是 `expect(contrast("#2563eb", "#fff")).toBeGreaterThan(4.5)`——实现与断言硬编码同一个值，改坏了也永远为真。本守卫改为：从**真实 CSS 令牌文件**正则解析出颜色 → 递归展开 `var()` 直到字面量 → 拿**解析结果**算对比度。令牌名是断言目标（实现必须提供），颜色值全部来自解析，故改坏令牌必失败。
  - **支持渐变**（取**最亮**停靠点作为最坏情形）、**半透明底**（按 alpha 混到主题基色）、**`-50`/`-100` 等 muted 档**。
  - **三个自身踩过的坑（都已修，记下来防重犯）**：① `:root:not([data-theme])` 字面含 `[data-theme]`，语义却是「**未**显式设主题 + 系统暗色」——是本仓库的**第三种主题态**；早先的判据 `/\[data-theme=["']?dark/` 不匹配它，暗色值**污染浅色基线**，把 success 的 4.79 **误算成 1.31**。② 半透明底未混基色 → 同样得出荒谬比值。③ 块切分需先剥 `/* */`，否则注释会被当成「选择器」。
  - **证伪记录**（守卫必须能抓错，否则是空壳）：把 `--yd-tool-status-success-fg` 改回 `-500` → 捕获 2.18:1；把 `--yd-chat-user-bubble-bg` 改回 `#a78bfa` → 捕获 **2.72:1**（与 CDP 真机读到的值**完全吻合**，说明「令牌解析」与「真机计算样式」两条路径互相印证）；还原后 14/14 通过。
- ✨ **`--yd-chat-workspace-width` 令牌（`--yd-chat-*` 布局尺寸层）**：`chat-page.css` 的三列栅格右列宽此前写死 `minmax(360px, 42%)`，下游想收紧/放宽只能改组件源码。提为令牌后成为**可覆盖的布局旋钮**，且**不新增 prop**（`workspaceWidth` 这类风格参数表违反「组件不内置风格参数表」的既有约定）。

### Changed

- 🎨 **用户消息气泡改为纯色 `#2563eb`（原为 `135deg` 品牌渐变）——这是 a11y 修复，不是观感取舍**：暗色下原渐变是 `#818cf8 → #a78bfa`（浅紫）配 `color: #ffffff`，WCAG 计算白字对比度仅 **2.72 ~ 2.98:1**，**连大字阈值 3.0 都不到**（浅色侧为 4.23 ~ 4.47，同样不达正文 4.5）。根因是**浅色浅底在暗色被提亮后无法承载白字**，与具体色值无关。改纯色后 **5.17:1** ✅。
  - 取值 `blue600` 而非 `indigo600` 的理由：与 `--yd-ai-accent`（`#2563eb`）**完全同源**，一处改全族一致；`indigo600` 会引入第三组端点。`--yd-chat-user-bubble-start/end` **保留为同值别名**，外部覆盖点不动。
  - 新增 `--yd-chat-user-bubble-bg`；`[data-theme="dark"]` 块**刻意与 `:root` 同值**（这是修复的结果而非漏改，源码注释已注明）。
- 🎨 **`YdChatWelcome` 标题去掉渐变文字（`background-clip:text` 三件套）**：该写法在**不支持引擎上会渲染成整块渐变色块**（文字消失），而 `color: transparent` 让文字在任何降级路径下都不可见——是「优雅降级失败」的典型形态。且它同样绑定 `--yd-chat-user-bubble-*`，不一起改会出现「气泡已纯色、标题仍渐变」的**新的不同源**。改用普通前景色（继承 `--yd-color-neutral-900`）。
- 🎨 **落实 README 早已宣称的「去除玻璃拟态」——4 处 `backdrop-filter` 浮层收敛**（`YdChatPage` 的选区工具条 / 批量操作栏 / 滚动浮钮 + `YdChatWelcome` 建议卡）：`--yd-ai-glass-bg/-border` → `--yd-ai-surface-elevated` + `--yd-ai-border`，删除 `backdrop-filter` / `-webkit-backdrop-filter`。三重理由：① README 已对外承诺（v0.2.1），兑现成本低于撤回；② `backdrop-filter` 让浮层落在**滚动热路径**上（每帧重新采样背景）；③ `happy-dom` 不计算 `backdrop-filter` → **无法被任何测试锁住**，属"不可验证的视觉资产"。死令牌 `--yd-ai-glass-bg / -border / -blur` 随之删除（保留注释说明「有意移除」而非「漏定义」）。
- 🎨 **`YdToolUi` 状态胶囊改为「muted 底 + 深/浅字」的 tag 模式（P2-5，同类 a11y 缺陷组）**：原为「饱和实心底 + 白字」，实测白字对比度 **1.74 ~ 4.83**，**5 个状态中 4 个不达标**（success `#4ade80` 最差 **1.74**、approval `#f59e0b` **2.15**、running 3.68、error 3.76）。压深底色到 `-600` 也救不回（success 3.30 / warning 3.19）→ 说明**问题在"亮色实心 + 白字"这个模式本身**。改为 `-50` 底 + `-800` 字（浅色 **5.30 ~ 13.34**）/ `-100` 半透明底 + `-700` 浅字（暗色 **5.70 ~ 8.40**），全部达标。
  - 新增令牌组 `--yd-tool-status-{neutral,success,error,running,approval}-{bg,fg}`（置于 `component.css` 的 tag 语义色层）。**天然主题感知**——`themes.css` 的 dark 块已为 `-50`→半透明、`-700`/`-800`→浅色预备好，故**无需写 dark 覆盖**。
  - 未复用既有 `--yd-tag-*-color`：那是 `-600` 档（success 仅 3.15，仍不达标）。
- 🔧 **补齐 `--yd-color-success-800` / `--yd-color-error-800` 两个缺失档位**（`semantic.css`）：`success` 此前**没有** `-800`，muted 底 + 深字的写法只能退到 `-700`（`#389e0d`）→ 对 `-50` 底仅 **3.31:1** 不达标。同批补 `--yd-color-success-100`，并在 `themes.css` 的 **两套暗色作用域**（`[data-theme="dark"]` 与 `:root:not([data-theme])` OS 暗色镜像）同步补齐 `success-100` / `success-800` / `error-800` 的反转值（暗色下 `-800` 取同色族**浅**档，与既有 `warning-800: #fbbf24` 同一策略）。

### Fixed

- 🐛 **`--yd-tool-status-*` 等「muted 底 + 深字」组合在暗色下取不到值的问题（守卫发现）**：见上「补齐色阶」。这是**存量缺口**——`themes.css` 的暗色块早已重声明 `success-700` / `error-700` 等，但 `success-800` 一类在浅色侧从未定义，暗色覆盖指向的是**不存在的基值**。

## [0.4.1] - 2026-09-27

### Added

- ✨ **AI 交互实验场 `/ai/playground`（补 R23 遗留的「逐项浏览器实测」）**：`/ai/showcase` 是只读展示，而主计划的验收要求「长回答流式（选区不丢）、审批续跑、branch 切换、引用 hover、语音转写」**逐项浏览器实测并记录**——只读 demo 没法点，也就没法测。新页把这五条链路做成 5 个可点场景（`docs/ai/demos/`）：`StreamingSelectionDemo`（流式期间划选，实时显示「选区字数 / 锚点是否仍挂载」）、`ApprovalResumeDemo`（`useChat` + 纯内存假后端：`requiresApproval` → 挂起 → 批准 → 续跑追加到同一条消息）、`BranchSwitchDemo`（发送 / 重新生成 / `1/3 ‹ ›` 切版本）、`CitationHoverDemo`（hover 与键盘聚焦等价展开预览卡）、`VoiceInputDemo`（录音 → 识别文本，或按预期降级为纯附件）。每个场景都把内部状态暴露成 `data-*` 属性，既方便人肉观察也供脚本断言
- ✨ **真机核验脚本 `scripts/browser-verify.mjs`（`pnpm verify:browser`）**：自带静态服务托管 `docs/.vitepress/dist`，用系统 Edge 的 headless 模式 + 远程调试端口打开 `/ai/playground`，通过 CDP **真实点击 / 悬停 / 按 Tab / 录音**（语音场景加 `--use-fake-device-for-media-stream` 提供假麦克风），再读回 `data-*` 状态做断言；5 个场景 + 「页面无未捕获异常」+「console 无新增报错」共 7 项，任一项失败即 exit 1。**为什么必须单独有这一层**：`docs/ai/**` 的 demo 不在 `tests/**` 里、`tsconfig.json` 的 include 也不含 `docs/**`，所以 `pnpm check`（六项守卫）与 `vp test` **都拦不住**「传了不存在的 prop」「交互没接线」——它们只在真浏览器里表现为静默失效（空盒子 / 点了没反应），R23 的 `:content` 事故就是这么漏出去的。**七项均已逐条证伪**（破坏手法见 `.omo/plans/ai-optimization-master-plan.md` 的「总体验收 · 浏览器实测记录」），且每次都确认「只挂该挂的那一项」

### Changed

- ⚡ **vitest 并发上限改为顶层 `maxWorkers`（本机 6 核 → `3`）**，并**修正了一个静默失效数月的配置**：本项此前写作 `poolOptions.threads.maxThreads`，但该选项在 **vitest 4 已被移除**（`poolOptions` 整体扁平化为顶层选项，见 https://v4.vitest.dev/guide/migration 的「Pool Rework」），运行时只打一条 `DEPRECATED` 警告、**实际静默失效** —— 真正生效的是 vitest 内部默认 `Math.min(12, numCpus - 1)`（本机 6 核 → **5 线程**），比想要的 3 还激进。**因此本节此前记录的「限并发 vs 不限并发」对比数据（`1054.36s` / `984.46s` / `1040.45s`）全部是同一套未限流配置下的轮间噪声，不构成有效对照，已作废。** 改为顶层 `maxWorkers: 3`（`minThreads` 无对应项，一并删除）后警告消失、配置真实生效。
  - **生效后的实测（同机全量 387 files / 7993 tests，全绿）**：`environment` 累计耗时 **2036.75s → 1443.26s（降 29%）**，`import` **773.60s → 525.38s（降 32%）** —— 这是配置真正生效的端到端证据，也说明此前「限流」从未起作用。
  - ⚠️ 3 只是压平首挂载争用的**起始经验值**，不是调优结论；核更多的机器上可调大或直接删除该配置。
- 🔧 **`tests/flow-chart-perf.test.ts` 的三处墙钟断言改造为比值型（2026-09-27）**：原先三处是绝对阈值（`expect(elapsed).toBeLessThan(3000 | 2000 | 1200)`，标题却写 `<50ms` / `<50ms` / `<30ms` —— 标题与实际阈值早已脱节），被反复放宽到「拦不住任何东西、只会在负载波动时误报」。本机负载会剧烈波动（同一套用例三轮全量跑，vitest 报的 `environment` 累计耗时分别为 1090s / 2284s / 3258s，即 1x / 2x / 3x），绝对耗时随之放大数倍。改为**比值型**后机器速度被约掉，天生抗负载差异：
  1. `useVirtualRender` —— **同一次运行内「全扫描 vs 空间索引」的比值**（各平移 20 次）。实测索引 ≈7ms、扫描 ≈80~~110ms、比值 8.8~~16.7；断言 `scanned > indexed * 3`。
  2. `useLayout` —— **规模比值**（500 vs 2000 节点，4× 输入）。线性约 4×、平方级约 16×，断言 `< 12`。
  3. `useBezierRoute` —— **规模比值**（200 vs 800 连线，4× 输入）。同上，断言 `< 12`。
  - **三条断言均已逐条证伪**（破坏手法与结果）：① 把 `const grid = spatialGrid.value` 改成 `const grid = null`（强制全扫描）→ 比值掉到 ~1，`expected 85.3 to be greater than 242.4` 精确变红；② 给 `useLayout` 注入 `O(N²)` 冗余循环 → `expected 30629 to be less than 20328`；③ 给 `useBezierRoute` 注入 `O(N²)` 冗余循环 → `expected 4185 to be less than 3098`。三处还原后各 9/9 全绿，连跑 3 轮稳定。
  - **⚠️ 改造途中踩到一个坑值得记下**：第一版 `useVirtualRender` 用的是「平移 vs 首次构建」的比值，实测脏实现（破坏缓存）比值 0.77~~0.92、干净实现 0.11~~0.24 —— 中间只隔 0.7 一条线，且「平移」一侧耗时接近 0、被噪声淹没，**证伪不出可靠区分**。换成「同一次运行内两种配置」的比值后两侧才拉开到 3 倍余量。**比值型断言的前提是分子分母都是「有意义的量级」**，一边趋近 0 时比值不再稳定。

### Fixed

- 🐛 **`YdMarkdown` 的动态依赖缓存从未命中——每个组件实例都重新加载 `highlight.js`（数 MB）**：`getImportedModules()` 与 `importCache` 原先写在 `markdown.vue` 的 **`<script setup>`** 内（注释还自称 "Module-level cache for dynamic imports"），但 `<script setup>` 的顶层代码**每个组件实例的 setup 都会重新执行**，因此 `importCache` 每次都从 `null` 起步、**缓存一次都没命中过**。测试里实测单次首挂载要 **~8s**（`import("highlight.js")` 的真实加载开销），全量并发下直接顶破用例超时。
  - **修法**：抽出 `src/components/base/markdown/markdown-deps.ts`，把 `getImportedModules()` 与模块级 `importCache` 移入（该目录已有 `use-markdown-editor.ts` 等外部模块先例）。**只移无 props 依赖的部分**：`depsCache`（缓存 `markedInstance`，其 `Renderer.code` 按 `props.highlight` / `props.highlighter` / `props.codeBlock` 定制）**特意留在 `<script setup>` 内保持实例级**。
  - **为什么不加一个普通 `<script>` 块**（更直觉的做法）：`<script>` 与 `<script setup>` 共存时，volar 会为普通块生成 `__VLS_export`，与 `defineProps<Props>()` 的私有类型冲突，`vue-tsc` 直接报 `TS4025: Exported variable '__VLS_export' has or is using private name 'Props'`（实测确认，且把接口 `export` 出去也无效——报的是 `Props` 而非接口名）。抽成外部模块可彻底避开。
  - **收益（实测）**：`i18n-hardcode.test.ts` 的 markdown 用例单跑耗时 **8959ms → 4032ms**（降 55%）。`validate:size` 的「重依赖隔离检查」仍通过（`highlight.js / shiki / katex 仅以动态 import 形式出现`），证明外移未破坏动态 import 隔离性；产物体积 76 files / 3408 kB（较基线 +6.34 kB raw / +1.68 kB gz，即新模块的正常增量）。
  - **顺带修掉同源的另一半：同一实例内 `highlight` / `highlighter` / `codeBlock` 变更不生效**。重渲染此前**只由 `watch(localValue)` 触发**，于是 `setProps({ highlight: false })` 后 DOM 完全不变——`renderer` 里那段「按 `props.highlight` 决定是否走 hljs」的分支永远看不到新值。这是「prop 声明了、改了却没反应」的静默缺陷，与 R7c 修的「highlight prop 声明未读取」同源（那次修的是**首次渲染**这一半，这一半管**变更**）。修法：加多源 `watch([highlight, highlighter, codeBlock])`，变化时清 `depsCache` 并重投 `debouncedRender`。**⚠️ 必须用多源形式 `watch([s1, s2, s3], cb)`，不能写成 `watch(() => [a, b, c], cb)`**——后者每次返回新数组，`Object.is` 恒判不等，会在任意 re-render 时空触发。
  - **证伪记录（两条，逐条单独做）**：① 整体移除该 `watch` → 新增用例精确变红（30029ms 命中 `testTimeout`，因为连重渲染都没触发）；② 只保留重渲染、把 `depsCache = null` 去掉 → **用例仍然通过**。第 ② 条是个**诚实的反例**：它说明当前实现下「renderer 缓存」其实无害，因为 `renderer.code` 回调里读的是 `props.xxx` 的**实时值**而非构造快照。我们**仍然保留** `depsCache = null`，作为**防御性**选择——不让正确性依赖「回调永不缓存 props 快照」这个**没有测试保护**的隐式契约（谁加一行 `const hl = props.highlight` 提前取值就会静默回退）；代价仅限 props 真正变化时重建一次 renderer。该判断已写进源码注释，避免后人误以为这一行是多余的。

- 🐛 **3 个 markdown/i18n 测试文件的等待上限过紧（全量并发下假失败）+ `flow-chart-perf` 的比值测量被单次噪声污染**：
  - **`i18n-hardcode` / `markdown-codeblock` / `markdown-shiki`**：此前它们是「每轮全量偶发失败、单跑全通过」的三例，一直被归因为「并发时序抖动」。本次用**分阶段计时探针**定位到真实机制：不是等待条件写错，而是 **happy-dom 事件循环的长阻塞把 `setTimeout(25)` 拖到 1120ms**（探针实测某轮 `sleep=1120`），多轮累加即 ~8s。三个文件里耗时最长的用例单跑就要 **7.5~10.2s**（`markdown-codeblock` 的 mermaid 围栏用例 10167ms、`i18n-hardcode` 的 markdown 错误条 8959ms、`markdown-shiki` 的 shiki mermaid 7552ms），而等待上限只设了 **15s —— 余量仅 1.5~2 倍**，全量并发一放大必然爆。修法：统一抬到 **60s**（与两文件内既有 mermaid 用例的 60s 显式放宽对齐，也与 `non-vue-functions` 的 plugin 导入同类处置），并给等待函数加**超时带上下文**（含已轮询轮数：轮数少 = 每轮慢，轮数多 = 条件不成立，两者排查方向不同）。同时把 `i18n-hardcode` 里那条「只 `nextTick` 不 `flushPromises`、上限仅 1s」的手写轮询收敛为同款（`flushPromises` 是必须的——marked 走动态 import，只推 nextTick 动不了 import 的 promise 链）。
  - **`flow-chart-perf` 的 `useLayout` 规模比值断言**：`large < small * 12` 偶发失败（实测 `expected 1168.29 to be less than 812.12`，即比值虚高到 ~17.3，逼近平方级区间）。**先排除算法退化**：单跑 9/9 通过，且用证伪法测得真实比值 **≈3.37**（`small≈28ms` / `large≈96ms`），与线性实现（4×）完全吻合。**根因是测量噪声**：原实现 `small` 只测一次，被测到 67ms 的冷态值——单次测量只会被噪声**拉长**（GC / CPU 抢占只会让耗时变大），分母偏小就使比值虚高（与「分母趋近 0 时比值不稳」同一条规则）。修法：改为 **best-of-5 取最小值**（最小值最接近「无干扰时的真实能力」），两侧都稳定后比值反映真实复杂度，阈值 12 **保持不变**（不去放宽阈值——那正是本文件顶部注释已批判过的老路）。连跑 5 轮全绿，阈值余量约 3.5 倍。

- 🐛 **5 个加密族测试文件依赖本地 `.env` 才能通过（CI 上必然失败）**：`secure-storage` / `secure-storage-extended` / `crypto-adapter` / `non-vue-functions`（SecureStorage 段）/ `chat-store` 共 **33 个用例**在缺 `.env` 的机器上全红，症状是 `setItem` 后 `getItem` 返回 `null`（`expected null to deeply equal { value: 42 }`）。
  - **根因两段式叠加，第二段让排查变得困难**：① `src/utils/crypto.ts` 的 `getCryptoSalt()` 在 `VITE_CRYPTO_SALT` 未配置时**直接 `throw`**；② `secure-storage` 的 `setItem` 把加密异常**静默吞掉**（`catch` 里只有 `logger.storage.warn`）→ 最终表现为「写入报告成功、localStorage 却为空、读回 `null`」，**没有任何可见报错**。真正的错误串只有直接调 `encrypt()` 才看得到：`[crypto] 加密盐值未配置…请设置 VITE_CRYPTO_SALT`。
  - **为什么此前"一直是绿的"**：这条依赖靠仓库根目录的 `.env` 提供（走 `import.meta.env` 注入），而 `.env` 被 `.gitignore` 排除（密钥不入库是**正确**做法）。于是本地有该文件的机器全绿，**CI（`actions/checkout` 拿不到 `.env`）从来没绿过**——`.github/workflows/ci.yml` 里没有创建 `.env` 的步骤。这是典型的「靠开发者机器状态才成立的测试」。
  - **修法：测试自备 salt，不改源码**（源码行为是对的——生产环境缺 salt 就该报错）。5 个文件各加 `vi.stubEnv("VITE_CRYPTO_SALT", "vitest-crypto-salt")` 使测试自包含。⚠️ **stub 的放置位置因文件钩子而异，放错会「只过第一个用例」**：
    - `secure-storage-extended.test.ts` 的 `afterEach` 调了 `vi.unstubAllEnvs()` 会反注册所有 env stub → **必须放 `beforeEach`**（最初放模块顶层时只有首个用例生效）。
    - `chat-store.test.ts` 的 `beforeAll` 会**预热加密链路**（真实发起一次 AES-GCM 写入）→ stub **必须在模块顶层且早于该 `beforeAll`**，否则预热本身就抛错、白跑。
    - 另需注意 `vi.restoreAllMocks()` **不清理 `stubEnv`**（两者生命周期独立），故 `afterEach` 只有 `restoreAllMocks` 的文件放顶层即可。
  - **证伪记录**：把 `secure-storage.test.ts` 的 `VITE_CRYPTO_SALT` stub 注释掉后，**精确复现原来的 9 个失败用例**（用例名逐条一致），还原后重新全绿——这是因果关系的硬证据，而非「改完碰巧绿了」。
  - **同批排除的假线索**（记下来避免后人重走）：曾探针确认 happy-dom 下 Web Crypto **可用**（`subtle` + `importKey` 均正常），故不是运行环境不支持加密。

- 🐛 **26 处硬编码可访问文案清零（`literal-i18n-attr` 基线归零）**：`scripts/naming-baseline.json` 里挂账的 26 条 `literal-i18n-attr` 全部改为 `t()` 绑定，基线从 **26 条收缩到 0 条**（语言包 831 → 854 键，zh-CN / en-US 完全对称）。这是 R21 遗留的**非 AI 家族**存量债务——naming §9 只拦「新增」，这 26 条一直被基线豁免着。**为什么它值得单独修**：`aria-label="Clear selection"` 这类**字面量英文**既不会被 lint 抓（§8 只拦 CJK）、也不会被任何测试覆盖，中文界面下读屏念出的是一串英文，且**零报错**——只有真的用读屏走一遍才会发现。
  - 覆盖 13 个文件：`captcha`（3）、`date-picker`（5）、`input`（2）、`color-picker`、`tree-select`、`image`（3）、`table-header`、`message`、`notification`、`layout-header`（3）、`layout-sidebar`（2）、`back-top`、`breadcrumb`、`tab-bar`（2）、`flow-property-panel`。
  - **顺带收敛了 4 处「同类但未被守卫拦到」的字面量**——它们因含 `?` / `:` / 空格而落在 `PROSE_LIKE` 正则之外，属于同一个 bug 的另一半：`input` 的「Show/Hide password」、`layout-sidebar` 的「Expand/Collapse sidebar」、`color-picker` 的 `'Color picker'` fallback。只修被基线记录的那 26 条等于「照着守卫的漏洞打补丁」，故一并改掉。
  - 新增 23 个语言键分落 12 个已有分区（含 2 个新建分区 `image` / `breadcrumb` / `backTop`）。`t()` 一律用模块级直接导入（与 `captcha` / `date-picker` 既有写法一致），**不用 `useI18nSafe()`**——后者返回的 `t` 在 setup 外求值会退化成 fallback，而模块级 `t` 在 SSR 与 hydration 两侧取值路径相同，不引入新的不一致面。
  - **验证**：naming 守卫 `26 current → 0 current`，六项守卫全绿；`vue-tsc --noEmit` 通过。**⚠️ 一条工具链陷阱**：`vp check --fix` 会把**全库 184 个文件**的行尾统一改写（内容零差异），`git status` 因此显示 199 个改动文件——而 `git diff` 对这些文件**只报 `LF will be replaced by CRLF` 警告、正文空白**，极易被误判为「无改动」而放过。必须用 `git diff --numstat --ignore-cr-at-eol` 把「纯行尾」与「实质改动」分开，再 checkout 掉前者（本次 181 个），否则提交里会混进一堆噪音。**`--fix` 的副作用范围是全库，不是本次触及的文件。**

- 🐛 **`YdStatistic` 的 `bgDecor` 安全判定收敛到共享 `safeHref`**：该组件此前自带一份**私有**的 `isSafeUrl` —— 黑名单只认 `javascript:` / `data:` 两个前缀，外加「`new URL()` 解析得动即放行」。而全库链接场景（R18 起）走的是 `src/utils/safe-href.ts` 的「归一化 + 黑名单」：先剥掉控制字符 / 空白符再判前缀。两套判定的差异不是风格问题，是**可绕过**：只要在协议前塞一个空格或 `\t`（`"  javascript:alert(1)"`），前缀判定就失效，而 `new URL()` 照样解析成功 → 载荷被原样写进 `background-image`。`vbscript:` 这类**黑名单没枚举到**的协议同样直接放行。现改为统一调用 `safeHref`，与全库同源。
  - **证伪记录（含一条重要教训）**：新用例**只能在值本身能通过 happy-dom CSS 解析时**才证伪得出来。带 `\t` / `\u0000` 的值确实能被 `new URL` 接受、也确实被新实现拒绝，但 happy-dom 的 CSS 解析器会把这类值**整个丢弃**（`style.backgroundImage` 恒为空串）——断言对两种实现都成立，等于没测。最终保留的 DOM 用例是 `"  data:text/html,x"`（前导空格 + 无控制字符，happy-dom 会保留），**注入旧实现后该用例精确变红**（`expected 'background-image: url("data:text/html…' to be undefined`）。其余混淆形态（`vbscript:` / `\t` / `\n` / `\u0000` / `data:image/svg+xml`）在 `safeHref` 函数层用表驱动钉死——并**在注释里显式声明**它是共享函数的守卫、不是组件边界的证伪（换回旧实现这组仍会绿），避免后人误以为它拦得住回退。
- 🐛 **K2：带 `:::demo` 的文档页在生产构建下报 `Hydration completed but contains mismatches.`**：根因在 **`@vitepress-code-preview/plugin` 的容器渲染器**——它无条件往容器末尾拼一个 `<${virtualId?.replace('-','')} />`，而 `virtualId` 只在**带代码块**的 `:::demo` 上有值。文档里大量用的是「内联写法」（`:::demo` 后紧跟一行 `<Comp />`，不带代码块），这类容器拿不到 `virtualId` → 拼出 **`<undefined />`**：SSR 侧 Vue 把它当**未知自定义元素**（渲染为 `<!---->` 注释锚点），客户端 hydration 时按元素解析 → 每个内联 `:::demo` 贡献一条 `Hydration node mismatch`。新增 `docs/.vitepress/plugins/demo-container-hydration-fix.ts`，包裹 `container_demo_open` 渲染器，在 `virtualId` 为空时把尾部的 `<undefined />` 剥掉；在 `docs/.vitepress/config.ts` 里于 `md.use(demoPreviewPlugin, …)` **之后**注册（顺序反了会被后者覆盖）。**修复后 `/ai/playground`、`/ai/showcase`、`/components/streaming-markdown`、`/components/chat-page` 等全部内联 demo 页重新 `docs:build` 后 hydration 零 mismatch**。
  - **附：`YdChatPage` 的 `--enter` 标记从「computed 内副作用」改为 `ref + watch`（防御性重构，非 K2 根因）**：`--enter` 消息入场标记原先由一个带副作用的 computed getter 计算（读一次改一次 Set），改为 `ref` + `watch(renderMessages, …, { immediate: true })` 并在每轮**整体替换** Set。**诚实结论**：SSR 与 hydration 是**两个独立组件实例**、各自持有独立的 `enteringMessageIds`，两种实现实测**可观测等价**（SSR / hydrate / 同 id 新数组 / 追加新行四条路径返回值逐字相同），因此它**并非**上述 mismatch 的来源，本次改动只是把「getter 求值即改状态」这个反模式收敛掉。**唯一可证伪的契约是「一次性标记必须每轮整体替换」**：写成 `if (fresh.size > 0) enteringMessageIds.value = fresh` 时，`tests/chat-page.test.ts` 新增的两条 K2 用例中「无新行的下一轮必须清空」精确变红（`expected [ true, true ] to deeply equal [ false, false ]`）。
  - **测试教训**：原先那条 K2 回归用例是**恒真假绿**——它只用 `mount()` 跑两轮 `setProps`，全程没有 SSR↔hydration 环节，脏实现在纯客户端下天然自洽，断言永远成立。重写为两条：① 用 `renderToString(createSSRApp(…))` 得到 SSR 首帧 HTML、再用 `createSSRApp(…).mount(container)` **真 hydrate**，断言首帧 `--enter` 类名一致；② 断言「一次性标记在无新行的下一轮必须清空」。⚠️ 顺带记一个陷阱：**`createApp(...).mount()` 是「替换内容」而非 hydrate**，用它测 hydration 恒绿（零警告）——必须 `createSSRApp`。
- 🐛 **`pnpm verify:browser` 语音场景（场景 5）首轮偶发假失败**：停录音前写死 `delay(1200)`，但「进入录音态」只代表 `start()` 已返回，此刻 `MediaRecorder` 往往还没开始吐数据。而 `getUserMedia` + 编码器协商在**全新 profile 的首次调用**明显更慢——实测**同样等 1200ms，首轮产出 0 字节、第二三轮 11~12KB**，于是首轮停在一个还没产出 chunk 的 recorder 上，`onstop` 里 `new Blob([])` 就是 0 字节。**是测法问题，不是组件缺陷**（与本仓「首次 AES-GCM 写入 762ms、之后 2~3ms」同一类根因：绝对值型等待被一次性开销整段吃掉）。改为**状态型等待**：demo 新增 `data-live-seconds` 活探针（`blobSize` 要 `stop` 之后才有值，不能拿来当录音中的同步点），脚本等到 ≥ 2 秒再停。修复后连跑 3 轮稳定产出 `25210` 字节，并已重做证伪（仍只挂场景 5）。**注：`useAudioRecorder` / `useVoiceChat` 本身无改动**，纯核验脚本侧修正

- 🐛 **R23 AI 指南三个 Markdown demo 渲染为空盒子**：`MarkdownShikiDemo` / `MarkdownMermaidDemo` / `MarkdownKatexDemo` 误把 `YdMarkdown` 的入参写成 `:content="content"`，而该组件的入参是 **`modelValue`（`v-model`）**——错误的 prop 被 Vue **静默忽略**，`YdMarkdown` 收到空内容后正常渲染出一个空容器：**不报错、不告警、`pnpm check`（含 docs 守卫）与 `vp test` 全绿，单测也看不见**（happy-dom 不执行真实渲染管线，demo 也没有单测）。只有把 `pnpm docs:build` 产物用**真浏览器打开**才暴露。三处统一改为 `:model-value="content"`（对齐 `docs/components/demos/MarkdownReadonlyDemo.vue` 的既有用法）。
  - **真机核验方式**：系统 Edge headless 打开 `docs/.vitepress/dist/ai/showcase.html` 并 `--dump-dom` 取渲染后 DOM，逐条确认产物而非只看像素——shiki 输出 44 个带 `--shiki-light:#…` 着色变量的 `span`、mermaid 输出 `aria-roledescription="flowchart-v2"` 的 SVG、KaTeX 输出 `class="katex"` / `katex-display` / `katex-html` 节点、三处 `yd-markdown__content` 均非空。同批核验另外五个 AI 页：`streaming-architecture`（flowchart）、`agent-loop`（`aria-roledescription="sequence"` 时序图）、`copilot`（`yd-chat-bubble` + `yd-prompt-input`）、`security`（3 × `yd-markdown`，内嵌 mermaid + KaTeX 均已渲染）、`index`（纯文案，无 demo）。
  - **教训**：docs 守卫只查「属性表标题 + 每页最多一个顶层 `<script setup>`」，**查不出 demo 传了不存在的 prop**；`tests/**` 又不参与 `validate:types`。这类「传错 prop 被静默忽略」的缺陷目前**整条验证链都拦不住**，只能靠真机渲染——`pnpm verify:browser` 就是为此补的。

## [0.4.0] - 2026-09-25

### BREAKING CHANGES

本版本为**破坏性版本**。版本号决策：`0.3.0` 已于 2026-08-30 发布（`0.3.x` 已耗尽），0.x 段按语义化版本以 **minor 位承载破坏**，故本次发 `0.4.0`。此前散落在 [Unreleased] 的三项 🧨 变更在此收敛承载：

1. **Upload `action` prop 移除（R11-3）**：该 prop 自始未接入请求逻辑，传了等于没传。真实上传通道只有 `custom-request`；需要演示假上传请改用 `mockUpload`（见第 2 条）。迁移：删除模板上的 `action="..."`，改为配置 `custom-request`。
2. **Upload 假上传默认废止（R5.1）**：未配置 `customRequest` 时条目直接置 `error`（`errorMessage` 提示未配置处理器）并输出 `console.warn`，不再 `setTimeout` 假成功。迁移：演示环境显式传 `:mock-upload="true"`；生产环境必须提供 `custom-request`。
3. **`AiChatMessage.content` 类型扩展（R13-1）**：类型由 `string` 变为 `string | AiMessagePart[]`。**运行时影响面很小**——无附件消息仍以 `string` 形态存储（`buildMessageContent()` 保证）；**类型层面**直接按字符串使用 `content` 的消费方（`msg.content.length` / `msg.content.slice()` / 赋给 `string` 变量等）需改为 `getMessageText(msg.content)` 投影。导入路径零破坏（原路径保留并 re-export）。

非破坏变更（R19~R23：token 估算、模型参数编辑、a11y 专项、i18n 硬编码清零、体积门禁、AI 指南文档与 showcase）随本版本一并发布，明细见下方 Added / Changed / Fixed。

### Added

- ✨ **体积门禁（R22）**：`validate:size` 不再是「只打印不拦截」——它现在跑 `scripts/size-report.js --check`，两条线都失败即退出 1。① **总量天花板**：gzip / raw / files 任一超过基线 `size-baseline.json` 的 1.5× 即红（防失控增长，例如有人把 `highlight.js` 从动态 import 改回静态、gzip 会瞬间 +500KB）；② **重依赖隔离**：直接查 `src/**` 源码契约，`highlight.js` / `shiki` / `katex` 只允许动态 `import("x")`，**不得**静态 `import x from "x"`（那会把库打进默认 chunk）——`.d.ts` 里的类型 import 因被编译擦除而放行。基线已更新到当前真值（76 files / 3.48 MB / 748 kB gz）。**两条线均已逐条证伪**：临时塞入静态 import → 红；把基线 gzip 改小到 100KB → 三条天花板全红；还原后全绿
- ✨ **AI 界面文档与 Showcase（R23）**：Vitepress 新增「AI 指南」分组（`/ai/` 路由，独立侧边栏 + 导航项，规避组件页「必须含 `## 属性` 表」的文档守卫要求）。6 个概念页：`index`（总览与组件对号入座）、`streaming-architecture`（块级增量原理图 + 最小示例）、`agent-loop`（interrupt/resume 时序图 + 关键不变式）、`copilot`（三步最小接入）、`security`（三层消毒 + 沙箱）、`showcase`。demo 组件统一放 `docs/ai/demos/*.vue`（沿用 `MarkdownPreviewDemo.vue` 的「独立 .vue + md 导入渲染」惯例，每页 ≤1 个顶层 `<script setup>` 以过文档守卫）：`StreamingDemo`、`ArchDiagramDemo`（YdMermaid 流程图）、`AgentLoopDemo`（YdMermaid 时序图）、`CopilotDemo`（YdChatBubble + YdPromptInput）、`MarkdownShikiDemo` / `MarkdownMermaidDemo` / `MarkdownKatexDemo`、`ApprovalFlowDemo`（YdConversation + YdChatBubble 待审批态）。**真机 Chrome 手测（R16/R17 转交）仍挂账**：demo 随 `pnpm docs:build` 已编译通过，但视觉效果需真机核验
- ✨ **新增性能/体积测试（R22）**：`tests/use-chat-scroll-virtual.test.ts`（5 例，覆盖测高缓存 `measureItem` 写入、前缀和 + 二分定位 `indexAtOffset`、key 跟随缓存错位、`estimatedItemHeight` 兜底、未传 `keys` 时的 `cacheKeyOf` 退化）+ `tests/streaming-block-render.test.ts` 补「文档翻倍时累计 parse 字符量近似翻倍、拒绝平方级」线性增长断言（钉死 R6 规格，回退 O(n²) 必炸）
- ✨ **naming 守卫新增第 9 条 `literal-i18n-attr`（R21）**：扫描模板上 `placeholder` / `title` / `label` / `aria-label` / `alt` / `empty-text` / `description` 的**未绑定字面量英文**文案。§8 只拦 CJK，**英文硬编码此前完全静默通过**——`aria-label="Clear selection"` 这类写法既不会被 lint 抓到、也不会被快照覆盖，只有真的用读屏走一遍才会发现，而那时它已经在线上跑很久了。三个刻意设计：① 只匹配**未绑定**属性，`:aria-label="t(...)"` 因为属性名前是 `:` 而被正则的 `\s` 天然排除，不会误报；② 值要过一层「像散文」判定，`#ffffff` / `rgba(...)` / `100%` 这类符号型占位被豁免；③ 存量 26 处（全部在**非 AI 家族**）显式记进 `scripts/naming-baseline.json` 记账，基线**只能收缩、不能新增**——AI 家族必须为零，另有测试钉死这条
- ✨ **新增 i18n 键（R21）**：`markdown.renderFailed` / `markdown.dismissError`、`chatPage.selectionActions`、`artifact.previewFrame`、`mermaid.loading`，zh-CN + en-US 同步

- ✨ **流式输出区 live region（R20）**：`YdStreamingText` / `YdStreamingMarkdown` 新增 `live` prop（`'polite' | 'off'`，默认 `'polite'`），开启时根节点挂 `role="log"` + `aria-live="polite"` + `aria-busy`，`aria-busy` 跟随「是否还在流」。`YdConversation` 新增 `ariaBusy` prop（与既有 `ariaLive` 命名对称），`YdChatPage` 改为 `:aria-busy="streaming"`。**用 `aria-busy` 而不是自己写节流定时器**：`aria-busy="true"` 会让辅助技术**挂起播报**、翻回 `false` 时把这段时间的更新**整体播报一次**，这恰好就是「流式不刷屏、结束后念一遍」；而「什么时候该念」是辅助技术自己的判断，组件只需给对信号。⚠️ **不能用「流式中把 `aria-live` 设成 `off`、结束时设回 `polite`」替代**——切换 live region 的**取值不会播报已有内容**，播报只在该区域生效**之后**发生的变化上触发，那样写的结果是全程静音、结束时也不播（`YdChatPage` 原先正是这么写的，本轮修正）
- ✨ **滚动锁抽为 `src/composables/use-body-scroll-lock.ts`（R20）**：导出 `lockBodyScroll` / `unlockBodyScroll` / `useBodyScrollLock(active)`。`useOverlay` 的引用计数此前是**私有**的，其他浮层无法参与，各自直接写 `body.style.overflow` → 两个浮层同时打开时**先关的那个会把后关的解锁**，背后重新变成可滚动。现在全局共用同一个计数，且还原的是**首次上锁之前**的原值（而不是无条件写 `""`）。顺带修掉 `useOverlay` 的一个计数泄漏：`watch` 里写的是 `if (val) { lockBodyScroll(); didLockScroll = true; }`，`modelValue` 往返 `true → false → true` 时会重复上锁而只在 `onAfterLeave` 解锁一次，计数永久不为零、`body` 从此再也滚不动；改为按「当前是否持锁」的状态翻转去重
- 🎨 **新增 i18n 键（R20）**：`inputNumber.increase` / `inputNumber.decrease`（加减按钮可访问名）、`select.clear`（清空选择）、`attachmentPreview.removeGeneric` / `previewGeneric`（无文件名时的通用可访问名），zh-CN + en-US 同步

- ✨ **token 启发式估算 `src/utils/token-estimate.ts`（R19）**：新增 `TOKEN_LATIN_CHARS_PER_TOKEN`（`4`）/ `TOKEN_OTHER_PER_CHAR`（`1`）/ `estimateTokens(text)` / `resolveTokenCount(input)`。给 `YdTokenCounter` 在拿不到后端真实用量时兜底，也供消费方在发请求前预估用量。优先级 **`count` → `tokenizer(text)` → 内置启发式**；`tokenizer` 抛错或返回非法值时**回退启发式而不是让渲染崩掉**，且回退后 `estimated` 仍为 `true`——回退不是静默降级。两个「合法值被当成缺省」的坑已主动规避：`count: 0`（本轮一条都没用）用 `typeof count === "number" && Number.isFinite(count)` 判定，写成 `if (count)` 会掉进估算分支把「0 token」显示成文本长度；文本长度用 `for...of` 按**码点**迭代，`text.length` 会把代理对（emoji、CJK 扩展 B）算成两个字符。**这是估算不是分词**，整体 ±30% 量级，凡是展示给用户的地方都必须带估算标记
- ✨ **`YdTokenCounter` 内置估算（R19）**：`count` 变为可选，新增 `text`（待估算文本）与 `tokenizer`（外部真分词器，优先于内置启发式）。估算值前渲染 `≈`（`aria-hidden`）**并**附一段仅读屏可见的说明——**只挂 `title` 不够**，键盘与触屏用户根本触发不到 tooltip。估算出的 count 同时参与上下文占用条，不是两套数
- ✨ **`YdModelSelector` 参数编辑（R19）**：新增 `params`（`v-model:params`）与 `paramSchema` 两个 prop、`update:params` / `params-change` 两个事件（均回传**完整对象**），以及 `src/utils/model-params.ts` 的 `ModelParamSchema` 与 `defaultParamValue` / `resolveParams` / `clampParamNumber` / `coerceParamValue` / `isSameParams` / `resetParams` / `precisionFromStep` / `isParamDefault`。`type` 决定控件（`number` → `YdInputNumber`、`boolean` → `YdSwitch`、`enum` → `YdSelect`），小数位数由 `step` 推导；**不传 `paramSchema` 就整块不渲染**（不是渲染成空壳）。**组件不内置任何厂商的参数表**——内置表一定会过期，而且过期时不报错，只是静默给出错误的值。三个语义坑各有专门断言：① `params` 里的 `0` / `false` / `''` 是合法值，**不得被 schema 的 `default` 覆盖**；② **schema 之外的键原样保留**（挂在 `params` 上的 `seed` / `stop` 等厂商专有参数不能因为用户动了一下温度就消失，那会表现为「保存后行为变了」但零报错）；③ 外部 `params` / `paramSchema` 变化同步本地状态时带 `isSameParams` 去重，否则消费方传内联对象字面量时每次渲染身份都变，会「边输边被重置」。`ModelOption` 新增 `providerColor` 用于完全自定义品牌色
- ✨ **提供商品牌色 token（R19）**：`src/styles/tokens/ai.css` 新增 `--yd-ai-provider-default` 与 `--yd-ai-provider-openai` / `anthropic` / `google` / `mistral` / `cohere`（含暗色提亮变体）。组件只把 `provider` 归一成 slug（小写、非字母数字换 `-`）后取 `var(--yd-ai-provider-<slug>, var(--yd-ai-provider-default))`——**新增厂商只需加一条 token，不必改组件代码**
- 🎨 **新增 i18n 键（R19）**：`tokenCounter.estimatedHint`（估算说明）、`modelSelector.params` / `modelSelector.paramsReset`（zh-CN + en-US 同步）

- ✨ **`YdInlineCitation` 预览卡（R18）**：`[n]` 上标引用新增 hover / 键盘聚焦预览卡（标题 + 摘要 + URL + 「按 Enter 打开来源」提示）。新增 `summary` 与 `placement` prop（默认 `'top'`，视口不足自动翻转，箭头跟**翻转后**的方位）。**刻意自用 `usePopper` + `usePopperPosition` 而不复用 `YdTooltip` / `YdPopover`**：`YdTooltip` 是 `role="tooltip"` 语义且 `interactiveHover: false`（鼠标一移开就关，正好），但 `YdPopover` 的 `__wrapper` 是 `display: inline-block`，套在上标上会改变基线对齐。卡片**只放文本、不含任何可点击元素** —— `role="tooltip"` 的语义前提就是内容非交互，否则键盘用户会聚焦进 tooltip 内部却无法用 `Escape` 退出。展开期间触发元素带 `aria-describedby` 指向卡片 `id`（只在展开时挂，避免指向不存在的 id）；`title` / `summary` / `url` 全空时不弹卡（空 tooltip 对读屏是纯噪音）；`<Transition>` 复用 R9 动效基座（只过渡透明度 —— 位置由内联 `transform` 决定，过渡 `transform` 是死代码）
- ✨ **`YdTokenCounter` 上下文占用条（R18）**：新增 `contextLength` prop，**单位千 token**，与 `ModelMeta.context_length` 同单位、可直接 `:context-length="option.meta?.context_length"` 透传。渲染为 `role="progressbar"` + `aria-valuemin/max/now` + `aria-valuetext`（`64k / 128k（50%）` 形式，纯数字对用户无意义）；未传 `label` 时以 i18n「上下文占用」作 `aria-label`。按占用率分档着色（`< 75%` / `75%~90%` / `>= 90%`）。**窗口未知时整条不渲染** —— 一根 0% 的条会被读成「窗口很大、几乎没用」，与「不知道窗口多大」是两件事
- ✨ **`YdKnowledgeChip` 支持从 model meta 取占用（R18）**：新增 `usedTokens` + `contextLength` 两个 prop，省去调用方自己算百分比；`contextUsage` 仍然保留且**显式给定即优先**（跨轮累计、含系统提示词的口径得由调用方掌握）。占条按占用率分档着色，阈值与 `YdTokenCounter` **同源**；窗口未知时同样不渲染。占条显式 `aria-hidden` —— 可点击变体里它位于 `<button>` 内部，按钮内容对读屏是呈现性的，嵌套 `progressbar` 语义不成立，占用情况由 `contextLabel` 承担
- ✨ **上下文窗口共享纯函数 `src/utils/context-window.ts`（R18）**：`CONTEXT_LENGTH_UNIT`（`1000`，`context_length` 的单位是千 token）/ `CONTEXT_USAGE_WARNING_PERCENT`（`75`）/ `CONTEXT_USAGE_DANGER_PERCENT`（`90`）/ `ContextUsageLevel`，以及 `resolveContextWindow` / `clampPercent` / `contextUsagePercent` / `contextUsageLevel` / `formatTokenCount`。`token-counter`、`knowledge-chip`、`model-selector` 三处共用同一份换算与阈值 —— 此前 `ModelMeta.context_length` 只有 model-selector 的展示在读，占条数据全靠调用方手工算，单位与阈值没有单一来源时同一份数据会画出两种东西，而且不会报错，只是颜色悄悄不对。非法值（缺省 / `NaN` / `Infinity` / `<= 0`）统一返回 `0`，由调用方判定「窗口未知」
- ✨ **链接场景的统一「校验 + 取值」`safeLinkHref`（R18）**：新增于 `src/utils/safe-href.ts`（并从 `utils/index` 导出）。不安全时返回 `""`、安全时返回可直接绑到 `href` 的串 —— **判断与取值必须是同一次调用**。同时把「剥离空白 / 控制字符混淆」抽成 `normalizeUri` 并导出，因为白名单前缀判定也必须基于归一化形态（见 Fixed）。`allowRelative` 参数显式承载「是否放行 `#锚点` / `/站内路径`」，这是 `YdInlineCitation`（不放行）与 `YdSources` / `YdSourcePanel`（放行）之间**唯一**的白名单差异
- ✨ **`YdModelSelector` 导出 `ModelMeta` / `ModelOption`（R18）**：`ModelMeta` 此前是组件内私有接口，消费方拿到 `change` 事件的 `meta` 后无法给变量标注类型。现从组件与 `model-selector/index.ts` barrel 一并导出；`context_length` 的字段注释写明单位为千 token
- 🎨 **新增 i18n 键（R18）**：`inlineCitation.openHint`（预览卡「按 Enter 打开来源」）、`tokenCounter.contextUsage`（占用条 `aria-label`）、`tokenCounter.usageValue`（`aria-valuetext` 模板），zh-CN + en-US 同步

- ✨ **语音链路组合式 `useVoiceChat`（R17）**：新增 `src/composables/use-voice-chat.ts`，把 `useAudioRecorder`（录音）与 `useVoice`（Web Speech 识别）**合成一条链**——录音与识别并行开跑，停止后两路各自异步收尾，到齐才产出 `VoiceChatResult`。**必须单独抽一层的原因**：`MediaRecorder.onstop` 与 `SpeechRecognition.onend` 谁先到不确定（识别可能因静音早就自己结束了），直接在组件里写「先停录音再等识别」会在任一路先行时丢数据；用 `audioSettled` / `waitingForSpeech` / `speechFailed` 三个标志把两条回调都汇到同一个 `maybeFinish()`，**任意顺序、任意次数触发都收敛到同一次产出**。`phase` 三态（`idle` / `recording` / `finalizing`）——`finalizing` 是必需的第三个状态：按下停止后两路还在收尾，界面需要显示「识别中…」而不是立刻回待机。**降级**：无 `SpeechRecognition` 时录音照常、走**纯附件**路径（`text=""`、`fallbackToAttachment=true`）；识别中途报错**立刻停止等待**（规范上 `onerror` 后通常补一个 `onend`，但实现不一致，赌错会让链路永远卡在「识别中…」），已识别片段仍保留、录音照常产出——识别是**加分项**，它任何一步失败都不该让录音白录。选项 `lang` / `transcribe`（`MaybeRefOrGetter`，置 `false` 等价于「只录语音条」）/ `barCount` / `levelInterval` / `mimeTypes` / `transformTranscript` / `onResult` / `onError` / `onPhaseChange`
- ✨ **录音组合式 `useAudioRecorder` 与三个可单测纯函数（R17）**：新增 `src/composables/use-audio-recorder.ts`，把原先写在 `YdVoiceInput` 里的 MediaRecorder 逻辑抽出来（`useVoiceChat` 也要用；`AnalyserNode` 采样循环需要自己的生命周期，塞在组件里会让组件同时管渲染和 Web Audio 资源）。返回 `supported` / `recording` / `duration` / `levels` / `usingAnalyser` / `error` / `start` / `stop` / `cancel`，在组件或 `effectScope` 内使用时作用域停止会自动 `cancel()` 释放麦克风。导出三个**不依赖任何浏览器 API**的纯函数：`pickAudioMimeType(isTypeSupported?, candidates?)`（按优先级协商可用 MIME，全不支持返回 `""` 表示「不指定」）、`computeAudioLevels(data, barCount)`（**时域**采样 → 每段 RMS，0~1，**不做显示增益**）、`createIdleLevels(barCount?)`（无 `AudioContext` 时的确定性待机波形）。常量 `AUDIO_MIME_CANDIDATES`（6 个候选：opus/webm/ogg/mp4/mpeg）/ `AUDIO_RECORDER_ERRORS` / `AUDIO_RECORDER_BAR_COUNT` / `AUDIO_RECORDER_LEVEL_INTERVAL`
- ✨ **`YdVoiceInput` 支持语音识别与真实振幅波形（R17）**：新增 `transcribe` prop（默认 `false`，既有消费方行为零变化）。组件内部**统一走 `useVoiceChat`**，不再自己管 MediaRecorder——默认（`transcribe=false`）即等价于「只录语音条」，开启后 `stop` 事件额外携带识别文本。波形从「按 `i` 算的假高度 + CSS `bounce` 动画」换成 `AnalyserNode` **真实振幅驱动高度**（呈现层增益 3，`transition: height 100ms` 平滑），无 `AudioContext` 时退化为确定性待机波形。`finalizing` 阶段按钮与取消键禁用、波形降透明度。MIME 类型改走 `MediaRecorder.isTypeSupported` 协商
- ✨ **`YdAudioMessage` 进度 seek 与换源重载（R17）**：波形同时是进度条——**已播放部分**按 `currentTime / duration` 染色（`.yd-audio-message__bar--played`）；**点击**任意位置按比例跳转；**键盘** `←` / `→` 步进 5 秒、`Home` / `End` 到两端、`空格` / `回车` 切换播放。进度条带 `role="slider"` + `tabindex="0"` + `aria-valuenow` / `aria-valuemax` / `aria-valuetext`（`00:12 / 01:40` 形式），无关按键（如 `Tab`）不吞默认行为。**`src` 变化时重建播放器**并复位进度与播放态——AI 场景里消息重生成、切换版本都会换源，不重建就会继续播旧音频；`loop` 变化则即时生效、不重建。新增 `error` 事件（`src` 失效 / 格式不支持）
- ✨ **`docs/components/voice-chat.md`（R17）**：`useVoiceChat` + `useAudioRecorder` 完整文档——链路图、为什么需要单独一层（两路 join 竞态）、选项与返回表、`VoiceChatResult` 字段表、三个纯函数的取舍说明（为什么用**时域** RMS、为什么待机波形**不**归一化到 0~1）、降级矩阵、浏览器支持。已接入 VitePress 侧边栏（AI 界面分组，紧随 `useChatStore`）
- ✨ **会话持久化 store `useChatStore`（R16）**：新增 `src/stores/chat/index.ts`——一个 **pinia setup store**，管**多条**会话的归属 / 落盘 / 导入导出，与管「**一条**对话的消息流转」的 `useChat` **并列、不互相包**（`useChat` 保持零 pinia 依赖；pinia store 里跑流式副作用很难测；消费方经常只用其一）。接线由消费方完成：`watch(chat.messages, (m) => store.setMessages(session.id, m))`。**持久化默认关闭**，必须显式 `enablePersistence()` 才建立 `watch` 订阅——这是 R16 的安全约束，也是不复用 `secureStoragePlugin` 的原因（插件的模型是「在 store 名单里就自动持久化」，没有运行时开关，且会把运行时字段与派生状态一起写进去）。落盘一律走 `secureLocal`（AES-GCM，**绝不明文写 localStorage**）。API：状态 `sessions` / `activeId` / `persistenceEnabled`，派生 `activeSession` / `sessionCount`，CRUD `findSession` / `touch` / `createSession` / `deleteSession` / `renameSession` / `setActiveSession` / `setMessages` / `appendMessages` / `updateSession` / `clearAll`，持久化 `enablePersistence`（`key` / `debounce` / `restore` 三选项，返回是否恢复成功）/ `disablePersistence` / `restoreFromStorage` / `saveNow` / `clearPersisted`，导入导出 `exportSessions` / `exportSnapshot` / `importSessions`（`replace` | `merge`，失败走 `{ ok: false, error }` 不抛异常）。**以子路径 `yd-admin/stores/chat` 发布，主 barrel 不导出它**：pinia 是 `optional: true` 的 peerDependency，主 barrel 目前对 pinia 只有 `import type`、产物里没有 `from "pinia"` 的运行时 import——不装 pinia 也能用本库的组件，把 `defineStore` 挂进主 barrel 会断掉这条
- ✨ **会话文件类型与纯函数 `src/types/ai-session.ts`（R16）**：定义 `AiChatSession` / `AiChatSessionFile` / `AiChatSessionSnapshot` 与格式常量 `AI_CHAT_SESSION_FORMAT`（`"yd-admin.chat-session"`）/ `AI_CHAT_SESSION_VERSION`（`1`）/ `AI_CHAT_SESSION_TITLE_MAX`（`30`）。纯函数：`createChatSession()`、`deriveSessionTitle()`（取**首条 user 消息**文本、压缩空白、超 30 字截断补 `…`）、`isEphemeralUrl()`、`sanitizeAttachmentUrl()`、`sanitizeMessageForStorage()`（剥掉 `interrupt` 运行时状态、`pending` / `streaming` 归一为 `aborted`、附件 URL 打失效标记）、`sanitizeSessionForStorage()`、`serializeChatSessions()` / `serializeChatSnapshot()` / `parseChatSessions()` / `parseChatSnapshot()`（解析失败给原因码 `invalid-json` / `invalid-shape` / `format-mismatch` / `version-unsupported`，版本比当前新时**不猜测**直接拒绝）。另加三条编译期守卫：`_SessionSerializable`（会话链路不得含 `File` / `Blob` / 函数）、`_ExpiredFlagsAgree`、`_SessionMessagesAreChatMessages`。`_Equals` / `_Expect` 由 `ai-message.ts` 改为 `export type` 供本文件复用**同一份**定义——各文件自带一份实现会随时间漂移，而这类工具类型一旦不一致，守卫的结论就不可比
- ✨ **附件失效标记 `expired`（R16）**：`AiImagePart` / `AiFilePart` / `AiFileItem` 新增可选 `expired?: boolean`，表示「这个 URL 在当前会话里已经取不到了」，供 UI 显示占位而不是裂图。落盘清洗规则：`blob:` 保留原串 + `expired: true`（objectURL 生命周期绑定创建它的 document，刷新后必然失效，但保留原串便于调试）；`data:` **剥离**（`undefined`）+ `expired: true`（base64 体积可能极大，且等价于把文件内容写进存储）；`http(s):` 等原样保留。`File` / `Blob` 对象本身**从不入库**，只存元数据
- ✨ **会话导出下载工具 `downloadChatExport`（R16）**：新增 `src/utils/chat-export.ts`，从包入口导出。`YdChatPage` 的 `export-messages` 事件只派发**文本**、不做副作用（组件不碰 `window` / 不碰 DOM 下载，单测里就不必 mock 一堆浏览器 API），「默认实现」因此落在工具函数里：`@export-messages="(format, payload) => downloadChatExport(payload, { format })"`。`format` 决定扩展名与 MIME（`json` | `markdown`）；无 `document` / `URL.createObjectURL` 的环境（SSR、部分测试环境）返回 `false` 而**不抛错**；`revokeObjectURL` 放在宏任务里而不是 `click()` 之后立即调用（部分浏览器在下载真正开始前释放 blob 会拿到空文件）。配套 `sanitizeFilename()` 替换 `/ : * ? " < > |` 与控制字符——消费方常拿会话标题当文件名，而标题来自用户输入
- ✨ **`docs/components/chat-store.md`（R16）**：`useChatStore` 完整文档——与 `useChat` 的职责对照表、基本用法与接线示例、安全约束表（默认关闭 / 加密 / 关闭后不再写 / 运行时状态不入库 / 失效附件不入库）、状态与计算属性表、CRUD / 持久化 / 导入导出方法表、`enablePersistence` 选项表、存储格式与版本、附件失效标记规则、`downloadChatExport` 参数表。已接入 VitePress 侧边栏（AI 界面分组，紧随 `useChat`）
- ✨ **多版本回答 `AiChatVersion`（R15）**：`AiChatMessage` 新增 `versions?: AiChatVersion[]` 与 `activeVersion?: number`。版本只承载「会随重新生成而变化的负载」（`content` / `status` / `reasoning` / `toolCalls` / `sources` / `usage` / `files` / `error` / `createdAt`），**不含** `id` / `role` / `versions` 自身，因此不存在递归、可直接 JSON 序列化（R16 持久化要用）。**消息顶层字段恒为 `versions[activeVersion]` 的镜像**，旧消费方读 `msg.content` 完全不变（纯新增字段，非破坏）。镜像不变式由 `useChat` 单点维护，所以流式增量也会落到版本里。`interrupt`（R14 审批挂起点）**刻意不属于版本**：它绑定「当前正在跑的回合」，是运行时状态。配套纯函数：`getMessageVersionCount()`（无 `versions` / 空数组视为 1）、`getActiveVersionIndex()`（越界 / `NaN` 夹取）、`versionToMessagePatch()`、`createVersionFromMessage()`、`setActiveMessageVersion()`（就地切版本，返回是否**真的**发生切换）、`pushMessageVersion()`（追加并切过去，首次追加先把当前负载快照成版本 0）、`replaceMessageText()`（替换文本、保留图片 / 文件分片）。`versionToMessagePatch()` 的返回类型写成由 `AI_CHAT_VERSION_PAYLOAD_KEYS` 映射出的**精确**形状而非 `Partial<AiChatMessage>`：漏写任何字段都会在字面量处报 TS2741，而不是悄悄退化成「可选所以可以不写」；另加两条编译期守卫把「负载清单 ↔ `AiChatVersion` ↔ `AiChatMessage`」钉死，两个方向都已证伪
- ✨ **`useChat` 版本与分支 API（R15）**：`regenerate()` **语义变更**——不再把回答整条裁掉重建（旧行为会让「上一版说了什么」永久丢失），而是在**同一条** assistant 消息上**追加一个版本**并切过去；消息 `id` 不变、列表不增删，UI 切 `activeVersion` 即可在两版之间来回看。新增 `switchVersion(messageId, index): boolean`（越界夹取；**流式期间直接拒绝**——否则后续增量会写进刚切过去的旧版本，污染那一版的内容）与 `editMessage(messageId, content)`（编辑用户消息并重跑：同一槽位追加 user 版本，紧随其后的 assistant 消息追加回答版本，**单层分支树**；附件沿用原消息，编辑只改文本；空文本 / 非 user / 未知 id / 流式中一律静默忽略）。`retry()` 语义保持不变（原地覆盖当前版本，**不产生新版本**）——三种重跑语义的对比见 `docs/components/use-chat.md`
- ✨ **`YdMessageActions` 版本切换器（R15）**：新增 `versionCount`（默认 `1`）/ `versionIndex` / `versionsDisabled` 三个 prop 与 `version-change(index)` 事件，`versionCount > 1` 时在操作区末尾渲染 `< 2/3 >`（左箭头 / 计数 / 右箭头）。首版禁用「上一版」、末版禁用「下一版」，越界下标夹取；分组带含当前 / 总数的 `aria-label`，计数区 `aria-live="polite"`；计数用等宽字体 + 定宽，`9/10 → 10/10` 时不会顶动两侧按钮。新增 i18n 键 `messageActions.versions` / `previousVersion` / `nextVersion`（zh-CN + en-US 同步）
- ✨ **`YdChatPage` 多版本接线与滚动位置保持（R15）**：assistant 消息由 `YdMessageActions` 承载切换器；用户消息不走 `YdMessageActions`，改为一个与编辑入口同几何（26px 盒 / 同圆角与悬停态）的紧凑切换器。新增 `switch-version(messageId, index)` 事件（**只派发事件、不修改 `messages`**，与 `retry` / `regenerate` 同一约定），消息行新增 `data-message-id` 供锚定定位，`#message-actions` 细粒度插槽新增 `version-count` / `version-index` / `switch-version` 三个插槽 prop。切换时**保持视口锚点**：先量该消息根节点的 `top`，改完数据后按位移校正 `scrollTop`——浏览器只保证 `scrollTop` 不变，一旦被切消息**上方**高度变化，整个视口就会被推移。该能力由 `YdConversation` 新增的 `preserveScroll(anchor, mutate)` 承担（校正结果按可滚动范围夹取，校正后同步「是否在底部」状态；锚点缺失 / 已不在容器内时只执行 `mutate`）
- ✨ **工具审批闭环 interrupt / resume（R14）**：`useChat` 新增 run-loop——流里出现 `requiresApproval: true` 的 `tool_call` 分片时，把该工具调用置为 `approval` 态、在消息上写 `interrupt`，然后**挂起当前回合**（消息 `status` 仍为 `streaming`，`isStreaming` 仍为 `true`）；`approve(toolCallId?, result?)` / `reject(toolCallId?, reason?)` 落下决议（`success` + `output` / `error` + `error`）后，把决议交给 `resume` 回调并消费其返回的分片，**追加到同一条 assistant 消息**（不新增气泡）。续跑段再次需要审批会继续挂起，`while` 循环支持「一段流里连续两次审批」。新增选项 `resume`（缺省复用 `request`——对无状态后端这已足够：重读 `messages` 时最后一条 assistant 的 `toolCalls` 已带决议结果），返回值新增 `pendingInterrupt` / `approve` / `reject`。对标 Qoder / Trae 的权限确认闭环，**对后端零假设**（不要求长连接，也不要求服务端能暂停）。新增 `AiChatResumeRequest` 类型（签名与 `AiChatStreamRequest` 一致，多一个 `decision`）
- ✨ **工具调用类型与决议纯函数（R14）**：`types/ai-message` 新增 `AiToolCallStatus`（由 `AiNodeStatus` 窄化出 5 值）、`AiToolCall`（含 `requiresApproval` / `approvalReason`）、`AiMessageInterrupt`（消息上的挂起点）、`AiToolDecision`（一次决议），以及纯函数 `applyToolDecision()`（把决议落到工具调用数组；未命中 `toolCallId` 时**原样返回入参引用**，不制造无谓新数组）与 `getPendingApprovalToolCall()`（按 `interrupt.toolCallId` 定位挂起项）。`AiChatStreamChunk` 的 `tool_call` 变体补 `requiresApproval` / `approvalReason`，`AiChatMessage` 补 `interrupt?`
- ✨ **`YdChatPage` 渲染工具调用与审批入口（R14）**：消息的 `toolCalls` 逐条渲染为 `YdToolCall`（**复用其自带的 `approval` 态 UI**：盾牌图标 + 批准 / 拒绝按钮），按下标自动编号；挂起时卡片上方显示琥珀色提示条（新增 i18n 键 `chatPage.approvalRequired`，zh-CN + en-US 同步）并**默认展开**该卡片（折叠的话按钮等于不存在），`approvalReason` 显示为副标题。点击派发 `approve(messageId, toolCallId)` / `reject(messageId, toolCallId)`，**组件只派发事件、不修改 `messages`**（与 `retry` / `regenerate` 同一约定）。工具调用卡刻意排在**正文之上**：审批入口必须显眼，排在长正文之后用户很可能看不到
- ✨ **消息生命周期状态 `AiChatMessageStatus`（R13-1）**：新增 `src/types/ai-message.ts`，定义 `pending | streaming | complete | error | aborted` 五态，配套 `AI_CHAT_MESSAGE_STATUSES` / `AI_CHAT_MESSAGE_TERMINAL_STATUSES` 常量、`getAiChatMessageStatusKind()`（idle/active/terminal 三分类）、`isAiChatMessageTerminal()`，以及跨映射到 `AiNodeStatus` 的 `toAiNodeStatus()`（`aborted` 在节点侧无对应语义 → `null`）。此前只有 `error?: string` + 全局 `isStreaming`，**被 `stop()` 中断的消息与正常完成的消息在数据上无法区分**——`stop()` 现在会立即把当前 assistant 置 `aborted` 并保留已收到的部分内容。**该枚举刻意与 `AiNodeStatus`（节点执行态）并存而非合并**：`streaming` / `aborted` 在节点侧没有对应语义，强行并入会稀释两者。`getMessageStatus(message)` 提供缺省推导（无 `status` 时按 `error` 推导），老数据零改动即可读
- ✨ **多模态消息分片 parts（R13-1）**：`AiChatMessage.content` 由单一 `string` 扩展为 `string | AiMessagePart[]`，分片含 `text` / `image` / `file` 三类。设计要点是**文本消息仍以 `string` 形态存储**——`buildMessageContent()` 在无附件时返回纯字符串，把破坏面收窄到「真的用了多模态」的场景。附件按 `type` 前缀自动归类（`send("看图", { files })` 或直传分片数组）。读取侧统一走投影函数 `getMessageText()` / `getMessageImageParts()` / `getMessageFileParts()` / `getMessageFiles()`。顺带解决了 `AiChatMessage.files` 长期**只写不读**的问题（与 R11-3 的 `ThoughtNode.icon` 同类死字段）：现由 `content` 分片派生，新代码请直接读分片
- ✨ **`useChat` 新增 `retry(messageId?)` 原地重跑（R13-2）**：与既有的 `regenerate()` 形成两种不同语义——`regenerate` 回溯到最近一条用户消息并**新建** assistant；`retry` 复用**同一条** assistant 消息 id，清空上一轮产物后原地重跑（不新增消息、不闪烁），典型场景是 `status === "error"` 后点重试。`stop()` / 出错均通过 `settleAssistant()` 落终态，已定稿（含被中止）的消息不会被后续回调改判（上游请求在 abort 之后才调 `setError` 也不会把 `aborted` 覆盖成 `error`）
- ✨ **`YdChatPage` 多模态分片渲染与状态 UI（R13-3）**：`image` 分片渲染为缩略图网格（正文之上，懒加载），`file` 分片复用 `YdAttachmentPreview variant="card"`（正文之下，替换掉此前手写但从未被读取的 `files` 旁路）；`status === "error"` 渲染红色错误条（`role="alert"`，`msg.error` 为空时回落 i18n `chatPage.errorFallback`）+「重试」按钮并 emit `retry(messageId)`，`status === "aborted"` 渲染灰色「已中止」标记，其余状态不渲染状态条。新增 i18n 键 `chatPage.retry` / `aborted` / `errorFallback` / `imageAlt`（zh-CN + en-US 同步）。组件内 7 处 `msg.content` 字符串直读全部改为 `getMessageText()` 投影；纯文本消息渲染路径与 DOM 结构完全不变
- ✨ **`YdCopilot` 内置默认组合：业务零拼装（R12-2）**：此前 `YdCopilot` 只是个空抽屉，内容必须由消费方自己塞 `YdChatPage` + `YdPromptInput`。现在**不传默认插槽即内置「抽屉 + ChatPage（含 PromptInput）」组合**——只给 `messages` / `streaming` / `placeholder` 等数据即可对话，对标 CopilotKit / assistant-ui 的开箱形态。数据层仍由业务掌握（Copilot 不持有 `useChat`），保持本库「组件层 / 数据层分离」的既有约定；需要侧边栏、多选、Artifact 工作区等更强能力时，传默认插槽即完全接管（Copilot 不再渲染内置组合）。新增透传属性 `messages` / `streaming` / `streamingContent` / `placeholder` / `disabled` / `model` / `models` / `size`，与转发事件 `send` / `stop` / `regenerate` / `select-model`。`models` **非空时**才显示模型选择器（无需额外开关）
- ✨ **`YdCopilot` 新增 `variant` 形态（R12-2）**：`'panel'`（默认，右侧全高抽屉，与改前一致）｜`'popover'`（右下角悬浮卡片，锚定在触发球上方，不铺遮罩底色、仅借透明遮罩层捕获外部点击）。配套新增 `closeOnEsc`（默认 `true`）、`showTrigger`（默认 `true`，关闭后由业务自行控制开合）、`showHeader`（默认 `true`，**内置组合下强制不渲染**——标题与关闭按钮并入 `YdChatPage` 自己的头部，避免出现上下两条标题栏）、`open` / `close` 生命周期事件，以及 `focusFirst` / `open` / `close` 三个 expose
- ✨ **新增 token 守卫 `scripts/check-tokens.js`**（已接入 `pnpm guard`）：静态校验组件 CSS 引用的每个 `--yd-*` 都能在库内找到定义（定义位置不限 `src/styles/`，组件自身 CSS 与 `<script setup>` 内联 style 同样计入）。`var(--yd-x, <fallback>)` 的 fallback 会掩盖「token 根本不存在」——CSS 不报错、浏览器静默使用 fallback，若 fallback 是浅色字面量则**暗色主题下恒为浅色**且无从察觉。守卫落地即清出 15 个幽灵 token，见 Fixed
- ✨ **`app.use(YdAdmin)` 全局注册补漏 + 注册守卫（R12-1）**：`src/plugin.ts` 的注册清单长期停留在早期快照，**34 个已导出组件从未全局注册**——AI 家族整条线（`YdCopilot` / `YdChatMessage` / `YdChatWelcome` / `YdConversationSidebar` / `YdMessageActions` / `YdFeedbackButtons` / `YdThoughtChain` / `YdToolCall` / `YdToolUi` / `YdGenerativeUi` / `YdMermaid` / `YdStreamingMarkdown` / `YdAgentWorkflow` / `YdAgentStatusBar` / `YdAttachmentPreview` / `YdAudioMessage` / `YdInlineCitation` / `YdInputTag` / `YdKnowledgeChip` / `YdMention` / `YdSegmented` / `YdSourcePanel` / `YdStopButton` / `YdTokenCounter` / `YdVoiceInput` / `YdFileManager` / `YdFolder`）加上 `YdAffix` / `YdDescriptions` / `YdTreeNode` / `YdFilterCriteria` / `YdTour` / `YdArtifact` / `YdArtifactsPanel`。ESM 具名导入不受影响，但**只按文档写 `app.use(YdAdmin)` 的消费方此前必然在运行时拿到 "Failed to resolve component"**（`resolver` 自动导入与 `import { YdX }` 两条路径掩盖了这个缺口，所以一直没有暴露）。现全部补齐，注册数 96 → 130（与类别 barrel 导出数一一对应）
- ✨ **新增注册守卫 `scripts/check-registration.js`**（已接入 `pnpm guard`）：静态校验「类别 barrel 导出的每个 `Yd*` 都进了 `plugin.ts` 的 `components` 数组」且「数组里每个组件的源文件确实声明了同名 `name`」——安装循环是 `if (comp.name) app.component(...)`，缺 `name` 会被**静默跳过**，这正是本次漏注册能长期潜伏的根因。守卫会穿透 `export * from` / `export { default as }` 子 barrel 定位声明文件，并对内部基件维护白名单。另新增运行时侧 `tests/plugin-registration.test.ts`（`app.use` 后逐个 `app.component(name)` 取回校验，并断言注册名与导出名一致），与静态守卫互补：守卫查源码声明，测试查真实注册结果
- ✨ **文档守卫新增「单脚本块」检查（R12 收口）**：`pnpm docs:build` 此前在 `docs/components/copilot.md` 上直接构建失败——`Single file component can contain only one <script setup> element`。根因是 demo 预览插件的约定：**整个 md 页面编译成一个 SFC**，`@vitepress-code-preview/plugin` 只把 demo 虚拟模块注入「最后一个」顶层 `<script setup>`，多出来的脚本块会原样留在模板里。而写在 `:::demo` 内的 `<script setup>` 在 remark AST 中同样是顶层 html 节点、一样会被计入——**内联 demo 必须共享页面级脚本**（脚本块提到页面顶部只写一份），这与「`:::demo` 内嵌 ` ```vue ` 代码块」（每块独立成组件、可各带脚本）是两种不同模式，很容易混淆。`scripts/check-docs.js` 现新增该检查（围栏感知，代码块内的脚本不计入），已用双脚本块探针页证伪（正确报出第 3、13 行并忽略围栏内的第 21 行）

- ✨ **`ThoughtNode.icon` 落地渲染（R11-3）**：该字段此前只在类型里声明、从未被读取（死字段），也没写进文档。现于状态点与标题之间渲染 `YdIcon`（装饰性，带 `aria-hidden`），不传则不占位、原有 DOM 结构不变（**非破坏**）。`docs/components/thought-chain.md` 补齐 `ThoughtNode` 字段表
- ✨ **`useCopyAction` 组合式（R11-2）**：把「写剪贴板 + 已复制反馈态」收敛为单一实现（`src/composables/use-copy-action.ts`），`YdFeedbackButtons` 与 `YdMessageActions` 各自内联的同名逻辑随之删除。语义：仅在复制**成功**时进入反馈态；`resetDelay`（默认 2000ms）后自动复位；**重复点击重置计时而非叠加**（旧实现每次点击都新起一个定时器，连点两下会在第一个定时器到点时提前复位）；卸载时清理计时器
- ✨ **YdMessageActions 反馈入口（R11-2）**：新增 `showFeedback`（默认 `false`，既有消费方视觉零变化）与受控 `liked`，开启后追加点赞 / 点踩按钮，点踩展开反馈浮层；新增 `like` / `dislike` / `feedback` 三个事件。反馈浮层复用与 `YdFeedbackButtons` 同一份实现，不新增文案键（沿用 `feedback.*`）
- ✨ **统一 AI 节点状态枚举 `AiNodeStatus`（R11-1）**：新增 `src/types/ai-status.ts`，定义单一状态联合 `AiNodeStatus = 'pending' | 'running' | 'success' | 'error' | 'warning' | 'approval'`，并导出 `AI_NODE_STATUSES`（全量有序常量）、`AI_NODE_TERMINAL_STATUSES`（终态：success/error/warning）与 `getAiNodeStatusKind()`（idle/active/terminal 三分类，供样式与逻辑统一判态）。`ThoughtStatus`(4) / `ToolCallStatus`(5) / `StepStatus`(6) 三处各自为政的枚举改为 `Extract<AiNodeStatus, ...>` 的**窄化别名**——**字面量集合与取值语义完全不变（零破坏）**，但收敛到单一来源，后续新增状态只需改一处。编译期收敛守卫刻意放在 `src/`：`tsconfig.json` 的 `include` 仅含 `src` 与 `docs/.vitepress/theme`，`tests/**` **不参与** `validate:types`，放在测试里等于没有守卫。守卫**导入三组件的真实状态类型**做精确相等断言（而非只比较 `AiNodeStatus` 自身子集——那样是自证的，组件漂移不会报错），已用「故意把 `ThoughtStatus` 收窄为 2 值 → `validate:types` 立即报 TS2344」实证；`import type` 完全擦除，不引入运行时循环依赖（`vp pack` 产物 70 文件/3.26 MB 不变）
- ✨ **YdAttachmentPreview chip 变体（R10）**：新增 `variant: 'card' | 'chip'`（默认 `'card'`，零破坏）。`chip` 为单行紧凑胶囊（28px 缩略图 / 6px gap / `--yd-ai-radius-lg` / 文件名单行省略 / `close` 图标移除按钮），不参与 `size` 档位、不支持点击预览弹窗（仅 card 支持）。`YdPromptInput` 输入框上方的附件条改由该变体渲染——此前该组件手写了完全等价的胶囊，且 `YdAttachmentPreview` 全库零引用；替换后视觉一致，缩略图 object URL 的创建与回收随之下沉到组件内部（`onUnmounted` 统一 revoke）
- ✨ **Chat 会话上下文 `YD_CHAT_KEY`（R10）**：新增 `provide/inject` 上下文（`streaming` / `model` / `size` 三个 `ComputedRef`）与组合式读取 `useChatContext()`（无 `YdChatPage` 祖先时返回 `null`，子组件仍可独立使用），子组件停止逐层透传 props
- ✨ **YdChatBubble `compact` 变体与 `#actions` 插槽（R10）**：新增 `variant`（`default`｜`compact`）、`border`、`avatarSize` 三个 prop 与 `#actions` 插槽。`compact` 承载会话流气泡视觉（收紧内边距、`--yd-ai-radius` 圆角、描边、宽度约束、markdown 排版覆盖）；`role` 联合类型扩展 `'tool'`
- ✨ **YdChatPage 细粒度消息插槽（R10）**：新增 `#message-content` 与 `#message-actions`。二者为**部分接管**语义——覆写 `#message-content` 保留消息行结构 / 头像 / 操作区，覆写 `#message-actions` 保留正文与流式光标；`#message` 全接管契约不变
- ✨ **Shiki 可选高亮适配层（R7d）**：`YdMarkdown` / `YdStreamingMarkdown` 新增 `highlighter: 'hljs' | 'shiki'` prop（默认 `'hljs'`，默认路径输出与既有版本完全一致）。开启 shiki 时由新增 `utils/shiki-render` 承担渲染：renderer 只产出 `.yd-shiki` 占位（内嵌转义 `<code>` 保底），v-html 提交后异步水合为 TextMate 精度产物；按需加载 core/引擎/双主题与 28 种高频语言语法（`js`/`ts`/`py` 等别名自动归一，未收录语言保持纯文本），加载失败清缓存可重试、只回退不抛错；产物为 `--shiki-light`/`--shiki-dark` 双主题 CSS 变量，主题切换由容器 `data-theme` 驱动、无需重渲染；走独立 DOMPurify 窄白名单（仅 `pre/code/span` + `class/style/tabindex`），不放宽组件主消毒配置；结果按「语言 + 代码原文」缓存 100 条并以 `data-yd-shiki-done` 幂等。流式侧与 second-pass 高亮闸门同义（流式期纯文本、完成态才水合），`getRenderedHtml` 契约不变（返回含转义原文的占位 HTML）；`mermaid` 围栏不走该通道，与 `codeBlock` 同时开启时 shiki 优先。shiki 声明为 optional peerDependency（`>=4`），`validate:size` 确认不进默认 chunk；demo 两处示例并真浏览器验证
- ✨ **KaTeX 数学公式渲染（R8 补全）**：`YdMarkdown` / `YdStreamingMarkdown` 新增 `math` prop（默认 `false`，关闭时输出与既有版本完全一致）。开启后解析行内 `$..$`、`\(..\)` 与块级 `$$..$$`、`\[..\]`（定界符须行首；内侧留白不算公式，货币文本 `$5 和 $6` 不误伤；未闭合定界符不解析，流式半截天然保持字面文本）。新增共享工具 `utils/math-render`：marked 数学扩展只产出安全占位（tex 原文放 `<code>` 回退文本，吸取 R8 `SAFE_FOR_XML` 属性剥除教训）、katex 单例懒加载（失败清缓存可重试）、产物走独立 DOMPurify 白名单（span/svg/MathML + 内联 style，不放宽组件主消毒配置）、结果按 tex+模式缓存（上限 100）、v-html 提交后按 `data-yd-math-done` 逐节点异步水合，katex 未安装/渲染失败保留原文回退不闪空。katex 声明为可选 peerDependency（动态 import，默认 chunk 零体积，`validate:size` 核实）。demo 两组件各加数学示例并真浏览器验证行内/display 渲染、KaTeX 字体加载与货币文本、mermaid/codeBlock 既有通道无回归；流式测试同时暴露并加固 `markdown-codeblock` 套件固定时长等待的并发时序脆弱（改轮询）
- ✨ **Markdown 代码块接管为 YdCodeBlock（R7c）**：`YdMarkdown` 新增 `codeBlock` prop（默认 `false`，关闭时输出与既有版本完全一致）。开启后预览中的围栏代码块经 `.yd-md-code` 占位挂载为 `YdCodeBlock`（行号、复制按钮、语言标签），高亮仍由 `highlight` prop 统一控制；` ```mermaid ` 围栏不参与接管；内容重渲染时旧接管实例先卸载再提交新 HTML，不泄漏组件实例；语言标记经 `encodeURIComponent` 走安全短值传递、代码原文从 `<code>` 文本读回（规避 R8 发现的 `SAFE_FOR_XML` 属性值剥除）。demo 新增接管示例并真浏览器验证双块挂载与标签/行号渲染
- ✨ **mermaid 围栏自动接管 + SVG 消毒（R8）**：`YdStreamingMarkdown` 已闭合的 ` ```mermaid ` 稳定块自动交由 `YdMermaid` 渲染（流式期照常显示代码，半行未提交不接管防闪烁；`getRenderedHtml` 契约不变，仍返回代码块 HTML）；`YdMarkdown` 输出 `.yd-md-mermaid` 代码块占位、渲染后异步水合为图表，失败/未安装保留代码块回退。新增共享工具 `utils/mermaid-render`：围栏提取（反引号/波浪号、闭栏后仅空行、防误匹配 `mermaidx`）、mermaid 模块单例懒加载（失败清缓存可重试，`securityLevel: "strict"`）、SVG 产物 DOMPurify 消毒（显式 `USE_PROFILES: {html, svg, svgFilters}`）、按代码原文缓存渲染结果（上限 50）。`YdMermaid` 接入真实渲染并补 `code` 变化 300ms 防抖 + 渲染序号竞态保护。demo 两处示例并真浏览器验证图表渲染与 `onload`/`javascript:`/`script`/`foreignObject` 载荷剥除；测试另暴露并修复：mermaid 代码经 `data-*` 属性传递会被 DOMPurify `SAFE_FOR_XML` 剥除（值含 `-->`），水合契约改为读回退 `<code>` 文本
- ✨ **YdCodeBlock 三态操作 UI（R7a）**：`collapsible` 展开/收起（`aria-expanded`，折叠限高 240px）、`applyable` 应用/插入按钮（emit `apply`/`insert` 携带原文）、新增 `fullscreenable` 全屏按钮（`aria-pressed`，进入挂 window ESC 监听、退出与卸载即摘除不泄漏）；文案走 `codeBlock.*` i18n（补齐原「有 API 无实现」的死键 `apply/insert/fullscreen`，新增 `exitFullscreen/expand/collapse` zh+en）；demo 新增三态用例并真浏览器验证按钮渲染与交互
- ✨ **YdChatPage 深度交互**：新增选区浮动工具条（选中助手文本浮现「问 / 改 / 释」玻璃拟态 pill，触发 `selection-action`）、消息内联编辑与分支（用户气泡铅笔进入编辑态，提交触发 `edit-message-commit`）、回到底部玻璃浮钮（离开底部淡入）、快捷键体系（`⌘K` 聚焦、`⌘↵` 发送、`Esc` 退出编辑）、长对话虚拟滚动（`virtualThreshold` 默认 200，变高窗口化渲染 + 实测高度缓存）
- ✨ **YdArtifactsPanel 版本滑杆**：多版本 Artifact 底部滑杆，切换 `versions` 快照并 `emit("update:artifacts")`
- ✨ **新增 composables**：`useChatKeymap`（快捷键注册/注销）、`useChatScrollVirtual`（变高虚拟滚动，rAF 合帧 + 高度缓存 + `measuredVersion` 驱动重算）
- ✨ **YdChatPage 消息多选与批量操作**：头部按钮进入多选模式，支持全选、导出 Markdown / JSON（`export-messages`）与批量删除（`delete-messages`）
- ✨ **YdArtifactsPanel 版本对比（diff）**：基于 LCS 的行级 diff（新增 `utils/text-diff`），展示增删统计与逐行高亮
- ✨ **虚拟滚动增强**：`ResizeObserver` 动态测量条目高度（内容变化自动校正）+ 按会话记忆/恢复滚动位置
- 🎨 **新增图标**：`git-compare`、`list-checks`
- 🎨 **demo 增强**：ChatPage 演示升级为完整双向交互示例，新增 Artifacts 版本滑杆/对比演示

### Changed

- 🔧 **AI 家族四处硬编码英文改为走语言包（R21）**：`YdMarkdown` 渲染失败的错误条正文 `"Markdown rendering failed"` → `t('markdown.renderFailed')`；错误条关闭按钮（唯一内容是装饰性 `×`）补 `:aria-label="t('markdown.dismissError')"` 且把 `×` 包进 `aria-hidden` 的 `span`；`YdChatPage` 选区浮动工具条的 `aria-label="selection actions"` → `t('chatPage.selectionActions')`；`YdArtifact` 的 html 沙箱 `iframe` 的 `title="artifact-preview"` → `t('artifact.previewFrame')`；`YdMermaid` 骨架屏的 `aria-label="loading"` → `t('mermaid.loading')` 并补 `role="status"`（`aria-label` 挂在无 `role` 的 `div` 上会被忽略）。⚠️ `YdMarkdown` 里的 `t` 是从 `src/locales` 直接导入的**非响应式**版本（文件内既有 11 处同款用法），错误条是瞬时状态、不随语言切换重渲染，**这是可接受的取舍**而非遗漏
- 🔧 **`YdChatBubble` 根节点语义由 `listitem` 改为 `article`（R20）**：气泡挂在 `YdConversation` 里，而它的根节点是 `role="log"`、**不是** `role="list"` —— 孤立的 `listitem` 属于**无效 ARIA**，辅助技术会直接忽略它，既拿不到列表语义也拿不到可访问名。现改为 `role="article"` + `aria-label`（取 `name`，未传时按角色取 i18n 文案），并把可访问名从无语义的 `__bubble` div 提到根节点（挂在无 `role` 的 div 上会被忽略）。头像容器补 `aria-hidden="true"`。⚠️ 纯 ARIA 语义调整，**不改视觉、不改 DOM 结构层级**
- 🔧 **`YdInputNumber` / `YdSelect` 新增 `ariaLabel` prop 并接到内层可聚焦元素（R20，向后兼容）**：`YdInputNumber` 同时挂到内层 `<input>` 与 `role="group"` 的控件容器（容器复用同一个名字，读屏念「增加数值」时才知道加的是哪个字段）；`YdSelect` 接到内层 `<input>` / `div[role="combobox"]`。`YdSelect` 的可访问名解析改为 **`ariaLabel` > `label` > `placeholder` > 语言包兜底**，并把 `label[for]` 关联到控件 `id`（点可视标签即可聚焦控件）。不传 `ariaLabel` 时行为与改前一致
- 🔧 **`YdStreamingText` / `YdStreamingMarkdown` / `YdAttachmentPreview` / `YdArtifactsPanel` 的模态浮层接入焦点圈闭（R20）**：`YdAttachmentPreview` 的图片预览浮层、`YdArtifactsPanel` 的全屏浮层此前只声明了 `aria-modal="true"` 却没圈闭焦点 —— 键盘用户 Tab 会漏到浮层背后的页面，关闭后焦点还掉回 `body`。现两处接 `useFocusTrap`：打开后聚焦浮层内第一个可聚焦元素、`Tab`/`Shift+Tab` 在浮层内循环、`Esc` 关闭、关闭后把焦点**归还给触发元素**（WAI-ARIA dialog pattern 的收尾要求）。`YdArtifactsPanel` 全屏额外用 `useBodyScrollLock` 锁定 `body` 滚动。⚠️ **声明了 `aria-modal="true"` 就必须真的圈闭焦点，否则比不声明更糟**

- 🔧 **`YdModelSelector` 的提供商配色去硬编码（R19）**：`getProviderColor` 里的 5 个 hex（`#10a37f` / `#d97757` / `#4285f4` / `#ff6d00` / `#39594d`）改为 token 查找，组件不再认识任何具体厂商。要自定义品牌色请传 `ModelOption.providerColor`，或在自己的主题里定义 `--yd-ai-provider-<slug>`
- 🔧 **`YdTokenCounter` 的 `count` 变为可选（R19，向后兼容）**：此前 `count` 是必填，拿不到后端用量时调用方只能自己估一个数（于是界面上出现一个看起来精确、实则拍脑袋的数字）。现在可改传 `text`，由组件估算并显式标注 `≈`。既有只传 `count` 的用法行为完全不变

- 🔧 **引用 / 来源链路的 URL 白名单收敛到单一实现（R18）**：`YdInlineCitation`、`YdSources`、`YdSourcePanel` 曾各自维护一份「黑名单 + 白名单」——`safeHref` 的剥离逻辑抄了三份，白名单正则也抄了三份，任何一处放宽都会造成「同一个 URL 在列表里被拒、在面板里被放行」，而且**不会报错**。现三处统一调用 `safeLinkHref`，白名单差异只剩 `allowRelative` 一个参数。顺带把 `YdSources` 的 `href` 由原串改为 `safeLinkHref(...)` 的返回值：判断与渲染从此是同一个表达式（`YdSourcePanel` 此前只做布尔判断却把原串绑到 `href`，属双输入漂移）
- 🔧 **token 数量格式化去 `.0`（R18）**：`YdTokenCounter` 的 `x.xk` / `x.xM` 改为整数不带小数（`2000` → `2k`，此前为 `2.0k`），与 `YdModelSelector` 上下文标签显示的 `128k` 对齐；`1234` → `1.2k`、`1500000` → `1.5M` 不变。非有限值与非正数统一为 `0`
- 🔧 **`YdInlineCitation` 移除原生 `:title`（R18）**：无 URL 时的 `<button>` 此前挂 `:title="title"`，现在有了自绘预览卡，两者会叠成「先原生后自绘」两个 tooltip。`aria-label` 保持不变
- 🔧 **`YdVoiceInput` 的 `stop` payload 扩展（R17，向后兼容）**：由 `{ blob, duration }` 变为完整的 `VoiceChatResult`——新增 `mimeType`（实际协商出的类型）、`text`（识别文本，未开启 `transcribe` 或环境不支持时为空串）、`fallbackToAttachment`（`true` = 没有可用文本，应当作附件上传）。既有解构 `{ blob, duration }` 的消费方**不受影响**。同时 `error` 事件的载荷语义明确为**机器码**（`"Recording not supported"` / `"Microphone access denied"` / `"Recorder unavailable"`，以及识别侧的 Web Speech error code），不再是硬编码文案，消费方自行决定怎么展示
- 🔧 **`useVoice` 新增 `abort()` 与 `onError`，`reset()` 补清 `error`（R17）**：`stop()` 与 `abort()` 语义分开——`stop` 保留已识别的结果（`onresult` / `onend` 照常触发），`abort` **丢弃**在途结果（取消场景必须用它，否则取消后还会冒出一段文本）。新增 `onError` 回调：规范上 `onerror` 之后引擎**通常**会补一个 `onend`，但实现并不一致，组合方需要一个「不再可能产出有效结果」的信号来决定是否停止等待。`reset()` 此前只清 `transcript` / `interim`，不清 `error`，导致上一轮的错误会挂到下一轮
- 🔧 **`YdAudioMessage` 去掉波形 `bounce` 动画，改为进度染色（R17）**：`.yd-audio-message__bar--active`（缩放动画）下线，改由 `.yd-audio-message__bar--played` 按真实进度染色。原来的 `scaleY` 动画与「进度可视化」是两种互斥的表达——动画会让所有柱子同步缩放，看不出播到哪了
- 🎨 **新增 i18n 键 `audioMessage.seek`（R17）**：进度条的 `aria-label` 文案（zh-CN + en-US 同步）

- 📦 **新增子路径导出 `yd-admin/stores/chat`（R16）**：`package.json` 的 `exports` 增补该入口，`vite.config.ts` 增补对应 build entry（`src/stores/chat/index.ts`）。**主 barrel 不导出它**，理由见 Added 首条（保住「不装 pinia 也能用组件」）。另从包入口新增导出 `downloadChatExport` / `sanitizeFilename` / `buildChatExportFilename`（经 `src/utils/index.ts` → `src/index.ts` 的 `export *`），以及 `src/types/index.ts` 的会话类型（`AiChatSession` / `AiChatSessionFile` / `AiChatSessionSnapshot` / `AiChatSessionParseError` / `AiChatSessionParseResult` / `AiChatSnapshotParseResult`）与格式常量
- 🧨 **`AiChatMessage.content` 类型扩展（R13-1，破坏性，计入下一破坏版本清单）**：类型由 `string` 变为 `string | AiMessagePart[]`。**运行时影响面很小**——`buildMessageContent()` 保证无附件时仍是 `string`，只有真的带图片 / 文件才会变成数组；但**类型层面**直接按字符串使用 `content` 的消费方（`msg.content.length`、`msg.content.slice()`、把 `content` 赋给 `string` 变量等）需改为 `getMessageText(msg.content)`。全库内部读取点共 7 处、全在 `chat-page.vue`，已一并改完；`use-chat` 原导入路径的类型导出全部保留（改从 `types/ai-message` re-export），**导入路径零破坏**。⚠️ 版本口径：`0.3.0` 已于 2026-08-30 发布（当前 `package.json` 为 `0.3.2`），本条需由下一个破坏版本承载
- ♿ **`YdCopilot` 交互与无障碍硬化（R12-2）**：补 `Esc` 关闭（`closeOnEsc` 可关）、**焦点圈闭**（复用 `useFocusTrap`，与 `YdDrawer` / `YdModal` 同一实现）、打开时焦点移入面板首个可聚焦元素、**关闭时归还触发球**（键盘用户不丢位置）；悬浮球补 `aria-haspopup="dialog"` 与随状态翻转的 `aria-expanded`，面板补 `role="dialog"` + `aria-modal` + `aria-label`。宽度从内联 `style.width` 改为内联 **CSS 变量 `--yd-copilot-width`**，移动端（≤768px）由媒体查询接管为全宽——内联 `width` 会压过媒体查询，不换承载方式就无法响应式。`panel` 遮罩改走 `--yd-overlay-bg`、面板底色改走 `--yd-color-bg-elevated`，与 Drawer/Modal 一致
- 🎨 **`YdCopilot` 悬浮球去硬编码品牌色（R12-2）**：`background` 由 `var(--yd-ai-gradient, linear-gradient(135deg, #6366f1, #8b5cf6))` 收敛为 `var(--yd-ai-gradient)`——原 fallback 是**过期的 indigo→紫**渐变（真实 token 是 `120deg` 蓝→紫），token 一旦缺失就会静默渲染成另一个品牌色。投影光晕新增 token `--yd-ai-float-glow` / `--yd-ai-float-glow-strong`（呼吸动画的两个端点），替换原先散在 `box-shadow` 与 `@keyframes` 里的 `color-mix(... #6366f1 ...)` 字面量；副作用是 `prefers-reduced-motion` 下的静态光晕从 45% 透明度对齐到动画静止态的 35%，属**刻意归一**（此前静止态与动画静止态并不一致）
- 🧨 **Upload `action` prop 移除（R11-3，破坏性，计入下一破坏版本清单）**：该 prop 自始未接入请求逻辑（R5.1 已核实并标注弃用），传了等于没传。现从 `Props` 与默认值中删除，同步清理 demo 残留（`apps/demo/src/App.vue` 的 `action="/upload"`，同处本就开着 `mock-upload`）与文档属性表行。**真实上传通道只有 `custom-request`**；`docs/components/upload.md` 已无 `action` 条目。⚠️ 版本口径：`0.3.0` 已于 2026-08-30 发布（当前 `package.json` 为 `0.3.2`），故本条与 R5.1 的假上传行为变更**不能再落 0.3.0**，需由下一个破坏版本承载
- ♻️ **copy/regenerate 收敛到内部共享基件（R11-2）**：新增库内部基件 `YdAiActionButton`（图标按钮：模板 + hover/active/focus/disabled 样式 + 几何参数）与 `YdAiFeedbackPanel`（反馈浮层），二者**均不从 `components/base/index.ts` 导出**，仅供库内复用。`YdFeedbackButtons`（6 个按钮）与 `YdMessageActions`（3 个按钮 + 反馈入口）改由基件渲染，两组件 CSS 只保留容器与分隔线（合计净减约 130 行重复样式）。**注意内部 BEM 类名随之下线**：`.yd-feedback-buttons__btn` / `.yd-message-actions__btn`（含 `--active`、`--mini/--small/--large` 尺寸规则）不再存在，若有外部样式覆盖这两个类名，请改用 `.yd-ai-action-button`（几何由内联 CSS 变量 `--yd-ai-action-button-size` / `--yd-ai-action-button-radius` 驱动）。**几何差异以 prop 显式传入，双方渲染结果与改前逐像素一致**——feedback-buttons 为 24/26/28/32px 盒 + 12/14/14/16px 图标（该映射原写在 CSS `svg{width}` 里、现由组件内 `SIZE_GEOMETRY` 表给出并被测试锁定），message-actions 为 32px 盒 + 16px 图标 + `--yd-ai-radius-sm` 圆角。基件的 `aria-pressed` 采用「不传即不输出」语义：复制 / 重新生成 / 编辑这类一次性动作按钮不再可能被误渲染成切换按钮
- ♻️ **chat-page 气泡与列表收敛（R10）**：`YdChatPage` 消息渲染改用 `YdChatBubble variant="compact"`（头像 + 气泡 + `#actions` 由该组件承载），删除 chat-page 自有 `__message-bubble` / `__message-avatar` 及 13 条 `.yd-markdown__content` 覆盖**共约 110 行**重复样式；侧边栏会话列表改用 `YdConversationSidebar`（`@select` / `@new-conversation` / `@delete` 直接对接既有 handler），删除 `__conversation-list` / `__conversation-row` / `__conversation-item` / `__conv-icon` / `__conv-info` / `__conv-title` / `__conv-delete` / `__sidebar-header` 共 8 组样式。**底部用户区保留在 chat-page**（`YdConversationSidebar` 不含该区域）。`__message` / `__message--enter`（R9 动效）/ `__message--user` / `__message-content` / `__streaming-cursor` 契约保留不变
- 🎨 **动效基座整改（R9）**：折叠展开统一改走全局 `<Transition name="yd-expand">`（`grid-template-rows: 0fr→1fr` 测高方案，内层 `.yd-expand-inner` 承担 padding/overflow），替换 reasoning / tool-call / sources / agent-workflow 四处互相冲突的本地 `.expand-*` 定义（同名过渡四份、加载顺序覆盖，系折叠跳变根因；agent-workflow 旧定义为纯 opacity/transform、高度瞬跳）。新增时长/缓动分离的动效 token 体系：`--yd-motion-duration-fast/standard/emphasis/spring`（150/200/300/450ms）+ `--yd-motion-easing-standard/emphasis/spring`，34 个 AI 组件 css 的全部裸时长字面量按档位归位（循环类动画不占交互档位，改用 `--yd-ai-spin-duration`/`--yd-ai-blink-duration`/`--yd-duration-pulse`/`--yd-ai-flow-duration`/`--yd-ai-breathing-duration` 专用 token，spinner/光标闪烁/shimmer 实测节奏不变）；`--yd-chat-user-bubble-*` 与 `--yd-ai-breathing-duration` 的 ai.css/component.css 双定义收敛为单一来源。`prefers-reduced-motion` 兜底从 12 个组件补到全量 34 个 AI css（新增 22 块，全局 `*` 兜底保留）。`YdChatPage` 消息行新增一次性 `fade+translateY(4px)` 入场动画（按消息 id 标记，虚拟滚动窗口外重挂载不重播，防滚动闪烁）。新增 `tests/ai-motion.test.ts` 静态审计（reduced-motion 全覆盖 + 无裸时长 + 折叠接线 + token 单一来源），真浏览器验证四处折叠展开/收起高度平滑无跳变、reduced-motion 环境降级生效
- ⚡ **StreamingMarkdown 块级增量渲染（R6，本计划核心项）**：流式期间不再对整篇文本逐 tick 重 parse。新增顶层块增量切分器 `createStreamingBlockSplitter`（`utils/streaming-block-split`，行级状态机：围栏/ATX/bullet 打断、loose 列表与多段引用合并，半行不提交起点保证与 marked 块边界一致）；`YdStreamingMarkdown` 改为块级 `v-for + v-html`（key=块起始偏移，`display: contents` 包装层不扰排版/选区），稳定块按「高亮模式+原文」缓存 parse+sanitize 结果，尾块每 tick 仅对尾部 `fixBrokenMarkdown` 重解析。闸门测试（4000 字 × 30 chunk）：流式阶段 parse 调用 ≤ 块数 + chunk 数、累计 parse 字符量 < 全量重扫的 1/4，final 高亮二阶段再 + 块数。`content/streaming/final/done` API 与 `getRenderedHtml` 契约不变
- 🔧 **chat-page 消息契约统一（R4a）**：`YdChatPage` 的 `messages` 由内联 `Message`（role 仅 user/assistant）收敛为与 `useChat` 共用的 `AiChatMessage`（单一类型来源，role 兼容扩展至 system/tool，非破坏）；新增 `toAiFileItem` / `toAiFileItems` 适配函数（浏览器 `File` → `AiFileItem`，url 由调用方补填）并从包入口与 `./base` 子路径导出 `ChatPageMessage` 类型别名。导出 JSON 仍收窄为 `{role, content}`，模板与样式未动
- 🧨 **Upload 假上传默认废止（R5.1，破坏性，计入下一破坏版本清单）**：未配置 `customRequest` 时不再 `setTimeout` 假成功，条目直接置 `error`（`errorMessage` 提示未配置处理器）并输出 `console.warn`；演示行为改由新增 `mockUpload` prop 显式开启。`action` 核实为死 prop（从未接入请求逻辑），文档标注弃用、处置归入 R11（R11-3 已移除）。demo 两处用法已补 `:mock-upload="true"`，`docs/components/upload.md` 重写属性/事件表
- 🔧 **mermaid 声明为 optional peerDependency**：动态 import + 降级策略不变，使用方按需安装
- 🐛 **artifact 图表 series 归一化**：`ArtifactSeriesItem` 在组件边界映射为图表 `SeriesItem`（`name` 必填、`data` 归一为 `number[]`），修复联合类型不兼容
- 🐛 **useVoice 结果访问守卫**：`SpeechRecognitionResult` 索引访问补 `undefined` 守卫，消除 TS18048/TS2532

### Fixed

- 🐛 **图标名写错时静默渲染为空（K1）**：图标注册表历史上 kebab / camel 混存（`chevron-left` 与 `chevronDown` 并存），而 `getIcon()` 是纯字面量查表、零归一化——名字写错（如 `pencil`、`x`、`alertTriangle`）时返回空串，`<svg>` 不渲染、slot 也无内容，**按钮只剩可点区域、控制台零报错**。三层修复：① `getIcon()` 加 kebab ↔ camel 归一化兜底（精确键优先）；② 修正 14 处错名调用（`x→close`、`pencil→edit`、`checkCircle→success-circle`、`xCircle→error-circle`、`alertTriangle→alert-circle`、`expand→maximize`、`chevron-up/down→chevronUp/Down`）；③ 注册表补齐 `calendar` / `download` / `hash` / `tool` / `clock` 5 个此前被引用却不存在的图标。另新增**第 6 个守卫 `check-icons`**（已接入 `pnpm guard`）：全部字面量图标名按 getIcon 同款归一化解析，落空即阻断——这个缺陷此前 lint / tokens / naming 守卫全都看不见，与「幽灵 token」同类
- 🐛 **虚拟滚动测高组合式在「不传 `keys`」时崩溃（R22）**：`use-chat-scroll-virtual.ts` 的 `cacheKeyOf` 写成 `keys?.value[index] ?? index`，`?.` 只保护了 `keys` 本身却没保护 `keys.value`——当 `keys` 省略（类型上它可选）时 `keys.value` 直接抛 `Cannot read properties of undefined (reading '0')`，整个虚拟滚动失效且**零报错**。改为 `keys?.value?.[index] ?? index`。这个 bug 是本轮补单测时暴露的，现已用「未传 keys」用例钉死
- 🐛 **中文界面下有五处控件对读屏念英文（R21）**：markdown 渲染失败时错误条整句是英文、关闭按钮只有一个 `×`（读屏念「乘号」或干脆不念）、选区工具条念 "selection actions"、artifact 沙箱 iframe 念 "artifact-preview"、mermaid 骨架屏念 "loading"。这类缺陷**没有任何报错、视觉上也看不出来**，只有切到中文 + 开读屏才会暴露。根因是 naming 守卫 §8 只把 CJK 当硬编码，**英文被当成了「合法默认值」**
- 🐛 **流式输出对读屏完全静音（R20）**：`YdStreamingText` / `YdStreamingMarkdown` 此前没有任何 live region 声明，读屏用户听不到回答在生成；`YdChatPage` 试图用 `:aria-live="streaming ? 'off' : 'polite'"` 防刷屏，但**切换 live region 的取值不会播报已有内容**（播报只在该区域生效**之后**发生的变化上触发），实际结果是全程静音、结束时也不播。现改为 `aria-live` 常驻 `polite`、用 `aria-busy` 控制播报时机。另修正 `YdStreamingMarkdown` 的「还在流」判定：必须用 `streaming && !final`，只判 `streaming` 会让「已 `final` 但 `streaming` 尚未复位」的那一帧仍显示 `aria-busy="true"`，辅助技术于是永远不播报
- 🐛 **流式光标被读屏念出来（R20）**：光标字符（`|` / `▋`）是纯装饰，未加 `aria-hidden` 时会被念成「竖线 / 黑色方块」，且每次块重渲染都念一遍。两处光标均已隐藏
- 🐛 **图标按钮没有可访问名（R20）**：`YdAttachmentPreview` 的移除按钮、`YdArtifactsPanel` 的工具栏按钮只挂了 `title` —— `title` 在触屏与部分读屏下不呈现，读屏只能念出「按钮」。现补 `aria-label`（带文件名 / 走 i18n），`title` 保留供鼠标悬停提示
- 🐛 **图片缩略图对键盘完全不可达（R20）**：`YdAttachmentPreview` 的缩略图带 `@click` 打开预览，但 `<img>` 既不可聚焦也不响应键盘 —— 鼠标能点、键盘用户完全用不了。现补 `role="button"` + `tabindex="0"` + `Enter`/`Space` 处理（`<img>` 不能直接当按钮用，只能显式声明语义）并加可见焦点环
- 🐛 **移除按钮聚焦时不可见（R20）**：`YdAttachmentPreview` 的移除按钮默认 `opacity: 0`，只靠父级 `:hover` 显形 —— 键盘用户 Tab 过来时会聚焦到一个**看不见**的按钮（能按但不知道按了什么）。现补 `:focus-within` / `:focus-visible` 让聚焦时也显形
- 🐛 **清空按钮键盘不可达（R20）**：`YdSelect` 的清空按钮是 `role="button"` + `@click`，但没有 `tabindex`，键盘用户 Tab 不到，等于「清空」功能对键盘完全不可用。现补 `tabindex="0"` 与 `Enter`/`Space` 处理
- 🐛 **可访问名硬编码英文（R20）**：`YdInputNumber` 的 `aria-label="Decrease"` / `"Increase"`、`YdSelect` 的 `aria-label="Clear selection"` 写死英文，中文界面读屏念的是英文。现全部改走语言包（zh-CN / en-US 同步）
- 🐛 **`YdSelect` 的可访问名等于视觉提示（R20）**：此前是 `t('select.placeholder', { label: '' })`，渲染成「请选择」—— 读屏念出来的和界面上的占位文字一模一样，却完全没说「选什么」，等于没名字。现按 `ariaLabel` > `label` > `placeholder` > 兜底解析
- 🐛 **`aria-label=""` 会抹掉其他命名来源（R20）**：可选的 `ariaLabel` 若直接 `:aria-label="ariaLabel"`，未传时（默认 `''`）会渲染出 `aria-label=""` —— 空串会**覆盖** `label[for]` / `placeholder` 等一切命名来源，控件反而变成无名。现统一写 `:aria-label="x || undefined"`，未传时不渲染该属性
- 🐛 **附件可访问名出现「移除附件 附件」（R20）**：无文件名时若把通用词填进 `remove` / `preview` 的 `{name}` 占位符，读屏会念出「移除附件 附件」。现改用不带占位符的 `removeGeneric` / `previewGeneric`
- 🐛 **`<template>` 顶层注释使组件退化为多根 fragment（R20）**：`YdChatBubble` 的模板以一段说明注释开头，Vue 会把「注释 + 元素」当作两个根节点 → 组件变成 fragment，**`$attrs` 不再透传到根元素**，且 `@vue/test-utils` 的 `attributes()` 读不到根节点属性（`vm.$el` 指向 fragment 锚点）。说明注释已移入 `<script>`
- 🐛 **滚动锁在多个浮层之间互相踩踏（R20）**：见 Added 中的 `use-body-scroll-lock` 条目 —— `useOverlay` 的私有计数导致「先关的浮层把后关的解锁」，且 `modelValue` 往返会重复上锁泄漏计数

- 🐛 **模型选择器的品牌色圆点在暗色主题下几乎看不见（R19）**：`getProviderColor` 内置的 5 个 hex 是亮色主题的取值，暗色下**不会跟着变**——深色底上一颗暗色圆点，而且不报任何错。现改为 token 查找，`--yd-ai-provider-*` 在 `[data-theme="dark"]` 下统一提亮一档
- 🐛 **token 估算把代理对算成两个字符（R19）**：若用 `text.length` 迭代，`👍`（UTF-16 代理对）会被算成 2 个 token、CJK 扩展 B 汉字同理。现按**码点**迭代（`for...of`），一个 emoji 计 1

- 🐛 **协议相对地址 `//evil.com` 被当作「站内路径」放行（R18）**：`YdSources` / `YdSourcePanel` 的相对地址白名单是 `/^(?:#|\/)/`，`//` 同样命中 —— 而 `//evil.com` 是**协议相对**的绝对地址（浏览器解析为 `https://evil.com`），等于给「只允许 http(s)/mailto + 站内路径」的白名单开了个通往任意外部主机的后门。现收紧为 `/^(?:#|\/(?!\/))/` 并在 `safeLinkHref` 里统一承担；`tests/url-sanitize-consistency.test.ts` 的 `//evil.com/x` 用例锁定该行为
- 🐛 **带前导空白的合法 URL 被静默降级为纯文本（R18）**：白名单前缀判定此前直接跑在 `safeHref` 的返回值上，而 `safeHref` 在判定安全时**返回原串**（只把剥离控制字符后的副本用于判定）——于是 `"  https://example.com"` 匹配不上 `^https?://`，链接消失、没有任何报错。现白名单判定改走归一化形态（新增并导出 `normalizeUri`），绑到 `href` 的仍是原串
- 🐛 **`YdSourcePanel` 详情链接「判断一个值、渲染另一个值」（R18）**：`isSafeUrl(url)` 做布尔判断、`href` 绑 `selectedSource.url` 原串，两处输入不同源 —— 任何一处正则的疏忽都直接变成可点击的载荷。现由 `safeLinkHref` 合并为一次调用，判断与取值同源
- 🐛 **`docs/components/model-selector.md` 的 `showInfo` 默认值写反（R18）**：正文写「传入 `showInfo`（默认开启）」，而组件默认值是 `false`、属性表里也写着 `false`。已按代码更正
- 🐛 **`YdInlineCitation` 测试用例中途失败会级联污染后续用例（R18）**：预览卡 Teleport 到 body，断言失败会跳过结尾的 `unmount()`，残留实例仍持有 `visible=true` 且仍监听 `document` —— 后续用例一按 `Escape` 就会让残留卡片重新插回 body，把本来能过的用例也带崩。现统一登记 + `afterEach` 兜底卸载（已用同一处缺陷实证：修前 2 例失败、修后只 1 例）
- 🐛 **`useVoice` 的 final 识别文本重复累积（R17）**：`onresult` 从下标 0 开始遍历 `e.results`，但该数组是**累积**的（已 final 的结果会一直留在列表里）——每轮都会把历史 final 结果重新追加一遍，多轮识别得到的是「第一句第一句第二句」。现从 `e.resultIndex`（本次事件中第一个发生变化的结果下标）开始遍历；字段缺失时按 0 处理（等于「全都当新的」，与旧行为一致，不会更糟）。已在 `use-voice-chat` 链路测试里用「两轮 final 结果」直接锁定
- 🐛 **`useVoiceChat` 在识别报错后永远卡在 `finalizing`（R17）**：规范上 `onerror` 之后引擎**通常**会补一个 `onend`，但实现并不一致——赌错就会让链路永远停在「识别中…」，录音也拿不回来。为此给 `useVoice` 新增 `onError` 回调，链路收到后置 `speechFailed = true` 并立刻收口。已识别到的片段仍保留在 `transcript` 里，录音照常产出（识别是加分项，不该让录音白录）
- 🐛 **`YdAudioMessage` 的 `play` / `pause` / `loadedmetadata` 监听摘不掉（R17）**：老实现给这三个事件挂的是**匿名箭头函数**，`onUnmounted` 里 `removeEventListener` 用另一个函数引用，等于没摘——`src` 变化重建播放器时会叠加出多份监听，表现为「一次播放触发 N 次 `play` 事件」。现全部改为具名函数统一解绑；`teardown()` 也改成**先解绑再 `pause()`**（顺序反了会在卸载时多派发一个 `pause` 事件）
- 🐛 **`YdVoiceInput` 硬编码 `audio/webm`（R17）**：原实现把 `audio/webm` 写死在两处（构造 `MediaRecorder` 与兜底 `Blob`），在 Safari 上会直接抛 `NotSupportedError`（Safari 只认 `audio/mp4`）。现按 `AUDIO_MIME_CANDIDATES` 逐个问 `MediaRecorder.isTypeSupported` 协商；全不支持时**整个省略 options**（不能传空串 `mimeType`，部分实现会抛错），协商说支持但构造仍失败时退化为不带选项再试一次
- 🐛 **`UseVoiceReturn` 的字段类型凭空多出 `undefined`（R17）**：原声明用 `ReturnType<typeof ref<T>>`，而 `ref` 是**重载函数**——`ReturnType` 只取**最后一个**重载（`ref<T = any>(): Ref<T | undefined>`），于是 `transcript` 变成 `string | undefined`，`useVoiceChat` 直接报 6 个 TS 错误。改为显式 `Ref<T>`。同类：`Uint8Array` 在 TS 5.7+ 带缓冲区泛型，裸写会推成 `Uint8Array<ArrayBufferLike>`，而 `getByteTimeDomainData` 要求 `Uint8Array<ArrayBuffer>`
- 🐛 **R9 动效审计抓到的 2 处新违规（R17）**：`audio-message.css` 缺 `prefers-reduced-motion` 兜底（去掉 `scaleY` 动画时误删了整块，但组件里仍有 `transition`）；`voice-input.css` 出现裸时长 `transition: height 100ms`（改走 `--yd-motion-duration-fast`）。「去掉动画」不等于「不需要 reduced-motion 兜底」——`transition` 同样受该偏好约束

- 🐛 **`useChatStore.createSession()` 返回游离副本（R16）**：初版直接返回 `createChatSession()` 的产物，但 pinia 的 `ref` 会把数组元素包成**响应式代理**——原始对象与 store 内的不是同一个引用。调用方 `session.title = "x"` 改的是游离副本：store 不变、界面不更新、持久化也看不到，而且**完全不报错**（`store.findSession(s.id) === s` 为 `false` 是唯一症状）。现改为从 `sessions.value` 里取回再返回
- 🐛 **`disablePersistence()` 无法取消在途写入（R16）**：`secureLocal.setItem` 内部要做 AES-GCM，是**异步**的——落盘期间用户可能已经关掉持久化，此时那次写入仍会落地，表现为「关了之后还写了一次」，是很难被发现的隐私问题（测试里则表现为跨用例的幽灵数据）。新增自增代次号 `saveEpoch`：`saveNow` 发起前记下当前代次，落盘后若代次已变则 `secureLocal.removeItem()` 把这次写入撤掉；`disablePersistence()` / `clearPersisted()` 递增代次
- 🐛 **会话测试里的三条假断言（R16）**：
  1. 「明文不出现在 localStorage」用 `not.toContain("s1")` 探明文——`"s1"` 只有 2 个字符，在几百字符的 base64 密文里**几乎必然**作为子串出现，该断言会假失败；反过来真正漏了明文也照样能通过。改为用有辨识度的长串（`"secret-session-id-9f3a"`）并补上会话正文
  2. 两条「写入 / 读取抛错时安全降级」用例用 `vi.spyOn(Storage.prototype, ...)` 注入失败。实测（happy-dom）`Storage.prototype.setItem` 是 **bound function**（`localStorage.setItem !== Storage.prototype.setItem`），原型 spy **拦不到 `secureLocal` 内部发起的调用**——异常根本不会被抛出，用例看似通过、实际什么都没测。现改为在**协作方**边界注入：`vi.spyOn(secureLocal, "setItem" | "getItem")` + `mockRejectedValue`，并补「失败后依赖恢复仍能正常落盘 / 内存会话不被清空」的断言
  3. 两条计数用例（防抖只写一次 / 重复 enable 不重建订阅）同样依赖原型 spy，计数恒为 0。改为**观测断言**：AES-GCM 每次加密用新的随机 IV，所以「有没有第二次写入」可以直接从密文看出来——密文不变即只写了一次；再断言那一次写入包含的是**合并后的最终状态**（防止「只写一次」靠「后面的改动全丢了」蒙混过关）。另注：`vi.spyOn(localStorage, "setItem")` 虽能拦到，但 `vi.restoreAllMocks()` 在本环境**恢复不掉**实例上的 spy，会泄漏到同文件后续用例，故一并弃用。陷阱与准则写进了 `tests/chat-store.test.ts` 文件头
- 🐛 **`YdChatPage` 切换版本不再可能「静默无反应」（R15）**：`handleSwitchVersion` 最初写成 `await conversationRef.value?.preserveScroll(anchor, emit)`——可选链在 `YdConversation` 被替换 / stub 成没有该方法时**短路**，回调永不执行，表现为「点了切换但什么都没发生」且完全无报错。现改为显式判断 `preserveScroll` 是否存在，缺失时降级为直接派发事件。已加回归护栏用例（用不带 `preserveScroll` 的 stub 断言事件照常派发）
- 🐛 **`preserveScroll` 的「锚点是否还在容器内」判定不能用 `isConnected`（R15）**：初版用 `anchor.isConnected` 守卫，而 `@vue/test-utils` 默认把组件挂到**游离节点**上（不 `attachTo`），`isConnected` 恒为 `false`，于是校正被整体静默关掉——`scrollTop` 校正的断言全部拿到 `0`。改用 `container.contains(anchor)`：只看父子关系，语义也更准（要防的是「锚点已被卸载」，此时 rect 全 0、校正会算出垃圾位移）。已用 `scrollTop 300 → 360`、越界夹取到 `800` 两条实测用例锁定
- 🐛 **`YdChatPage` 用户消息的编辑按钮实际不可见（既有问题）**：编辑入口写的是 `YdIcon name="pencil"`，但图标注册表里没有 `pencil`（只有 `edit`）——`getIcon()` 返回空串，`<svg>` 渲染为空，按钮**只剩可点区域没有图标**。已改为 `edit`。⚠️ 顺带审计出全库另有 10 余处同类「图标名不在注册表」的拼写不一致（`x` / `clock` / `calendar` / `download` / `hash` / `tool` / `chevron-down` / `chevron-up` / `alertTriangle` / `checkCircle` / `xCircle` 等，`chevron-left` 与 `chevronDown` 两种命名风格并存），已作为独立事项记入优化计划，本轮不动
- 🧪 **`secure-storage-plugin` 跨用例定时器泄漏（既有问题，R14 全量跑时暴露）**：该文件在全量跑里偶发挂 1 例（`stores outside the config are not touched`，单跑 157ms 全通过）。**线索是断言收到的 payload 不属于本用例**——报出的是 `localSetItem("cfg", { count: 5 })`，而该用例操作的是 `other` / `n`；`{ count: 5 }` 只出现在第一个用例的水合数据里。机制：插件的 `$subscribe` 在**水合**（状态被整体替换）时也会触发，从而排入一个 **300ms 真实定时器**写回；用例 1 结束时它尚未到期，于是跨用例存活，在用例 3 的 `advanceTimersByTime(500)` + `flushPromises()` 窗口里落地，污染 `not.toHaveBeenCalled()`。平时用例 1→3 只需十几毫秒、定时器没到期，**全量并发下相邻用例总耗时超过 300ms** 才会偶发。已加一条探针用例证伪（fake timers + `advanceTimersByTime(400)`，确认水合后确实写回 `{ count: 5 }`）并保留为行为护栏；修正方式是在相关用例结束时调用插件已提供的 `store.$$secureStorageDispose?.()`，确定性取消挂起定时器。⚠️ **这与「测试超时」是两类问题**：超时类是余量不足，这条是跨用例状态泄漏，靠提超时永远修不掉
- 🧪 **绝对墙钟护栏再次放宽（`flow-chart-perf` / `perf-regression`）**：本机负载波动极大——同一套用例的三轮全量跑，vitest 报的 `environment` 累计耗时分别是 **1090s / 2284s / 3258s**（1x / 2x / 3x）。三轮全量跑分别挂在**三个不同文件**，且全部单跑通过：第 1 轮 `secure-storage-plugin`（跨用例定时器泄漏，见上）、第 2 轮 `markdown-codeblock` / `markdown-shiki`（mermaid 动态 import，已提到 60s）、第 3 轮 `flow-chart-perf`（800ms 护栏在 3x 负载下量到 1444ms）。本次按「拦数量级回归」定位放宽：`flow-chart-perf` 800→3000 / 500→2000 / 300→1200ms，`perf-regression` 400→1500 / 300→1200ms，并在 `flow-chart-perf` 文件头写明这些数字**只是冒烟护栏**——真正防回归的是同批用例里的功能性断言（`initialVisible > 0`、`visibleConnections.length < connections.length` 等），以及比值型断言（`tail < head × 6`）。后续若要收紧，应把绝对值改造成比值型
- 🧪 **mermaid 相关用例超时 30s → 60s**：mermaid 的**动态 import + 首次渲染**是全套件最重的一步——两个 markdown 文件同时动态 import mermaid 时实测 13.7s / 14.7s（单跑独占机器仅约 0.3s）。30s 在这种叠加下余量不足。涉及 `markdown-codeblock`（mermaid 围栏接管用例）与 `markdown-shiki`（mermaid 通道用例 + 两个 describe 的首挂载用例）。与 `non-vue-functions` 的 plugin barrel 导入同类处置：真正更重的用例单独给 60s
- 🐛 **`useChat` 分片更新不再替换消息对象身份（R14）**：`patchMessage` 原用 `messages.value.splice(index, 1, { ...current, ...patch })`，**每收到一个分片都会换掉该消息的对象身份**。任何在流式过程中捕获过该消息引用的一方——消费方模板里缓存的行对象、以消息对象为 key 的 `Map`、测试里的 `messages.value[i]`——都会永远读到旧快照。R13 的单段流不容易暴露，R14 的多阶段链路（挂起 → 决议 → 续跑）把它放大成「决议看起来没落地」：捕获于挂起时的引用会一直读到 `status: 'approval'`。现改为 `Object.assign(current, patch)` **就地更新**（`clearInterrupt` 同理改为真正 `delete` 键）——Vue 3 的 `ref` 是深响应，就地赋值同样触发更新，且省掉每分片一次数组 `splice` 与一次对象分配
- 🐛 **`pnpm docs:build` 被 3 个死链阻断（既有问题，非 R12 引入）**：`docs/guide/tab-fullscreen.md` 的「相关资源」把组件文档写成了同级相对路径（`./tabs.md`、`./layout.md`，而页面实际在 `docs/components/`），第三条 `../guide/composables.md` 指向一个从未存在的页面（仓库里唯一成文的组合式函数文档是 `docs/components/use-chat.md`）。三处均来自提交 `451b226`。前两条改为 `../components/*.md`；第三条改为源码指引 `src/composables/use-tab-fullscreen.ts`（比指向一个语义不符的页面更诚实）。修复后 VitePress 完成 150 个页面渲染
- 🧪 **测试超时改为全局 30s（`vite.config.ts`），终结逐用例补漏**：本库每个测试文件的**首个用例**要承担该组件 `.vue`（markdown / shiki / 130 组件 barrel 等重依赖）的编译与 transform 开销，**单跑就普遍要 1~3s**（`tests/non-vue-functions.test.ts` 的 plugin 导入单跑 20.6s），而 vitest 默认超时是 5s —— 余量本就不足，全量并发（374 文件 / 7519 用例）下 CPU 争用再放大数倍，于是「每轮偶发 2~~3 例超时、每轮失败的用例都不同、单跑全通过」。此前已逐个放宽 20 处（10~~60s），但每轮仍会冒出新用例，属治标。现把 `testTimeout` 默认值提到 **30000ms**（对单跑 ~3s 的首挂载用例留约 10 倍余量），需要更长的用例仍可显式指定（plugin 注册 60s）。**注意显式值会覆盖默认值**，故同步把 10 处低于 30s 的显式超时（10/15/20s）与 1 处 `{ timeout: 15_000 }` 提到 30s，并清理注释里过时的「默认 5s」表述
- 🧪 **语言包守卫新增「重复键」检查（`scripts/check-locales.js`）**：`JSON.parse` 对同一对象内的重复键**静默取最后一个**——前一条值永远不会生效，且不会有任何报错。这与 R12-3 的「幽灵 token」同类（配置写错了却完全无声），翻译或合并冲突时极易踩到。守卫原用 `JSON.parse` 读取，因此天生看不见；现增加一个只关心结构、不构造值的极简递归下降扫描器，逐个对象校验键唯一性并报出 dot-path。**本次即在 `flowChart` 中发现并清除了 3 个既有重复键**（`nodeProperties` / `connectionProperties` / `nodeLabelPlaceholder`，zh-CN 与 en-US 各一份，重复项取值相同故无用户可见影响）。证伪：向 `chatPage` 注入重复的 `retry` → 守卫精确报出 `chatPage.retry` 并 exit 1
- 🧪 **全量并发下的测试抖动与过紧的墙钟阈值（既有问题，非 R12 引入）**：全量跑（373 文件 / 7488 用例，约 11 分钟，本机 environment 累计近 1000s）时每轮偶发 2 例失败，且**两轮失败的是不同用例**，单跑均通过 —— 属并发装载/时序抖动而非回归：
  - `tests/markdown-shiki.test.ts` 首个挂载 `YdStreamingMarkdown` 的用例要承担该 `.vue` 的编译/transform 开销（单跑约 3s），并发下顶破默认 5s 超时。按本库既有惯例（`branch-push-11` / `base/chat-page` / `tool-call` 同类）加注释并显式放宽到 15s。
  - `tests/secure-storage.test.ts`「设置过期时间后正确存储」原用 `expiresIn: 1`（1 秒）后立刻读回，而本机一次加密存储读写本身就要数百 ms（单跑 setItem+getItem ≈ 780ms），并发下往返超过 1s 就会在「立即读取应存在」这一步先过期（实测 `expected undefined to be 1`）。TTL 放宽到 5s、等待 5.2s 并显式 20s 超时，保留「过期前可读 / 过期后为 `null`」的原意，留约 6 倍余量。
  - `tests/non-vue-functions.test.ts` 三个 `YdAdmin` plugin install 用例：首个用例 `import("../src/plugin")` 会拉起**全部 130 个组件**（transform 约 19s），**单跑就要 20.6s**，而原超时只给了 30s —— 全量并发下仅剩约 9s 余量必被 CPU 争用顶破（实测 2 例同时超时）；另两个走默认 5s，但 `install()` 仍要逐个 `app.component()` 注册 130 个组件。分别放宽到 60s / 30s / 30s（单跑 73/73 通过）。
  - **绝对墙钟断言整体放宽到「拦数量级回归」定位**（`tests/flow-chart-perf.test.ts` 3 处 + `tests/perf-regression.test.ts` 2 处）：实测 `useLayout` 500 节点 144ms（原阈值 100ms）、`useBezierRoute` 200 连线 50.3ms（原阈值 50ms）、20k 行 select 筛选单跑即 **321ms**（原阈值 150ms，即**不并发也过不去**）。分别放宽到 800 / 500 / 300 / 400 / 300ms，并注明这些用例的真正价值在功能性断言（可见节点数、缓存复用、SVG path 合法性、末段/首段耗时比），计时只作冒烟护栏；精确基准请单独跑该文件。
- 🐛 **15 个幽灵 token 导致暗色主题下多处面板恒为浅色（R12-3，新守卫查出）**：组件 CSS 里存在一批**全库从未定义**的 `--yd-*` 变量，全靠 `var(--x, <fallback>)` 的 fallback 撑着——CSS 不报错，于是没人发现。fallback 多为浅色字面量（`#fff` / `#f5f6f7` / `#eef2ff`），因此这些表面**在暗色主题下依旧是浅色**，且因为「token 看起来存在」而不会有任何 lint 报警。共两类处置：
  - **补齐 token 定义**（引用方零改动、渲染零变化）：`--yd-color-success-200` / `--yd-color-warning-200` / `--yd-color-error-200` / `--yd-color-info-200`（色阶早年只落到 `-50`/`-500`，组件却按 `-200` 写，现按原 fallback 值补齐档位，`tag` 的四个语义色边框写法随之对称）；`--yd-flow-chart-bg-secondary`（flow-chart token 块漏了 `-secondary`，值为 `--yd-color-muted`）；`--yd-knowledge-graph-marquee-fill` / `--yd-knowledge-graph-marquee-stroke`（圈选矩形，指向 primary 色）；以及 `semantic.css` 的历史命名别名 `--yd-color-text-disabled` / `--yd-color-background` / `--yd-color-danger-600` / `--yd-font-family` / `--yd-font-family-code` / `--yd-font-family-mono`——其中 `--yd-font-family` 在 `inline-citation` 里**连 fallback 都没写**，整个 `font-family` 声明一直是无效的（实际继承宿主字体），现收敛到 `--yd-font-sans`
  - **换用真实 token**（亮色基本同值、暗色修复）：`--yd-color-bg-container`（4 文件 6 处）→ `--yd-color-bg-elevated`；`--yd-color-bg-mask` → `--yd-overlay-bg`；`--yd-color-bg-spring` → AI 组件用 `--yd-ai-surface-muted`（该 token 有暗色覆盖，值 6% 品牌色透明底）、`mermaid` 骨架屏渐变用 `--yd-color-muted`
  - 已知的可见变化（均为修复方向）：`chat-page` 等 4 处面板底色暗色下由白转 `#1f2937`；`flow-property-panel` 的危险色由 `#cb2634` 对齐到 `--yd-color-error-600`（`#dc2626`）；`thought-chain` 状态点由写死 `#cbd5e1` 变为主题感知的 `--yd-color-fg-subtle`
- 🐛 **9 个组件缺 `defineOptions({ name })`，全局注册静默失效（R12-1）**：`YdCopilot` / `YdFileManager` / `YdFolder` / `YdGenerativeUi` / `YdToolUi` / `YdMermaid` / `YdThoughtChain` / `YdArtifact` / `YdArtifactsPanel` 未声明组件名。它们本就没进注册数组，且 `plugin.ts` 的安装循环以 `if (comp.name)` 为条件——**即使加进数组也会被无声跳过**，所以「补注册」必须与「补 name」同时做才有效。现全部补齐，并由注册守卫长期锁死。注意 `YdThoughtChain` 的 `thought-item.vue` 为组件内部件（未从 barrel 导出），不在此列
- 🐛 **R9 动效审计跨行漏检，7 处裸时长漏网（R11-2 发现）**：`tests/ai-motion.test.ts` 的 `motionShorthands()` 按行匹配 `transition/animation` 声明，而 `[^;{]+` 要求冒号后**同行**有内容，于是跨行写法整条逃过检查：
  ```css
  transition:
    background-color 150ms,
    color 150ms;
  ```
  （`transition:` 行冒号后为空 → 匹配不上）。改为先把 CSS 折叠成单行再匹配；修完立刻暴露 7 个文件此前漏网的裸时长——`agent-workflow` / `chat-welcome` / `inline-citation` / `markdown`（×2）/ `prompt-input` / `source-panel` / `stop-button`。按 R9 既定档位归位（150ms→`--yd-motion-duration-fast`，200ms→`--yd-motion-duration-standard`；120ms→fast、0.18s→standard 就近归入），缓动函数原样保留、不动效曲线。审计用例数 74 → 81
- 🐛 **YdCodeBlock default slot「有文档无实现」（R7b）**：文档声称默认插槽与 `code` 属性等价，但模板没有插槽出口、代码读取自非响应式的 `codeRef.textContent`（更新永不生效）。现补隐藏插槽出口并按内容变化响应式同步（`onMounted`/`onUpdated`），行号/高亮/复制 payload 统一取 `rawCode = props.code || slot 文本`，`code` 属性同传时优先
- 🐛 **YdCodeBlock 复制写死英文且无降级（R7b）**：按钮文案 `"Copy"/"Copied!"` 硬编码未走 i18n，且直接调 `navigator.clipboard` 在非安全上下文/权限拒绝时静默失败。文案迁入 `codeBlock.copy/copied`（zh+en）；写入改走 `copyText` 工具（`navigator.clipboard` 优先、隐藏 textarea + `execCommand` 降级），失败输出日志不谎报成功
- 🐛 **YdMarkdown `highlight` prop 声明未读取（R7c）**：renderer 的 code 分支从未消费 `props.highlight`，传 `false` 不生效（`<script setup>` 顶层闭包读取 props 已核实安全，setup 顶层变量为每实例一份）。现按 prop 分支高亮（`highlightAuto` 无语言时用 relevance 阈值防误判）
- 🐛 **StreamingMarkdown 白名单缺标签（真实浏览器验证发现）**：`DOMPURIFY_CONFIG` 的 ALLOWED_TAGS 缺少 `div/span/button/input`、ALLOWED_ATTR 缺少 `target/type/disabled/checked`，真浏览器 DOMPurify 严格执行白名单，代码块头部与复制按钮、任务清单 checkbox、外链 `target="_blank"` 在线上全部被剥（happy-dom 的过滤不稳定恰好掩盖了该回归）。补齐后浏览器实测 code chrome 恢复；demo `App.vue` 的 StreamingMarkdown 示例另修复模板属性内 `\`\`\`` 反斜杠字面量导致围栏不渲染的既有问题
- 🐛 **Artifact markdown 预览恒空**：`artifact.vue` 向 `YdMarkdown` 误传 `:content`（组件仅认 `modelValue`），改为 `:model-value` 后 markdown 类型产物正常渲染
- 🐛 **AgentWorkflow 单步时间线定位 NaN**：`getTimelineStepStyle` 在仅 1 步时按 `index/(length-1)` 算出 `left:NaN%`，改为固定居中 50%
- 🐛 **流式期间历史消息误入流式态**：`YdChatPage` 的 Reasoning `:streaming` 条件由 `streaming && !!msg.reasoning` 收紧为 `streaming && msg.id === 'streaming'`，仅末条占位消息进入流式态（光标/自动展开不再波及历史消息）
- 🐛 **fade 过渡类名污染宿主**：chat-page / conversation / model-selector 三处全局裸类 `.fade-enter/leave` 分别更名为 `yd-chat-fade` / `yd-conversation-fade` / `yd-model-fade`，消除相互覆盖与宿主泄漏
- 🐛 **Mention 调试日志残留**：删除 `select()` 内两处 `console.log`
- 🐛 **ArtifactsPanel 版本对比与标签切换回归**（0.3.2 后引入）：diff 在 `versionIndex=0` 时与自身比对恒为空，改为固定对比最新两版（与滑杆预览解耦）；`activeId` 非受控用法缺少内部回退态导致点击标签不生效，补 `innerActiveId` 回退
- 🐛 **useStream 中止不断流**：`AbortController` 从未关联 reader，`abort()` 实际无法结束挂起的 `read()`；改为直接 `reader.cancel()`，abort 后异步迭代自然结束且丢弃半截 buffer
- 🐛 **useStream SSE 撕裂**：尾部残留 flush 逻辑位于读取循环内，跨分片的半条事件被逐轮当作完整 payload 解析（`safeJson` 兜底产出撕裂 chunk 且清空缓冲丢数据）；移至流自然结束后仅执行一次，NDJSON 同步支持无结尾换行的末行
- 🐛 **useChat stop 后继续写入**：`consumeStream` 的 `for await` 无退出条件，不协作的上游流在 `stop()` 后仍持续改写消息；新增 `stopped` 写保护（`updateAssistant` 与消费循环双闸，`runAssistant` 复位）。既有 stop 测试依赖旧缺陷时序，已按正确语义修正
- 🐛 **虚拟滚动高度缓存按索引错位**：`useChatScrollVirtual` 以数组索引为缓存 key，删除/前插消息后既有条目索引位移，padding 与窗口定位使用错位的旧高度；改为支持按稳定 key（消息 id）缓存（新增 `keys` 选项，缺省退回索引），`YdChatPage` 已接入。同时前缀和改为仅在 count/keys/测量变化时重建、滚动定位由 O(n) 线性扫描改为二分（O(log n)），长列表高频滚动不再全量累加

## [0.0.0] - 2026-04-04

### Added

- 项目初始化
- Vite+ 构建配置
- 基础目录结构

---

## 🔄 迁移指南

### 从 v0.1.15 迁移至 v0.1.19

> 此版本无 Breaking Changes，可直接升级。

```bash
vp add yd-admin
```

### 从 v0.1.9 迁移至 v0.1.10+

> 如果使用安全存储插件，注意以下变更：

- ✅ `secureStoragePlugin` API 保持不变
- ✅ `initSecureStorage` API 保持不变

### 历史迁移

- 从 v0.0.x 迁移至 v0.1.x：API 有较大变化，建议参考各组件文档重新集成
