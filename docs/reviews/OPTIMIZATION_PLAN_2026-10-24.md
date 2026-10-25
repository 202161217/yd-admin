# 结构与可持续性优化计划 · 2026-10-24

> 承接 `AUDIT_2026-10-24.md`（问题清单）与同日收益评估（结论：确定收益项只有
> 还债类三件，其余降级为「实测后再投」或「碰触式滚动」）。本计划是它们的执行层。
>
> **可行性前提**：单人开发、Windows、无 CI（2026-10-13 已决策不接）。因此：
> 每批独立提交、任意时点可停；每批验证成本被「增量回路」压低；不确定的技术
> 前提（`vp test related` 透传、树摇质量）一律先探针实测再投入。
>
> **总预算规则：每周投入 ≤ 30% 时间于本计划，70% 留给功能开发。** 确定性投入
> 合计约 6~8 个工作日，摊在 4~6 周；其余为无终点的滚动项。

---

## 0. 执行纪律（全程适用，源自仓库既有方法论）

1. **探针先行**：结构性投入（base 拆分、useCalendarGrid 合并）必须先有实测数据。
2. **基线只减不增**：每笔可数债务建基线，下降必须由真实代码改动产生，禁止
   `--update-baseline` 抹平。
3. **每批一提交**：批次 = 一个独立 commit + 对应验证链，中断后可从任意批次恢复。
4. **行为变更必变异验证**：回退实现后用例必须转红，否则断言无效。
5. **碰触式清偿**：滚动项只在「改到该文件时」顺手清，不设专项攻坚。

**批次验证菜单**（按批次类型选用）：

| 批次类型 | 验证链                                                                      |
| -------- | --------------------------------------------------------------------------- |
| 纯文档   | `pnpm guard`                                                                |
| 纯类型   | 三套 `vue-tsc` + `pnpm guard` + 全量 `pnpm test`                            |
| 行为改动 | 上述全部 + 变异验证                                                         |
| 涉及产物 | 上述全部 + `pnpm build` + `pnpm validate:exports` + `pnpm size-report` 对比 |

---

## 1. 阶段 0 · 前置对齐（第 1 周，约 2 个工作日）

目标：把「每次改动的成本」降下来、把「决策依据」修对、用数据裁决最大争议项。

### T0.1 文档口径修正（半天）｜状态：未开始

| #   | 位置                                                 | 现状                               | 改为                                                                                                                                                               |
| --- | ---------------------------------------------------- | ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | AGENTS.md「pnpm guard is 15 checks」                 | 实际 17 项                         | 17 项并列出清单，注明与 `package.json:61` 为唯一同步源                                                                                                             |
| 2   | AGENTS.md 三件套描述（`.vue + types.ts + index.ts`） | 80/114 目录无 types.ts             | 现实约定：`.vue + 同名 .css + index.ts`；类型内联或集中 `components/types.ts`（Instance 枢纽）；点名两个合理例外（`layout/layout/` 无 index、`chart/` 多组件目录） |
| 3   | AGENTS.md 与 vite.config.ts 注释的覆盖率余量         | +1.76pp（10-13 旧值）              | +2.40pp（10-20 实测，branches 81.40），并注明数据出处                                                                                                              |
| 4   | CODING_STANDARDS §7.1「tests 扁平不建子目录」        | 实存 4 个子目录                    | 与 AGENTS.md 口径统一（承认子目录），测试文件命名以领域前缀为准                                                                                                    |
| 5   | 单源原则                                             | 命令、guard 清单、度量数据三处重复 | 只在 AGENTS.md 维护；README 与 CODING_STANDARDS 改为链接                                                                                                           |

完成标准：四处口径一致；`pnpm guard` 全绿（`docs/reviews/**` 不在 check-docs 范围，无风险）。

### T0.2 增量测试回路（1 天）｜状态：未开始

1. 先验证 `./node_modules/.bin/vp test related <改动文件>` 是否透传（10 分钟）；
   不通则退回路径过滤 `vp test tests/<相关文件>`，同样满足需求；
2. `package.json` 增加 `test:related` 脚本封装上述命令；
3. AGENTS.md 写入工作流约定：**开发内环用 related；每批收尾、每次提交前跑全量**。
   明确边界：增量绿不等于全量绿（branch-push 类文件跨领域 import，related 可能
   拉不全），全量仍是唯一门禁；
4. 不把测试挂进 `staged` 钩子（给每次提交加延迟，得不偿失）。

完成标准：改动一个组件后 related 反馈在分钟级；全量行为不变。
风险与退路：`related` 依赖 git 依赖图，若 vp 封装层不支持，路径过滤零风险落地。

### T0.3 树摇实测（半天）｜状态：✅ 已完成（2026-10-24，探针 `scripts/_probe-treeshake.mjs`）—— **决策门 D1：绿灯**

事实依据：`YdAdminResolver` 让默认接入（unplugin）走根入口 `from: "yd-admin"`
（`src/resolver/index.ts:40`），557 KB 的 base 子路径块只影响手写子路径导入的消费者。
根入口 + 树摇才是主路径，而其质量从未实测。

做法：新增一次性探针 `scripts/_probe-treeshake.mjs`（符合仓库 `_probe-*` 惯例），
用仓库内 rolldown 打包一个仅 `import { YdButton } from "yd-admin"`（指向 dist）的
虚拟入口，尊重 `sideEffects` 配置，输出产物清单与体积。

| 结果                                                         | 判定                    | 后续                                                                          |
| ------------------------------------------------------------ | ----------------------- | ----------------------------------------------------------------------------- |
| 产物干净（仅 button 及其最小依赖，无 markdown、chat 系符号） | 树摇健康                | base 拆分整体降级：子入口可选，目录迁移取消（除非冲 1.0 时出于 API 塑形想做） |
| 产物混入 AI 组件链                                           | barrel 交叉引用已伤树摇 | T3.1 提级执行，并评估 T3.2                                                    |

完成标准：数字记录进 `AUDIT_2026-10-24.md` 附记，决策结论写回本计划 §4。

**实测结果（2026-10-24，dist 为 10-19 构建，minified、外部依赖不计入）**：

| 入口                                 | 产物体积                     | 幸存组件                            | AI 链标记 |
| ------------------------------------ | ---------------------------- | ----------------------------------- | --------- |
| 根入口仅 `YdButton`                  | 146.3 KB                     | YdButton、YdIcon                    | 无        |
| 子路径 `yd-admin/base` 仅 `YdButton` | 146.3 KB（与根入口完全一致） | 同上                                | 无        |
| 根入口 Button+Input+Tag              | 160.6 KB                     | 上述 + YdInput、YdLoadingBar、YdTag | 无        |

判定：**树摇健康**——只保留被导入组件及其直接依赖，base 拆分的主要理由不成立。
两个衍生发现：① 单组件入场成本 146 KB，其中三语言 locale 数据（zh-CN / en-US /
zh-Hant 各 883 key）与共享工具链（dompurify 外部导入为证）被打入——列入 T3.3
滚动项「locale 按需加载探查」；② 结论对裸 Node ESM 直接消费子路径的场景不适用
（运行时无树摇），若未来出现 SSR 裸导入再议。

---

## 2. 阶段 1 · 低风险还债（第 2~3 周，约 3~4 个工作日，分批）

目标：清掉有实证背书、编译器或行为用例可兜底的债。

### T1.1 branch-push 收缩基线（1 小时）｜状态：未开始

- 新增 `scripts/check-test-inventory.js`（约 60 行）：基线 JSON 记录 branch-push
  系列 23 个文件名清单；规则 = 禁止新增同类命名（`branch-push-*`、`ts-branch-*`
  等无领域语义前缀）、清单只许收缩；纳入 `pnpm guard`；
- AGENTS.md 立碰触规矩：改到 branch-push 文件时，顺手把其中 describe 按领域拆入
  具名文件（如 `use-table-keyboard.test.ts`），基线计数下降即进度（复刻死 prop
  31→0 的节奏）。

**明确不做**：branch-push 专项拆分攻坚——2.4 万行是通过中的安全网，成批重写风险
落在最不能出事的资产上。

### T1.2 纯类型收口（3~4 批，每批半天）｜状态：未开始

方向统一为「删重复定义、改 import」，**不新增同名导出**（规避 `export *` 静默碰撞）。

| 批  | 内容                                                                                                                                                                                         | 删除目标      |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------- |
| A   | Size 联合收口：`RadioSize`、`FontSize`、`SegmentedSize`、`DescriptionsSize`、`EmptySize` 改 import `ComponentSize`                                                                           | 5 组同形声明  |
| B   | `SelectOption`、`SelectGroup`、`RadioOption` 收口到 `src/types/select.ts` 规范版（select.vue、model-selector.vue、form/types.ts 三处）                                                       | 3 组          |
| C   | `TreeNode`、`FlatNode` 收口到 `src/types/data.ts`（use-tree-data、use-tree-virtual、table/types、chart-tree 四处）                                                                           | 2 组 × 4 处   |
| D   | 其余 ×2 组逐个评估：`ValidatorInstance`、`MarkdownDeps`、`UserPermissions`、`ContextMenuItem`、`ModalConfig` 等；**有刻意解耦注释的记录豁免理由后跳过**（如 form/types.ts 若有独立声明动机） | 视评估 5~8 组 |

每批验证 = 纯类型菜单。注意 `MenuItem` 已知案例在本计划中**只做记录不动**——它有
`as` 桥接在跑，合并属于行为级改动，收益不配风险，除非未来动到 layout 菜单。

### T1.3 纯函数与 composable 收口（2 批）｜状态：未开始

| 批  | 内容                                                                                                                                                                                                                                               | 附加                                             |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| A   | `utils` 增 `clamp`、`formatDate`、`formatTime`；替换私有实现（clamp × 3、formatDate × 2、formatTime × 3）；`use-history.ts:44` 深拷贝改用 `deepClone`；`markdown.vue:1003`、`streaming-markdown.vue:415`、`use-table-proxy.ts:132` 改用 `debounce` | 纯替换，全量回归                                 |
| B   | 新增 `composables/use-resize-observer.ts`（统一 observe、断开、cleanup）+ `tests/setup.ts` 全局 ResizeObserver 桩（vite.config `test.setupFiles` 挂载）；迁移 9 个手写 `new ResizeObserver` 的源文件；删 11 处测试重复桩                           | composable 配行为用例 + 变异验证（断开路径必红） |

---

## 3. 阶段 2 · 中风险治理（第 4~6 周，按需约 3~5 个工作日）

### T2.5 locale 按需装载（T3.3 探查提级，约 1 天）｜状态：✅ 已完成（2026-10-24）

探针结论（`scripts/_probe-locale.mjs`，差分构建法）：locales chunk 占根入口入场成本
**60%**（87.1KB / 146.2KB，stub 后入场 59.1KB）。根因是 `src/locales/index.ts` 的
`import.meta.glob("./langs/*.json", { eager: true })` 在模块初始化全量装载三语言
（compact 合计 62.8KB，另含 chunk 内共置代码）。

**实施结果**（与方案一致）：

1. eager glob 收窄为 `./langs/zh-CN.json`（默认/兜底语言），其余语言 `import.meta.glob`
   懒加载；`ensureLocalePack`（幂等 + 并发去重）装载后写回 eagerMessages 并
   `mergeLocaleMessage` 进实例；
2. `setLocale` 改为「先装载后切换」（返回 Promise，同步调用方兼容）；宿主路径
   `await ensureLocalePack(当前语言)`；新增 `watchLocaleLoads` 监听语言变化
   （覆盖宿主 locale ref 被业务方直接改动）；
3. fallback 路径（无 vue-i18n）新增 `localeVersion` 渲染信号——懒包落地后
   fallback 消费组件自动重渲染；
4. 新增 `tests/locales-lazy.test.ts` 6 例（初始仅默认语言 / 懒切换解析英文 /
   幂等 / 不支持语言不污染 / tArray / 版本信号）；`locales-index.test.ts` 按
   新契约更新（eager 仅默认、D8 校验改读源文件、setLocale/setupI18n 补 await）；
5. **实测收益**：根入口 146.2KB → **88.9KB（-39%）**，locales chunk 净贡献
   87.1KB → 29.7KB（仅默认语言）；dist 总量 3.9MB → 3.74MB（gz 878.7KB）。
   已知良性构建警告：zh-CN.json 同时被 eager 与 lazy glob 引用
   （运行时经 loadedLocales 短路，动态分支对 zh-CN 永不执行）。
   行为标注：无 vue-i18n 降级场景下，非默认语言在装载完成前显示键名/兜底语言文案，
   装载后自动重渲染（localeVersion 驱动）。

### T2.1 测试盲区补齐（每组件 1~2 小时，按交互风险排序）｜状态：首批与第二批已完成

顺序：`YdFolder`（零覆盖）→ `YdPopconfirm` → `YdPopover` → `YdResult` → `YdSteps`
→ `YdStepper` → `YdAnchor` → `YdBreadcrumb`。弹层系重点覆盖开合、Esc、焦点圈闭
（复用既有 overlay 测试模式）；每组件 3~6 例即可，不求全覆盖。

### T2.2 useCalendarGrid 合并 —— 决策门 D2 ｜状态：✅ 评估完成（2026-10-24），判定：**合并**（半天评估已做，合并执行 1~2 天）

评估结论（依据两份实现的逐行比对）：

- 核心 42 天网格算法逐行等价，分叉全部是**加法型**：date-picker 版多 `yearList` 与
  min/max 解析提升（computed 外提）；calendar 版多 `calendarWeeks`、`allVisibleDays`、
  `fullPage` 门控与 5 个日期工具函数导出（`use-calendar-events.ts` / `use-calendar-nav.ts`
  依赖其中的 `formatDate`）；
- 两侧 `CalendarDay` 六字段完全同形；date-picker 对 `day.key` 无程序化使用（仅模板
  `:key`），key 格式差异（非补零 vs 补零）统一为补零 `formatDate` 是安全的；
- 已发生一处真实性能分叉：calendar 版在 `isDateDisabled` 内**逐日**重新 parse
  min/max 字符串（每次重算 42×2 次），date-picker 版外提为 computed——合并时采纳
  外提版，对 calendar 是纯改善；
- 公共 API 注意：`src/composables/index.ts:140` 公开导出 `useCalendarGrid`——合并后
  以该文件为唯一实现（保持公开签名向后兼容，选项放宽、返回值只增不减），
  calendar 家族改为从该处导入，并同步删掉 `base/index.ts:35` 的「另有一份同形声明」注释。

1. 先给 calendar 与 date-picker 各写行为用例钉住当前网格行为（关键日期、边界月、
   周起始等可观测断言）；
2. 分叉小：以 222 行版为基准合并，date-picker 切换，删 127 行版，全量回归 + 变异；
3. 分叉大（calendar 版已长出周视图、范围语义等独有能力）：**只统一
   `CalendarDay` 等类型，保留两实现**，并在两文件头部交叉注释差异——重复未必贵过
   错误的抽象；把决策记录回本计划。

### T2.3 z-index 最小守卫（半天，可延后至首次真实层序事故）｜状态：未开始

`check-tokens` 扩展一条：CSS 与模板样式内新增 `z-index: <数字>`（非 `var(--yd-z-index-*)`）
即阻断；存量 76 处入基线只许收缩。**不做**颜色白名单（无事故背书，收益概率性），
除非 dark mode 出现一次真实失效再议。

### T2.4 docs 事件与插槽表软门禁（半天，最低优先）｜状态：未开始

`check-docs.js` 扩展：组件有 `defineEmits` 的，其文档页必须有事件节（或显式 N/A）；
插槽同理。基线 = 现状（74 与 36 页），只许上升。

---

## 4. 阶段 3 · 结构调整（事件驱动：D1 红灯或冲 1.0 前）

### T3.1 base/ai 子入口（半天）｜触发条件：D1 红灯，或确定做 T3.2 时先行

**D1 结果（2026-10-24）：绿灯，未触发。** 性能理由不成立（子路径与根入口树摇结果
完全一致），本项取消；仅当冲 1.0 时出于 API 塑形可重议。

`pack.entry` 增 `base/ai`（以 base/index.ts 中 AI 组件子集另组入口文件）+
`package.json exports` 对应项 + `pnpm build` + `validate:exports` + `size-report`
前后对比记录。

### T3.2 base 目录迁移（3~5 天）｜触发条件：冲 1.0，且库定位为公开经营

**D1 绿灯后本项仅剩「API 塑形」一个理由**，优先级进一步下调；若库定位为内部自用，
建议直接取消（与下段合并判断一致）。

七个联动点按序：新目录迁移文件、分类 index（新旧并行导出一个过渡版本）→
`pack.entry` → `package.json exports` → docs sidebar（`guard:docs-sidebar` 会拦）→
guard 基线（naming、registration）→ AGENTS.md 结构描述。过渡版本保留一个 minor
周期后删旧路径。若 D1 绿灯且定位内部自用：**本项取消**。

### T3.3 滚动项（无终点）

- branch-push 碰触式拆分（T1.1 规矩驱动，基线计数为晴雨表）；
- 测试盲区第二批（`YdImagePreviewGroup`、`YdLayoutContent` 等低交互项）；
- 文档表格补全随组件迭代；`table.md` 头部版本长文迁 CHANGELOG（顺手）；
- `v-click-outside` 指令：保留并在文档标注 deprecated（公开导出，直接删是破坏性
  变更，不值得）；
- 23 个内部子组件补 `defineOptions`（碰触式）；
- **locale 按需加载探查（D1 衍生，新列）**：单组件入场成本 146 KB 中三语言
  883 key 全量打入；探查 use-i18n / config 的语言装载链路，评估「仅装当前语言 /
  动态注册」的可行性与收益（先用探针量化 locale 占比再决定是否做）。

---

## 5. 明确不做（与审计 §5 一致，防计划蔓延）

接 CI；翻覆 `isolate: false`；coverage 升格门禁；合并 apps/demo 双锁；批量补
80 个 types.ts；专项重构 table.vue；branch-push 专项攻坚；MenuItem 类型合并；
颜色守卫（事故前）；平台二进制改造（出现非 Windows 协作者前）。

---

## 6. 风险与退路

| 风险                         | 缓解                           | 退路                                         |
| ---------------------------- | ------------------------------ | -------------------------------------------- |
| `vp test related` 不透传     | T0.2 先验证                    | 路径过滤脚本，功能等价                       |
| 增量绿掩盖回归               | 约定每批收尾全量               | 全量是唯一门禁不变                           |
| 类型合并触发 `export *` 碰撞 | 方向限定为删定义改 import      | 每批后根 barrel 冒烟 import                  |
| 树摇探针受打包配置影响       | 用与消费者等价的默认配置并记录 | 结论存疑时重复一次取保守值                   |
| useCalendarGrid 合并回归     | 行为用例先行                   | 分叉大则只统一类型                           |
| 优化挤占功能（最大隐性风险） | 30% 周预算 + 每批可独立停止    | 任意时点暂停不留半成品（批内不留中间态提交） |

---

## 7. 时间线与度量

| 周       | 内容                          | 确定性投入       |
| -------- | ----------------------------- | ---------------- |
| 1        | T0.1 + T0.2 + T0.3            | 2 天             |
| 2~3      | T1.1 + T1.2 + T1.3            | 3~4 天           |
| 4~6      | T2.1~T2.4 按需                | 3~5 天（可拉长） |
| 事件驱动 | T3.1 / T3.2（D1 或 1.0 触发） | 0.5 或 3~5 天    |

**进度度量**（每阶段末更新）：类型重复组数（30+ → 目标 ≤10）；branch-push 基线
计数（23 → 只减）；零覆盖组件数（1 → 0）；无专属测试组件数（24 → ≤12）；
文档口径不一致数（4 → 0，且单源化）。

## 8. 进度记录

| 日期       | 完成批次                                                                               | 备注                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| ---------- | -------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2026-10-24 | D1 树摇实测（绿灯，探针 `_probe-treeshake.mjs`）                                       | T3.1/T3.2 失去性能理由；新列 locale 按需探查滚动项                                                                                                                                                                                                                                                                                                                                                                                     |
| 2026-10-24 | D2 useCalendarGrid 评估（判定合并，方向已定）                                          | T2.2 进入执行就绪状态                                                                                                                                                                                                                                                                                                                                                                                                                  |
| 2026-10-24 | 阶段 0 全部完成（T0.1 口径五处修正 + 单源原则；T0.2 `pnpm test:related` 两种模式实测） | commit 8c3eda4；guard 数随 T1.1 升至 18                                                                                                                                                                                                                                                                                                                                                                                                |
| 2026-10-24 | T1.1 test-inventory 守卫（第 18 项 guard）                                             | 实测遗留系列 17 文件 / 24,164 行；变异验证通过                                                                                                                                                                                                                                                                                                                                                                                         |
| 2026-10-24 | T1.2 四批类型收口                                                                      | 收口 9 组（Size ×2、SelectOption 族 ×4、RadioOption、ValidatorInstance、ImportedModules、UserPermissions、MinimapConfig）；豁免 9 组并附判据（TreeNode/FlatNode 四处为审计同名误报）；新建 `src/types/user.ts`                                                                                                                                                                                                                         |
| 2026-10-24 | T1.3-A utils 收口                                                                      | 新增 clamp/formatDate/parseDate/isSameDay；markdown 防抖换 utils.debounce；formatTime ×3 与 use-history deepClone 为审计同名误报/刻意选择，豁免                                                                                                                                                                                                                                                                                        |
| 2026-10-24 | T1.3-B useResizeObserver                                                               | 5 处迁移（顺带修 2 处旧实例泄漏）；use-chat-scroll-virtual 多目标模式豁免；tests/setup.ts 全局 RO 桩 + 删 6 处空桩                                                                                                                                                                                                                                                                                                                     |
| 2026-10-24 | 阶段 1 审计通过                                                                        | 全量 **441 文件 / 8825 用例全绿**（949s，较 1018s 基线提速 ~7%）；三套 vue-tsc 无错；19 项 guard 全绿                                                                                                                                                                                                                                                                                                                                  |
| 2026-10-24 | T2.2 useCalendarGrid 合并                                                              | 删除 222 行重复实现（净 -111 行）；统一补零 key（唯一契约变更）；修复 min/max 逐日 parse 性能分叉；CalendarDay 收口 src/types/date.ts，解除 base/index.ts 记录的根 barrel 同名冲突；日历全相关 7 文件 163 用例全绿                                                                                                                                                                                                                     |
| 2026-10-24 | T2.1 测试盲区首批                                                                      | YdFolder（零覆盖→6 例）/ YdPopconfirm（6 例）/ YdPopover（5 例）；两处测试契约错误当场修正（手动 hide 不回写 update:visible；Transition leave 在 happy-dom 不可判定）                                                                                                                                                                                                                                                                  |
| 2026-10-24 | T2.3 z-index 守卫（第 19 项 guard）                                                    | 存量 76 处入基线只许收缩；变异验证 ×2；AGENTS.md Styles 约定补层序令牌规则                                                                                                                                                                                                                                                                                                                                                             |
| 2026-10-24 | T2.4 docs 事件/插槽节软门禁                                                            | 存量缺事件节 14 页、缺插槽节 37 页入基线（豁免无 emits/无主 .vue/METHOD_ONLY）；删除 button.md 事件节变异 → 红                                                                                                                                                                                                                                                                                                                         |
| 2026-10-24 | T2.1 盲区第二批                                                                        | YdResult 4 例 / YdStepper 7 + YdSteps 1 例 / YdBreadcrumb 5 例 / YdAnchor 5 例（含 IO stub 滚动联动与「全离开视口激活态粘滞」语义钉）；4 文件 22 用例全绿                                                                                                                                                                                                                                                                              |
| 2026-10-24 | T3.3 locale 探查完成（探针 `_probe-locale.mjs`）                                       | **决定性发现**：locales chunk 占入场成本 60%（87.1KB / 146.2KB；stub 后入场 59.1KB）。根因 = `locales/index.ts` 的 `import.meta.glob(eager: true)` 全量急切装载三语言。**提级为可执行项 T2.5**（预计入场可降 ~58KB）                                                                                                                                                                                                                   |
| 2026-10-24 | T2.5 locale 懒装载完成                                                                 | 根入口 146.2KB → **88.9KB（-39%）**；eager 仅 zh-CN + `ensureLocalePack` 懒装载 + `watchLocaleLoads` 兜底 + `localeVersion` 渲染信号；新增 locales-lazy 6 例、locales-index 按新契约更新；**最终全量 449 文件全绿**（exit 0），19 项 guard 全绿，validate:exports 通过                                                                                                                                                                 |
| 2026-10-25 | T3.3 滚动项：CHANGELOG 补记 + table.md 迁出 + 标注                                     | [Unreleased] 补 0.4.9 后全部变更（含 Table keyboardConfig 待发布项归档）；table.md 头部 v0.1.46 节迁出（模式表并入高度控制节）；getting-started 新增「语言包按需装载」节；v-click-outside 源码标注 @deprecated                                                                                                                                                                                                                         |
| 2026-10-25 | T2.1 盲区第三批                                                                        | YdDrawer 8 例（遮罩/Esc 关闭、placement 几何、footer 按钮、loading）/ YdCard 2 / YdDivider 3 / YdSkeleton 3 / YdTimeline 3。**盲区指标达成：无专属测试组件 24 → 11（≤12 目标完成）**；新增 2 文件 19 用例全绿                                                                                                                                                                                                                          |
| 2026-10-25 | T2.1 盲区第四批（收官）+ P3-3                                                          | 第四批 7 组件 18 例一次全绿（ImagePreviewGroup/LayoutContent/ToolUi/ButtonGroup/CheckboxGroup/LayoutFooter/LoginCentered），**无专属测试组件 24 → 4**（余量为刻意共享容器类，随迭代滚动）；size-baseline 刷新至 3.83MB（84 文件），GROWTH_LIMIT 1.5 → **1.1** 收紧，validate:size 通过                                                                                                                                                 |
| 2026-10-25 | P3-1 defineOptions 收口（23 处一次性落地，突破碰触式原计划——机械改动可全量验证）       | flow-chart/components 14 + kg/components 5 + markdown-toolbar / thought-item / menu-item-content / table-filter-dropdown 全部获得 Yd 显式名；配套更新 7 个测试文件 54 处按名查找（旧「文件名推导名」→ Yd 名）+ 7 处 setLocale 补 await（T2.5 时序窗口实证）；受影响 14 文件 504 用例全绿                                                                                                                                               |
| 2026-10-25 | **战役关账**：完整本地验证链一口气跑通                                                 | 首轮全链暴露三处收尾项并当场清零：① 16 文件格式（vp fmt 修复）；② `i18n-hardcode` R21 双语断言仍读 eagerMessages（T2.5 契约漏网，改读源文件）；③ 全量 5 例失败即 ② 所在文件。终态：`pnpm check`（含 19 项 guard）exit 0，全量 **452 文件 / 8910 用例全绿**，`pnpm build` → `validate:exports` → 三套 `vue-tsc`（0 错）→ `validate:size` → `ls dist/*.d.ts`（19 个）全链绿灯                                                            |
| 2026-10-25 | 续优化：覆盖率复测 + click-outside 收口 + docs 事件节清零                              | ① 履行「分支密集改动后复测」约定：四项 88.65 / 81.57 / 86.85 / 90.25 全过线，branches +2.57pp 不降反微升；顺带修 table-audit-b3 插桩假红（阈值 5000 → 8000，数量级保护不变）；② audit 点名的两处手写 click-outside（flow-toolbar / tab-context-menu）收口到 `isClickOutside` + `onEvent`；③ **docs 事件节缺口 14 → 0**（全部提取自真实 emits 声明，幻影事件门禁拦下 5 行子组件事件后修正），事件节基线首次真实下降；插槽节 37 项随迭代 |
