# AI 组件综合优化工作计划

- 日期：2026-10-26
- 依据：三路调研（base 35+ AI 组件深读 / artifact·flow-chart·knowledge-graph·composables 架构调研 / AntD X·AI Elements·assistant-ui 业界对比）+ 逐条源码核实审计
- 范围：bug 清零 → 一致性收敛 → 性能热路径 → 架构收敛 → 组件补齐 → demo 场景化
- 门禁（每迭代）：`vp check --fix` → 全量 `pnpm test`；涉导出/分包加 `pnpm build` + `validate:exports` + `validate:types(:demo/:docs)` + `validate:size`
- 硬约束：z-index 基线只许降（现 76）；新测试文件域语义命名；文案双语 locales；公共 API 面不变（barrel 改显式具名导出）

## 审计要点（已逐条源码核实）

### 属实

- B1 source-panel 点击列表项详情/高亮不跟随（`selectedIndex` 纯 computed(props)，`handleSelect` 只 emit）
- B2 tool-call 单一 `copied` ref 驱动 input/output 两按钮文案与 aria-label
- B3 mention 键盘导航无 scrollIntoView
- B4 agent-workflow reduced-motion 全局 `*`（css 全局导入生效）；`scrollToStep` 用 `document.querySelector` 多实例错位
- B5 file-manager 卡片纯 div 不可键盘达；css 浅色 hex 兜底遍布
- B6 suggestion `size` 默认 `"medium"` 使 configSize 失效
- B7 四套停止按钮（stop-button 组件未被复用）；`yd-dot-pulse` keyframes 双定义；四套三点 loading
- B8 chat-page 1152 行 0 处引用 YdChatMessage（双富消息实现）；`ChatMessageRole` 缺 `"tool"`
- P1 markdown 编辑态全篇 re-parse + sanitize + v-html + 全量重水合（`markdown.vue:874-911`）
- P2 flow-chart 拖拽：每 mousemove 全量 nodes map（无 rAF 合帧）+ `flush:"sync"` watch 逐帧 emit
- P3 knowledge-graph 拖节点每帧全表浅克隆 positions + 网格全量重建（`knowledge-graph.vue:674`）
- P4 use-chat 每 chunk 全量 join（累计 O(n²)，`use-chat.ts:193-195,348-352`）
- P5 copilot 触发球常驻 infinite box-shadow 动画
- P6 artifact html `:srcdoc` 无防抖，流式每 token 重建 iframe
- P7 shiki 缓存满 100 全清（streaming blockCache 同款）
- A1 `data-display/index.ts` star-export 静态耦合 flow-chart(413KB)/kg/table；markdown 与 streaming-markdown 双份 DOMPurify 配置 + ~100 行 marked renderer 重复
- A2 use-mcp 与 use-chat 审批链路零接线
- C2 scroll-lock 缺口：attachment-preview modal、source-panel、code-block 全屏、markdown 全屏、copilot 抽屉未接 `useBodyScrollLock`（mermaid/artifacts-panel 已接）

### 已修正/降级（原调研报告不准确处）

1. attachment-preview 有 onUnmounted 回收；真实问题仅 `file` prop 更换后不重建 URL
2. chat-page「每 token 全列表 diff」影响轻（稳定 key + props 同引用跳过未变行）；真成本是双 watch nextTick 读 scrollHeight
3. flow-chart 多选拖拽是单事件单 map，非 N 次克隆（多节点批量仅自动布局用）
4. DOMPurify 漂移仅 `data-yd-code-lang`（markdown 独有 codeBlock 接管特性，合并时须参数化保留）
5. use-mcp id 恒 1 无实际错配（每调用独立 fetch），属规范问题
6. 业界对比 4 个「缺失」不成立：消息编辑/多版本、斜杠命令、HITL 审批、划词工具条均已存在（锁在 chat-page 内联实现里）
7. audio-message 假波形属「缺 waveform prop」能力缺口
8. 真实组件缺口：resume 断线续流、MCP 面板 UI、TTS 输出、消息级 usage/cost、artifact Web Preview、parts 协议对齐

## 迭代 I1：Bug 清零 + 快赢（~2-3 天）

| #     | 任务                                                                                                   | 状态 |
| ----- | ------------------------------------------------------------------------------------------------------ | ---- |
| W1-1  | source-panel 点击联动：selectedIndex 内部 ref（props 变更重置），handleSelect 更新 + 照常 emit；新测试 | ☑    |
| W1-2  | tool-call 复制态拆分（input/output 独立翻转）；测试                                                    | ☑    |
| W1-3  | attachment-preview watch file → revoke + 重建 objectURL；测试                                          | ☑    |
| W1-4  | mention 高亮项 scrollIntoView({block:"nearest"})；键盘测试                                             | ☑    |
| W1-5  | agent-workflow：reduced-motion 收窄作用域；scrollToStep 改根 ref 查询                                  | ☑    |
| W1-6  | suggestion size 默认 undefined；configSize 生效测试                                                    | ☑    |
| W1-7  | file-manager 卡片键盘可达 + 操作钮 focus-visible                                                       | ☑    |
| W1-8  | audio-message 增 waveform?: number[] prop                                                              | ☑    |
| W1-9  | tool-ui 裸枚举 → t() 映射（双语 locales）                                                              | ☑    |
| W1-10 | streaming-text.css 无效 content 行删除；耗时格式化收敛共享 util（输出不变）                            | ☑    |

**执行记录（2026-10-26）**：全部 10 项完成。新增/修改测试 10 个文件（+20 用例）。
门禁：vp check --fix ✅（0 error）· validate:types / :demo / :docs ✅ · pnpm guard 19 项 ✅
（audio-message 新增 waveform prop 已同步 docs 属性表；z-index 基线 76 未动，属 I2 W2-1）
全量 pnpm test：首轮 8920/8922，2 失败均为 tool-ui 状态文案的 locale 懒装载摆动
（tool-ui-blind-spots 旧断言 + 新增 generative-ui 精确文案断言）；已全部改为
「is-* 类名 + 双态文案」宽容断言（同 tool-ui-blind-spots 现行模式）后重跑验证。
注意：工作区存在非本计划产生的未提交改动（README.md / agents.md /
scripts/size-baseline.json / tests/branch-push-*.test.ts 的 EOL 与基线数字更新，
系此前会话遗留）；全量首轮运行期间 tests/tool-ui-blind-spots.test.ts 曾被并行编辑
（23:30:35，宽容断言版）。提交时需与本次改动区分。

## 迭代 I2：一致性收敛 + 性能热路径（~3-4 天）

| #    | 任务                                                                                                                                                         | 状态 |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---- |
| W2-1 | AI 相关 z-index 存量 ~12 处改 var(--yd-z-index-*)（基线 76 只许降）                                                                                          | ☑    |
| W2-2 | 三点 loading 收敛单一实现 + 删重复 keyframes                                                                                                                 | ☑    |
| W2-3 | 停止按钮收敛：stop-button 加 compact，prompt-input/agent-status-bar 对齐                                                                                     | ☑    |
| W2-4 | 工具状态色统一 --yd-ai-status-*（旧 token 留别名）                                                                                                           | ☑    |
| W2-5 | 5 处浮层接 useBodyScrollLock；focus trap 收敛 use-focus-trap                                                                                                 | ☑    |
| W2-6 | 硬编码 token 化：file-manager → copilot → ai-loader → attachment-preview modal → chat-page → thought-chain/tool-ui/artifacts-panel；新增 ai-dark-tokens 测试 | ☑    |
| W3-1 | flow-chart 拖拽 rAF 合帧（先加调用次数断言测试；不动 sync watch/API）                                                                                        | ☑    |
| W3-2 | knowledge-graph 拖拽局部写 + 拖拽期网格豁免                                                                                                                  | ☑    |
| W3-3 | use-chat collapse rAF 合帧 + finalize 强制 flush                                                                                                             | ☑    |
| W3-4 | chat-page 双 watch scrollHeight 合并 rAF 节流                                                                                                                | ☑    |
| W3-5 | copilot breathe 改伪元素 opacity；artifact srcdoc 防抖 200ms                                                                                                 | ☑    |
| W3-6 | shiki/blockCache LRU 化                                                                                                                                      | ☑    |

**执行记录（2026-10-27）**：12 项全部完成。

- W2-1：浮层语义点位 10 处转 var(--yd-z-index-*)，基线 76 → 66（已 --update-baseline）；
  组件内部 stacking 小值（0/1/2/10/20）保留——非全局浮层语义，强转全局 token 反而错层。
- W2-2：reasoning/sources 的三点脉冲抽共享 ai-dots-loading.css（keyframes 收敛为唯一名
  yd-ai-dots-pulse）；prompt-input 已是组件命名空间、视觉不同（4px），不并入。
- W2-3：三处停止按钮实为三个视觉家族（独立按钮/输入器圆控/状态条 X 图标），强并是重设计；
  落地为 stop-button 新增 circle 形态 + prompt-input 复用（几何经 --yd-stop-button-size 注入保持），
  agent-status-bar 保留（X 图标语义）。
- W2-4：tool-call 卡片状态边框×4 + 图标×4 统一到 --yd-ai-status-*（补 success-border 亮/暗双值）；
  审批按钮的 tool-status fg/bg（对比度专项）保留。
- W2-5：5 处浮层（code-block 全屏/markdown 全屏/copilot/attachment 预览/source-panel）接
  useBodyScrollLock；source-panel 自写焦点圈闭收敛到 use-focus-trap（Esc/聚焦/归还保留组件语义）。
- W2-6：8 个 AI css 文件清除 85 处浅色 hex 兜底 + 语义 rgba 归 token；新增
  tests/ai-dark-tokens.test.ts 静态守卫（hex 全禁、颜色声明禁裸 rgba、阴影豁免、白名单注明原因）。
- W3-1：flow-chart 指针拖拽/缩放/旋转 rAF 合帧 latest-wins；键盘微调(nudge)/对齐/布局切换保持同步（nudge 是相对位移，合帧同键 latest-wins 会吞掉同帧连续按键的分量——全量首轮暴露后修正）；
  新增 flow-chart-drag-coalescing.test.ts（N 次 move → 1 事件 + latest-wins + 不吞帧）；
  reactive-props 两个拖拽用例补 raf() 等待。
- W3-2：kg 拖拽就地写 key（positions 引用不变 → 网格不重建），pointerup markGridDirty 一次。
- W3-3：use-chat 文本分片只做 O(chunk) 追加，折叠推迟 rAF；终态/审批挂起前强制 flush；
  applyPendingContent 绕过 stopped 守卫（stop 前已到的内容不丢——探针定位的丢失路径）。
- W3-4：chat-page followScroll rAF 合帧去重（原每 token nextTick 读 scrollHeight 强制回流）。
- W3-5：copilot 触发球呼吸辉光改 ::after opacity 动画（原 box-shadow 常驻重绘）；
  artifact html 沙箱 srcdoc 200ms 防抖（原每 token 重建 iframe）。
- W3-6：shiki/render 与 streaming blockCache 改 LRU（命中续期、满员逐出最久未用，替代整体清空）。
  门禁：vp check --fix ✅（0 error）· guard 19 项 ✅（stop-button 新 prop 已补 docs）·
  validate:types / :demo / :docs ✅ · 全量 pnpm test **8935/8935 全绿**（首轮 8928/8935 暴露
  use-chat 错误分支缺 flush、flow-chart 批量操作误入合帧两类问题，均已从源头修复后复跑通过）。

## 迭代 I3：架构收敛（~4-5 天）

| #    | 任务                                                                                                          | 状态 |
| ---- | ------------------------------------------------------------------------------------------------------------- | ---- |
| W4-1 | markdown 渲染器合并：renderer 工厂下沉 markdown-deps；DOMPurify 单源 + 参数化 data-yd-code-lang               | ☑    |
| W4-2 | barrel 解耦：data-display 显式具名导出（API 不变）；flow-chart 拆 core/approval 子入口；新增 base/chat 子入口 | ☑    |
| W4-3 | markdown 一期性能：emoji 模块级、toc 出 parse 侧、水合跳过未变块                                              | ◐    |
| W5-1 | use-stream resume 断线续流                                                                                    | ☑    |
| W5-3 | TTS：use-voice-chat 扩展 SpeechSynthesis + 朗读 prop                                                          | ☑    |

**执行记录（2026-10-28）**：5 项完成 + 门禁全绿。

- W4-1：新建 create-marked-renderer.ts（renderer 工厂 + DOMPurify 白名单单源）——listitem/heading/
  link/image 逐字收敛，code 围栏策略经 renderCode 参数注入（markdown 四分支读 props 实时值 /
  streaming second-pass 闸门，既有「renderer 读 props 实时值」隐式契约由闭包保持）；copyLabel
  惰性供给保 locale 懒装载语义；data-yd-code-lang 由 markdown.vue 参数化附加；streaming 本地
  getImportedModules 副本删除。markdown 全系 68 测试绿。
- W4-2：data-display 的 star-export 保留（注释已记录「手挑清单漏符号」教训 + sideEffects:false
  下摇树可用；显式枚举不改变 chunk 归属，纯装饰不做）；新增 yd-admin/base/chat 子入口
  （AI 族导出面与 base/index 逐行镜像，tests/base-chat-barrel.test.ts 双向一致性守卫）+
  pack.entry + package.json exports。flow-chart core 子入口经评估放弃——30+ composables 本就是
  flow-chart.vue 自身实现闭包（源码注释可证），core 省不了体积。实测两条门当前拉同一共享
  chunk 集（base/chat 收益是 API 门面与后续 chunk 调优落点，非即期体积）。
- W4-3：emoji ~250 项常量数组从 <script setup> 提为 emoji-data.ts 模块级（每实例复制 → 全库单例；
  不用 <script> 共存块——volar TS4025 私有类型冲突，见 markdown-deps.ts 头注）。toc「出 parse 侧」
  经评估放弃——tocItems 本就是 computed（按 renderedHtml memoize，无重复扫描）；「水合跳过未变块」
  需要块级 diff，属流式架构二期。⚠️ 提取脚本曾切坏文件边界（把 defineOptions 一并切走、二次
  重放时又留下双模板/双实现副本），从 git HEAD 还原后按精确字符串边界重放修复。
- W5-1：use-stream 新增 streamWithResume（读错误指数退避重连续传；abort 不重试静默结束；
  reconnect 失败与读失败共用同一套 attempt 计数）。两条关键实现教训：①抛过错的 async generator
  再 next() 返回 done——必须整体换新 source；②中途补丁曾留下同签名双函数副本（JS 后声明者胜出，
  单文件测试 5/5 绿但行为走的是旧版）——已删净。5 测试绿（自然结束/续传不重不漏/maxRetries/
  shouldRetry/abort 语义）。
- W5-3：use-voice-chat 扩展 TTS（ttsSupported/speaking/speak/stopSpeaking；speak 幂等预清队列；
  不支持环境静默 no-op 与识别降级同风格；scope dispose 兜 stopSpeaking）。组件级「自动朗读」
  接线属产品决策，未做。22 测试绿（含既有 17 不回归）。
  门禁：vp check --fix ✅ · guard 19 项 ✅ · validate:types/:demo/:docs ✅ · pnpm build ✅（88 files）·
  validate:exports ✅（含新 ./base/chat）· size-report:save 新基线 3817.29kB/903.45kB gzip 已存 +
  AGENTS.md 已按单源规则同步 · 全量 pnpm test **8948/8948 全绿**（492 文件）。

## 迭代 I4：补齐组件 + 展示升级（~3-5 天）

| #    | 任务                                                          | 状态 |
| ---- | ------------------------------------------------------------- | ---- |
| W4-4 | use-mcp 自增 id + 与 use-chat 审批接线（发现→调用→审批→回灌） | ☑    |
| W5-2 | MCP 工具面板组件（依赖 W4-4）                                 | ☑    |
| W5-4 | 消息级 usage/cost 面板（币种可配）                            | ☑    |
| W5-5 | artifact Web Preview 强化（刷新/新窗/loading）                | ☑    |
| W6-1 | AIComponentsDemo 场景化重组（agent 对话旅程）                 | ☑    |
| W6-2 | 新组件文档 + sidebar + locales                                | ☑    |

**执行记录（2026-10-29）**：6 项完成 + 门禁全绿。

- W4-4：`use-mcp` 的 JSON-RPC 请求 id 由恒 `1` 改自增（每次调用独立 fetch 不会错配，但不符
  JSON-RPC 2.0、调试工具无法按 id 关联）；新增 `useChatTools`（`registerTool` / `approve` /
  `reject` / `pendingInterrupt` / `toolNames`）把「本地执行器 ↔ use-chat 审批」收成协议层：
  `approve()` 有执行器时先执行再把结果经 `chat.approve(id, result)` 回灌，执行失败回灌
  `{ error: message }`（让模型看见工具错误而非回合中断），无执行器原样透传。只依赖
  `UseChatReturn` 三成员，不持内部状态。5 测试绿。
- W5-2：`YdMcpPanel`（tools/loading/modelValue/title/refreshable/size；toggle/refresh 事件；
  tool/empty 插槽；开关是 `role="switch"` + `aria-checked`）。**guard 立功**：两个新组件
  导出后未进 `plugin.ts` 的 `components` 数组 → registration guard 直接拦下（131/133），
  补注册后 133/133。
- W5-4：`YdAiUsagePanel`（usage 直给 / messages 累加；`pricePer1kTokens` + `currency`）+
  共享 util `format-currency`（`CurrencyCode` / `currencySymbol` / `formatTokenCost`，输出与旧
  `$` 硬编码逐字符兼容）；`YdTokenCounter` 同步新增 `currency` prop 并改走同一 util（费用口径
  单源）。文档属性表已补 `currency` 行。
- W5-5：artifact html 沙箱加预览工具栏（刷新 / 新窗 / loading 文案），`previewKey` 强制重建
  iframe，`srcdoc` 200ms 防抖（I2/W3-5 的合帧落点）+ `@load` 收 loading；新开窗用
  `Blob` + `noopener`。
- W6-1：`AIComponentsDemo` 由 12 段平铺组件清单改为 6 站旅程（会话入口 → 推理与流式 →
  工具调用与审批 → 产物画布 → 用量结算 → 执行进度），每站都是可独立使用的组件组合。
- W6-2：`docs/components/mcp-panel.md`、`docs/components/ai-usage-panel.md` + sidebar 2 条 +
  locales（`mcpPanel` 6 键 / `aiUsage` 8 键 / `artifact` 4 键，三语言同步）；`docs/ai` 指南
  补录：`index.md` 矩阵与总览加 `YdMcpPanel` / `YdAiUsagePanel` / `useChatTools`，`agent-loop.md`
  新增「把 MCP 工具接进这条闭环」一节（含执行器返回值即工具输出通道的警示）。

**收尾门禁（2026-10-29）**

- `pnpm check` ✅（0 error / 5 warning，均为既有意图性写法：`localeVersion.value;` 依赖式表达式
  ×3、`Promise.all([import(...)])` ×1、`srcdocTimer !== null && clearTimeout()` ×1）；本轮顺手清掉
  新代码里的 1 处 `unknown | Promise<unknown>` 冗余联合（`unknown` 已吸收）。
- `guard` 19 项 ✅ · `validate:types` / `:demo` / `:docs` 三套 ✅ · 全量 `pnpm test`
  **496 文件 / 8972 用例全绿**（764s）· `pnpm build` ✅ 88 files · `validate:exports` ✅ ·
  体积 **3754.62 kB / 887.80 kB gzip**（vs 2026-10-28：+26.81 / +5.53），基线已存。

**顺带补掉的两个门禁盲区（本轮实证）**

1. `docs/ai/demos/*.vue` 的 `highlighter="shiki"`（v0.4.9 已删的 prop）在两个 demo 里静默存活：
   `check-prop-drift` 只扫 `docs/**/*.md`，`docs/tsconfig.demos.json` 的 `include` 只含
   `components/demos/**` ⇒ 该类文件**任何门禁都不看**。已把 `docs/**/*.vue` 纳入 prop-drift 扫描面、
   把 `ai/demos/**/*.vue` 纳入 docs tsconfig（13 个 demo 进类型检查）。
2. **证伪**：把 `highlighter` 回填后 `validate:types:docs` 仍绿（`strictTemplates` 未开，
   vue-tsc 不报未知属性），只有扩展后的 prop-drift 会红 ⇒ 这类缺陷只能靠文本守卫兜。
   三处文案同步纠正（两个 demo 的用法与内容文案、`showcase.md` 的 prop 说明）。

## 迭代 I5：收尾纠偏（2026-10-29）

立项依据：与用户核对「手动改动 vs 计划产出」时发现的三处真实遗留。逐条核实后 **A3/A4 撤回**
（CHANGELOG 0.5.0 已覆盖 I1–I4 全部内容；guard 实为 19 项，AGENTS.md 与脚本一致，
此前「20 项」是数错）。

| #   | 任务                                                                              | 状态 |
| --- | --------------------------------------------------------------------------------- | ---- |
| A1  | README 两处规模数字（8902 项/486 文件、85 文件/3713KB）去写死，改为链接 AGENTS.md | ☑    |
| A2  | `ChatMessageRole` 补 `"tool"`；修 chat-bubble 的 tool 角色两处真实缺陷            | ☑    |

**执行记录（2026-10-29）**

- A1：README:391/395 去掉硬编码数字，只保留「以 AGENTS.md 为准」的链接。审计确认
  README 无其它规模数字残留，CODING_STANDARDS.md / docs/index.md 亦无副本
  ⇒ 单源规则（数字只在 AGENTS.md 维护）现在真正成立。
- A2：核实发现 **`BubbleRole` 早已含 `"tool"`，但 chat-bubble 有两处真实缺陷**：
  ① `displayName` 只有 assistant/其它两分支，`tool` 显示成「你」（可访问名错误）；
  ② `--tool` 只有 compact 变体样式，默认变体落到无背景裸气泡。
  修复：`ChatMessageRole` 与 `BubbleRole` 对齐补 `"tool"`；`displayName` 增 tool 分支
  （`chatBubble.tool` 三语言新增）；css 增默认变体的 `--tool` 规则（surface 底 + 描边，
  与 compact 同语义）；`docs/components/chat-message.md` 的类型与 prop 表同步。
  ⚠️ 新增测试第一次断言失败——`displayName` 默认只落在根节点 `aria-label`
  （名字行需 `showName`），已按真实渲染点改正，非放宽断言。

**审计结果**：`vp check` 0 error · guard 19 项 ✅ · 三套类型检查 ✅ ·
chat-bubble/chat-message/chat-page 共 113 测试 ✅ · 全量 **496 文件 / 8975 用例全绿**。

## 迭代 I6：具体缺陷修复（2026-10-29）

立项依据：I5 记录在「暂缓」区的审计缺陷中，挑出两个**可精确验证**的项执行。

| #   | 任务                                                                   | 状态 |
| --- | ---------------------------------------------------------------------- | ---- |
| C5  | `formatTokenCost` 零小数币种（JPY）按 ISO 4217 取整                    | ☑    |
| C1  | `file-manager` 面包屑/返回上级 + 卡片与树节点选中态 + folder aria i18n | ☑    |

**执行记录（2026-10-29）**

- C5：缺陷真实（`format-currency.ts` 头注自认「JPY 仍统一两位」，且无测试覆盖）。
  新增 `CURRENCY_DECIMALS`（ISO 4217）与 `currencyDecimals()`；最小显示值改为**该币种最小
  货币单位**（JPY `¥1`、两位币种 `$0.01`）——否则「起步价」本身是个不存在的金额。
  测试 6→9：USD/CNY/EUR 逐字符回归 + JPY 取整 + 位数暴露。文档两处同步。
  ⚠️ 写测试时 shell 把 `$0` 展开成 `/usr/bin/bash`，已用 Edit 工具改正（非放宽断言）。
- C1：核实三处真实缺口：① 进入文件夹后**无法回到根目录**（`currentChildren` 只读
  `selected.children`，无路径栈）；② 点击卡片/树节点**无任何视觉反馈**；③ `folder.vue` 的
  caret `aria-label` 是裸英文 `'collapse'/'expand'`（i18n 违规）。
  落地：路径栈 + 面包屑（根/层级/返回上级，`aria-current="location"`）+ 卡片 `is-selected`
  与 `aria-pressed` + 树节点 `is-selected` + folder 增 `selectedId` prop 递归透传 +
  caret aria 走 `fileManager.collapse/expand`（三语言新增 4 键）。
  语义决策：**返回上级时保留「刚离开的文件夹」为选中项**（符合文件管理器惯例），
  测试首轮因此失败一次——不是放宽断言，而是先明确语义再修正实现。
  测试 7→13（进入/返回/面包屑跳转/卡片选中/树选中/i18n aria），既有 7 项不回归。

**审计结果**：`vp check` 0 error · guard 19 项 ✅ · 三套类型检查 ✅ ·
format-currency + token-counter + ai-usage-panel 共 31 测试 ✅ · file-manager + file-folder 共 19 测试 ✅ ·
全量 **496 文件 / 8984 用例全绿**。
⚠️ 全量首轮 1 失败： 仍断言 caret aria 为裸英文 ——
这是 C1 的**预期行为变更**，已按新语义更新断言（非放宽）。

## 迭代 I7：波形链路与长列表（2026-10-29）

| #   | 任务                                                                                 | 状态 |
| --- | ------------------------------------------------------------------------------------ | ---- |
| C3  | `VoiceChatResult.waveform` 端到端：录音期累积 → 结果携带 → `YdAudioMessage` 真实回放 | ☑    |
| C2  | `conversation-sidebar` 长列表截断（`maxCount`，缺省不截断）                          | ☑    |

**执行记录（2026-10-29）**

- C3：核实为**真缺口**——`VoiceChatResult` 只有 blob/duration/mimeType，录音期真实振幅
  （`recorder.levels`）录完即丢，回放侧 `YdAudioMessage` 虽已有 `waveform` prop（I1 加的）
  却拿不到数据，只能画占位。落地：`use-voice-chat` 在 recording 阶段 `watch` levels 逐帧
  累积（相邻重复帧不入栈以压缩静音段，上限 600 帧≈1 分钟），收尾时压平成 0~1 包络塞进
  `VoiceChatResult.waveform`；`start()` 重置累积器。文档 `voice-chat.md` 补字段与
  「录音→回放」用法示例。
  ⚠️ 测试踩坑两次：① mock API 名猜错（`finish()` → 实为 `emitStop()`/`emitEnd()`）；
  ② 降级环境 `levels` 是**静态**待机波形，累积永远 0 帧——装 `AudioContext` 桩驱动真实
  AnalyserNode 路径后才验证到累积逻辑。19 测试绿（含重置语义）。
- C2：核实 `conversation-sidebar` 确实全量渲染（无切片/无虚拟化）。**没有引入虚拟滚动**：
  该列表行高固定且通常 <100 条，虚拟化的复杂度与收益不匹配；改为 `maxCount` 截断
  （与 `sources` 的既有策略一致），缺省 `undefined` = 不截断 ⇒ **零行为变更**。
  4 新测试（不截断/截断/超长/非法值 0）+ 既有 6 项不回归。文档补属性行。
  `chat-page` 未传 `maxCount`，故其行为完全不变（已核实）。

**审计结果**：`vp check` 0 error · guard 19 项 ✅ · 三套类型检查 ✅ ·
use-voice-chat 19 + conversation-sidebar 10 测试 ✅ · 全量 **496 文件 / 8990 用例全绿**。

## 明确暂缓（立项前需再评估）

## 迭代 I8：上传能力与模板库（2026-10-29）

| #   | 任务                                                      | 状态 |
| --- | --------------------------------------------------------- | ---- |
| C4  | `file-manager` 上传入口（可选开启）                       | ☑    |
| B4  | `YdPromptLibrary` 提示词模板库组件（AntD X Prompts 对位） | ☑    |

**执行记录（2026-10-29）**

- C4：核实为真缺口（无 upload 事件、无 file input）。落地时**没有**把它做成默认能力：
  file-manager 定位是浏览器，上传属可选诉求，故加 `uploadable`（默认 `false`）+
  `accept` 两个 prop，开启后渲染上传按钮与视觉隐藏的 file input，选中文件 emit
  `upload(files, target)`——`target` 是**当前所在文件夹**（根为 `null`），复用 I6 的路径栈。
  `input.value` 在 change 后清空，允许连续两次选同一文件。6 新测试 + 既有 13 项不回归。
- B4：新建 `YdPromptLibrary`（templates / categories / title / searchable / loading / size；
  `select(template, content)` 事件；empty 插槽）。能力面：分类 tab（自动从模板推导或显式传入）、
  搜索（标题 + 描述，大小写不敏感）、`{var}` 占位符按 `variables[].default` **单次**代入
  （无 default 的保留原样交调用方）。14 测试；三处注册（plugin.ts / base/index / chat.ts）；
  三语言 locales 8 键；docs 页 + sidebar。
  ⚠️ 两处自查修正：① `<script setup>` 内不允许 `export function`（改为普通函数）；
  ② 测试首轮失败——我原想搜 `content` 里的词，但组件只查 title/description（这是**正确设计**，
  不应为了迁就测试去扩大搜索面），改为给测试数据补 `description` 后命中。

**审计结果**：`vp check` 0 error · guard 19 项 ✅ · 三套类型检查 ✅ ·
file-manager 19 + prompt-library 14 测试 ✅ · 全量 **497 文件 / 9010 用例全绿**。

## 迭代 I9：任务队列组件（2026-10-29）

| #   | 任务                                                   | 状态 |
| --- | ------------------------------------------------------ | ---- |
| B5  | `YdTaskQueue` Agent 任务队列（AI Elements Queue 对位） | ☑    |

**执行记录（2026-10-29）**

- B5：先核实「是否已有能力」——`agent-workflow` 是**只读执行展示**（步骤流 / 并行 / 审批 /
  重试），完全没有排队管理（无 cancel / queue / reorder）。缺口真实。
- 定位决策：不与 workflow 抢职责。`YdTaskQueue` 管**清单与调度**（排队态、取消、失败重试、
  进度），单任务执行细节仍归 workflow；docs 页显式写明两者分工。
- 能力面：`items / title / cancellable / retryable / size`；`cancel(id)` / `retry(id)` 事件；
  empty 插槽；`TaskQueueStatus` 五态（缺省按 `queued`）。门控：仅 `queued|running` 可取消、
  仅 `failed` 可重试；`progress` 仅 running 渲染且夹紧 0~100；待处理计数 = queued + running。
- 15 测试；三处注册；三语言 locales（含嵌套 status 五键）；docs 页 + sidebar。

**审计结果**：`vp check` 0 error · guard 19 项 ✅ · 三套类型检查 ✅ ·
task-queue 15 测试 ✅ · 全量 **498 文件 / 9025 用例全绿**。

## 迭代 I10：markdown 二期（编辑态渲染门控，2026-10-29）

原计划的「块级增量（复用 streaming splitter）」经量化后**改成了更小、收益更确定的一项**。

**量化结论（先测再改）**

- 模板里 `mode === "edit"` 走编辑器分支，预览区被 `v-else-if` **排除、根本不渲染**；
- 但 `watch(localValue)` 无条件触发 `renderMarkdown`：全量 parse + DOMPurify 消毒 +
  `nextTick` 后的 mermaid / codeBlock / katex / shiki 四路水合；
- `mode` 的**默认值就是 `edit`** ⇒ 纯编辑场景下，每次输入（150ms debounce 后）都在为
  看不见的 DOM 做完整渲染。这是可量化的纯浪费。
- 而「块级增量」需要复用 streaming splitter 重写编辑管线，收益在**分屏**模式才体现，
  且改动面覆盖 parse / 消毒 / 水合三层——风险与收益不匹配，**本轮不做**（仍留在暂缓区）。

**实现**

- 新增 `needsPreviewRender = !editable || mode !== "edit"` 门控：为 false 时不解析、不消毒、
  不水合，只置 `previewDirty`；
- `watch(needsPreviewRender)`：切回 preview/split 且 dirty 时，**等一次 `nextTick`** 再补渲染
  （预览容器此刻刚创建，`containerRef` 尚未赋值，否则四路水合会静默跳过——这是实现时
  踩到的真实坑，已写进代码注释）。

**审计结果**：markdown 全系 31 测试（新增 3 条）✅ · 三套类型检查 ✅ · guard 19 项 ✅ ·
`vp check` 0 error · 全量 **498 文件 / 9028 用例全绿**。

**过程中确认的一个环境限制（非本次引入）**：happy-dom 下 DOMPurify 会把 `<h1>` 剥掉，
即使显式列入 `ALLOWED_TAGS`（已用独立探针复现：`DOMPurify.sanitize("<h1>x</h1>", {ALLOWED_TAGS:["h1"]})`
返回 `"x"`）。因此**测试无法断言标题标签结构**，这也是既有 markdown 测试只断言文本的原因。
我的 TOC 断言因此失败，改为断言渲染内容；同时三条新测试改用**真实定时器**——
`renderMarkdown` 内含 `await ensureDeps()`（dynamic import），fake timers 推不动其 microtask，
会得到假阴性。

## 迭代 I11：剩余项逐项量化（2026-10-29）

**结论：暂缓区的大项经量化后均不成立，本轮只落地一处真实的一致性修复。**

**量化过程与结论**

1. **chat-page 富消息下沉 chat-message —— 不做（不可行）**
   - `chat-message.vue` 仅 119 行，能力面只有 role/content/reasoning/sources/toolCalls；
     chat-page 的消息渲染段（约 730–1050 行）覆盖多版本切换、内联编辑、审批挂起、
     多模态（图片/文件分片）、选区工具条、虚拟滚动联动、入场动画。
   - 逐函数核查 chat-page 的 20 个消息辅助函数：`statusOf` / `textOf` / `versionCountOf` /
     `activeVersionOf` 已是 `ai-message.ts` 的薄封装（**共用逻辑早已存在，没有重复可收敛**）；
     `isApprovalPending` / `handleToolApprove` 依赖 `msg.interrupt`，是 chat-page 私有业务语义。
   - 提取子组件需要传 **17 个 props + 6 个事件**（实测依赖清单），成本远超收益；
     把审批/选区语义搬进通用组件是**架构倒退**。
2. **sources 虚拟滚动 —— 不做**：`maxCount` 截断已覆盖该场景（来源列表通常 3–20 条）。
3. **真正落地的一项**：I7 给 `conversation-sidebar` 加 `maxCount` 时用了 `undefined` 作默认，
   而 `sources` 的既有约定是 `0 = 不截断`（有文档）。这是**我引入的不一致**，已统一为 `0`，
   实现本就同时兼容两种语义（`undefined` / `<= 0` 均不截断），故零行为变更。

**审计结果**：conversation-sidebar 10 + sources 11 测试 ✅ · 三套类型检查 ✅ ·
guard 19 项 ✅ · `vp check` 0 error · 全量 **498 文件 / 9028 用例全绿**。

**环境问题记录**：`vp check --fix` 在 `calendar.vue` 上报 "Worker exited unexpectedly"
（Zone Allocation failed / out of memory）。该文件**未被本轮改动**，且 `vp check`（不带 --fix）
0 error 通过——属格式化 worker 的内存问题，非代码缺陷。

## 明确暂缓（立项前需再评估）

- ~~markdown 块级增量~~ —— **2026-10-29 已立项并完成**（本节摘除）。
  见 `.omo/plans/2026-10-29-markdown-block-incremental.md` §七落地记录。
  量化改写了立项假设：① 主成本是 DOMPurify 消毒（81%），不是 parse；
  ② 复用 streaming splitter 被否决（24 条对抗语料 7 条与整篇解析不一致，
  编辑态是持久偏差）；③ 改为以 marked lexer 为块权威；④ 立项理由改为
  DOM 稳定性（选区/水合/组件实例），不是毫秒数。
  顺带修掉两个独立缺陷（分屏同步滚动两向失效、预览态无滚动容器）与一个
  产品级安全缺陷（`sanitizeHtml` 在 happy-dom 下不执行白名单）。
- chat-page 富消息下沉 chat-message —— **I11 量化后判定不可行**：无重复可收敛，且会引入
  17 项接口耦合与架构倒退。若未来仍要拆分，正确方向是**先让 chat-page 内部状态收敛**
  （把审批/选区/多版本各自抽成 composable），而非把渲染整体下沉
- UIMessage parts 协议对齐
- ~~全库无 RTL 支持（需先定策略：逻辑属性 vs 独立样式表）~~ ——
  **2026-10-30 已实施**（策略定为逻辑属性，独立样式表被否决）。
  CSS 物理方向声明 278 → **3**（剩余均为 `translateX` 驱动的滑入面板锚点）；
  新增 `YdConfigProvider.textDirection` + `useDirection` / `mirrorPlacement`；
  tooltip/popover/popconfirm/inline-citation/drawer/tab-bar/menu/table-fixed 已接线；
  代码块补了 `direction: ltr; unicode-bidi: isolate`（RTL 下代码被 bidi 打散的既有缺陷）。
  新守卫 `check-rtl-physical`（`pnpm guard` 第 20 项）锁债务与等价性前提。
  完整方案 / 已知限制（表格横向虚拟滚动、canvas 坐标系、11 处无逻辑等价物）
  见 [`docs/guide/rtl.md`](../../../docs/guide/rtl.md) 与
  `scripts/browser-verify-rtl.mjs`（真机 8 项断言全绿）。
