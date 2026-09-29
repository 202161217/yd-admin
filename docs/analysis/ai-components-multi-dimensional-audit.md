# AI 组件族多维度优化评估

> 评估日期：2026-09-28
> 范围：`src/components/base/` 下 **36 个 AI 组件**（含 `mention`）+ `docs/components/` 文档 + `docs/.vitepress/config.ts` 侧边栏
> 方法论坐标：**RICH 设计范式**（Intention / Role / Conversation / Hybrid UI），见 `docs/analysis/ant-design-x-benchmark.md`
> 定位：本文是**多维度评估与优先级建议**；视觉工程收敛（布局/尺寸/图标/配色）见 `ai-components-benchmark-plan.md`，范式对标见 `ant-design-x-benchmark.md`。三者分层互补。

---

## 〇、本次已落地的改动（先记录，再评估）

| #   | 改动                                                                                         | 文件                           | 验证                                                                                        |
| --- | -------------------------------------------------------------------------------------------- | ------------------------------ | ------------------------------------------------------------------------------------------- |
| 1   | AI 界面指南新增「设计立场」节：RICH 四要素映射表 + 按交互阶段分组 + 差异化主张 + 诚实缺口表  | `docs/ai/index.md`             | 纯文档                                                                                      |
| 2   | `base/index.ts` 按 RICH 六阶段加**分组注释 + 分块重排**（通用/唤醒/表达/确认/反馈/Agent 层） | `src/components/base/index.ts` | **导出项 70→70 逐字节一致**（`diff` 无输出）；`vue-tsc --noEmit` EXIT=0                     |
| 3   | 文档侧边栏 `AI 组件` 单一分组 → **按交互阶段拆成 6 组**，并补入 5 个遗漏组件                 | `docs/.vitepress/config.ts`    | 链接 32→37；`copilot`/`generative-ui`/`mention`/`thought-chain`/`file-manager` 逐条确认补入 |

> 改动 2 的关键约束：**只重排 + 加注释，不增删一个导出项**（因为 `pack.entry` 子入口、resolver、naming guard 都依赖它）。已用 `git show HEAD:` 逐条 diff 证伪。

---

## 一、维度总表（10 个维度）

| 维度               | 指标               | 实测                                                   | 评级             |
| ------------------ | ------------------ | ------------------------------------------------------ | ---------------- |
| **1. 能力覆盖**    | 对齐 RICH 四要素   | I ✅ / R ❌ / C ✅ / H ⚠️                              | 🟡 Role 完全缺失 |
| **2. 组件分层**    | 分类维度           | 文档侧已按交互阶段 ✅ / 代码侧刚加分块注释 ✅          | 🟢 已改善        |
| **3. 测试覆盖**    | 有测试的公共组件   | 30/34（88%），387 测试文件全量                         | 🟢 良好          |
| **4. 文档覆盖**    | 有 md 的公共组件   | 34/34；2 个内部基件有意不建文档                        | 🟢 已澄清        |
| **5. 文档导航**    | 侧边栏收录率       | 修前 32/37 漏 5 个 → 修后 37/37                        | 🟢 已修复        |
| **6. a11y**        | aria 属性密度      | 差距极大：`markdown` 28 处 vs `generative-ui` **0**    | 🔴 尾部组件裸奔  |
| **7. 令牌纪律**    | 单层 vs 双层       | `--yd-ai-*` 641 处/91 个 vs `--yd-chat-*` 139 处/36 个 | 🔴 双层并存      |
| **8. 视觉一致性**  | 硬编码颜色         | 组件层仍有 ~30 处裸色                                  | 🟡 已识别未清    |
| **9. 几何尺寸**    | 尺寸档位           | 按钮盒 9 档、图标 6 档、圆角 2 套标尺                  | 🔴 碎片化        |
| **10. 阶段完整性** | 六阶段是否都有组件 | 通用✅ 唤醒⚠️ 表达✅ 确认✅ 反馈✅ Agent✅             | 🟡 唤醒单薄      |

---

## 二、逐维度诊断

### 维度 1：能力覆盖（RICH 四要素）—— 最大结构性缺口是 Role

| 要素           | 覆盖          | 证据                                                                                       |
| -------------- | ------------- | ------------------------------------------------------------------------------------------ |
| **I** 意图     | ✅ 强         | `agent-workflow`（可中断多步）、`tool-call`（挂起审批）、`useChat` interrupt/resume        |
| **R** 角色     | ❌ **零覆盖** | 全库 grep 无 `persona` / `systemPrompt` / `role` 相关的组件 API 透传                       |
| **C** 会话     | ✅ 强         | `chat-page` / `conversation` / `chat-store` 持久化                                         |
| **H** 混合界面 | ⚠️ 部分       | `generative-ui` + `chat-page` 三栏 workspace；但**无「何时用会话、何时用图形」的取舍指引** |

**Role 缺失的具体表现**：

- `agent-workflow` 的 9 个 props 里没有任何「角色」概念，步骤只有 `title` / `status`；
- `chat-welcome` 的欢迎语来自 i18n 硬编码（`chatWelcome.suggestions`），**用户无法声明「这个 AI 是谁」**；
- `prompt-input` 有 16 个 props，无 `persona` / `systemPrompt`。

> 这不只是「少一个组件」，而是 RICH 四缺一。Ant Design X 虽也弱（只在文档语言层描述），但至少承认并在规范里定义了 Role 的牵引问题。**建议把它列为 P2 的最高项。**

### 维度 2：组件分层 —— 文档侧已修，代码侧用注释而非目录

**已做**：`base/index.ts` 加了六阶段分块注释；文档侧边栏拆成 6 组。

**未做（有意）**：不动目录结构。理由：`vite.config.ts` 的 `pack.entry`、`src/resolver/index.ts`、naming guard §9、`package.json` exports、`validate:exports` 五处都依赖现有路径，改目录是高风险低收益。**注释 + 文档先行是正解。**

**遗留问题**：`base/` 下 66 个目录仍物理混装，`ai-*` / `chat-*` / 语义名三种命名前缀并存 → 无法靠名字判断归属。可考虑在 `CODING_STANDARDS.md` 补一条「新增 AI 组件命名前缀规范」表。

### 维度 3：测试覆盖 —— 良好，4 个公共组件无专属测试

30/36 有测试（含 `chat-page` 有 2 个文件）。**无专属测试的 4 个公共组件**：`conversation-sidebar`、`knowledge-chip`、`message-actions`、`mention`（部分被 `mention-tour.test.ts` 覆盖）。

> 注：`ai-action-button` / `ai-feedback-panel` 作为**内部基件**无独立测试可接受——它们的行为通过宿主组件 `feedback-buttons` / `message-actions` 的测试间接覆盖（后两者有测试）。**内部基件的测试从宿主入口做更合理**，不必单独建文件。

### 维度 4 & 5：文档与导航 —— 导航已修，文档缺口为「有意为之」

- 文档覆盖 34/36；缺 `ai-action-button.md`、`ai-feedback-panel.md`。
- 导航：**已从 32 补到 37**（本次改动 3）。

**⚠️ 重要更正（原判断有误，已核实）**：`ai-action-button` 与 `ai-feedback-panel` **不是遗漏，而是有意设计的库内共享基件**——它们各自的 `index.ts` 明确写着「**不对外导出**，外部消费方请使用 `YdFeedbackButtons` / `YdMessageActions`」，且**全库相对导入**（`feedback-buttons.vue`、`message-actions.vue` 各引用 6-8 处），**不在 `base/index.ts` 中导出**。

因此：**无文档、无侧边栏、不在公共导出——三者一致，是正确的**。这反而是一个**做对了的设计**：把重复的图标按钮与反馈面板下沉为内部基件，避免对外暴露两个语义重叠的组件。

> 相应地，P1-2 / P1-3 两条建议**作废**（原本要求「补文档或标注」「复核阶段归属」）。因为内部基件**不应该**进公共导出、也不该进侧边栏。这是本次评估中发现并纠正的一个误判——**列在 `base/` 目录下 ≠ 属于公共 API**。
>
> 真正该做的补充只有一件：在 `base/index.ts` 的 Agent 层注释区块里加一行说明，指明「`feedback-buttons` / `message-actions` 的共享基件为 `ai-action-button` / `ai-feedback-panel`（内部件，不导出）」，避免后来者重复建件。

### 维度 6：a11y —— 分布极不均匀（本次评估最尖锐的发现）

`aria-*` 属性出现次数：

```
第一梯队（≥8）  markdown 28 · chat-page 22 · attachment-preview 14 · audio-message 9 · voice-input 8 · reasoning 8 · prompt-input 8
中  段（3-7）   token-counter 7 · copilot 7 · inline-citation 6 · conversation 6 · agent-workflow 5 · streaming-markdown 4 · source-panel 4 · model-selector 4 · file-manager 4 · chat-bubble 4 · sources 3 · knowledge-chip 3 · conversation-sidebar 3 · code-block 3 · ai-loader 3
尾  部（≤2）   tool-call 2 · thought-chain 2 · suggestion 2 · stop-button 2 · message-actions 2 · mermaid 1 · feedback-buttons 1 · chat-welcome 1
裸  奔（0）    generative-ui 0
```

**三个重点问题**：

1. **`generative-ui` = 0 处 aria**：它是「受控渲染 AI 产出 UI」的组件，恰恰是**最需要语义标注**的（读屏用户最需要知道「这块是 AI 生成的」）。**P0 级 a11y 缺陷。**
2. **`tool-call` 仅 2 处**：它承载「高风险操作的审批闭环」——审批按钮若无准确 `aria-label`，**键盘/读屏用户无法批准或拒绝**，直接影响核心流程可用性。**P0 级。**
3. **`thought-chain` / `agent-workflow` 偏低**：思维链与工作流是持续变化的状态区，缺 `aria-busy` / `aria-live` 会导致「流式更新完全不播报」。

> 对照：项目已有 `aria-busy` 的 live region 最佳实践（memory 记录「流式不刷屏、结束念一遍」），但**没有推广到 Agent 层组件**。这是「好实践只做了一半」。

### 维度 7：令牌纪律 —— 双层命名空间仍是最大技术债

```
--yd-ai-*    641 处 / 91 个唯一令牌   ← 主层（ai.css + component.css）
--yd-chat-*  139 处 / 36 个唯一令牌   ← 遗留层（定义散落 ai.css + component.css）
```

`--yd-chat-*` 的 36 个令牌**有 139 处引用**，且**定义位置跨 2 个文件**（`ai.css` 与 `component.css` 都有）——比原对标文档记录的「50 处」更多，实际是 139 处。

**收敛方案（一期，低风险）**：在 `ai.css` 底部加别名映射 `--yd-chat-xxx: var(--yd-ai-xxx)`，原定义标 `@deprecated`，**不删定义**。二期再删。**必须先写测试钉死别名与原值一致**（否则别名悄悄漂移无感知）。

### 维度 8 & 9：视觉一致性 / 几何尺寸 —— 已有专项计划，本文不重复

组件层仍有 ~30 处硬编码颜色（`streaming-markdown` 的 GitHub 暗色最危险，暗色主题下会静默失效）。尺寸碎片化（9 档按钮盒 / 6 档图标 / 2 套圆角标尺）**已完整列入 `ai-components-benchmark-plan.md` 的 P0-P3**，此处不赘述。

> 补充一个跨文档观察：**圆角 2 套标尺 + 令牌双层，这两件事其实是同一个病根——「AI 族另起了一套体系」**。建议收敛时**合并处理**：一次性把 AI 层对齐到基础层标尺，而不是分两轮各改一半。

### 维度 10：阶段完整性 —— 「唤醒」阶段最单薄

| 阶段     | 组件数                                | 判断                                                       |
| -------- | ------------------------------------- | ---------------------------------------------------------- |
| 通用     | 5（+3 通用原子）                      | ✅                                                         |
| **唤醒** | **2**（`chat-welcome`、`suggestion`） | ⚠️ 最单薄；且 Ant Design X 的 `Prompts` 在这里没有独立组件 |
| 表达     | 3（+`mention`+`useVoiceChat`）        | ✅                                                         |
| 确认     | 2（`reasoning`、`thought-chain`）     | ✅                                                         |
| 反馈     | 14                                    | ✅ 最丰富（反超 Ant Design X）                             |
| Agent 层 | 6                                     | 🟢 本库增强                                                |

**「唤醒」只有 2 个组件，是六阶段里唯一的短板**——而 `Prompts`（提示集）缺失正是这里的直接原因。

---

## 三、优化优先级（跨维度统一排序）

排序原则：**先修「静默失效 / 影响可用性」，再修「观感」，最后补「能力」**。

### P0 —— 静默失效类（不改用户看不出，但读屏 / 键盘用户直接被挡住）

| #    | 动作                                                                                         | 涉及                  | 验收                      |
| ---- | -------------------------------------------------------------------------------------------- | --------------------- | ------------------------- |
| P0-1 | `generative-ui` 补 a11y：容器 `role` + `aria-label`（标明「AI 生成内容」）                   | `generative-ui/*.vue` | grep 出 ≥4 处 aria        |
| P0-2 | `tool-call` 审批按钮补 `aria-label` + 状态 `aria-live`                                       | `tool-call/*.vue`     | 键盘可完成批准/拒绝全流程 |
| P0-3 | `thought-chain` / `agent-workflow` 补 `aria-busy` + `aria-live`（推广现有 live region 实践） | 2 个组件              | 流式状态变化被播报        |
| P0-4 | `--yd-chat-*` → `--yd-ai-*` 别名层 + 测试钉死一致性                                          | `ai.css`              | 阶段一不禁用原定义        |

> P0-1/2/3 都有一个共同防御要求：**补完必须逐条证伪**（删掉 aria → 确认测试失败 → 还原），否则等于没补。参见 memory「声明了但没渲染」教训。

### P1 —— 能力补齐与文档一致性

| #    | 动作                                                                                          | 涉及                    | 验收                            |
| ---- | --------------------------------------------------------------------------------------------- | ----------------------- | ------------------------------- |
| P1-1 | 抽 `YdPrompts` 独立组件（提示集），`chat-welcome` 内部改消费它                                | 新组件 + `chat-welcome` | 非欢迎态可复用；唤醒阶段 2→3 个 |
| P1-2 | `base/index.ts` 注释补充：标注 `ai-action-button` / `ai-feedback-panel` 为内部基件（不导出）  | `base/index.ts`         | 后来者不会重复建件              |
| P1-3 | 4 个公共组件补最小测试（`conversation-sidebar`/`knowledge-chip`/`message-actions`/`mention`） | `tests/`                | 覆盖率不失守                    |

### P2 —— 范式补齐（RICH 最后一环）

| #    | 动作                                                                                                     | 涉及                  | 验收               |
| ---- | -------------------------------------------------------------------------------------------------------- | --------------------- | ------------------ |
| P2-1 | 引入「角色（Role）」概念：`persona` / `systemPrompt` 在 `prompt-input`、`chat-welcome`、`chat-page` 透传 | 3 个组件 API          | RICH 四要素全覆盖  |
| P2-2 | 补「混合界面取舍」指引：何时用会话、何时插图形 UI                                                        | `docs/ai/index.md`    | H 要素有明确策略   |
| P2-3 | `CODING_STANDARDS.md` 补 AI 组件命名前缀规范                                                             | `CODING_STANDARDS.md` | 新增组件可判断归属 |

### P3 —— 视觉工程（并入已有专项计划）

直接执行 `ai-components-benchmark-plan.md` 的 P0-P3，**但建议把「圆角对齐」与「令牌收敛」合并为一轮**（同一病根）。

---

## 四、该维度评估的元结论

1. **本库的强项被低估**：反馈阶段 14 个组件、`sources` 三件套、Agent 运行时编排——**都反超 Ant Design X**，但此前分散在 66 个 base 组件里无人知晓。本次的「设计立场 + 分组」改动就是把这个强项**显性化**。
2. **本库的短板被"均匀化"掩盖了**：a11y 不是「普遍偏低」，而是**头部组件（markdown 28 处）与尾部（generative-ui 0 处）差 28 倍**。平均看「还行」，实际是**尾部在裸奔**。**这是本次评估最有价值的发现。**
3. **技术债是同源的**：双层令牌 + 双套圆角标尺 = 同一个「AI 族另起体系」的病根。**分两轮改会做两次迁移，建议合并。**
4. **RICH 四缺一（Role）** 是最值得补的**能力**缺口，而不是最紧急的**缺陷**——所以排 P2 而非 P0。先保可用性，再补完整性。
5. **⚠️ 评估自身的一个教训**：本次初稿曾把 `ai-action-button` / `ai-feedback-panel` 判为「三无孤儿组件」，核实后是**误判**——它们是**有意不导出的库内基件**。教训：**列在 `base/` 目录下 ≠ 属于公共 API**；判断「是否遗漏」前必须先看该组件自己的 `index.ts` 是否声明了「不对外导出」，并 grep 全库引用确认。**目录存在性不能替代可达性分析。**

---

## 五、验证链（任何改动收尾都要跑）

```bash
pnpm check          # format + lint（不含类型检查）
vp test             # 全量 387 files / 7995 tests
vp pack --clean     # 重出 dist（改源码后必须）
pnpm validate:exports
pnpm validate:types # 类型错误只有这步拦得住
pnpm validate:size  # 门禁：76 files / 3.48 MB / 765 KB gz
```

> 本次改动 2 / 3 的验证方式（不涉及源码逻辑）：
>
> - 改动 2：`git show HEAD:src/components/base/index.ts | grep -oE "export \{ default as Yd[A-Za-z]+" | sort` 与改后 `diff` → **无输出**；
> - 改动 3：`grep -c` 侧边栏 AI 链接 32→37，5 个补入项逐条 `grep` 确认。
> - 类型：`./node_modules/.bin/vue-tsc --noEmit` → **EXIT=0**。
