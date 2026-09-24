# AI 组件 P0 正确性修复计划（第一批）

> **来源**: 2026-09-19 AI 组件全面对标分析（对标 Trae/Qoder/CodeBuddy、Ant Design X、Vercel AI Elements、assistant-ui）。
> **定位**: 只修正确性缺陷与实证 bug，不含 P1 体验项（块级流式渲染、shiki、Agent 闭环另立计划）。
> **状态标记**: ✅ 完成 / ⏳ 待执行 / 🤔 需决策
> **验证**: 每项修复须带回归单测；批次收口跑 `vp check` → `vp test` → `vp pack` → `validate:exports` → `validate:types`。
> **核实记录**: 子调研中「streaming-markdown `highlightCode` 模块级共享污染」一项**核实不成立**（位于 `<script setup>` 内，per-instance），已剔除；其余各项均经源码逐行验证。

## R1. 一行级速修（低风险，先行）— ✅ 完成（2026-09-19）

- **R1.6（执行中新发现，前批「优化」commit ae6f8b6 引入的既有回归）— ✅**：`tests/artifact.test.ts` 版本 diff 三条 + `tests/data-display/artifacts-panel.test.ts` 滑杆一条在 HEAD 上即红。根因：diffResult 在 versionIndex=0 时自比对；uncontrolled 模式 activeId 无内部回退态致切 tab 不生效。修复：diff 固定对比最新两版（与滑杆解耦）+ `innerActiveId` 回退；两份 artifact 测试 12/12 转绿。

- **R1.1 Artifact markdown 预览恒空**
  - 现状：`src/components/data-display/artifact/artifact.vue:58` 向 YdMarkdown 传 `:content`，但 YdMarkdown 只认 `modelValue` → type=markdown 的预览永远空白。
  - 方案：改 `:model-value="content"`；artifact 自身 `update:content`  emits 链保持。
  - 验收：单测断言 markdown 类型 artifact 渲染出内容节点。
- **R1.2 单步时间线 left:NaN%**
  - 现状：`agent-workflow.vue:483` `index/(steps.length-1)`，length=1 时 0/0=NaN，节点 dot 定位失效。
  - 方案：length<=1 时返回 `left:50%`（或 0%）。
  - 验收：单步 steps 渲染无 NaN 样式。
- **R1.3 mention 调试日志残留**
  - 现状：`src/components/base/mention/mention.vue:131,138` `console.log("DBG1/DBG2 ...")`。
  - 方案：删除。
- **R1.4 全局 `.fade-enter/leave` 未命名空间且两处重复定义**
  - 现状：chat-page 相关 css 中裸类名 `.fade-enter-active` 等会泄漏污染宿主应用，且重复。
  - 方案：收敛为 `yd-fade-*` 命名空间前缀（或改用 `<Transition>` name 与 ns 对齐），两处合一。
  - 验收：`grep -rn "^\.fade-" src/` 为零；暗色/主题切换视觉回归。
- **R1.5 历史消息误入流式态**
  - 现状：`chat-page.vue:635` `:streaming="streaming && !!msg.reasoning"` —— 只要全局 streaming 为真，**所有**带 reasoning 的历史消息的 Reasoning 都进入流式态（光标闪烁、自动展开）。
  - 方案：条件追加「是末条 assistant 消息」（如 `msg.id === lastStreamingId` 或 `index === visibleMessages.length - 1 && msg.role === 'assistant'`）。
  - 验收：单测：两条含 reasoning 的历史消息 + streaming=true 时仅末条 `streaming` prop 为真。

## R2. 流式数据层断流修复（use-stream / use-chat）— ✅ 完成（2026-09-19）

> 落地备注：R2.1 以 `reader.cancel()` 直连实现（use-stream 不发 fetch，signal 透传点不存在，由调用方 fetch 自理）；`onUnmounted` 同步走 abort。R2.3 双闸（updateAssistant 守卫 + 循环 break）。既有 stop 测试原依赖「stop 后仍写入」才通过，已修正时序并注释说明。新增 5 条回归测试；全量 7177 绿。

- **R2.1 abort 无法真正断流**
  - 现状：`use-stream.ts:128-130` 创建 AbortController 但 signal 从未传给 fetch/reader；`abort()` 只置 `isAborted`，挂起的 `reader.read()` 不中断，生成器继续吐 chunk。
  - 方案：abort 时调用 `reader.cancel(reason)`（需将 reader 提到闭包可见作用域）；`isAborted` 在每轮 read 后检查；`finally` 中 cancel 兜底。signal 关联 fetch 的部分由调用方 `XRequest` 承接，需检查 `use-stream` 的 fetch 入口是否透传 `options.signal`。
  - 验收：单测（mock ReadableStream）：abort 后生成器不再 yield 且迭代自然结束。
- **R2.2 SSE 尾部 buffer 每轮提前 flush**
  - 现状：`use-stream.ts:162-168` flush 块位于 `while(true)` 循环**内部**——每个网络分片到达后都把半条事件（如 `data: {"content":"ab`）当完整 payload 解析，输出撕裂/乱码 chunk。
  - 方案：flush 移到 `done` 之后（循环外、finally 前）仅执行一次；解析失败走既有 `safeJson` 容错并计数上报 dev 警告。
  - 验收：单测：故意按字节切碎多行 SSE 事件流，产出 chunk 序列与整体喂入完全一致。
- **R2.3 stop() 后 consumeStream 继续写消息**
  - 现状：`use-chat.ts:301-305` stop 仅 abort + 置 isStreaming=false；`consumeStream` 的 `for await`（198 行）无退出条件，依赖 R2.1 修复后流自然结束。
  - 方案：加 `stopped` 标志，`for await` 循环体内先检查后写；stop 时保留已到达内容并（可选）标记消息 `status:'aborted'`。
  - 验收：单测：stop 后消息内容不再变化、isStreaming 为 false、无新增 error。

## R3. 虚拟滚动缓存失效 — ✅（2026-09-19 落地）

- 现状：`use-chat-scroll-virtual.ts:29` `heights` Map 按**索引**缓存行高，删除/前插/切换会话后索引错位 → padding 计算错、视口跳动；全文无 clear/位移逻辑（切换会话仅记忆恢复 scrollTop）。
- 方案：改为按 `key`（消息 id）缓存行高，索引仅作查询入口（heightsByIndex 派生）；至少在「列表长度变化且非纯尾部追加」时清空重测。滚动窗口 startIndex/endIndex 的 O(n) 遍历顺手改前缀和 + 二分（与 R3 同一文件，合并做）。
- 验收：单测：中间删除一条后 padding 无错位；切换会话高度缓存不残留；>virtualThreshold 场景渲染窗口正确。
- **落地说明**：
  - 新增 `keys` 可选项（`Ref<readonly VirtualItemKey[]>`），`cacheKeyOf(index)` 无 keys 时退回索引，公开 API 与 `_heights` 契约不变（向后兼容）。`YdChatPage` 已接入 `keys: computed(() => allMessages.value.map(m => m.id))`，与 `bindItem` 的绝对索引一致。
  - 前缀和改为 `prefix` computed（count/keys/measuredVersion 变化才重建 O(n)），`startIndex/endIndex` 走 `indexAtOffset` 二分（O(log n)）；`topPad/bottomPad` 直接查前缀和。
  - 切会话未清空 Map：旧 key 条目与新 key 不匹配自然回落估算高度（回归测试覆盖），残留仅为内存占用、不影响正确性；ResizeObserver 回调同改为按 key 写入。
  - 流式占位改写（末条 id → `'streaming'`）会使该条 key 变化 → 丢弃旧高度重测，符合预期。
  - 回归测试 6 例（删除位移/前插/切会话估算/二分等价线性/topPad 一致/无 keys 兼容），全量 7183 绿。

## R4. 双气泡实现收敛 + 类型统一 — ✅ 已裁决（2026-09-19，见 ai-optimization-master-plan.md Phase 0）；R4a 已落地

- **裁决**: 采用拆分方案。**R4a 类型统一**留在本批（chat-page Message → 收敛 `AiChatMessage` + File/AiFileItem 适配函数，不动模板样式，非破坏）；**双气泡合并 + Sidebar/Attachment 复用**移至主计划 **R10**，与消息渲染原语化一次重构完成，避免 chat-page 改两遍。
- **R4a 落地说明（2026-09-19）**：
  - `chat-page.vue` 内联 `interface Message` 删除，改为 `type Message = AiChatMessage`（`import type` 自 `composables/use-chat`），props/模板/样式零改动；role 兼容扩至 system/tool（放宽输入为非破坏）。
  - `use-chat.ts` 新增 `toAiFileItem(file)` / `toAiFileItems(files)`（File → `{name,size,type}`，url 由调用方按上传结果补填），经 `composables/index.ts` 与包入口 `export *` 自动导出。
  - `chat-page/index.ts`、`base/index.ts` 导出 `ChatPageMessage`（= `AiChatMessage`）类型别名，消费方无需自行拼类型。
  - 契约锁定测试：`#message` 插槽透传完整对象（files/usage 不丢）、导出 JSON 仍收窄为 `{role,content}`、system 角色消息可渲染；adapter 3 例。共 6 例新增，全量 7189 绿。双气泡合并仍留 R10。

- 现状：
  - `chat-page.vue:36` 内联 `Message`（role 仅 user/assistant、附件是 `File`、`size?: string`）与 `use-chat.ts` `AiChatMessage`（含 system/tool、`AiFileItem`）两套契约并存，消费方需手动转换。
  - `chat-page.css:283-389` 自带一整套 `__message-bubble` 样式（含对 `.yd-markdown` 的深层覆盖），完全绕开 `YdChatBubble/YdChatMessage`；色值/排版三处重复。
  - `YdConversationSidebar`、`YdAttachmentPreview` 库内零引用（chat-page 侧栏、prompt-input 附件条各自重写）。
- 方案（存档，执行以主计划 R4a/R10 为准）：
  - **A（推荐）**：chat-page 的 Message 类型直接 alias/extends `AiChatMessage`（保留 `File` 附件则统一收敛为 `AiFileItem | File` 的适配函数）；默认消息渲染改为组装 `YdChatMessage`（它已聚合 Reasoning/Bubble/Markdown/Sources/ToolCall/Feedback），删除 chat-page 自有气泡样式；chat-page 内部改引 `YdConversationSidebar`/`YdAttachmentPreview`，消灭三份重复。
  - B（保守）：仅统一类型 + 给两套气泡建共享 token 层，组件合并推迟到 P1「原语化重构」批。
- 决策点：A 涉及 chat-page（824 行）模板重排与既有 45 条测试回归，工作量约为其余所有项之和；是否本批吃下。
- 验收：`#message` slot 外部覆盖契约不变；demo 页 workspace/default 两布局视觉回归（浏览器实测）；类型层 `Message` 单一来源；grep 无第二套 bubble 样式。

## R5. 附带决策项（非 bug，行为设计）— ✅ 已处置（2026-09-19）

- **R5.1 Upload 假上传**：`upload.vue:352` 无 `customRequest` 时 `setTimeout(1000+random*2000)` 直接置 success。作为组件库这是「演示行为」，AI 附件场景会误导接入方。建议：默认改为不发请求、置 error 并 emit 明确警告（或 prop `mockUpload` 显式开启），README 补充。
  - **落地（2026-09-19）**：默认置 `error` + `errorMessage`（新 i18n key `upload.noUploadHandler`，zh/en 双更）+ `console.warn`；新增 `mockUpload`（默认 false）保留旧演示路径；demo 两处补 `:mock-upload="true"`；`docs/components/upload.md` 重写。**破坏性变更，按 R24 计入 0.3.0 清单**。附带发现：`action` 为死 prop（从未接入请求逻辑），props 文档标注弃用，处置归 R11。
- **R5.2 feedback-buttons 与 message-actions 的 copy/regenerate 重复**：保留两套（消费场景不同）还是 message-actions 复用 feedback-buttons 基元？本批仅记录，不动。→ 已归主计划 R11。
  - **裁决与落地（2026-09-20，主计划 R11-2）**：选**第三条路**——抽内部共享基件
    `YdAiActionButton`（图标按钮）+ `YdAiFeedbackPanel`（反馈浮层）+ 组合式 `useCopyAction`，
    两者改由基件渲染、几何以 prop 传入。理由：两者按钮几何实际不同（28px/14px/4px 圆角
    vs 32px/16px/6px 圆角），而 message-actions 正被 chat-page 使用，
    让 message-actions 整体复用 feedback-buttons 会产生**可见视觉变化**。
    message-actions 另补反馈入口（`showFeedback`，默认 false）。详见主计划 R11-2。
- **R5.3 chat-page `aria-live` 穿透 attr 绕过 YdConversation 同名 prop**：与 R4 同文件，顺手修。
  - **核实为误报（2026-09-19），勿修**：Vue 3 对组件 prop 解析做 kebab→camel 归一化，`:aria-live` 直接命中 `ariaLive` prop 而非落入 attrs（已用挂载测试证实 `wrapper.props("ariaLive")==="off"`），行为与设计一致。

## 执行顺序建议

R1（半天，速修五连）→ R2（流式层，1 天）→ R3（0.5 天）→ R5.1/R5.3 小改 → R4（决策后执行，1-2 天）。R1-R3 相互独立可并行提交；每R一个 commit（`fix(ai): ...`），CHANGELOG 中文条目。
