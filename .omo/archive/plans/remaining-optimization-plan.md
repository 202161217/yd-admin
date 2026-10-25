# 优化剩余计划（P2 批次 + 策略性待办）

> **来源**: flow-chart-upgrade-plan.md 的 P2 遗留项（U6/U7/U9/U8尾/B5）+ comprehensive-optimization-plan.md P3.6 剩余 4 文件 + 双轨收口。
> **状态标记**: ✅ 本批完成 / ⏳ 待执行 / 🚧 需外部输入（设计/产品） / 📌 策略性待办（触发式）
> **验证**: 每批次收口跑 `vp check` → `vp test` → `vp pack` → `validate:exports` → `validate:types` → `validate:size`。

## R1. 工具栏溢出可达性（原 U6）— ✅ 本批

- 现状：`.yd-flow-chart__toolbar` 超宽时横向滚动，工具多时尾部不可达。
- 落地方案：`overflow-x: auto` 改为 `flex-wrap: wrap`，溢出换行保证全部控件可见可达（无需交互即达，优于横滚）。
- 决议记录：原计划的「更多」下拉需将模板重构为数据驱动分组（37 个内联图标 + 8 组异构控件），体量与回归风险超出 P2 定位，**记为后续增强**（见 R4 备注）；换行方案先消除不可达问题。

## R2. 字号/尺度 token 化（原 U7）— ✅ 本批

- 新增组件字号 token，全部映射全局 typography 层：`--yd-flow-chart-font-size-xs/sm/md/lg = var(--yd-font-size-xs/sm/base/lg)`。
- 39 处硬编码 font-size 归位：10/11px→xs、12/13px→sm、14px→base、16/18px→lg。
- 属性面板 label 去除 `text-transform: uppercase`（中文无效且过度紧凑）；shortcut-help 分组头同步去除。
- toast/tooltip 的硬编码 font-family 栈收敛 `var(--yd-font-sans)`。
- 控件高度归档三档：**30px 主交互控件**（工具栏按钮/面板输入/下拉/色板）、**22px 紧凑内嵌控件**（zoom/search 输入/面板关闭/kbd）、20px 微型控件（开关/加号/分隔线），去除 24/26/28/30 混用。

## R3. a11y 细节（原 U9）— ✅ 本批

- focus-visible 协同：工具栏按钮 / 搜索框 / 分组头 / 属性面板输入统一 `outline: 2px solid var(--yd-flow-chart-primary)`。
- 语义标注：toolbar `role="toolbar"` + aria-label、toast 容器 `role="status"` + `aria-live="polite"`、shortcut-help `role="dialog"` + `aria-modal` + aria-label、property-panel `role="complementary"` + aria-label、minimap 容器 aria-label。
- 可达名：工具栏全部图标按钮 title 复制为 `aria-label`（图标按钮的可访问名不能只靠 title）。
- 对比度：`--yd-flow-chart-text-tertiary` 由 `--yd-color-fg-subtle`（浅色下 ~2.8:1，11px 不达 AA）改指 `--yd-color-muted-fg`（~4.8:1 ✓）。
- 已有基础：分组头 role=button + aria-expanded、prefers-reduced-motion、节点 aria-label 均在前批落地。

## R4. 工具栏 16px 图标集收敛（原 U8 尾巴）— ✅ 本批（scale 变换方案）

- 方案升级：无需设计重绘——SVG 坐标系具有分辨率无关性，16/14/10 栅格原图内容以 `<g transform="scale(24/n)">` 包裹后注册进 YdIcon registry（`fc-*` 前缀 37 个），渲染结果与原内联 svg **逐像素等价**（形状与有效描边宽度 1.5×1.5×16/24=1.5px 完全一致）。
- flow-toolbar.vue 37 个内联 `<svg>` 全部收敛为 `<YdIcon name="fc-*" :size="N">`，条件渲染（v-if/v-else 全屏对）与类名（toolbar-arrow）随迁。
- registry 现存 160 图标（容量 500），`fc-*` 命名空间与通用图标隔离。
- 原计划绑定的「更多下拉」数据驱动模板重构仍为后续增强（现由 R1 换行方案兜底可达性）。

## R5. 审批/工作流语义（原 B5）— ✅ 决策已定（审批流方向），Phase 1+2 全量落地（2026-08-30 收口）

**决策**：产品确认流程图组件走审批流方向；实现采用「通用核心 + 审批预设层」架构（原分析结论保留如下）。

**Phase 1（本批，✅）**：

- 数据模型（可选扩展字段，序列化自动透传，schema 版本不变）：`node.approval`（审批人规则 `assignees`（user/role/leader/formField）+ `mode`（any/all/sequential）+ `rejectAction` + `timeoutHours`、抄送人 `cc`）、连线 `condition`（表达式）+ `priority`（互斥分支优先级）
- 语义节点类型：`start/approver/cc/condition/parallel/end`（复用 NodeType 已开放的自定义字符串 + registerNode 注册表，零核心改动）
- `approval.ts` 预设三件套：`createApprovalStencilGroups()`（语义调色板）、`registerApprovalNodeRenderers()`（SVG 语义渲染器：色条卡片/胶囊/菱形/并行圆，插槽可覆写）、`createApprovalFlowRules()`（8 条结构校验规则）
- 属性面板：连线编辑区新增条件表达式字段
- 双语 locale（approvalFlow 命名空间 17 键）+ README/docs 章节 + 11 条专项测试

**Phase 2 第一批（✅ 2026-08-29，无需外部协议的部分已落地）**：

- 运行态渲染契约：`applyApprovalInstanceState(nodes, connections, state)` 装饰器（不可变回填 `approval.state` 与连线通过/驳回着色）+ 渲染器状态角标（running 描边加重、approved ✓ / rejected ✕）+ 类型（ApprovalNodeState/ApprovalEdgeState/ApprovalInstanceState）
- 审批配置面板：属性面板对 approver/cc 节点自动呈现审批方式/审批人规则行/驳回动作/超时与抄送人编辑（通用开放值协议，应用可经插槽或自建面板替换为组织/角色选择器）
- 17 条审批专项测试（含面板 emitted 载荷与不可变性断言）

**Phase 2 第二批（✅ 通用化部分已落地 2026-08-30，R5 收口）**：

- ~~审批人选择器集成~~ ✅ 已落地为开放选项协议（不绑定后端）：`approvalAssigneeOptions` prop（`{ users, roles }`）驱动面板把对应类型（指定用户/角色）的规则值升级为下拉，选中写回 `value`+`label`；未传入/空清单/`leader`/`formField` 维持自由输入；清单外历史值置顶保留不被清空。规则行外移 `approval-assignee-rules.vue` 供 approver/cc 共用（与条件构建器同一设计哲学）。组织架构树/表单字段联动等需后端协议的选择器仍由应用侧经插槽或自建面板承接
- ~~条件表达式编辑器~~ ✅ 已落地（Phase 2 收尾）：面板条件字段升级为「字段/操作符(> >= < <= == != contains)/值」三段式构建器，组合写回同一 condition 开放字符串契约；复杂表达式（含 &&/|| 等）自动回退原始输入，仍可在接入表单设计器字段引用时扩展选项源
- ~~demo 审批流示例页~~ ✅ 已落地：App.vue 新增「FlowChart 审批流」区块（导航锚点 #approval-flow）——审批流编辑器（语义调色板+结构校验+连线条件/优先级+领域配置）与运行态渲染示例（装饰器切换编辑态/实例态）；顺带修正演示区两个命名整改后的死 prop（enable-clipboard→copyable、show-export-controls→exportable）

**原决策支持分析（存档）**：

- **本质差异**：通用编辑器的对象是"图"（任意拓扑、无语义、静态）；审批流编辑器的对象是"可被执行引擎解释的流程定义"（语义节点：发起/审批/抄送/条件/并行/结束；边带条件表达式与优先级；结构硬约束：唯一开始、可达结束、分支合流；节点带审批人规则/会签或签/超时策略/字段权限；需定义版本化与运行态渲染）。
- **现状底子**：`gateway(xor/and/or)` + 连线 `branchType(true/false/default)` + `terminal` 节点已是审批原语；校验框架、schema 版本迁移（B4）、自定义渲染 slot 均为扩展预留了通道。
- **架构边界**：执行引擎（实例/待办/审批动作）不属于组件库——由应用对接 Flowable/Camunda 等引擎或自研。

## R6. P3.6 超大文件拆分剩余 4 文件 — ✅ 本批核实收口（2026-08-29）

逐文件核实结论（候选为计划期假设，触碰时评估）：

| 文件                    | 结论          | 依据                                                                                                                                                                                                                                                      |
| ----------------------- | ------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| login.vue（892）        | ✅ 候选已达成 | 校验规则组与验证码/短信双倒计时均已外移 `use-login-form.ts`（323 行，timer :261/:281），组件内无残留                                                                                                                                                      |
| tree-select.vue（1042） | ✅ 候选已达成 | 搜索过滤已走 `useTreeData`；「路径反查」已是 keyToTitleMap O(1) Map（:262）；剩余为键盘导航/勾选级联/虚拟滚动等组件本体逻辑，无可拆缝                                                                                                                     |
| markdown.vue（1222）    | ✅ 候选已达成 | 工具栏命令分发在 `markdown-toolbar.vue`（417 行子组件，emit insert/wrap）+ 编辑引擎 `use-markdown-editor.ts`；mode 为 3 态 ref，无状态机块                                                                                                                |
| table.vue（1436）       | ✅ 本次外移   | ② 汇总行装配外移 `use-table-summary.ts`（composable + 5 条单测，getter 形式保持 summaryMethod 响应性）；① 工具栏脚本侧仅 ~10 行、模板在 toolbar 插槽默认内容内，③ 26 个事件转发是 §9.9.5 显式白名单契约（聚合为不透明 v-bind 会破坏守卫意图）——评估后不拆 |

至此 P3.6 六个候选文件全部核实收口：实际外移 3 个（use-menu-popover / use-flow-* ×3 / use-table-summary），其余 3 个确认候选已达成或不适用。

## R7. use-orthogonal-route 双轨定位 — ✅ 本批（文档收口）

- rank 感知端口选择已在 `use-connection-render` 内部落地（B2）；`use-orthogonal-route` 保持为公开导出的独立路由引擎（含 rankMap 选项、避障正交路由、 getConnectionRoute 查询）。
- README「Composables」节补注两者分工，消除「死代码」误解。

## R8. 审批预设落地期间发现的既有缺陷 — ✅ 本批（2026-08-30，浏览器实测发现）

三处均非 R5 引入，是接入 demo 实测时暴露的存量问题：

| 缺陷                                       | 根因                                                                                                                                                                                                   | 修法                                                                                                                                                                                                                                                                                          | 验证                                                                                                                                                 |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| demo 页整页白屏（`#app` 空、无控制台错误） | `data-display/index.ts` 仅导出 `YdFlowChart`，审批预设（stencil/渲染器/校验规则/`applyApprovalInstanceState` 及类型）从未在包根出现，`import` 抛 `does not provide an export named`                    | 补齐 flow-chart 类别与包两级导出（值 + 类型）                                                                                                                                                                                                                                                 | demo 恢复渲染；`vp pack` + `validate:exports` 通过                                                                                                   |
| `autoLayout` 下属性面板编辑不重绘          | `use-layout.ts` 布局缓存 key 只含结构（节点数/ID/连线端点），命中时直接返回上一次快照节点对象，面板按 id 写回的新对象被吞                                                                              | 缓存 key 纳入节点有效尺寸；新增 `withFreshPositions()`——命中时以当前节点对象重建 `positionedNodes`（坐标复用、内容取最新）；`layoutCache` 由 `shallowRef` 改为闭包普通变量（在 computed 内写 ref 会把该 computed 自身标脏，破坏「同一输入重复读取返回同一对象」，两个既有缓存测试即因此失败） | `tests/flow-chart.test.ts` 新增 2 条（内容穿透 + 尺寸触发重算）；浏览器实测改 label/审批方式画布即时重绘且 7 个节点坐标零漂移                        |
| demo 基础流程图区块编辑无效果              | 数据是普通常量数组（非 `ref`），面板写回不驱动视图；10 条连线全部缺 `FlowConnection.id`，组件用 `findIndex(c => c.id === conn.id)` 定位 → 任何连线编辑恒命中第一条；另有改名后失效的死 prop 被静默丢弃 | 数据改 `ref([...])`；连线补 `c1..c10`；`show-export-controls`→`show-json-export`、`snapline-enabled`→`show-snapline`                                                                                                                                                                          | 浏览器实测：改节点标签即时重绘；改 c2 连线标签仅第 2 条变化（面板 ID 正确显示 c2/from=2/to=3）；工具栏出现「导出」与「对齐辅助线」开关；控制台零报错 |

## R9. 坐标空间混用与交互写回缺陷（0.3.0 发布前优化分析实测发现）— ✅ 本批（2026-09-01，浏览器实测复核）

**发现方式**：0.3.0 发布前对算法/展示的全面分析 + 浏览器非 autoFit 探针实测（缩放到 2.01× 复现）。

| 缺陷                                                                                 | 根因                                                                                                                                                         | 修法                                                                                                                                                                                                                                                                                                                     |
| ------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 缩放态拖拽/缩放/旋转/连线创建坐标漂移（实测光标 +100px → 世界 +100，应为 +100/zoom） | `clientToSvg` 取 `<svg>` 根 CTM，不含内层 pan/zoom `<g>` 变换；根空间值被当世界坐标读写。demo 全部 auto-fit 故从未暴露                                       | `utils.ts` 新增 `WorldTransform`/`clientToWorld`/`worldToClient`（root↔world 显式换算，无 CTM 时 rect 回退）；`use-drag-resize`（拖拽/缩放/旋转/建线光标端）/`use-canvas-events`（框选命中测试）/`use-inline-edit`（overlay 定位与宽度）/`use-stencil`（落点）/连线重连 全部改走世界坐标；autoFit 下传恒等变换保持现行为 |
| 拖拽后节点不落位（实测 worldDelta=0）                                                | `onPositionChange` 直接 `emit("position-change")` 绕过统一写回入口 `applyPositionChange`，组件自有数据模型下内部 `nodesRef` 不更新，消费方不监听该事件即全断 | 改调 `applyPositionChange`（先落内部图数据再外传事件）                                                                                                                                                                                                                                                                   |
| 辅助线/粒子在平移缩放后错位                                                          | snaplines `<g>`、particles `<g>` 渲染在变换 `<g>` 之外却携带世界坐标（临时连线在 g 内但喂的是根空间值）                                                      | 二者移入变换 `<g>`（辅助线加 `vector-effect="non-scaling-stroke"` 保持 1px）；选区框本就按根空间计算+渲染，维持不动                                                                                                                                                                                                      |
| 重连拖拽无视觉反馈                                                                   | `reconnectState` 记录了 start/current 却从未渲染预览路径                                                                                                     | 变换 `<g>` 内补预览 path（与建线临时线同样式），坐标改世界空间                                                                                                                                                                                                                                                           |
| jumpover 跳线整体失效                                                                | 段解析正则不识别负坐标（布局会产出负值）；跳弧端点沿法线偏移不落线上；多交叉点路径回折                                                                       | 重写 `use-jumpover.ts`：解析兼容负坐标、切线方向偏移、按交叉点切分插弧                                                                                                                                                                                                                                                   |
| 平行连线分支交替不稳定                                                               | bezier 路由缓存 key 缺 `branchIdx`，缓存命中提前 return 跳过出入点计数                                                                                       | key 纳入分支索引；计数与缓存解耦                                                                                                                                                                                                                                                                                         |

**配套**：demo 增补非 autoFit 可编辑示例区块（让该族缺陷常驻暴露面）；回归测试覆盖缩放态拖拽偏移量、框选命中、内联编辑定位、jumpover 负坐标/多交叉、bezier 缓存分支；浏览器复测缩放 2× 光标跟随。
**验证**：`vp check` → `vp test` → `vp pack` → `validate:exports` → `validate:types` + 浏览器实测。

**落地与实测**（2026-09-01 收口）：

- 配套项落地：demo 新增 `#flowchart-free-transform`（`autoFit=false` + `editable` + bezier + 辅助线 + 3 条对角连线含 `jumpover`）；回归测试落在 `tests/use-drag-resize.test.ts`（pan/zoom 变换下的拖拽·建线·缩放世界增量）、`tests/use-canvas-events.test.ts`（框选选区根坐标→世界坐标后再命中）、`tests/use-inline-edit.test.ts`（overlay 定位随 pan+zoom）、`tests/use-jumpover.test.ts`（34 条：负坐标/相对指令/隐式重复参数/多交叉合并/回折消除）、`tests/flow-chart-edge.test.ts`（同 from/to 平行连线不再共用缓存路径）。
- 浏览器量测（demo 缩放到 2.313× 与 0.756× 两态）：光标屏幕位移 93×46px 在世界空间落 40×22（缩放前按屏幕像素 1:1 写回）；辅助线世界坐标 `(485,68)-(485,394)` 与 `(70,106)-(560,106)` 渲染屏幕位置与 `pan + world*zoom` 推算值误差 0.00px；内联编辑 overlay 中心与节点屏幕中心误差 ≤1px；框选完全可见节点命中（旧代码按根空间判定为选不中）；重连预览 path 端点 `(79.58,141.86)` vs 期望世界值 `(79.77,142.01)`；默认 bezier 路由下 jumpover 弧线实际出现（`Q` 段 2 处）。
- 未做：触摸平移/捏合仍用 rect 数学（该分支被 `!autoFit` 门控，根空间即元素像素空间，无换算需求）；选区框保持 SVG 根空间（记录与渲染同空间）。
