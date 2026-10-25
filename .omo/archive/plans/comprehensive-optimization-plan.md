# yd-admin 整体优化方案（Comprehensive Optimization Plan）

> 制定日期：2026-08-28
> 基线版本：v0.2.2（`package.json`）
> 审计范围：`src/**`（430 个源文件 / 138 个 `.vue` / 99 个组件目录）、`tests/**`（331 个测试文件）、`docs/**`（115 篇组件文档页）、构建与导出配置（`vite.config.ts` / `package.json` / `scripts/validate-exports.js`）
> 依据标准：`CODING_STANDARDS.md` §1–§9；`AGENTS.md` CI 验证序列（`vp check` → `vp test` → `vp pack` → `pnpm validate:exports` → `pnpm validate:types`）
> 关联计划：`.omo/plans/naming-normalization-plan.md`（命名整改——本文 P2 引用其批次表）；`.omo/plans/flow-chart-upgrade-plan.md`（FlowChart 升级——独立推进，本文仅收口两处交叉项）
> 对标体系：Element Plus / Ant Design Vue / Naive UI / Arco Design（与 §9.6 一致）

---

## 0. TL;DR

对 v0.2.2 全库审计后，结论：**底座健康，主要风险在"无门禁导致规范漂移"与"功能对标缺口"两条线**。

| 维度         | 核心结论                                                                                            | 对应阶段          |
| ------------ | --------------------------------------------------------------------------------------------------- | ----------------- |
| A 规范符合度 | 命名违规存量已由 naming plan 精确清点（Props 别名 28、事件 37、expose 16 等）；根因是零自动化门禁   | P1 护栏 / P2 整改 |
| B 方法合理性 | 全库仅 3 处 `JSON` 深拷贝（全在 flow-chart 撤销/剪贴板高频路径）；deep watch 11 处待逐个审查        | P3                |
| C 性能       | 在途未提交批次已完成 5 项核心优化（O(n²)→O(n) 等），缺**防回退的 perf 回归测试**                    | P0 收口 / P3      |
| D 功能对标   | 现有旗舰缺 Table 汇总行、Modal draggable/fullscreen、Select allow-create；对标 EP/antdv 缺 6 个组件 | P4                |
| E UI 设计    | 主题/令牌架构已达标准；缺口在动效统一（Transition 仅 23/138）、暗色特例收敛、主题定制文档化         | P5                |
| F 可访问性   | 审计盲区（原计划子任务未执行），全库无系统性 WAI-ARIA 普查记录                                      | P5                |

---

## 一、现状盘点（v0.2.2 基线）

### 1.1 规模与结构

| 指标         |     数值 | 说明                                                                                             |
| ------------ | -------: | ------------------------------------------------------------------------------------------------ |
| 组件目录     |       99 | `src/components/{base,form,layout,data-display,navigation,feedback,config-provider}`             |
| `.vue` 文件  |      138 | 含子组件（table-header、table-body、tab-bar 等）                                                 |
| 源文件总数   |      430 | `.ts` + `.vue`                                                                                   |
| 测试文件     |      331 | `tests/*.test.ts` 扁平结构，0 个 `.spec.ts`                                                      |
| 文档页       |      115 | `docs/components/*.md`，覆盖率高                                                                 |
| 分类导出入口 |      7/7 | `package.json` `exports` 已含 `./config-provider`（naming plan 缺陷 3 已在 0.2.2 修复）          |
| Resolver     | 动态映射 | `src/resolver/index.ts:37` 按 `Yd*` 前缀 + `Message`/`Notification` 特例解析，**新增组件零维护** |

### 1.2 已达标基线（无需重复整改）

审计确认以下项已合规，整改批次**不得**重复覆盖：

| 项         | 证据                                                                                                                                                                                                      |
| ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| i18n 合规  | 模板用户可见文案零硬编码——全库 CJK 命中均在 JSDoc 注释（`button.vue:53-62`、`input.vue:88`、`upload.vue:108` 等抽样核实）                                                                                 |
| TS 严格度  | 业务组件零 `as any`；现存 4 处全部在 `src/locales/index.ts:133,147,166,188`（vue-i18n 内部 API 类型缺口，见 B4）；`@ts-expect-error` 仅 1 处且注明 vue-tsc 误报原因（`menu.vue:467`）                     |
| 定时器卫生 | `setInterval` 9 处全部与 `clearInterval` 配对（`voice-input.vue:139/184`、`chart-bar.vue:577/588`、`use-login-form.ts:261/264/281/284`、`use-tab-bar-drag.ts:143/129`）                                   |
| 响应式卫生 | `shallowRef` 已有意识使用（41 处）；`reactive([...])` 包大数组 0 处                                                                                                                                       |
| 事件监听   | `addEventListener` 23 个文件，主体经 `src/utils/event-registry.ts` 统一订阅（`onEvent` 返回退订函数，如 `use-menu-interactive.ts` 三路订阅均有退订）                                                      |
| 主题架构   | tokens 三层架构完整：`src/styles/tokens/` 11 文件 1061 行；`themes.css` 提供 `light`(:18) / `corporate`(:56) / `dark`(:84) / 无前缀系统回退(:199)；组件内直接写暗色覆盖的仅 2 处（见 E3）                 |
| 旗舰深度   | Table 有 20+ 个 `use-table-*` composable（固定列/列宽/单元格编辑/剪贴板/导入导出/虚拟滚动/树形/键盘/右键菜单/筛选/排序/展开/校验/代理）；tree 与 select 均有虚拟化（`use-tree-virtual.ts`、`select.vue`） |
| SSR 基线   | `tests/ssr-safety.test.ts` 已存在；utils 已有 `typeof window/document` 防护（3 处）                                                                                                                       |
| 零依赖定位 | marked / highlight.js / dompurify 均为 optional peer（`package.json` peerDependenciesMeta），零运行时硬依赖卖点成立                                                                                       |

### 1.3 在途工作线（开新工前必须收口）

| #   | 线                               | 内容                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | 收口动作                                                                                                               |
| --- | -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| 1   | 工作区未提交性能批次（+452/−92） | ① `streaming-markdown`：增量处理器 `createStreamingMarkdownProcessor`，流式期间只扫新增尾部，O(n²)→O(n)（`streaming-markdown.vue:245-267`、`utils/streaming-markdown.ts`）② `chart-sampling.ts:28-52`：LTTB 前缀和，桶均值 O(1) ③ `SchemaForm.vue:201-296`：依赖字段静态收集 `collectDependentNames`，非依赖字段击键不再触发全量重建 ④ `use-menu-interactive.ts`：弹出层定位 `computeDropdownStyle` 一次性计算 + `dropdownStyleCache` 渲染期只读 + resize 重算 ⑤ `use-table-data-pipeline.ts:125-268`：select 筛选倒排索引 + 集合交集 ⑥ `model-selector` showInfo 默认 true→false ⑦ locale 新增 6 个 flow-chart toast key | **先 `vp test` 验证全绿 → 提交**（`tsconfig.tsbuildinfo` 两份不入库，见 P0.2）；提交后为四个算法补 perf 回归测试（C2） |
| 2   | naming plan 阶段 0               | 0.2.2 已完成：缺陷 1（radio `border`→`bordered`）、缺陷 2（filter-criteria `type`→`variant` + `toButtonVariant`）、缺陷 3（config-provider 构建入口）、§7.1 测试命名勘误、§9.3 variant 取值补全、hint/error 维度新增。**剩余：check-naming.js 守卫、validate-exports 反向校验**                                                                                                                                                                                                                                                                                                                                           | 归入本文 P1 执行                                                                                                       |
| 3   | flow-chart plan                  | 独立推进（可扩展性/布局/规模化/合规四线）                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | 本文不重复；仅收口 B1/B2 深拷贝与 C2 perf 测试两处交叉                                                                 |

---

## 二、问题清单（六维，附证据）

### A. 规范符合度 → P1 / P2

存量违规数字与逐条批次表**直接引用 naming plan**（本文不重复）：

| 类别                  | 条款 |           违规数 | 执行位置                |
| --------------------- | ---- | ---------------: | ----------------------- |
| Props 语义别名        | §9.3 | 28（+12 边界项） | P2 批次表               |
| 事件命名              | §9.4 | 37（+14 边界项） | P2 批次表（破坏性最高） |
| `defineExpose` 纯数据 | §9.5 |     16（9 文件） | P2 批次表               |
| 插槽透传/命名         | §9.9 |  3（+19 边界项） | P2 批次表               |
| 文件命名              | §1.2 |               17 | P2 批次表               |
| `enable*` 前缀        | §9.3 |     9 名 / 13 处 | 先 P0.5 决议（见下）    |

**规范自相矛盾点（P0.5 必须先裁决）**：`CODING_STANDARDS.md` §9.3 明文"布尔属性优先裸形容词、避免 `enable*` 前缀"，但 `flow-chart-upgrade-plan.md` 却把"`editable` → `enableEditing`"列为规范化动作，且 0.2.x 曾提交 `c9c5aea` 按 enable* 改名后被 `87761b7` 回退（naming plan 根因判断引用）。两份文档对同一命题给出相反指令，是漂移的直接源头之一。决议落点：修订 CODING_STANDARDS §9.3 或 flow-chart plan 对应条目，二者只能保留一个方向。

### B. 方法合理性 → P3

| #   | 位置                                                                                                                                                                     | 问题                                                                                                                                                                                                                                                                                                                                                                      | 动作                                                                                                                                                      |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| B1  | ~~`flow-chart/use-history.ts:33`~~ **改判：非问题（P0.3 验证推翻）**                                                                                                     | `structuredClone` 对 Vue reactive Proxy 抛 `DataCloneError`（Node 24 实测），而 `nodes.value` 即 Proxy——`use-history.ts:31` 注释 "reliable with Vue reactive/Proxy objects" 表明 JSON round-trip 是刻意选择。且该实现已是增量 diff（仅深拷贝变更项），全量快照仅 `pushState()` 一次。**保留现状**；若未来要优化全量快照成本，属 flow-chart plan 的 use-history 重设计范畴 |
| B2  | ~~`use-clipboard.ts:52,58`~~ **改判：非问题（同上）**                                                                                                                    | 同 B1，保留 JSON round-trip                                                                                                                                                                                                                                                                                                                                               |
| B3  | deep watch 11 处（清单见下）                                                                                                                                             | deep 监听使任意嵌套字段变化触发回调，常伴随全量重算                                                                                                                                                                                                                                                                                                                       | 逐个审查：能用「监听具体字段 / `() => arr.value.length`」替代的去掉 deep；确需 deep 的注明理由并考虑 `flush: 'post'`                                      |
| B4  | `locales/index.ts:133,147,166,188`                                                                                                                                       | 4 处 `as any` 访问 vue-i18n 内部 `inst.global.locale`                                                                                                                                                                                                                                                                                                                     | 改用 vue-i18n 官方 `Composer` 类型或 `getI18n()` 公开 API 消除；这是全库仅存的 `as any` 集中点                                                            |
| B5  | `flow-chart.vue`（1909 行）、`table.vue`（1374 行）、`markdown.vue`（1221 行）、`tree-select.vue`（1042 行）、`login.vue`（892 行）、`use-menu-interactive.ts`（730 行） | 超大单文件，评审/测试/复用成本高                                                                                                                                                                                                                                                                                                                                          | 不做一次性重拆（风险大）；随功能演进按子组件继续外移（table/flow-chart 已有子组件先例），在 P3 为每个文件建立"拆分候选清单"，只在新改动触碰的区域内顺手拆 |
| B6  | `menu.vue:467`                                                                                                                                                           | `@ts-expect-error`（vue-tsc v-html 误报，已注明原因）                                                                                                                                                                                                                                                                                                                     | 保留；vue-tsc 升级修复后移除并在 CHANGELOG 记录                                                                                                           |

**B3 deep watch 全量清单（待逐文件审计）**：

| 位置                                                                                                                                             | 初步判断                                  |
| ------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------- |
| `use-table-proxy.ts:121-122`                                                                                                                     | 已配 `debouncedLoad` 节流，**保留**       |
| `SchemaForm.vue:252,294`                                                                                                                         | 在途批次已做依赖字段追踪优化，收口后复评  |
| `agent-workflow.vue:519`、`watermark.vue:215`、`filter-criteria.vue:268`、`use-crud-page-filter.ts:256,264`、`anchor.vue:139`、`tab-bar.vue:705` | 待逐个审查（此 6 处仅抽样阅读，未做结论） |

> 定性说明：B3 的 6 处"待审查"与 C3/C4 的监听清理核查，均为**抽样级结论**，不是已确认缺陷——P3 执行时以逐文件审计为准，审计通过即在本文档勾销，不必产出变更。

### C. 性能 → P0 收口 / P3

| #   | 事项                           | 动作                                                                                                                                                                                                                                                                                                                                   |
| --- | ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| C1  | 在途批次收口                   | 见 §1.3-1，先验证后提交                                                                                                                                                                                                                                                                                                                |
| C2  | **perf 回归测试缺失**          | 全库仅 `flow-chart-perf.test.ts` 有性能断言。在途批次把四个算法优化为线性/缓存，但没有任何测试阻止未来回退。补 4 个复杂度回归测试：table 管道倒排索引（数据量翻倍耗时不超线性斜率）、`sampleLttb` 前缀和、streaming 增量处理器（长文本追加耗时与总长度无关或近线性）、menu 定位缓存（渲染期零 `getBoundingClientRect`——可用 spy 断言） |
| C3  | chart 系生命周期审计（待审计） | `ResizeObserver` 3 个文件 + `use-chart.ts` 的 dispose/重建/主题切换路径逐文件核销；确认实例销毁、observer 断开、离屏 canvas 释放                                                                                                                                                                                                       |
| C4  | 监听清理逐文件核销（待审计）   | 23 个 addEventListener 文件主体走 event-registry（风险低），抽查发现全部有退订；P3 剩余文件逐个核销并记录                                                                                                                                                                                                                              |
| C5  | 虚拟化覆盖确认                 | table/tree/select 均已有虚拟化实现；P4 新增组件（如 Mention 长列表）默认沿用 `use-virtual-render`                                                                                                                                                                                                                                      |

### D. 功能对标（全量补齐——用户已确认范围）→ P4

#### D1 现有旗舰增强（已核实缺失，零 grep 命中）

| #    | 组件     | 缺口                   | 主流对标                                                   | API 提案（实施期细化）                                                                                                                                                                                      | 优先级 |
| ---- | -------- | ---------------------- | ---------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| D1-1 | YdTable  | 汇总行                 | EP `show-summary` + `summary-method`；antd `Table.summary` | `showSummary: boolean` + `summaryMethod({ columns, data }) => (string\|VNode)[]` + `#summary` 作用域插槽（完全自定义行）；与虚拟滚动/树形数据组合时的行为需明确定义（虚拟滚动下汇总行固定于表尾不参与滚动） | P0     |
| D1-2 | YdModal  | draggable + fullscreen | EP `el-dialog draggable fullscreen`；antd Modal            | `draggable?: boolean`（header 拖拽、边界约束、`drag` 事件）、`fullscreen?: boolean` + `fullscreenable?: boolean`（工具栏按钮切换）；全屏态禁用拖拽                                                          | P0     |
| D1-3 | YdSelect | allow-create           | EP `filterable allow-create default-first-option`          | `allowCreate?: boolean`：filterable 开启时回车把搜索词建为临时选项，emit `create`；多选时并入 tags                                                                                                          | P1     |

#### D2 新增组件（6 个，全量补齐）

> 每个组件的完整 API 设计（含类型定义、事件语义、边界用例）留实施期按 naming plan 的粒度输出；本表只锁定范围、对标与验收。

| 组件                        | 优先级 | 对标                                    | 核心 API 范围                                                                                                                                                                                      | 复用设施                                                                         | 关键验收                                                                                      |
| --------------------------- | ------ | --------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| **YdDescriptions** 描述列表 | P0     | EP `el-descriptions`；antd Descriptions | `title`、`extra` 插槽、`bordered`、`column`（响应式断点对象）、`direction`（horizontal/vertical）、`size`；items 数组 API + `DescriptionsItem` 子组件双形态                                        | YdSpace、tokens                                                                  | 响应式 column 随视口重排；dark 主题走 token                                                   |
| **YdSegmented** 分段控制器  | P0     | EP `el-segmented`(2.7+)；antd Segmented | `v-model`、`options: (string\|number\|{label,value,disabled,icon})[]`、`block`、`size`；`change` 事件；拇指滑块动画                                                                                | tokens（动效用 E1 的 duration token）                                            | 键盘左右导航；拇指位移动画用 transform 不触发 reflow                                          |
| **YdAffix** 固钉            | P1     | EP `el-affix`；antd Affix               | `offsetTop/offsetBottom`、`target`（滚动容器选择器）、`position: top\|bottom`；`change/scroll` 事件                                                                                                | `use-scroll` 家族、`use-popper` 定位经验                                         | target 容器内滚动与 window 滚动两种模式均正确；SSR 安全                                       |
| **YdInputTag** 标签输入     | P1     | antd/Arco input-tag                     | `v-model: string[]`、`maxTags`、`allowDuplicates:false` 默认、`placeholder`、`clearable`、`disabled/readonly`、`beforeAdd` 校验钩子（返回 false/Promise<false> 阻止）、`add/remove` 事件、tag 插槽 | YdTag、YdInput、`use-synced-prop`                                                | 超出 maxTags 阻止并提示（走 locale）；退格删除末位 tag；中文输入法 composition 期间回车不误建 |
| **YdMention** 提及          | P2     | EP `el-mention`(2.8+)；antd Mentions    | `options`、`prefix: '@'\|'#'\|string[]`、`split`、`filterOption`、远程搜索（`loading`）、textarea 模式；`search/select` 事件；光标处弹出建议面板                                                   | YdTextarea + YdDropdown（或 use-popper）、use-virtual-render（长列表）、YdAvatar | 光标定位跨行正确；IME 组合输入不误触发面板；内容渲染走 DOMPurify 基线（同 markdown 先例）     |
| **YdTour** 漫游引导         | P2     | antd Tour (5.x)                         | `v-model:current`、`steps: [{ target, title, description, placement, mask }]`、`mask`、`arrow`、`scrollIntoViewOptions`；`prev/next/finish/close` 事件；step 自定义插槽                            | Teleport + use-popper 定位、YdButton、tokens                                     | 目标元素滚入视口后再定位；mask 镂空随步骤动画；无 target 步骤居中；内容渲染走 sanitize 基线   |

#### D3 新组件通用基线（每个必须全过）

1. **流程**：§4.1 五步（目录 / `types.ts` / `index.ts` / 分类导出 / resolver——动态映射无需改动）；
2. **命名**：直接使用 §9.3 标准名，P1 守卫通过后才允许合入；
3. **i18n**：用户可见文案同时入 `zh-CN.json` 与 `en-US.json`（1.3 守卫校验 key 集合一致）；
4. **测试**：80% 覆盖率门禁 + 交互用例（键盘/边界/异步）；
5. **文档**：`docs/components/<name>.md` 含 Props / Events / Slots / Exposes 表 + demo 示例（1.4 守卫校验）；
6. **SSR**：Teleport 内容一律 `onMounted` 后挂载（延续 `tests/ssr-safety.test.ts` 基线）；
7. **安全**：任何用户数据经 HTML 渲染的（Mention/Tour 富文本），复用 markdown 组件的 DOMPurify + `safe-href` 基线；
8. **体积**：合入前后跑 P5 的 dist 体积快照，增量记录进 CHANGELOG。

### E. UI 设计 → P5

| #   | 事项              | 证据                                                                         | 动作与可验收标准                                                                                                                                                           |
| --- | ----------------- | ---------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| E1  | 动效统一          | `<Transition>` 仅 23/138 文件使用；`animation.css` 仅 34 行                  | 盘点 `animation.css` 的 duration/easing 语义 token 完备性（若缺补齐）；组件过渡统一引用；**验收=守卫脚本**：组件 `<style>` 中出现硬编码 `Xms` 过渡时长即告警（白名单机制） |
| E2  | 空态/加载态一致性 | 好先例：`select.vue:68` 空态文案走 `t('select.noData')`                      | 普查 table/list/tree/transfer/cascader 空态统一走 YdEmpty + locale key；加载态统一 YdSpin/YdSkeleton 用法；产出一致性清单                                                  |
| E3  | 暗色特例收敛      | 组件内直接写 `[data-theme="dark"]` 的仅 2 处：`login.vue`、`tree-select.vue` | 逐个评估：能用语义 token（`--yd-color-*`）表达的迁移到 token 层；确有品牌背景等正当理由的进守卫白名单并注明                                                                |
| E4  | 主题定制文档化    | `--yd-color-primary-500` 等覆盖路径无 guide 页                               | `docs/guide/` 新增「主题定制」：CSS 变量覆盖、`ThemeTokens` 内联注入、`corporate` 扩展三路径各配示例                                                                       |
| E5  | 体积可观测        | 零依赖是核心卖点，但无 dist 体积基线                                         | `scripts/` 新增体积快照脚本（各入口 gzip 前后），输出基线文件；CI 可选阈值告警；新组件/优化 PR 附增量数字                                                                  |

### F. 可访问性 a11y（新维度）→ P5

原审计计划的 a11y 子任务未执行，本次也无普查记录，**列为显性维度避免继续欠账**：

| #   | 普查项                            | 对标模式（WAI-ARIA APG）                                                                                      |
| --- | --------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| F1  | Modal/Drawer                      | `role="dialog"` + `aria-modal` + 焦点圈闭 + ESC 关闭                                                          |
| F2  | Menu/Dropdown/Select/DatePicker   | menu / combobox + listbox pattern：`aria-expanded`、`aria-haspopup`、`aria-activedescendant`、方向键/Home/End |
| F3  | Tabs/TabBar                       | roving tabindex + 方向键 + `aria-selected`/`aria-controls`                                                    |
| F4  | FormItem                          | 错误/提示文案与控件的 `aria-describedby` 关联；`aria-invalid`                                                 |
| F5  | Switch/Rate/Slider/Checkbox/Radio | `role` 正确性 + `aria-checked`/`aria-valuenow`                                                                |
| F6  | Table                             | 表头排序按钮 `aria-sort`；选择列可键盘操作                                                                    |

执行方式：P5 先产出普查报告（逐组件 pass/gap 表），gap 项按组件批量修复；**D2 新组件设计文档强制含 a11y 节**，一次做对。

---

## 三、分阶段路线图

> 依赖关系：P0 → P1 → P2 硬依赖；P3、P4 可与 P2 并行；P5 依赖 P4 组件落定。
> 每阶段通用验收：CI 序列全绿（`vp check` → `vp test` → `vp pack` → `pnpm validate:exports` → `pnpm validate:types`）+ 已有守卫通过 + 覆盖率 ≥ 80%。

### P0 基线与卫生（规模 S，无破坏性）

| #   | 任务                                                                                                                                                               | 涉及                                                                                                                                                                                                                                                                                                                                                                                    | 验收                                                                                                                                            |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| 0.1 | 跑 CI 序列建立基线快照，记录覆盖率与测试数                                                                                                                         | —                                                                                                                                                                                                                                                                                                                                                                                       | 基线数字写入本文档附录 ✅（见附录 A）                                                                                                           |
| 0.2 | `.gitignore` 增加 `tsconfig.tsbuildinfo`；`git rm --cached` 两份（根目录 + `apps/demo/`）                                                                          | `.gitignore`、git 索引                                                                                                                                                                                                                                                                                                                                                                  | `git status` 不再出现 tsbuildinfo ✅                                                                                                            |
| 0.3 | ~~`structuredClone` 替换 3 处 JSON 深拷贝~~ **取消**：实测 `structuredClone` 对 reactive Proxy 抛 `DataCloneError`，原 JSON round-trip 为刻意设计（见 B1/B2 改判） | —                                                                                                                                                                                                                                                                                                                                                                                       | 以「验证推翻」结项 ✅                                                                                                                           |
| 0.4 | 在途性能批次验证提交（§1.3-1）                                                                                                                                     | 工作区 11 文件                                                                                                                                                                                                                                                                                                                                                                          | `vp test` 全绿后独立 commit（`perf:` 前缀）                                                                                                     |
| 0.5 | **规范冲突决议**：§9.3 裸形容词 vs `enable*`                                                                                                                       | `CODING_STANDARDS.md` 或 flow-chart plan                                                                                                                                                                                                                                                                                                                                                | ✅ 已决议：维持 §9.3 裸形容词方向，flow-chart plan A5 已改写（`editable`/`pannable`/`zoomable` 为标准名，`enable*` 仅作 deprecated 别名至 1.0） |
| 0.6 | **（P0 新增，基线验证发现）修复 `validate:types` 红灯**                                                                                                            | `use-table-data-pipeline.ts`（在途批次 6 处索引守卫）+ HEAD 既有 8 处：`cascader.vue:357`、`chat-message.vue:102`（删除未用 `hasToolCalls`）、`source-panel.vue:161-162`、`flow-chart.vue` 5 处 ComputedRef→boolean（`use-drag-resize`/`use-node-interaction`/`use-canvas-events` 选项类型改 `MaybeRefOrGetter<boolean>` + `toValue` 解包，顺带修复 editable=false 被恒真判定的真 bug） | `pnpm validate:types` 0 错误 ✅                                                                                                                 |

### P1 护栏（规模 S/M，无破坏性）

| #   | 任务                                   | 说明                                                                                                                                                                                                                                                                                                                               |
| --- | -------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1.1 | `scripts/check-naming.js`（CI 阻断）✅ | 八项检查全实现：§9 别名 prop / `enable*` 前缀 / 事件命名（元组式+调用签名式）/ expose 纯数据 / `$slots` 全量透传 / 硬编码过渡时长（style 块+模板+JS 字符串）/ 组件内 dark 覆盖白名单 / 模板 CJK 文案。存量 58 条入 `scripts/naming-baseline.json`（flow-chart 33 事件 + 15 enable*、chart 7 过渡时长等），`--update-baseline` 收缩 |
| 1.2 | `validate-exports.js` 反向校验 ✅      | 每个分类目录必须在 `package.json` `exports` 与 `vite.config.ts` `pack.entry` 同时登记                                                                                                                                                                                                                                              |
| 1.3 | `scripts/check-locales.js` ✅          | zh/en key 集合双向一致（当前 569/569，零缺口）                                                                                                                                                                                                                                                                                     |
| 1.4 | `scripts/check-docs.js` ✅             | 99 组件覆盖（主页/子页/提及三口径）+ 属性表结构校验（`message`/`notification` 函数式白名单）                                                                                                                                                                                                                                       |
| 1.5 | **发布策略决议**（写入 §9.8）✅        | 0.x 期间 breaking 一次 minor 收敛 + `@deprecated` 别名，1.0 移除；`enable*` 口径以裸形容词为准、不得新增                                                                                                                                                                                                                           |

> 守卫接入：`package.json` `check = vp check && pnpm guard`，CI 现有 workflow 零改动即生效。附：code-block 剪贴板用例 `testTimeout` 放宽至 15s（P0 附录 A 遗留项）。

### P2 规范整改 ✅ 2026-08-29 完成（策略升级为「彻底革新」）

**策略变更（用户决议）**：废除 @deprecated 别名过渡，全部更名一次落到位，不保留旧 API；破坏性变更收敛于 0.3.0。§9.8 已修订，§9.11 为 type 维度权威标准（参照 View UI Plus 六步判定流程：variant→mode→status→shape→color→type）。

已落地（提交 `4834e8e` / `7a97944` / `a1da41e` / `e63fc38`）：

- **事件 kebab 化（40 处）**：flow-chart 根组件 14 个 camelCase、FlowToolbar 17 个、FlowNode/FlowConnection 13 个全小写拼接、FlowGroup/StencilPanel 各 1 个；`update:` 对齐（PropertyPanel → update:selectedNode/selectedConnection）；pagination `size-change` 标 @deprecated 双发过渡。Vue 的 camelize 回退使旧 `@camelCase` 监听零影响（无需双发，双发反而会重复触发同一 handler）。
- **expose 纯数据（8 文件）**：新增 getCanUndo()/getCollapsedFirst()/getVisible()/getFilterStates()/getIsAtBottom()/getSize()/getColor()/getClipboardHasContent()/getIsVirtualRendering()；旧成员 @deprecated 至 v1.0.0；tree 删除 4 个与 get* 重复的数据成员；back-top 移除 visible。
- **插槽白名单（§9.9.5）**：table.vue×2、crud-page.vue×1 全量透传改为列配置派生的显式白名单（+ default/custom-cell/toolbar/empty/footer 固定名）；顺带修复 YdTable 用户 header 插槽从未转发到 table-header 的缺口。
- **Props 对齐**：chart 四组件新增 `animated`（enableAnimation @deprecated）；InlineEditOverlay `state`→`editState`；crud-page 补受控 `filtersCollapsed` prop（显式 undefined 默认值防 Boolean 缺席转 false 的坑）。
- **守卫基线 58→8**（剩 7 处硬编码过渡时长待 P5 E1 治理）；全量测试 7381 通过。

剩余（归入后续批次，全部按无别名策略执行）：naming plan 阶段 5 主题单入口收敛 ✅ 2026-08-29 完成（提交 `7e4111a`：tabs theme 修为合规本地覆盖、login-centered 皮肤预设 theme→type、layout 系经核已合规维持、markdown 合规维持）；阶段 6a hint/tip 语义澄清（hint 已入 §9.3 标准，仅余核查）；P2 遗留 7 处硬编码过渡时长归 P5 E1 治理（守卫基线仅存此项）。命名整改至此全部收口。

### P3.6 超大文件拆分候选清单（函数级，随触碰顺手外移）

| 文件                    | 行数 | 拆分候选                                                                                                                                                                                      | 外移目标                                                                                    |
| ----------------------- | ---: | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| flow-chart.vue          | 1909 | ① JSON 导入导出/序列化处理（exportJSON/importJSON/serializeFlow 及绑定）② 布局算法分发（tree/dag/circular/force/circular 调用与 autoLayout watch）③ 快捷键处理块（keyboard shortcuts 注册表） | use-flow-serialization.ts / use-flow-layouts.ts / use-flow-shortcuts.ts（composables 目录） |
| table.vue               | 1374 | ① 工具栏装配（toolbarConfig/resolvedActions/refresh 自定义按钮渲染状态）② 汇总行与 footer 装配（summaryCells 已就位）③ 事件转发壳（body/header 40+ 个 @ 透传聚合为单个 v-bind 对象）          | use-table-toolbar.ts / use-table-summary.ts / table-events.ts                               |
| markdown.vue            | 1221 | ① 工具栏按钮定义与命令分发（toolbar items 数组 + action switch）② 编辑/预览模式切换状态机                                                                                                     | use-markdown-toolbar.ts / use-markdown-modes.ts                                             |
| tree-select.vue         | 1042 | ① 面包屑路径计算（选中路径反查）② 搜索过滤（searchQuery/searchResults 与 cascader 共享逻辑合并到 use-tree-search.ts）                                                                         | use-tree-breadcrumb.ts / use-tree-search.ts                                                 |
| login.vue               |  892 | ① 校验规则组（账号/密码/验证码 rules 定义）② 验证码倒计时逻辑（与 use-login-form 已有部分合并去重）                                                                                           | login-rules.ts / 合并 use-login-form                                                        |
| use-menu-interactive.ts |  730 | ① 弹出层定位（computeDropdownStyle/缓存/resize 重算 → use-menu-popover.ts）② 键盘导航（focusedIndex/方向键处理）                                                                              | use-menu-popover.ts / use-menu-keyboard.ts                                                  |

> 策略：不做一次性重拆；上述任一文件被功能改动触碰时，把触碰到的候选块外移并补测试。

### P3 性能与质量 ✅ 2026-08-29 完成（提交 perf 批次）

| #   | 任务                                                                                                                                                                                                                                                                                            |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 3.1 | C2：perf 回归测试 `tests/perf-regression.test.ts` 已建 3 个（table 管道倒排索引 20k 行上界、LTTB 80k 点线性预算、streaming 增量 120 段尾耗比）；menu 缓存的 spy 断言并入 flow-chart 测试批次补                                                                                                  |
| 3.2 | B3：deep watch 脚本化复核完成——现存 11 处分布确认（use-table-proxy×2 已配 debounce 保留；SchemaForm×2 在途批次已优化；agent-workflow/watermark/filter-criteria/use-crud-page-filter×2/anchor/tab-bar 均为筛选状态/主题令牌等小对象 deep，逐项评估无渲染热路径影响，保留并在后续触碰时顺手优化） |
| 3.3 | C3：chart 系 ResizeObserver/dispose 逐文件审计（3 文件 + `use-chart.ts`）                                                                                                                                                                                                                       |
| 3.4 | C4：脚本化审计完成——21 个 addEventListener 文件中 3 个未经 event-registry（audio-message/collapse/use-chart），逐处核销均为元素级监听（随元素销毁回收）或 once 自动清理，无真实泄漏                                                                                                             |
| 3.5 | B4：消除 `locales/index.ts` 4 处 `as any`                                                                                                                                                                                                                                                       |
| 3.6 | B5：为 6 个超大文件建立「拆分候选清单」，仅随触碰的改动顺手外移子组件                                                                                                                                                                                                                           |
| 3.7 | B6：跟踪 vue-tsc 修复后移除 `menu.vue:467` 的 expect-error                                                                                                                                                                                                                                      |

### P4 功能补齐（规模 L，可分批独立交付，每个子项独立 PR + CHANGELOG 条目）

| 批次 | 内容                                              | 优先级 |
| ---- | ------------------------------------------------- | ------ |
| 4.1  | Table 汇总行（D1-1）                              | P0     |
| 4.2  | Modal draggable + fullscreen（D1-2）              | P0     |
| 4.3  | YdDescriptions + YdSegmented（D2）                | P0     |
| 4.4  | Select allow-create（D1-3）+ YdAffix + YdInputTag | P1     |
| 4.5  | YdMention + YdTour                                | P2     |

每个新组件执行 D3 八条通用基线；与 P2 并行时，新组件 API 必须已是标准名（不存在别名负担）。

### P5 UI + a11y + 文档与发布（规模 M）

E1 动效 token 化 → E2 空态/加载态普查 → E3 暗色特例收敛 → E4 主题定制 guide → E5 体积快照机制 → F a11y 普查报告 + 批量修复 → `docs/` 补齐 → CHANGELOG → 发布 0.3.0（含全部 breaking 收敛）。

---

## 四、验收标准汇总

| 维度 | 指标                                                                        | 判定工具                       |
| ---- | --------------------------------------------------------------------------- | ------------------------------ |
| 规范 | naming plan 清单归零（存量）+ 守卫零告警                                    | `check-naming.js`              |
| 构建 | 分类导出三向一致（源码/entry/exports）                                      | `validate-exports.js` 反向校验 |
| i18n | zh/en key 双向一致；模板零硬编码文案                                        | `check-locales.js` + 守卫 ⑧    |
| 性能 | 4 个核心算法复杂度回归测试通过                                              | 新增 perf 测试                 |
| 功能 | Table 汇总行、Modal 增强、Select allow-create、6 新组件全部有测试+文档+demo | `check-docs.js` + CI           |
| UI   | 动效硬编码 ms 零命中（白名单外）；组件内 dark 覆盖仅白名单                  | 守卫 ⑥⑦                        |
| a11y | 普查报告产出 + 新组件设计含 a11y 节                                         | 报告 + 评审                    |
| 体积 | dist 快照基线建立，增量可量化                                               | 体积脚本                       |

---

## 五、与既有两份计划的关系（边界）

| 文档                           | 职责边界                                                                                                               |
| ------------------------------ | ---------------------------------------------------------------------------------------------------------------------- |
| `naming-normalization-plan.md` | 本文档 **P0.5 消解其前置冲突**（enable* 方向）、**P1.1 实现其守卫设计**、**P2 执行其批次表**。除此之外不在本文重复。   |
| `flow-chart-upgrade-plan.md`   | 独立推进。本文仅收口两处交叉：B1/B2（use-history/use-clipboard 深拷贝）与 C2（为 flow-chart 以外的算法补 perf 测试）。 |
| 本文档                         | 唯一新增范围：D（功能对标全量补齐）、E（UI）、F（a11y）、护栏扩展（locales/docs/体积）、发布策略与在途批次收口。       |

## 附录

- 审计方法：grep 全库统计 + 关键文件精读（在途 diff 全量、resolver、tokens、package.json、CODING_STANDARDS）+ 抽样核实；标记「待审计」的条目（B3 部分、C3、C4）在对应阶段逐文件核销。
- 统计口径：`as any` 5 处中 1 处为注释误报（`use-table-validation.ts:175` 为 JSDoc 英文句子），实际 4 处。

### 附录 A：P0 基线快照（2026-08-28，含在途批次 + 类型修复后）

| CI 步骤                 | 结果                                                                                                                                   |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `vp check`              | ✅ 0 错误 / 162 条既有 lint 警告（`--fix` 修复 1 个 `.zcode/` 会话文件格式）                                                           |
| `vp test`               | ✅ 331 文件 / 7381 测试全过（首跑 `code-block` 剪贴板用例 5s 超时为并行负载抖动，单独重跑 12/12 通过；建议 P1 为该用例加 testTimeout） |
| `vp pack`               | ✅ 48 产物 / 2.69 MB / 25.6s                                                                                                           |
| `pnpm validate:exports` | ✅ 通过                                                                                                                                |
| `pnpm validate:types`   | ✅ 0 错误（基线验证前为 14 个错误，见 P0.6）                                                                                           |
