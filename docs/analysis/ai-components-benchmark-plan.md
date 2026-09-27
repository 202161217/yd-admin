# AI 组件族全面对标分析与优化计划

> 对标日期：2026-09-27
> 范围：`src/components/base/` 下 25 个 AI 组件 + `src/styles/tokens/ai.css` / `component.css` 双令牌层
> 对标对象：主流组件库（Ant Design X / Element Plus / Naive UI / Arco）+ AI 原生产品（Trae Work / Qoder / Claude / ChatGPT / Cursor）
> 目标：**布局结构、尺寸阶梯、图标规范、配色一致性**四个维度的系统性收敛

---

## 一、现状扫描（实测数据）

### 1.1 组件与样式规模

| 维度 | 实测值 |
| --- | --- |
| AI 组件数 | 25 个（base 下 66 个目录中的 AI 族） |
| AI 组件 CSS 总行数 | **4,977 行** |
| AI 组件 `:Npx` 硬编码 | **449 处** |
| 两套并行令牌命名空间 | `--yd-ai-*`（130 处）+ `--yd-chat-*`（50 处） |
| 图标 `:size` 取值种类 | **6 种**（12/14/16/18/20/22），共 45 处调用 |
| 圆角取值种类 | 令牌 8 档 + 组件内硬编码 `2px/4px/6px/8px/10px/12px` 并存 |

### 1.2 各组件硬编码密度（颜色类）

| 组件 | 颜色硬编码 | 主要问题 |
| --- | --- | --- |
| `chat-page` | 38 | `rgba(99,102,241,.08)` 选中底色绕过令牌；`--yd-color-*` 与 `--yd-ai-*` 混用 |
| `streaming-markdown` | 24 | GitHub 暗色 `#0d1117/#161b22/#30363d` 三处裸写，**暗色下不受主题切换控制** |
| `chat-bubble` | 21 | 用户气泡渐变、`#fff` 文字色直接写死；`--yd-chat-*` 与 `--yd-ai-*` 混用 |
| `file-manager` | 17 | `rgba(15,23,42,.1)` 阴影裸写 |
| `thought-chain` | 16 | 大量 `var(--x, #fallback)` 形式的「伪令牌」，fallback 与真实值已经对不上 |
| `generative-ui` | 12 | `#fff` 文字 + 状态色走 `--yd-color-*` 而非 `--yd-ai-status-*` |
| `copilot` | 6 | `#fff`、`rgba(15,23,42,...)` 阴影 |
| `chat-welcome` | 5 | 渐变用 `--yd-chat-user-bubble-*`（语义错位：欢迎态不是用户气泡） |
| `attachment-preview` | 4 | 图片遮罩层纯黑/白 `rgba` |
| `source-panel` | 2 | 阴影裸写 |

### 1.3 几何尺寸漂移（同语义不同值）

按钮/图标盒尺寸在 AI 族里出现了 **9 种高度**：`26 / 28 / 30 / 32 / 36 / 40 / 48 / 52 / 56 px`，且语义重复：

| 语义 | 出现的值 | 分布组件 |
| --- | --- | --- |
| 「小图标按钮」 | 26 / 28 / 32 | `chat-page`(26/32)、`conversation-sidebar`(26)、`copilot`(28)、`agent-status-bar`(28) |
| 「主操作按钮」 | 32 / 36 / 40 | `prompt-input`(32/36)、`chat-page`(32/36/40) |
| 「头像/状态圆」 | 28 / 32 / 36 | `chat-bubble`(32)、`agent-status-bar`(32/26/36)、`agent-workflow`(28) |
| 头部高度 | 40 / 48 / 56 / 64 | `chat-page` 四个 size 变体 |
| 圆角 | 2 / 4 / 6 / 8 / 10 / 12 / 14 / 999 | `--yd-ai-radius-sm(6)/radius(10)/radius-lg(14)` 与基础层 `--yd-radius-base(4)/md(6)/lg(8)/xl(12)` **两套独立标尺** |

> 关键结论：`--yd-ai-radius`（10px）落在基础层 `--yd-radius-lg(8)` 与 `xl(12)` 之间，**不构成整数阶梯**；`--yd-ai-radius-lg(14)` 在基础标尺上无对应项。这导致 AI 组件整体比库内其它 84 个组件「圆一圈」，视觉上脱离体系。

---

## 二、对标分析

### 2.1 对标维度与基准

| 维度 | 主流组件库基准 | Trae Work / Qoder 基准 | yd-admin 现状 | 差距 |
| --- | --- | --- | --- | --- |
| **布局骨架** | 单列容器 + 可插拔 header/footer 插槽 | 侧栏（可折叠）+ 中央消息流 + **右侧任务监控/画布** | 已实现 `sidebar + content + workspace` 三栏 | ✅ 结构对齐，但 workspace 仅 `minmax(360px,42%)` 硬编码 |
| **阅读列宽** | 无（表单类） | 中央区自适应，输入框与消息流同宽 | 768px 固定 | ⚠️ 大屏下偏窄（Qoder 桌面端中央区 ≈ 820–900px） |
| **字号阶梯** | 12/14/16 三档为主 | 正文 14、标题 16–20、辅助 12 | `xs:11 / sm:12 / base:14 / lg:16 / xl:18 / 2xl:20` + **组件内 10/11/13/15px 裸写** | ❌ 11px 起跳过细，且组件内绕过阶梯 |
| **图标尺寸** | 16（默认）/ 14（紧凑）/ 20（强调）三档 | 16 主、14 次、20 强调 | **12/14/16/18/20/22 六档**，14 出现 24 次、16 出现 10 次 | ❌ 无阶梯、取值随意 |
| **按钮盒尺寸** | 24/28/32/36（sm/base/md/lg） | 28（图标）/32（默认）/36（主操作） | 26/28/30/32/36/40/48/52/56 | ❌ 高度碎片化 |
| **圆角** | 4/6/8/12（sm/base/md/lg） | 卡片 12、气泡 16–18、按钮 8 | AI 层 6/10/14 + 基础层 4/6/8/12 并存 | ❌ 双标尺冲突 |
| **主色** | 单一 brand 色 + 状态色 | 蓝紫渐变（Trae ≈ #4E6EF2 / Qoder ≈ 蓝紫） | blue(#2563eb) + indigo(#6366f1) + violet(#8b5cf6) **三色渐变** | ⚠️ 三色跨度大，与用户气泡渐变（indigo→violet）不同源 |
| **用户气泡** | 差异化底色（非渐变） | 淡色块或无气泡（Claude 无气泡） | indigo→violet 渐变 + 白字 | ⚠️ 渐变气泡 + 渐变标题 + 渐变进度条 + 渐变浮标，**渐变滥用** |
| **暗色主题** | 全套令牌覆盖 | 系统级 | 令牌层覆盖完整，但 `streaming-markdown` / `file-manager` / `copilot` 有裸色逃逸 | ❌ 暗色下有静默失效点 |
| **空态** | 图标 + 标题 + 建议卡片 | 大标题 + 副标题 + 建议 prompt | 96px 呼吸圆环 + 渐变标题 + 玻璃建议卡 | ✅ 已达标，甚至更丰富 |
| **状态语义** | success/warning/error/info | running/pending/approval | `--yd-ai-status-*` 六态完整 | ✅ 体系完备（本项目亮点） |

### 2.2 三个核心差距诊断

#### 差距 A：双令牌命名空间并存，语义边界模糊

```
--yd-ai-*   (ai.css, 130 处)   → 品牌/状态/玻璃/连接线，暗色覆盖完整
--yd-chat-* (component.css, 50 处) → 气泡/侧栏/头像渐变，暗色覆盖完整
```

问题在于**使用侧混用**：`chat-page.css` 同时引用 `--yd-chat-bg`（背景）、`--yd-ai-accent`（强调）、`--yd-color-neutral-100`（悬停）、`--yd-ai-glass-*`（浮层）四套来源。任何一个组件改色，都要在四个命名空间里找。

**对标**：Ant Design X 用单一 `--ant-*` + `--ant-color-*` 两层；Trae/Qoder 用 `--bg-*` / `--fg-*` / `--accent-*` 三组扁平变量。**yd-admin 需要的是「收敛到 `--yd-ai-*` 一层」，而不是继续加命名空间。**

#### 差距 B：尺寸无阶梯，同语义不同值

`--yd-ai-radius-sm/radius/radius-lg = 6/10/14` 与基础层 `4/6/8/12` 是两套独立标尺。这直接造成：

- 同一个「卡片」在 `agent-status-bar`（`--yd-ai-radius`=10）、`tool-call`（`--yd-radius-lg`=8）、`reasonsing`（`--yd-radius-lg`=8）三种圆角
- 图标按钮 26/28/32 三种盒尺寸表达同一语义

**对标**：主流库尺寸阶梯是 **4px 基数**（24/28/32/36/40），且「图标盒 = 图标 + 8~12px 内边距」有固定换算。当前 AI 族是「凑出来的 px」。

#### 差距 C：渐变滥用导致品牌感稀释

四处使用品牌渐变：用户气泡、欢迎标题、进度条、Copilot 浮标。其中：

- 用户气泡用 `--yd-chat-user-bubble-*`（indigo→violet）
- 进度条用 `--yd-ai-gradient`（blue→violet）
- Copilot 浮标用 `--yd-ai-gradient`（blue→violet）

**三处渐变端点不同**（indigo→violet vs blue→violet），同时出现在一个页面时色相在蓝→紫之间来回跳，观感「花」。

**对标**：Trae/Qoder 只在**一处**（Agent 状态指示器 / 发送按钮）使用品牌渐变，其余全部纯色。这是「克制」的核心。

---

## 三、设计思路

### 3.1 总原则：**收敛优于新增，克制优于炫技**

| 原则 | 具体含义 |
| --- | --- |
| **单令牌层** | 所有 AI 组件只消费 `--yd-ai-*`；`--yd-chat-*` 降级为 `--yd-ai-*` 的别名层（一期）后删除（二期） |
| **尺寸 4 基数** | AI 族尺寸阶梯对齐基础层 4px 基数，消除 26/30/14px 等非标值 |
| **三档图标** | 只允许 14（紧凑）/ 16（默认）/ 20（强调）三档，其余全部归一 |
| **渐变 ≤ 2 处** | 保留「Agent 运行态指示」+「主发送按钮」，其余渐变改纯色 |
| **色彩单一主调** | 主调锁定 blue(#2563eb)，indigo/violet 仅作状态点缀（approval），不再用于大面积渐变 |

### 3.2 尺寸阶梯设计（提案）

```
图标尺寸        14 / 16 / 20              （原 6 档 → 3 档）
图标按钮盒      28 / 32 / 40              （原 9 档 → 3 档，= 图标 + 12~20px 内边距）
输入/主按钮     32 / 36                  （原 32/36/40/48/52/56 → 2 档）
头像/状态圆     24 / 28 / 32             （原 28/32/36 乱序 → 3 档递增）
头部高度        48 / 56                  （原 40/48/56/64 → 2 档）
阅读列宽        768 → 820                （对齐 Qoder 桌面端中央区）
圆角            6 / 8 / 12 / 16 / 999    （AI 卡片 12、气泡 16、胶囊 999，对齐基础层）
```

> 圆角提案说明：AI 卡片统一 `--yd-ai-radius` 由 10 → **12**（对齐基础层 `--yd-radius-xl`）；气泡独立用 16（对齐主流 IM 观感）；胶囊 999 不变。这样 AI 层圆角**全部落在基础标尺上**。

### 3.3 配色收敛设计（提案）

```
品牌主色        --yd-ai-accent = #2563eb（blue 600）   ← 唯一主调
强调辅助        --yd-ai-accent-strong = #1d4ed8        ← 悬停/激活
状态点缀        approval = #7c5cfc（violet，仅审批态）
渐变（仅 2 处） ① Agent 运行指示：blue600 → blue400
               ② 主发送按钮：blue600 → indigo500
用户气泡        纯色 #2563eb（去渐变）  或  淡蓝底 #eff6ff + 深蓝字
```

> **气泡建议给两个变体**：`solid`（纯蓝底白字，对标 ChatGPT/Claude 简洁风）为默认，`gradient`（保留现渐变）为可选。避免默认就上渐变。

### 3.4 布局对齐设计（提案）

对标 Qoder / Trae Work 的结构，`YdChatPage` 的 `workspace` 布局做三处调整：

| 项 | 现状 | 提案 |
| --- | --- | --- |
| workspace 宽度 | `minmax(360px, 42%)` 硬编码在 CSS | 提升为 prop `workspaceWidth`，默认 `minmax(360px, 40%)` |
| 中央区列宽 | 768px | 820px（大屏），并加 `@media (min-width: 1440px)` 放宽 |
| 侧栏 | 280px 固定 | 保留，但断点 `≤1024px` 折叠行为与 Qoder 一致（已实现 ✅） |
| 头部 | 56px | 48/56 两档（跟随新增 size 阶梯） |

---

## 四、优化计划

### 阶段划分

#### P0 — 令牌与尺寸收敛（地基，必须先做）

| # | 任务 | 产出 | 验收 |
| --- | --- | --- | --- |
| P0-1 | 新增 AI 尺寸令牌：`--yd-ai-icon-{sm,base,lg}`、`--yd-ai-control-{sm,base,lg}`、`--yd-ai-avatar-{sm,base,lg}` | `ai.css` 新增约 12 个令牌 | 令牌在 light/dark 下取值一致（尺寸不随主题变） |
| P0-2 | AI 圆角对齐基础层：`--yd-ai-radius` 10→12、`--yd-ai-radius-lg` 14→16，新增 `--yd-ai-radius-xs: 6` | `ai.css` / 所有引用点 | 全库 AI 圆角仅剩 6/8/12/16/999 |
| P0-3 | `--yd-chat-*` → `--yd-ai-*` 别名层：在 `ai.css` 底部加 `--yd-chat-xxx: var(--yd-ai-xxx)` 映射 | 别名映射表 | `component.css` 中 50 处原始定义标记 `@deprecated` |
| P0-4 | 清理裸色逃逸：`streaming-markdown`（3 处 GitHub 暗色）、`file-manager`（阴影）、`copilot`（阴影）、`chat-page`（选中底色） | 4 个文件 CSS | 暗色切换实测无静态色残留 |

#### P1 — 组件几何归一（主体工作量）

| # | 任务 | 涉及组件 | 验收 |
| --- | --- | --- | --- |
| P1-1 | 图标尺寸归一：6 档 → 3 档（14/16/20），共 45 处 `:size` | 11 个组件的 `.vue` | 全族图标取值 ⊆ {14,16,20} |
| P1-2 | 图标按钮盒归一：9 档 → 3 档（28/32/40） | `chat-page`、`conversation-sidebar`、`copilot`、`agent-status-bar`、`message-actions`、`tool-call` | 同类按钮盒尺寸唯一 |
| P1-3 | 头像/状态圆归一：`28/32/36` → `--yd-ai-avatar-*` | `chat-bubble`、`agent-status-bar`、`agent-workflow` | 三个组件同语义同值 |
| P1-4 | `chat-page` 头部高度收敛：4 档 → 2 档（48/56） | `chat-page.css` | size 变体仅 mini/small 用 48 |
| P1-5 | 阅读列宽 768 → 820 + 大屏断点 | `chat-page.css`、`component.css` | 1440px 视口下消息流舒适 |

#### P2 — 配色与动效克制

| # | 任务 | 验收 |
| --- | --- | --- |
| P2-1 | 用户气泡去渐变（默认 `solid`），新增 `bubbleVariant: 'solid' \| 'gradient'` prop | 默认渲染纯蓝底白字，无渐变 |
| P2-2 | 渐变收敛至 2 处：Agent 运行指示 + 主发送按钮；进度条改纯色 `--yd-ai-accent` | 全页面渐变元素 ≤ 2 个 |
| P2-3 | 欢迎标题渐变 → 纯色 `--yd-ai-text`（或 `--yd-ai-accent`） | 空态无渐变文字 |
| P2-4 | 统一渐变端点为 blue600→blue400 / blue600→indigo500 两组 | `--yd-ai-gradient` 与 `--yd-ai-gradient-soft` 端点一致 |

#### P3 — 布局增强

| # | 任务 | 验收 |
| --- | --- | --- |
| P3-1 | `YdChatPage` 新增 `workspaceWidth` prop | 可传入 `minmax()` 或 px，默认保持现行为 |
| P3-2 | `streaming-markdown` 代码块底色接入 `--yd-ai-code-*` | 暗色下与 `code-block` 同色系 |
| P3-3 | 文档补齐：`docs/guide/ai-design-guidelines.md` 记录尺寸/图标/配色规范 | 新增文档 + 从 `docs/ai/index.md` 链接 |

### 风险与回滚

| 风险 | 影响 | 缓解 |
| --- | --- | --- |
| 令牌改名（P0-3）破坏消费方 | 高 | **一期只加别名不删原定义**，二期再删；别名与原值必须一致并写测试钉死 |
| 圆角变更（P0-2）引起快照/视觉测试失败 | 中 | 先跑 `vp test` 全量定位失败用例，逐条确认为「预期变更」后更新断言 |
| 尺寸归一（P1）改动面大 | 中 | 按组件分批提交，每批跑 `vp check` + `vp test`；**改后必须重出 `dist` 再跑 validate 三项** |
| 气泡去渐变（P2-1）视觉变化明显 | 低 | 提供 `gradient` 变体保底，文档标注默认值变化（属 breaking visual，进 CHANGELOG） |
| 令牌新增不覆盖暗色 | 低 | 尺寸令牌**不需要**暗色覆盖（不随主题变），但要写注释说明，避免后续误加 |

### 验证链（每阶段收尾）

```bash
pnpm check          # format + lint（不含类型检查）
vp test             # 全量 387 files / 7995 tests
vp pack --clean     # 重出 dist
pnpm validate:exports
pnpm validate:types # 类型错误只有这步拦得住
pnpm validate:size  # 门禁：76 files / 3.48 MB / 765 KB gz
```

> ⚠️ 已知坑：`pnpm check` 报「860 文件格式问题」= CRLF 假告警（`core.autocrlf=true`），**不要执行 `--fix`**；`validate:size` 是门禁，令牌新增后需确认体积仍在线内。

---

## 五、优先级建议

若只做三轮，建议顺序：

1. **P0-2 + P0-4**（圆角对齐 + 裸色清理）→ 投入最小，直接消除「脱离体系」和「暗色失效」两个硬伤
2. **P1-1 + P1-2**（图标/按钮盒归一）→ 工作量最大，但视觉收益最直观
3. **P2-1 + P2-2**（渐变克制 + 气泡去渐变）→ 品牌观感从「花」到「稳」

`P0-1 / P0-3` 作为基础设施随第 1 轮一起落地；`P1-3 / P1-4 / P1-5` 与 `P3` 可延后。

---

## 附：关键数据速查

```
AI 组件 CSS 总行数        4,977
硬编码 :Npx               449
颜色硬编码（组件层）       ~130（其中 ≤10 处为必须功能色）
图标 size 取值            6 档 / 45 处
按钮盒高度取值            9 档
圆角标尺                  2 套冲突（AI 6/10/14 vs 基础 4/6/8/12）
令牌命名空间              2 个并行（--yd-ai-* 130 / --yd-chat-* 50）
渐变使用点                4 处（提案收敛至 2 处）
```
