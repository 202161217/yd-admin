# 命名规范化与优化计划

> 制定日期：2026-08-28
> 依据标准：`CODING_STANDARDS.md` §9 组件命名规范
> 审计范围：`src/components/**`（138 个 `.vue`，388 个文件）

---

## 一、审计结论摘要

| 类别                  | 条款 |     确认违规 | 边界项 | 风险等级         |
| --------------------- | ---- | -----------: | -----: | ---------------- |
| Props 语义别名        | §9.3 |           28 |    +12 | 中               |
| `enable*` 前缀        | §9.3 | 9 名 / 13 处 |     +3 | 低               |
| 事件命名              | §9.4 |           37 |    +14 | **高（破坏性）** |
| `defineExpose` 纯数据 | §9.5 | 16（9 文件） |      0 | 中               |
| 插槽透传/命名         | §9.9 |            3 |    +19 | 中               |
| 文件命名              | §1.2 |           17 |      0 | 低               |

**零违规项**（已核实，无需处理）：`orientation`→`direction`、`allowClear`→`clearable`、`spinning`→`loading`、`position`→`placement`、弹层 `show`→`visible`、`on*` 前缀事件、PascalCase 事件、静态 camelCase 插槽名。说明 §9.8 中 P1/P2 的多数条目此前已完成。

### 根因判断

规范本身质量高（对标 Element Plus / Ant Design Vue / Naive UI / Arco），但**零自动化执行**。证据链：

- `c9c5aea` 把 flow-chart 布尔属性**改成** `enable*` 前缀，方向与 §9.3 相反 → `87761b7` 回退
- 回退只完成 4/8（`zoomable`/`pannable`/`editable`/`gridSnap`），另 4 个仍为 `enable*` 且无裸形容词对应名
- `docs/components/radio.md` 与实际 Props 名不一致（下述缺陷 1）

**结论：不加防回归门禁，任何改名都会在下一批组件中重新漂移。护栏必须先于改名落地。**

---

## 二、真实功能缺陷（非风格问题，优先修）

这三项不是命名洁癖，是**当前会导致用户代码静默失效**的 bug。

### 缺陷 1 — `YdRadioGroup` 选项级边框完全失效 + 文档写错 API

```
src/components/base/radio/types.ts:5        border?: boolean     ← RadioOption 声明 border
src/components/base/radio/radio-group.vue:27  :bordered="option.bordered || bordered"  ← 读 bordered，恒为 undefined
docs/components/radio.md:89                  <YdRadioGroup border :options="[...]"/>   ← 文档用 border，实际 prop 是 bordered
docs/components/radio.md:123,143,158         表格与类型块均写 border
```

**影响**：`options` 数组里的 `border` 字段被忽略，选项级边框永不生效；按文档写 `border` 的用户拿到的是穿透到 DOM 的无效属性。

**修复**：`RadioOption.border` → `bordered`；同步 `radio.md` 三处 + demo 块。非破坏性（旧 `border` 从未生效，无需 deprecation）。

### 缺陷 2 — `filter-criteria` 向 `YdButton` 传不存在的 `type`

```
src/components/form/filter-criteria/filter-criteria.vue:11  :type="resolvedQueryButton.type"
src/components/form/filter-criteria/filter-criteria.vue:20  :type="resolvedResetButton.type"
```

`YdButton` 的视觉变体 prop 是 `variant`（`button.vue:84`），无 `type`（原生属性走 `nativeType`，`button.vue:122`）。

**影响**：查询/重置按钮的变体样式永不生效。同类问题经 `v-bind="action.props"` 波及 `crud-page` 动作按钮（`crud-page/types.ts:45,57` 的 `type` 字段）。

**修复**：改为 `:variant="..."`。若保留 `CrudPageButtonConfig.type` / `CrudPageAction.type` 公开 API，则在其内部映射到 `variant` 并对 `type` 加 `@deprecated`。

### 缺陷 3 — `config-provider` 分类未构建，子路径导入 404

```
src/components/index.ts:12        export * from "./config-provider/index.ts"   ✓ 进根入口
vite.config.ts pack.entry         ✗ 缺 config-provider
package.json exports              ✗ 缺 ./config-provider
实测 dist/ 目录：base data-display feedback form layout navigation（6 个，src 有 7 个分类）
```

`import { YdConfigProvider } from "yd-admin/config-provider"` 构建失败。这正是 `agents.md:55` 警告的 "silently drop from `dist/` if unexported" 失败模式。

**`validate:exports` 抓不到的原因**：它只做 `exports` → 文件存在性的正向检查，无反向检查（`src/components/*/index.ts` 每个分类是否已声明）。

**修复**：补 `pack.entry` + `exports`；并给 `validate-exports.js` 加反向校验（见阶段 0）。

---

## 三、执行计划

### 阶段 0 — 护栏先行（无破坏性，1 天）

改任何名字之前先建门禁，否则后续改名无法防回归。

| #   | 任务                                                                                                                                                                                           | 文件                             |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------- |
| 0.1 | 修 `config-provider` 构建入口                                                                                                                                                                  | `vite.config.ts`、`package.json` |
| 0.2 | `validate-exports.js` 加反向校验：`src/components/*/index.ts` 每个分类必须在 `exports` 与 `pack.entry` 中出现                                                                                  | `scripts/validate-exports.js`    |
| 0.3 | 新建命名守卫脚本（CI 阻断），检查项见下表                                                                                                                                                      | `scripts/check-naming.js`        |
| 0.4 | 修 `CODING_STANDARDS.md` §7.1：测试文件 `*.spec.ts` → `*.test.ts`（实测 331 个 `.test.ts`、0 个 `.spec.ts`，且 `vite.config.ts:97` include 为 `tests/**/*.test.ts`）                           | `CODING_STANDARDS.md`            |
| 0.5 | 补 §9.3 `variant` 取值：代码实际为 10 值，表格仅列 6 值，缺 `outline`/`dashed`/`text`/`link`（见 `src/types/base.ts:9-19`）                                                                    | `CODING_STANDARDS.md`            |
| 0.6 | §9.3 表格新增「辅助/错误提示文案」维度行 —— 当前 `hint`/`tip` 被禁列为别名，但 5 个组件的 `hint` 与 `placeholder` **并存且语义不同**（渲染在 `e('message')` 的 helper 行），该维度在表中无归属 | `CODING_STANDARDS.md`            |
| 0.7 | 修缺陷 1、2（`radio`、`filter-criteria`）+ 同步 `radio.md` 文档                                                                                                                                | 见上                             |

**命名守卫检查项**（`check-naming.js`，纯静态 AST/正则即可，不引入重依赖）：

1. 禁用别名 prop：`border`(→bordered)、`state`(→status)、`orientation`/`dir`(→direction)、`allowClear`(→clearable)、`spinning`(→loading)、`position`(浮层→placement)
2. `enable*` 布尔 prop 告警
3. 事件名必须 kebab-case；禁 `on*` 前缀
4. 同一语义不得既有 kebab 事件又有 `update:xxx`
5. `update:xxx` 的 `xxx` 必须命中同组件的 prop 名
6. `defineExpose` 成员必须是函数
7. 禁止 `v-for="(_, name) in $slots"` 全量透传
8. `src/components/**` 文件名必须 kebab-case
9. 除 `YdConfigProvider` 外不得声明 `theme` prop
10. 每个 `src/components/*/index.ts` 分类必须出现在 `package.json` `exports`

接入 `vp check` 之后的 CI，并纳入 `agents.md` 验证顺序。

### 阶段 1 — flow-chart 命名回退收尾（低风险，1 天）

`87761b7` 已确立「裸形容词」方向但未做完。补齐剩余 4 个：

| 现名                       | 建议新名      | 说明                                                                                                                                |
| -------------------------- | ------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `enableConnectionCreation` | `connectable` | `flow-chart.vue:513`、`FlowNode.vue:383`                                                                                            |
| `enableClipboard`          | `copyable`    | 或拆 `copyable`/`pasteable`；现单一开关控制复制+粘贴（`flow-chart.vue:707-1015` 8 处消费），拆分属行为变更，建议先合并为 `copyable` |
| `enableVirtualRender`      | `virtualized` | `flow-chart.vue:525`                                                                                                                |
| `enableGroups`             | `groupable`   | `flow-chart.vue:533`                                                                                                                |

同时处理相邻的 `*Enabled` 后缀（`flow-chart.vue:570`、`FlowToolbar.vue:877` 的 `snaplineEnabled`），并清理 `FlowNode.vue:383` 的 `enableConnectionCreation: boolean`（无 `?`、无默认，与其余 prop 风格不一致）。

旧 `enable*` 名称沿用现有 `computed(() => props.new ?? props.old)` 解析器模式保留为 `@deprecated` 别名 —— 与 `flow-chart.vue:584-592` 已验证正确的写法一致（注意避免 `172d354` 修过的自引用循环）。

### 阶段 2 — 事件命名 kebab-case 统一（破坏性，3 天）

**37 处，高度集中在 flow-chart（32/33 声明 + 全部 13 个全小写拼接）**，收敛面窄、可控性好。

- `flow-chart.vue:595-614` — 14 个 camelCase：`nodeClick`→`node-click`、`positionChange`→`position-change`、`contextMenu`→`context-menu`、`jsonExport`→`json-export` 等
- `FlowToolbar.vue:890-912` — 17 个（内部子组件，非公开 API，可**直接改不需 deprecation**）
- `FlowNode.vue:407-420` — 9 个全小写拼接：`nodemousedown`→`node-mousedown`、`portmousedown`→`port-mousedown`、`resizemousedown`→`resize-mousedown` 等
- `FlowConnection.vue:161-164` — 4 个：`connclick`→`conn-click`（或规范化为 `connection-click`）
- `FlowGroup.vue:55`、`StencilPanel.vue:180` — 各 1 个
- `pagination.vue:101-102` — `size-change` 与 `update:pageSize` 同语义重复，**仅保留 `update:pageSize`**（§9.4 规则 1、§9.8 P2）
- `crud-page.vue:236` — `update:filtersCollapsed` 无对应 prop（状态在本地 `ref:317`）；应补 prop 或改用 `change`
- `FlowPropertyPanel.vue:626-627` — `update:node`/`update:connection` 无对应 prop（props 为 `selectedNode`/`selectedConnection`）

公开 API（`flow-chart.vue` 根组件 emit、`pagination.vue`）走 deprecation：`@deprecated` 旧名 + 双发事件，阶段 5 的 major 移除。内部子组件直接改。

### 阶段 3 — `defineExpose` 纯数据清理（中风险，2 天）

16 成员 / 9 文件。28 个 `defineExpose` 站点已合规，只需处理这 9 个：

| 文件                       | 待移除/改造成员                                                    | 处理                                                                                                                              |
| -------------------------- | ------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------- |
| `loading-bar.vue:147-158`  | `size`、`color`（get/set）                                         | §9.5 规则 3 点名的两个例子；改为 prop                                                                                             |
| `tree.vue:739-742`         | `selectedKeys`、`checkedKeys`、`expandedKeys`、`indeterminateKeys` | 前 3 个与已暴露的 `getSelectedKeys`/`getCheckedKeys`/`getExpandedKeys` 重复 → 删；`indeterminateKeys` 补 `getIndeterminateKeys()` |
| `flow-chart.vue:1857-1908` | `canUndo`、`canRedo`、`clipboardHasContent`、`isVirtualRendering`  | 改 `getCanUndo()` 等，或降为 prop（阶段 1 的 `copyable`/`virtualized` 相关）                                                      |
| `split.vue:486-487`        | `isCollapsedFirst`、`isCollapsedSecond`                            | 已有 `collapseFirst`/`collapseSecond` 方法；改 `getCollapsedFirst()`                                                              |
| `dropdown.vue:636`         | `isOpen`                                                           | 改 `getVisible()` 或移除（`visible` 已是 prop）                                                                                   |
| `table.vue:1326`           | `filterStates`                                                     | 改 `getFilterStates()`                                                                                                            |
| `back-top.vue:199`         | `visible`                                                          | 移除                                                                                                                              |
| `conversation.vue:126`     | `isAtBottom`                                                       | 改 `getIsAtBottom()` 或 emit 事件                                                                                                 |

### 阶段 4 — 插槽白名单（中风险，2 天）

- **消除 3 处全量透传**（§9.9 规则 5 明令禁止）：`table.vue:108`、`table.vue:189`、`crud-page.vue:125`。改为 `defineSlots` 显式声明白名单 —— 全库 `defineSlots` **当前零使用**，这同时是插槽可发现性问题。
- **加固 19 个动态插槽名站点**，高危项的值来源根本不是 kebab-case：
  - `table-header.vue:99,251,407` — `` `header-${cell.col.key}` ``，`Column.key` 是数据字段名（实际全为 camelCase）
  - `SchemaForm.vue:25` — `` `group-${field.title}` ``，`title` 是中文本地化文案
  - `crud-page.vue:13` — `` `action-${action.text}` ``，`text` 是按钮文案
  - `SchemaForm.vue:60,79,107` — `field.name` / `child.name`
  - `collapse.vue:33`、`layout.vue:155`（中危）

  → 建议改为显式 `slotName` 配置字段，或由组件内部把 key slugify 成 kebab-case，禁止直接插值用户数据。

### 阶段 5 — 主题单入口收敛（§9.10 承诺 0.2.x 但 0.2.1 未落地）

9 文件仍声明组件级 `theme` prop：`tabs.vue:81`、`markdown.vue:647`、`markdown-toolbar.types.ts:9`、`markdown-toolbar.vue:381`（含 `update:theme`）、`login-centered.vue:258`、`layout.vue:217`、`layout-header.vue:159`、`layout-sidebar.vue:156`、`layout-settings.vue:130`。

**需先区分两类，不要一律当违规清理：**

- **可能已合规**：`markdown.vue:647` 的 `theme` 是「本地预览覆盖，不传则继承 ConfigProvider 全局 theme」（见其注释与 `markdown.vue:881` 的 `props.theme !== "auto" ? props.theme : configTheme` 回落逻辑），且值集与 §9.10.1 一致 —— 属 §9.10.1「特殊场景下允许组件声明可选的 `theme` prop 覆盖全局设置，但必须在文档中明确说明使用场景」的合法例外。`@theme-toggle` 事件**已移除**（全库零命中），`markdown-toolbar.vue` 的 `update:theme` 已在 `markdown.vue:21` 接到 `config.setTheme`。→ 本项只需**补文档说明**，不需删除 prop。
- **确实违规**：
  - `login-centered.vue:258` 取值 `"default"|"gradient"|"minimal"|"dark"` —— 被移除的「皮肤」概念回潮，与 §9.10.2 直接冲突，**优先级最高**
  - `tabs.vue:81` 的 `"light"|"dark"|"corporate"` —— 组件自维护主题状态，非预览覆盖语义，违反 §9.10「组件不得自维护主题状态」
  - `layout.vue` / `layout-header.vue` / `layout-sidebar.vue` / `layout-settings.vue` —— `LayoutTheme` 私有体系与全局 `theme` 并存，§9.10.3 已点名但仍在，需统一为 `v-model:theme` 走 ConfigProvider

> 前置动作：先在 §9.10.1 明确「本地覆盖」与「自维护状态」的判定标准（当前条文只写了允许例外但未给出边界），否则本阶段各项的取舍无依据。

### 阶段 6 — 语义澄清类（需先改规范，勿机械执行）

**6a `hint` / `tip`（7 处）**：`input.vue:133`、`textarea.vue:55`、`select.vue:165`、`tree-select.vue:195`、`color-picker.vue:196`、`spin.vue:38`、`upload.vue:104`。

> ⚠️ **不要按字面机械改名为 `placeholder`** —— 这 5 个组件已各自有 `placeholder` prop，`hint` 渲染的是 helper/错误行。改名会造成同义冲突。先执行阶段 0.6 在 §9.3 建立该维度的标准名（建议 `helper` 或 `description`，需与主流库对齐后定），再统一。

**6b `type` 表达视觉变体（11 处）**：`message.vue:39`、`message/index.ts:8`、`notification.vue:35`、`modal-factory.ts:88,142,192`、`filter-criteria.vue:97`、`crud-page/types.ts:45,57`、`table/types.ts:454`、`use-toast.ts:6`。

次组（结构性视觉样式，是否归 `variant` 需产品判断）：`tabs.vue:70`（9 值页签样式）、`radio-group.vue:63`（`default|button`）、`divider.vue:23`、`timeline.vue:39`、`empty.vue:43`（业务场景与变体混在一个 prop，违反 §9.1 规则 1）。

**6c 文件命名（17 个 PascalCase `.vue`）**：`SchemaForm.vue` + flow-chart `components/` 下 13 个（`FlowNode.vue` 等）+ 3 个 Overlay/Panel。以及 4 个非标准类型文件名：`login-types.ts`、`markdown-toolbar.types.ts`、`transfer.types.ts`、`layout-types.ts` → 统一 `types.ts`。

> 注意：flow-chart 子组件在 `components/` 子目录下，`agents.md` §Architecture 只约定了组件目录结构，未覆盖子组件目录。建议先明确该场景规范（§1.2 现仅泛泛写了"例外"），再执行改名 —— 顺带 `git mv` 需注意大小写不敏感文件系统的 rename 检测。

---

## 四、排期建议

| 阶段              | 工期 | 破坏性         | 建议版本 |
| ----------------- | ---- | -------------- | -------- |
| 0 护栏            | 1 天 | 无             | 0.2.2    |
| 1 flow-chart 收尾 | 1 天 | 否（保留别名） | 0.2.2    |
| 2 事件 kebab      | 3 天 | **是**         | 0.3.0    |
| 3 expose 清理     | 2 天 | 是             | 0.3.0    |
| 4 插槽白名单      | 2 天 | 部分           | 0.3.0    |
| 5 主题收敛        | 2 天 | 是             | 0.3.0    |
| 6 语义澄清        | 3 天 | 是             | 0.3.0    |

**合计约 14 人天。**

**关键取舍建议：阶段 2/3/4/5/6 全部为破坏性变更，应合并到一个 major（0.3.0）一次性发布。** 分批 release 会让用户为同一个库改两轮代码，且每轮都要维持双份 deprecation 别名，成本远高于一次性收敛。

---

## 五、验收标准

1. `node scripts/check-naming.js` 退出码 0，且已接入 CI（`vp check` 之后）
2. `pnpm validate:exports` 含反向校验，`./config-provider` 可用
3. `vp pack` 后 `dist/` 出现全部 7 个分类目录
4. `vp test` 通过且覆盖率门禁（80%）不下降
5. 破坏性变更全部记入 `CHANGELOG.md`（中文）并附迁移对照表
6. `docs/components/*.md` 中不存在与实现不符的 prop 名（至少覆盖 `radio.md`、`tag.md`、`crud-page.md` 的 `border`）
7. flow-chart 无残留 `enable*`（deprecated 别名除外），事件名 100% kebab-case

---

## 六、待用户决策的开放问题

1. **`enableClipboard` 合并为 `copyable` 还是拆 `copyable`/`pasteable`？** 现一个开关控两件事（8 处消费），拆分是行为变更。
2. **`tabs.vue` 的 9 值 `type`（line/card/segment/...）算视觉变体还是业务类型？** 倾向前者 → 归 `variant`，但取值集会与 `ComponentVariant` 全局类型冲突，需决定是否允许组件级扩展。
3. **`hint` 维度的标准名**（阶段 6a）—— 建议 `helper`，需与 Element Plus 的 `show-message`/Ant 的 `extra` 对齐后再定。
4. **flow-chart `components/` 子目录是否强制 kebab-case？**（影响阶段 6c 的 13 个文件）
