# YdFlowChart 组件升级优化计划

> **执行状态（2026-08-29 收尾批次）**：里程碑 A 全部完成（A1 硬编码色清零 / A2 主色统一 / A3 i18n 全量收编含属性面板 40+ 处 / A4 ✅ 前批 / A5、A6、A8 ✅ 前批 / U1-U3 ✅）；里程碑 B 完成（B1 ✅ 前批 / B2 rankMap 已接入连线渲染端口选择 / B3 渲染 memo=稳定 key+事件引用、history 增量栈 ✅ 前批 / B4 迁移已接线 / B5 按建议暂缓维持通用图编辑器定位 / U4 ✅ 前批 / U5 默认视觉已中性化、未做 theme 开关（走了直接替换路线）/ U8 浮窗图标已收敛 YdIcon，**工具栏 16px 像素栅格专属图标集保留内联**—— redraw 24 栅格需设计投入、无视觉测试兜底，见 README）；里程碑 C 完成（C1 删除 12 个凑覆盖率文件约 7600 行 / C2 行为测试已补 / C3 token 防回归守卫 + 文档同步）。待确认项决议：1→统一全局蓝；2→Slot+registerNode 双轨；3→自研补齐、零依赖；4→维持通用定位；5→A+B 全做；6→直接替换默认视觉。

## TL;DR

> **目标**: 对标市面主流图编辑组件（AntV X6 / LogicFlow / React·Vue Flow）与项目 `CODING_STANDARDS.md`，解决 YdFlowChart 的**可扩展性、布局质量、规模化性能、命名/样式/国际化合规**四大短板，并**打磨 UI 视觉与可访问性**（统一 token 体系、修暗色 bug、现代节点风格、图标走 YdIcon、克制动画），同时保持零依赖定位与既有功能完整性。

> **交付物**:
>
> - 本计划（分阶段任务与验收标准）
> - 抽查点：`docs/components/flow-chart.md`、`src/components/data-display/flow-chart/README.md` 同步更新
> - 各阶段对齐 README 的 `flow-chart.md` 文档

> **范围**: 仅 `src/components/data-display/flow-chart/`（含 `components/` 子目录），不涉及 agent-workflow 等其他 AI 组件

> **预估规模**: 中大型 | **并行**: 各阶段内部可拆分

---

## Context

### 原始需求

1. 与市面主流流程图组件（X6 / LogicFlow / React·Vue Flow）对比定位。
2. 分析当前组件缺陷；对标 `CODING_STANDARDS.md` 重新组织，形成可执行的升级计划。

### 项目背景

- **项目类型**: Vue 3 + TypeScript 企业级组件库，纯 SVG 自研，零外部依赖。
- **编码标准**: `CODING_STANDARDS.md`（§1 严格 TS、§2 样式 tokens、§7 测试、§8 i18n、§9 命名规范）。
- **主色标准**: 全局品牌蓝 `--yd-color-primary-500`（#3b82f6，见 `src/styles/tokens.css`；AI 组件统一为该主色）。
- **CI 验证顺序**: `vp check` → `vp test` → `vp pack` → `pnpm validate:exports` → `pnpm validate:types`。

### 已知约束

- 保持 **零运行时依赖**（dagre/elkjs 若引入只能作**可选依赖**+feature-flag，默认不启用）。
- 禁止 `any`；事件 kebab-case；布尔 prop 加前缀；样式用 `--yd-*`。
- 覆盖率门禁 80%；新增行为必须补测试。
- 破坏性命名变更遵循 §9.8「存量整改」策略（先 `@deprecated` 别名，下个大版本移除）。

---

## 一、现状与市场对标定位

当前组件**功能完整度已达一线**（40+ composable、9 类节点、4 种路由含曼哈顿 A*、虚拟渲染、端口组、分组、数据验证、撤销/剪贴板/搜索/触摸等）。但三处被主流拉开，且存在多项规范合规问题。

| 维度     | 当前短板                                                   | 主流对标                                                                   |
| -------- | ---------------------------------------------------------- | -------------------------------------------------------------------------- |
| 可扩展性 | 节点/连线渲染硬编码，无自定义渲染入口                      | X6 `register` / LogicFlow `registerNode` / React·Vue Flow `nodeTypes`+Slot |
| 布局质量 | 简化 BFS 分层，无交叉最小化/长边处理                       | dagre / elkjs 分层布局                                                     |
| 规模化   | 纯 SVG，虚拟渲染默认关闭，无渲染 memo                      | G6 Canvas / JointJS virtual rendering                                      |
| 规范合规 | `--fc-*` 变量、品牌蓝不一致、硬编码英文、事件 camelCase 等 | ——                                                                         |

---

## 二、缺陷 → 项目规范映射表（对标 `CODING_STANDARDS.md`）

> 优先级：P0 必修 / P1 应修 / P2 可延后。破坏性：yes → 按 §9.8 别名/标记弃用迁移。

### A. 规范合规类

| #   | 缺陷（现状证据）                                                                                                                                                                                                                                                                                                                                                                                  | 对标规范条款                                                               | 整改动作                                                                                                          | 优先级      | 破坏性                   |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- | ----------- | ------------------------ |
| A1  | 组件自定义变量用 `--fc-*` 前缀（[flow-chart.css#L4-L33](file:///c:/development/workspace/web/yd-admin/src/components/data-display/flow-chart/flow-chart.css)），且为硬编码色值，未复用 `--yd-*` tokens                                                                                                                                                                                            | §2.1 变量命名空间 `--yd-[component]-[property]`；§2.2 复用 tokens 禁硬编码 | 将 `--fc-*` 收敛为 `--yd-flow-chart-*`，并尽量映射到 `--yd-color-*` / `--yd-ai-*` / `--yd-radius-*` 等既有 tokens | P0          | ✗（纯样式，无 API 影响） |
| A2  | 品牌主色不一致：CSS tokens 主色为 `#165dff`（AntD 蓝），而 [flow-chart.vue](file:///c:/development/workspace/web/yd-admin/src/components/data-display/flow-chart/flow-chart.vue#L267-L269) 模板断言大量使用 `var(--yd-color-primary-500, #3b82f6)`；与项目统一蓝冲突                                                                                                                              | §2 样式规范；项目主色标准                                                  | 主色统一映射到 `--yd-color-primary-500`（并删去 `--fc-primary` 私有蓝）/ 若需品牌差异则收敛为单一 sematntoken     | P0          | ✗                        |
| A3  | 用户可见文案硬编码英文：[flow-chart.vue](file:///c:/development/workspace/web/yd-admin/src/components/data-display/flow-chart/flow-chart.vue#L1441-L1453) 的 `Undo/Redo`、`Deleted X items`、`Copied/Pasted X nodes`、`Connection updated`                                                                                                                                                        | §8.1 用户可见字符串同时维护 `zh-CN.json` 与 `en-US.json`（key 一致）       | 上述文案收编入 `locales/langs/flowChart` 键（已存在命名空间），组件经 `useI18nSafe().t()` 读取                    | P0          | ✗                        |
| A4  | ValidationRule 文档与真实类型不一致：README 用 `type: "node"`，真实 [types.ts#L453-L466](file:///c:/development/workspace/web/yd-admin/src/components/data-display/flow-chart/types.ts#L452-L466) 字段是 `target`；README 类型块含 `any`（违反 §1.1）                                                                                                                                             | §1.1 禁止 any；文档与类型一致性                                            | 同步 README / `docs/components/flow-chart.md` 的 `ValidationRule` 示例与类型块，去 `any`                          | P0          | ✗                        |
| A5  | Props 命名对齐 §9.3（决议版）：`editable`/`pannable`/`zoomable` 为标准裸形容词——§9.3 明文「裸形容词优先、避免 `enable*` 前缀」，其示例恰为 `editable`/`draggable`；`enableEditing`/`enablePanning`/`enableZooming`/`enableGridSnap` 仅作为 `@deprecated` 别名保留（当前实现 `props.zoomable ?? props.enableZooming` 已是此形态），1.0 统一移除；连线 `style` 与「变体应叫 `variant`」语义重叠另评 | §9.3 布尔属性命名原则（裸形容词优先）；§9.8 存量整改                       | 维持裸形容词为标准名，不再新增 `enable*` 命名；旧别名保持 deprecated 直至 1.0；连线 `style` 逐项评估后再定        | P1          | yes（仅最终移除别名时）  |
| A6  | Events 命名混合 camelCase：[flow-chart.vue#L519-L540](file:///c:/development/workspace/web/yd-admin/src/components/data-display/flow-chart/flow-chart.vue#L519-L540) 事件为 `nodeClick`/`positionChange`/`nodeDragStart` 等                                                                                                                                                                       | §9.4 交互事件用 kebab-case                                                 | 提供 kebab 别名、保留旧 camel 事件（双发事件在 0.x 版本过渡）；README 事件表同步                                  | P1          | yes                      |
| A7  | Slots 暂缺；新增自定义节点/连线 Slot 时必须合规                                                                                                                                                                                                                                                                                                                                                   | §9.9 插槽 kebab-case、显式 `defineSlots`、禁隐式全量透传                   | B1 落地时遵循 §9.9（见下）                                                                                        | P0（随 B1） | ——                       |
| A8  | Expose 暴露了只读 `Ref` 数据（如 `isVirtualRendering`、`canUndo`）                                                                                                                                                                                                                                                                                                                                | §9.5 纯数据属性不得进 expose                                               | 仅保留命令式方法；只读状态改为通过事件/文档获取，或加 `get` 前缀只读方法                                          | P2          | yes                      |

### B. 能力 / 性能类（对标主流）

| #   | 短板（现状证据）                                                                                                                                                                                                                                     | 对标                                       | 整改动作                                                                                                                                                                                                                     | 优先级 | 备注             |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ | ---------------- |
| B1  | 节点/连线渲染硬编码，无自定义渲染入口（[FlowNode.vue#L14-L216](file:///c:/development/workspace/web/yd-admin/src/components/data-display/flow-chart/components/FlowNode.vue#L14-L216) 的 9 个 `<template v-if>` 分支）；`html` 节点仅 `v-html`       | X6 `register` / React·Vue Flow `nodeTypes` | 新增自定义渲染机制：a) `#node-{type}` 作用域插槽（暴露 `{ node, selected, editable }`）；b) 全局注册表 `registerNode(render)`；c) 连线槽 `#edge`。插槽名需 kebab-case。HTML 节点补 `sanitizeHtml`（已有 `sanitize-html.js`） | **P0** | 组件关键缺口     |
| B2  | 自动布局为简化 Sugiyama：仅 BFS 分层+层内居中（[use-layout.ts#L37-L228](file:///c:/development/workspace/web/yd-admin/src/components/data-display/flow-chart/use-layout.ts#L37-L228)），无交叉最小化/长边虚拟节点/层级配准；且布局结果未接入正交路由 | dagre / elkjs                              | a) 自研补齐"层内排序降低交叉 + 长边 dummy 节点 + barycenter 配准"；b) 可选 feature-flag 接入 dagre/elkjs（可选依赖）；c) 把层级信息回传给正交路由做端口选择                                                                  | **P0** | 布局质量核心     |
| B3  | 纯 SVG，虚拟渲染 `threshold` 默认 `Infinity`（[flow-chart.vue#L879-L885](file:///c:/development/workspace/web/yd-admin/src/components/data-display/flow-chart/flow-chart.vue#L879-L885)），需手动开；节点/连线组件无渲染 memo；history 存全量快照    | G6 Canvas / JointJS VR                     | a) 虚拟渲染改为**默认按节点数阈值自动启用**；b) 对节点/连线渲染组件做 props 分发 / 浅比较减少 patch；c) history 快照改增量 op 栈降大图内存                                                                                   | P1     | 规模化           |
| B4  | `FlowData` 有 `version` 但无迁移机制，JSON 结构升级无法升级旧数据                                                                                                                                                                                    | 各库序列化 schema                          | 增加 `version` 迁移钩子（`migrateFlowData`），向后兼容导入旧 version                                                                                                                                                         | P1     | 稳定性           |
| B5  | 定位未定的审批语义：仅 `gateway`(xor/and/or)+`branchType`(true/false/default)                                                                                                                                                                        | bpmn-js / LogicFlow 审批流                 | _可选_：补充审批/抄送/条件表达/会签等语义节点与执行模型；否则维持通用图编辑器定位并在文档明确                                                                                                                                | P2     | 依赖产品定位决策 |

### C. 测试类（对标 §7）

| #   | 现状                                                                                                                        | 整改                                                                                       | 优先级       |
| --- | --------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ | ------------ |
| C1  | 16 个 test 中大量 `-extra-coverage/-max/-deep-coverage` 为"凑覆盖率"型，复杂交互（重连/分组折叠/跳线/A*路由）自动化覆盖薄弱 | 收敛为**行为/回归用例**：对重连、分组折叠、跳线、A* 路由做**确定性断言**；删除冗余覆盖脚本 | P1           |
| C2  | 新增 B1/B2/B3 行为必须补测试，否则覆盖率门禁失败                                                                            | 每阶段随改随测，新增行为配对应 test                                                        | P0（随各项） |
| C3  | 暗色模式/主题一致性缺视觉断言                                                                                               | 补 `[data-theme="dark"]` 下 token 生效的快照/断言用例                                      | P2           |

### D. UI 视觉类（对标主流 UI / §2 样式规范）

| #   | 缺陷（现状证据）                                                                                                                                                                                                                                                                                                                                                                                                                                                             | 对标                                                  | 整改动作                                                                                                                    | 优先级 |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- | ------ |
| U1  | **状态栏暗色失效**：[flow-status-bar.css#L1-L17](file:///c:/development/workspace/web/yd-admin/src/components/data-display/flow-chart/components/flow-status-bar.css#L1-L17) 硬编码 `#fff`/`#e5e6eb`/`#4e5969`，未走 token → 暗色下白底卡片贴暗画布、视觉断裂                                                                                                                                                                                                                | §2.2 复用 tokens                                      | 状态栏改走 `--fc-*`/`--yd-*` tokens，确认 `[data-theme="dark"]` 与 `prefers-color-scheme` 两处生效                          | **P0** |
| U2  | **变量体系混杂（双体系并存）**：节点模板用 `--yd-color-bg-elevated` 填充（[FlowNode.vue#L21](file:///c:/development/workspace/web/yd-admin/src/components/data-display/flow-chart/components/FlowNode.vue#L21)），而 CSS hover/selected 用 `--fc-primary` + 硬编码 `rgba(22,93,244,...)`（[flow-node.css](file:///c:/development/workspace/web/yd-admin/src/components/data-display/flow-chart/components/flow-node.css#L22-L59)）；属性面板校验态却用 `--yd-color-danger-*` | §2.1 token 单源                                       | A1 收敛 `--fc-*` 时一并统一：节点/浮窗/校验态全部走同一 token 体系，删除硬编码 rgba                                         | P0     |
| U3  | **主色/信号色不统一**：hover/selected 硬编码 `rgba(22,93,244)`、`--fc-primary #165dff`；搜索态 `#fa8c16`/`#f5222d`，danger `#f53f3f`、warning `#ff7d00`、info `#165dff`，与全局 `--yd-color-*` 语义色混用                                                                                                                                                                                                                                                                    | §2 / 品牌蓝标准                                       | 统一映射 `--yd-color-primary/danger/warning/info-*`（含 A2 品牌蓝），删除硬编码 hex/rgba                                    | P0     |
| U4  | **选中/连接态"发光+脉冲"过重**：`drop-shadow` 蓝光晕 + `fc-pulse`/`fc-search-pulse` 无限动画（[flow-node.css#L38-L84](file:///c:/development/workspace/web/yd-admin/src/components/data-display/flow-chart/components/flow-node.css#L38-L84)），偏向"玩具感"、违背项目"克制动画"原则                                                                                                                                                                                         | 项目 restrained animation / React·Vue Flow 干净选中框 | 选中改干净外框（细描边/浅阴影，去光晕）；脉冲收敛为单次或更轻微；保留 `prefers-reduced-motion` 兜底                         | P1     |
| U5  | **节点默认视觉偏"文档式"**：1.5px 描边+白底+8px 圆角+无 header；现代工作流编辑器（React Flow/Langflow/n8n/Dify）趋势是"低对比填充+细描边+图标化 header+状态色仅在激活态出现"                                                                                                                                                                                                                                                                                                 | 主流 workbench 视觉                                   | 节点默认态中性化（细描边+token 填充）、选中态品牌蓝、`html` 节点卡片化；图标统一走 YdIcon。与 B1 自定义渲染协同定义默认主题 | P1     |
| U6  | **工具栏溢出即不可达**：`.yd-flow-chart__toolbar` `max-width/overflow-x:auto`（[flow-toolbar.css#L18-L21](file:///c:/development/workspace/web/yd-admin/src/components/data-display/flow-chart/components/flow-toolbar.css#L18-L21)），工具多时横滚                                                                                                                                                                                                                          | 主流做"更多"折叠                                      | 工具栏自动收缩：超宽时收进「更多」下拉，避免横向滚动条                                                                      | P2     |
| U7  | **字号/控件尺度体系不一致**：11/12/13px 混用、控件高 30/26/20/36px 不一；[flow-property-panel.css](file:///c:/development/workspace/web/yd-admin/src/components/data-display/flow-chart/components/flow-property-panel.css#L110-L116) label 用 `text-transform:uppercase`（中文下无效且异常紧凑）                                                                                                                                                                            | §2.2 字号/间距 tokens                                 | 统一 `--yd-font-size-*`/`--yd-spacing-*`；属性面板 label 去 uppercase、调整字号层级                                         | P2     |
| U8  | **图标未走 YdIcon**：FlowToolbar(37 处内联 `<svg>`)/StatusBar/Minimap/StencilPanel/PropertyPanel/Toast 均内联 svg，全组件未用 YdIcon registry                                                                                                                                                                                                                                                                                                                                | 项目 memory「图标统一 YdIcon」                        | 内联图标收敛为 `<YdIcon>`（统一 stroke/尺寸/颜色语义）；新增功能图标先注册进 registry                                       | P1     |
| U9  | **可访问性细节**：仅 root 有 `focus-visible`；工具栏/搜索框无 focus 环协同；`--fc-text-tertiary #86909c` 在 11px 下对比度可能不达 WCAG AA；浮窗缺 `role`/`aria-` 语义                                                                                                                                                                                                                                                                                                        | 项目 a11y 增强惯例 / WCAG AA                          | 补 focus-visible 一致性、对比度校验为高对比 token、浮窗标注 `role`、节点加 `aria-label`                                     | P2     |

---

## 二·五、UI 设计对标与优化清单

> 本表单列 UI 层面的现状定位与优化方向，是上一节 D 类（U1-U9）的设计背景与落点说明，与功能改进（B 类）互相配合。

### 现状 UI 结构（对标 AntV X6 布局）

| 浮窗             | 位置   | 载体                                                                                                                                 | 状态                                               |
| ---------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------- |
| 工具栏           | 右上   | [flow-toolbar.css](file:///c:/development/workspace/web/yd-admin/src/components/data-display/flow-chart/components/flow-toolbar.css) | 白底卡片+图标按钮+分组分隔线，OK；但超宽横滚（U6） |
| 节点面板 Stencil | 左     | stencil-panel.css                                                                                                                    | 分组折叠+搜索，OK                                  |
| 属性面板         | 右抽屉 | flow-property-panel.css                                                                                                              | 260px 固定，校验态用 `--yd-color-*`（U2/U7）       |
| 状态栏           | 左下   | flow-status-bar.css                                                                                                                  | **硬编码白底，暗色失效（U1）**                     |
| 缩略图           | 右下   | flow-minimap.css                                                                                                                     | OK                                                 |
| 节点/连线        | 画布   | flow-node.css / flow-connection.css                                                                                                  | 文档式描边（U3/U4/U5）                             |

### 与主流 UI 的差异

- **色彩**：当前主色取自 AntD `#165dff`，与项目统一品牌蓝 `#3b82f6` 冲突；信号色（danger/warning/info）套用多套硬编码值（U3）。主流工作台（React Flow、Langflow、n8n、Dify）均以"品牌色唯一 + 语义色 token 化"为准。
- **节点形态**：主流已从"粗描边+发光选中"演进到"低对比+细描边+hover 轻提+图标 header"的克制风格（U5）；当前节点更接近旧版 X6 默认。
- **状态反馈**：主流选中态用干净外框/阴影，连接候选态仅轻微高亮，很少用无限脉冲（U4）。
- **可访问性**：主流组件库普遍提供 focus 环、对比度达标与角色语义（U9）。

### 优化方向摘要（对应 U1-U9）

1. **U1/U2/U3（P0，视觉正确性）**：状态栏走 token、双变量体系合并、主色/信号色统一——一次性改 CSS tokens，风险最低、收益最直观。
2. **U4/U5（P1，视觉品质）**：选中/连接反馈去发光去脉冲；节点默认主题中性化并与 B1 自定义渲染联动，形成"克制、现代"的默认外观。
3. **U8（P1，一致性）**：内联 svg 图标统一收敛 `<YdIcon>`。
4. **U6/U7/U9（P2）**：工具栏折叠、字号/控件尺度 token 化、a11y 细节。

---

## 三、分阶段落地计划

> 每阶段结束跑 `vp check`（含 `--fix`）→ `vp test` → `vp pack` → `pnpm validate:exports` → `pnpm validate:types`。

### 里程碑 A — 规范合规修复（低风险，先行）

- **A.1**（P0）A1-A4：`--fc-*`→`--yd-flow-chart-*`/复用 `--yd-*` tokens（A2 主色统一蓝）、文案 i18n 化（A3）、README/types 去 `any` 与 `target` 对齐（A4）。
- **A.2**（P1）A5-A6/A8：命名与事件 kebab 别名迁移（§9.8 策略）。
- **A.3**（P2）C3：暗色 token 断言。
- **A.4**（P0）U1-U3：UI 视觉正确性——状态栏暗色走 token（U1）、双变量体系合并（U2，与 A1 协同）、主色/信号色统一为 `--yd-color-*`（U3，与 A2 协同）。
- 验收：`vp check` 0 error；无 API 破坏（A.2 除外，别名保留旧写法）；亮/暗两套主题下五类浮窗与节点状态视觉一致、无硬编码 hex 残留。

### 里程碑 B — 能力补齐（核心价值）

- **B.1**（P0）B1：自定义节点/连线渲染（Slot + `registerNode`），**遵循 §9.9** 插槽规范、`sanitizeHtml` 保障 XSS。
- **B.2**（P0）B2：自动布局升级 + 布局结果接入正交路由；可选 dagre/elkjs feature-flag。
- **B.3**（P1）B3：虚拟渲染默认开启 + 渲染 memo + history 增量 op 栈。
- **B.4**（P1）B4：`FlowData` 迁移钩子。
- **B.5**（P1）U4/U5/U8：节点与反馈视觉打磨——去发光去脉冲（U4）、节点默认主题中性化并与 B1 自定义渲染协同（U5）、内联图标收敛 `<YdIcon>`（U8）。
- 验收：新增 5 条代表性「行为型」回归用例；demo 对照 X6 在交叉率、对称性上的主观改善；500 节点拖拽流畅；节点/工具栏在亮暗两态下无硬编码色残留、选中态干净无光晕。

### 里程碑 C — 测试收敛与文档

- **C.1**（P1）C1：清理"凑覆盖率"测试，补齐行为断言。
- **C.2**：同步 `docs/components/flow-chart.md`、`src/components/data-display/flow-chart/README.md`（含 A4 修正、新 Slot/注册 API、命名别名说明）。
- **C.3**（P2）U6/U7/U9：工具栏「更多」折叠（U6）、字号/控件尺度 token 化（U7）、a11y 细节（U9）。
- 验收：`vp test` 全绿且覆盖 ≥80%；文档无 `any`、无 `type`/`target` 冲突；对比度/语义无障碍项自查通过。

---

## 四、Compose 的 Commit 与分支策略（对齐 §5）

- 分支：`feat/fc-custom-render`、`feat/fc-layout-upgrade`、`refactor/fc-tokens`、`fix/fc-i18n`、`test/fc-behavior`。
- Commit（conventional，scope=`flow-chart`，changelog 中文）：
  1. `refactor(fc)` 用 `style(fc): unify tokens to --yd namespace` / `feat(fc): i18n toast strings` / `docs(fc): fix ValidationRule type->target`——里程碑 A
  2. `feat(fc): add custom node/edge render slots + registerNode`——B1
  3. `feat(fc): upgrade auto-layout (crossing minimization + long-edge)`——B2
  4. `perf(fc): enable virtual render by default + render memo`——B3
  5. `feat(fc): add FlowData version migration`——B4
  6. `test(fc): add behavior regression for reconnect/group/jumpover/A*`——C1

---

## 五、待确认项（执行前决策）

1. **品牌蓝策略**：主色统一到全局蓝 `#3b82f6`（推荐），还是为 flow-chart 保留独立主色 token？→ 影响 A2。
2. **自定义渲染形态**：仅 Slot（推荐，零依赖/轻量）还是追加 `registerNode` 全局注册表？→ 决定 B1 范围。
3. **自动布局**：自研补齐（保持零依赖，推荐先做）还是允许 feature-flag 引入 dagre/elkjs？（引入即违反"零依赖"，需用户认可可选依赖）
4. **审批语义（B5）**：定位是"通用图编辑器"还是"审批/工作流编辑器"？若无明确产品诉求，建议维持通用定位、仅文档声明。
5. **阶段范围**：本次先做「里程碑 A（合规修复）」还是「A + B」一并推进？B 类（尤其 B2 布局）工作量最大。
6. **节点视觉是否默认改版（U5）**：现代节点主题若作为**默认视觉直接替换**现有 9 类节点外观，属破坏性视觉变更；可改为"新增 `theme: 'modern'` 开关，默认维持当前视觉，`modern` 后再切换"。→ 决定 U5/B5 落地方式。

> 建议默认：A 全做 + B1/B2/B3 主推 + B5 暂缓；C1/C2 随阶段执行。U1-U3（P0 视觉正确性）随里程碑 A 必做；U5 建议走 `theme` 开关平滑引入。
