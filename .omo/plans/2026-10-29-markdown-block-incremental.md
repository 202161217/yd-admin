# markdown 块级增量渲染（编辑管线重构）方案

- 日期：2026-10-29
- 状态：待实施（前案 `2026-10-26-ai-components-optimization.md` 的「明确暂缓」项）
- 前置：I10 已摘掉「edit 模式白渲染」这颗低垂果实，本方案只处理**分屏/预览态**的渲染管线

## 一、先量化：钱花在哪

环境：真实 Edge headless（`scripts/lib/cdp-browser.mjs`）+ marked 18.1.1 + DOMPurify 3.4.17，
语料为 6 种块型轮转（标题/列表/围栏代码/表格/段落）的合成文档，每档 30 次取均值。

### 1.1 单次输入的管线成本（parse → sanitize → innerHTML）

| 文档规模 | 块数 | 全量管线 | 块级增量 | 倍数 |
| -------- | ---- | -------- | -------- | ---- |
| 3.1k 字  | 35   | 1.69 ms  | 0.29 ms  | 5.9× |
| 10k 字   | 117  | 4.18 ms  | 0.87 ms  | 4.8× |
| 40k 字   | 467  | 15.08 ms | 3.76 ms  | 4.0× |

### 1.2 分项（40k 字 / 467 块）

| 环节                                 | 耗时         | 占比    |
| ------------------------------------ | ------------ | ------- |
| `marked.lexer`（切块）               | 3.28 ms      | —       |
| `marked.parse`（整篇渲染）           | 4.03 ms      | 25%     |
| **`DOMPurify.sanitize`（整篇消毒）** | **12.95 ms** | **81%** |
| `el.innerHTML = html`（DOM 重建）    | 2.22 ms      | 14%     |

**这是本方案最重要的一条：主成本是消毒，不是解析。**
任何「只缓存 parse 结果、仍整篇 sanitize」的折中方案只能拿回 25%，必须缓存 **parse + sanitize 的合并产物**。

### 1.3 DOM 层（真实组件，split 模式，单次输入）

| 文档               | 总节点 | 新增节点 | 移除节点 | 重建比例 | 跨 tick 节点身份 | 预览区选区     |
| ------------------ | ------ | -------- | -------- | -------- | ---------------- | -------------- |
| 100 块             | 304    | 217      | 217      | 1.43×    | 丢失             | 折叠（丢选区） |
| 100 块 + codeBlock | 865    | 234      | 234      | 0.54×    | 丢失             | 折叠           |

- 每次输入**整棵预览 DOM 重建**（`v-html` 单节点全量替换），旧挂载的 `YdCodeBlock` 全部
  `render(null)` 卸载再全部重挂（`unmountCodeBlocks()` → `hydrateCodeBlocks()`）。
- 已水合的 shiki / mermaid / katex 节点全部被丢弃，每次输入重新走一遍水合；
  实测 3 个代码块 → 每键 3 次 shiki 水合、1 次 mermaid 重渲。
- 预览区选区在输入后**必然丢失**（`selCollapsed: true`）。
- 反例（诚实记录）：**没有测到高亮闪烁**。shiki 命中缓存时 `await` 只跨一个 microtask，
  在下一帧绘制前就完成，43 帧采样 0 帧处于「未高亮」态。所以「闪烁」不能作为立项理由。

### 1.4 结论：收益定位需要改写

- **ms 收益不是理由**：10k 字文档 4.18 → 0.87 ms，而渲染在 150 ms debounce 之后，
  用户不可感知；40k 字文档 15 → 3.8 ms 才刚进入一帧预算（16.7 ms）边缘。
- **真正的收益是 DOM 稳定性**：稳定块不重建 → 选区/滚动/图片/iframe 不重载、
  shiki/mermaid/katex 不重水合、`YdCodeBlock` 不重挂。这直接支撑
  「分屏实时预览」这个组件的核心场景，也是后续做「块级行号映射 / 编辑定位」的前提。
- 因此本方案的目标应表述为：**把「每次输入重建整篇 DOM」改为「只重建变化的块」**，
  性能数字是副产品。

## 二、关键设计决策（均已被测量证实）

### 2.1 不复用 `createStreamingBlockSplitter`

前案设想是「复用 streaming splitter 重写编辑管线」。**测量后否决**：

- 它的边界规则是 CommonMark 的**安全子集**（为「半行不提交」设计），
  在 24 条对抗语料上 **7 条与 marked 整篇解析结果不一致**：
  html 块跨空行（`<pre>` / `<script>` / `<!-- -->` / `<style>`）、缩进代码块跨空行、
  列表内围栏、行内 ref 定义。
- 流式场景下这种偏差是**瞬时**的（下一 tick 内容补齐就恢复）；编辑场景下是**持久**的
  ——用户停在那个状态，预览就一直是错的。编辑器不能接受。
- 它的增量扫描状态（`cursor` 只增不减）假设「文本只追加」。编辑器里任意位置插入
  都会触发「文本变短 → 全量重置」，实际退化成每次全量重扫。重扫本身便宜
  （40k 字 0.28 ms），但**规则不完整**这一点无法绕过。

### 2.2 用 marked 自己的 lexer 作为块边界权威

这是本方案的核心。三条已被验证的性质：

1. **`markedInstance.lexer(md)` 的 token 序列是块权威**，且 `parser([token])` 逐 token
   拼接 === `parse(md)`：3000 篇随机文档（含 math 扩展、自定义 renderer、
   def/footnote/html/缩进码/嵌套列表/表格/未闭合围栏）**0 处不一致**。
2. **lex 成本即地板价**：40k 字 3.28 ms、10k 字 0.87 ms、3k 字 0.26 ms。
   这是任何「正确切块」都逃不掉的开销，所以「每键重新 lex + 只重算变化的块」
   就是理论上限附近。
3. ⚠️ **不能用 `token.raw` 拼偏移量**：marked 会把 `def` 行的 raw 复制进相邻段落
   （400 篇里 4 篇 `raw` 拼接长度 > 原文）。只需要 token **序列**，不要反推 offset。

### 2.3 消毒必须按「HTML 标签平衡」分组，不能逐 token

整篇 sanitize 与逐 token sanitize 在真 Chrome 下**不等价**：
`<div>` / 段落 / `</div>` 三个 token 分开消毒 → `<div></div><p>inside</p>`；
整篇消毒 → `<div><p>inside</p></div>`。

做法：扫描 token 序列，用标签平衡把 `html` token 与其后内容**合并成一个消毒单元**，
平衡归零时闭合分组。19 条对抗语料（html 块、pre、comment、嵌套 div、details、
script、style、未闭合围栏、ref 定义、缩进码、松散列表、多段引用、表格、math）
**19/19 与整篇 sanitize 逐字节一致**。

### 2.4 ref 定义要按 token 前置，不能拼原始 markdown

`def` token 渲染为空串，但 `[foo]` 引用需要它。正确做法是把 `def` **token** 前置进
其他分组的 token 列表再交给 `parser`（拼原始 markdown 会把 `[foo]: url` 当段落渲染出来，
已验证会产生可见的 `[foo]: ...` 文本）。前置 token 后 4 条 ref 语料全部一致。

### 2.5 缓存键与 Vue key 分离

- **缓存键**（决定要不要重新 parse+sanitize）：`mode(高亮位) \0 token.type \0 token.raw \0 出现序号`。
  出现序号用于同文重复块（两段一模一样的文字）区分——`streaming-markdown` 的
  `blockCache` 缺这一位，只做缓存够用，**拿去做 Vue key 会产生重复 key**。
- **Vue key**（决定 DOM 复用）：同一套 content-hash + 出现序号。不用块起始偏移
  ——编辑时偏移会整体平移，导致所有 key 变化、全量重建（streaming 场景偏移单调，
  所以它用偏移没问题，编辑场景不行）。

## 三、实施分期

### P0 — 独立缺陷修复（与重构无关，先落地）

实测发现两处真实缺陷，都便宜：

1. **分屏模式同步滚动双向失效**（`markdown.vue:194-199` / `944-979`）。
   `previewRef` 指向 `.yd-markdown__content`，但 CSS 里 `overflow-y: auto` 在
   `.yd-markdown__split-preview`（`markdown.css:491-495`）。实测：
   滚动预览容器 → 编辑器 `scrollTop` 不变；滚动编辑器 → 预览不变。**两个方向都没接线**。
   修法：给 `.yd-markdown__split-preview` 加 ref，同步滚动与 `scrollToHeading` 用它。
2. **预览态（`editable=false`）没有滚动容器**。根 `.yd-markdown` 是 `overflow: hidden`，
   `.yd-markdown__preview-wrap` 是 `overflow: visible`。一旦消费者给组件/包裹层设了高度，
   内容被裁剪且无法滚动（实测 3467 px 内容塞进 420 px 且不可滚）。
   修法：`.yd-markdown__preview-wrap { overflow-y: auto }` + 高度约束下 `min-height: 0`。

### P1 — 抽出 `utils/markdown-blocks.ts`（纯函数，可单测）

```
buildMarkdownBlocks(marked, md, { mode }) -> BlockView[]
interface BlockView {
  key: string;          // content-hash + 出现序号
  html: string;         // 已消毒
  headings: TocItem[];  // 从该块 html 提取，TOC 不再全篇 regex
}
```

职责：lex → 按标签平衡分组 → def token 前置 → `parser` → `sanitizeHtml` → LRU 缓存
（容量沿用 500，命中续期）。纯函数，不碰 DOM，不碰 Vue。

闸门（此阶段就能写完）：

- 单测（happy-dom）：token 序列稳定、key 唯一性（同文重复块）、def 前置、分组边界、
  LRU 淘汰。**注意 happy-dom 的 DOMPurify 会剥块级标签**（`<p>`/`<h1>`/`<ul>`/`<table>`
  全丢，已复现），因此**逐块消毒与整篇消毒的等价性无法在 happy-dom 下断言**，
  只能断言纯文本相等。
- 真机探针 `scripts/browser-verify-markdown-blocks.mjs`（沿用现有 `browser-verify-*.mjs`
  的静态服务 + CDP 套路）：**对语料逐条断言 `join(blocks.map(b => b.html)) ===
  sanitize(parse(doc))`**。这是整个重构的安全网，必须真实浏览器跑。

### P2 — `markdown.vue` 切到块视图

- 模板：`.yd-markdown__content` 内改为 `v-for` + `v-html`，包装层 `display: contents`
  （沿用 streaming-markdown 的做法，不扰排版）。
- 水合按块作用域：`hydrateMermaidBlocks` / `hydrateCodeBlocks` / `hydrateMathMarks` /
  `hydrateShikiBlocks` 的扫描根从 `containerRef` 改为**本次变化的块元素**。
- `unmountCodeBlocks()` 改为按块 key 记账，只卸载被替换/移除的块（现在是全量卸载重挂）。
- `tocItems` 从块视图累加；`handlePrint` 用 `join(block.html)`。
- 缓存失效：`highlight` / `codeBlock` 变更时同时清 `depsCache` 与块缓存（现有
  `watch([highlight, codeBlock])` 已清前者）。
- 块数护栏：超过阈值（先取 2000 块）退回单 `v-html` 全量渲染，
  避免极端文档产生上万个 vnode。阈值需实测后再定。

### P3 — CSS 选择器审计（必须做，否则是视觉回归）

`.yd-markdown__content p:last-child` 这类选择器在「单个 content div」下只命中全篇最后一个
段落；加了块包装层后**每个块**的末段都会命中，间距会整体收紧。已知两处：

- `src/components/base/chat-bubble/chat-bubble.css:174`
- `src/components/base/reasoning/reasoning.css:145`

改法：`.yd-markdown__block:last-child p:last-child`。并补一条回归测试/真机截图核验。
`markdown.css` 自身没有 `:first-child` / `:last-child` / 相邻兄弟选择器（已 grep 确认），
但 `display: contents` 会改变选择器求值范围，需要逐条复查 `__content` 下所有后代选择器。

### P4 — 闸门与可观测

- 把 `utils/streaming-render-stats.ts` 扩为 `markdown-render-stats.ts`（parse 次数、
  sanitize 次数、被处理字符量），两组件共用。测试断言：
  「一次输入只重算 ≤ 2 个块」「流式阶段 parse ≤ 块数 + chunk 数」（后者已有）。
- `package.json` 加 `verify:browser:markdown-blocks`。

## 四、风险登记

| 风险                                               | 影响                               | 处置                                       |
| -------------------------------------------------- | ---------------------------------- | ------------------------------------------ |
| CSS `:last-child` 语义变化                         | 视觉回归（气泡/推理块间距）        | P3 审计 + 真机截图                         |
| happy-dom 无法验证等价性                           | 闸门假绿                           | 等价性只在真机探针断言；happy-dom 只测结构 |
| `YdCodeBlock` 挂载记账出错                         | 组件实例泄漏 / appContext 丢失     | 按块 key 记账 + 卸载测试                   |
| 极端文档块数爆炸                                   | vnode/DOM 数量线性膨胀             | 2000 块护栏退回全量渲染                    |
| `display: contents` 无障碍                         | 部分浏览器曾把该元素移出可访问性树 | 包装层无 role、无语义，可接受；记录备查    |
| 缓存键漏维度（`math` / `highlight` / `codeBlock`） | 串味（如高亮关闭后仍拿到高亮产物） | 键含 mode 位 + 三 prop 变更清缓存          |

## 五、明确不做

- **不复用 `createStreamingBlockSplitter`**（见 2.1，7/24 边界不一致，编辑场景不可接受）。
- **不做「只缓存 parse」的折中**（见 1.2，只拿回 25%）。
- **不以「性能」立项**（见 1.4，10k 字文档收益用户不可感知）。
- **不动 `streaming-markdown.vue` 的渲染模型**（它已经是块级，本次只把缓存/统计抽出去共用）。

## 六、工作量与验收

| 阶段 | 内容                                             | 估时   |
| ---- | ------------------------------------------------ | ------ |
| P0   | 滚动同步 + 预览态滚动容器                        | 0.5 天 |
| P1   | `utils/markdown-blocks.ts` + 单测 + 真机等价探针 | 1 天   |
| P2   | `markdown.vue` 切换 + 水合作用域 + TOC/print     | 1.5 天 |
| P3   | CSS 审计 + 回归核验                              | 0.5 天 |
| P4   | 统计闸门 + 脚本接线                              | 0.5 天 |

验收（每阶段跑一遍完整门禁）：
`vp check --fix` → 全量 `pnpm test` → `pnpm guard` → `pnpm validate:types(:demo/:docs)` →
`node scripts/browser-verify-markdown-blocks.mjs`（P1 起）。

可量化的通过标准（全部来自本方案的实测基线）：

1. 40k 字 / 467 块文档，单次输入渲染耗时 ≤ 5 ms（基线 15.08 ms）。
2. 单次输入的 DOM 变更节点数 ≤ 2 个块的内容量（基线：全篇重建，重建比例 1.43×）。
3. 未变化块内保持选区（基线：每次输入选区丢失）。
4. 未变化块的 shiki/mermaid 水合次数 = 0（基线：每次输入全量重水合）。
5. 语料等价性：`join(block.html) === sanitize(parse(doc))` 全绿。

## 七、落地记录（2026-10-29 完成）

五个阶段全部完成。与方案的**实质偏离**（都是执行中测量出来的，已写进代码注释）：

1. **`buildMarkdownBlocks` 返回 `MarkdownBlockView[] | null`，不是方案里的 `BlockView[]`。**
   `null` 与 `[]` 必须能区分：`[]` 是「文档确实没有可见块」（空串 / 纯空白 / 只有
   link 定义），`null` 是「切不动，别切」（块数超限 / marked 替身缺 `lexer`）。
   第一版把两者都返回 `[]`，导致「超限退回」与「空文档」在调用方无法区分。

2. **多了一个 `domKey` 字段。** 方案里打算把缓存键直接写进 `data-yd-block-key`，
   实测这会**把用户 markdown 原文泄露到 DOM 属性里**，并让
   `markdown-security.test.ts` 的 `html.includes("data:image/svg")` 假红。
   改为 32 位 FNV-1a 哈希 + 文档内去重后缀。

3. **happy-dom 的 DOMPurify 不是「剥块级标签」，而是「只脱第一个顶层元素的壳、
   之后完全不执行白名单」**（方案 §P1 的表述不准确，已更正到
   `src/utils/sanitize-html.ts` 头注）。由此：
   - 块级消毒必须加一个包装层（`data-yd-md-w`）把「第一个元素」让给它；
   - 顺带发现并修复了 `sanitizeHtml` 的**产品级安全缺陷**（happy-dom 宿主下
     `<script>` 从不被剥除，既有测试是偶然通过）。

4. **`codeMounts` 必须按 `domKey` 记账、也按 `domKey` 对账。** 方案只写了「按块 key
   记账」。第一版记账用 domKey、对账用 `key`，两边永不相等 → 每帧全量卸载重挂，
   真机实测 `keptIdentity` 0/5。已由
   `tests/markdown-codeblock.test.ts`「未变化块里的 YdCodeBlock 实例原地保留」锁住
   （变异验证：改回 `v.key` 立即变红）。

5. **P0 的两条缺陷与重构无关，是独立发现并单独修复的**：分屏同步滚动两向都没接线、
   预览态没有滚动容器。两条都补了行为级测试（既有测试只断言元素存在，改坏也绿）。

**真机验收结果**（`pnpm verify:browser:markdown-blocks`，dist 产物 + 真实 Edge）：

| 指标                      | 基线                    | 现在            |
| ------------------------- | ----------------------- | --------------- |
| 等价性语料                | —                       | 41/41           |
| 未变化块身份保持（60 块） | 0/70                    | 69/70（仅尾块） |
| 单次输入 DOM 变更节点     | 217+217（重建比 1.43×） | 1+1             |
| 未变化块内选区            | 每次丢失                | 保留            |
| shiki 重水合次数          | 每键 3 次               | 0               |
| `YdCodeBlock` 实例保留    | 0/5                     | 5/5             |

**测试增量**：`markdown-blocks.test.ts` 40 · `markdown-block-incremental.test.ts` 7 ·
`markdown-split-scroll.test.ts` 4 · `markdown-block-css.test.ts` 4 ·
`markdown-codeblock.test.ts` +2。全量 **502 文件 / 9085 用例全绿**。

## 八、收尾自审发现的最后一个缺陷（已修 + 变异锁定）

自查 diff 时发现：**块模式 → 退回模式（块数超限）的切换路径没有清 `codeMounts` 账**。
后果推演：退回路径的水合以空 key（`""`）记账；第一次退回看似正常，**第二次**退回
内容变更时 `codeMounts.has("")` 跳过重挂，而 v-html 已把旧 DOM 整棵替换 ——
代码块从页面上消失，且旧实例的响应式作用域泄漏。空内容 / 解析异常两条路径同理。

修复：三条非块级路径（null / `[]` / catch）在提交前一律 `unmountCodeBlocks()`。
测试：`markdown-codeblock.test.ts`「块模式切到退回模式后，连续两次内容变更都保持
YdCodeBlock 挂载」—— 用 2001 个段落越限触发退回，**连续两次**退回内容变更都断言
组件存在（一次不够：第一次会以空 key 重新记账，缺陷只在第二次显现）。

⚠️ 这条测试的断言标记曾写错：替换标记用了 `42`，与段落编号 `段落 42` 撞车，
`includes("42")` 在旧 DOM 上就为真 —— **变异验证（改回不清账）测试仍然绿**，
暴露出假绿后才改成无碰撞的 `424242` 并重新变异确认变红。
教训：**「变异验证」必须真跑，不能只写一条理论上能抓缺陷的断言。**

涉及文件：`markdown.vue`（3 处路径补清账）+ `markdown-codeblock.test.ts`（+2 用例）。
