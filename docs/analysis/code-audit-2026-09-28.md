# yd-admin 全量代码审计报告

> 审计日期：2026-09-28 · 版本 `0.4.2`
> 范围：安全 / 性能 / API 设计 / 规范符合性
> 方法：静态审计（grep + 读码）+ **真机 CDP 实证**（关键结论不靠推断）
> **复检状态**：本报告提出问题已按「修复进度」表逐条处理并实证（见文末）。
> **最终收口 2026-09-29 11:18**：全链 10 项全通（含本轮 #10 补正后的对照度 34/34、体积 764.19 kB gz）。

---

## 修复进度（2026-09-28 复检）

| #   | 事项                                | 状态                               | 实证方式                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| --- | ----------------------------------- | ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | mermaid 消毒顺序                    | ✅ 已修复                          | 真机 CDP 复现 3 载荷 → 改 `normalizeSvgViewBox` 内消毒 → `mermaid-sanitize-order.test.ts` 证伪（改回旧写法 2 红）                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| 2   | 4 处 `watch(() => [...])`           | ✅ 已修复                          | 改多源数组形式；grep 确认无残留                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| 3   | chat-page 流式 O(n²)                | ✅ 已修复                          | 探针量化「30 次纯正文更新 → 30 次 keys 换引用」→ 改身份稳定 keys → `chat-page-keys-stability.test.ts` 证伪（改回朴素 map → `expected 30 to be 1`）                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| 4   | `docs/**` prop 漂移                 | ✅ 已修复                          | `form`/`progress`/`context-menu`/`auto-complete`/`steps`/`tabs`/`statistic` 全部改正                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| 5   | `apps/demo` prop 漂移               | ✅ 已修复                          | 新守卫 `check-prop-drift.js` **额外**发现 8 处本报告漏报的漂移（TreeSelect/ColorPicker/ChatBubble×2/Conversation/Tabs/Login×2），全部改正                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| 6   | demo + docs 纳入门禁                | ✅ 部分解决                        | 新增 **prop-drift 守卫**（第 8 项守卫），把「prop 漂移」这条路径自动化；完整类型检查仍待办                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| 7   | `check-docs.js` 校验 prop 表        | ✅ 超预期解决                      | 由 `check-prop-drift.js` 独立承担，覆盖面更广（含 demo）                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| 8   | `sanitizeMermaidSvg` 白名单复核     | ✅ 已修复                          | **结论与初判相反**：`html` 档是纯攻击面（12 类图实测零 foreignObject / 零 HTML 元素），但它顺带保住了 mermaid 的 ARIA `role`。改为 `svg + svgFilters + ADD_ATTR:["role"]`，真机 12 类图 ARIA 等价、HTML 放行数 0、6 类 XSS 载荷全剥除。新增 `tests/mermaid-sanitize-allowlist.test.ts`（7 用例）并逐条证伪                                                                                                                                                                                                                                                                                                                                             |
| 9   | `check-registration` 未导出检测     | ✅ 已修复                          | 新增反向检查：从文件系统出发找「顶层组件文件（`<类>/<目录>/<目录>.vue`）未被任何 barrel 可达」。**证伪**：移除 `YdAvatar` 导出后旧守卫 `EXIT=0` 静默放过、新守卫 `EXIT=1` 报出                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| 10  | `check-contrast` 自动发现           | ✅ 已修复（**抓出 3 处真实失败**） | 新增 fg/bg 兄弟对自动发现，未覆盖即报错（宁严勿宽）。实测 `34/34 pairs checked, 0 uncovered, 8 exempt`。当场发现 9 组从未被检查的真实配色对，**其中 3 组实测不达标**：① `--yd-chat-assistant-avatar` 浅 4.50 / 暗 4.52（**级联陷阱**：生效的是后加载的 `ai.css` 别名 `rgba(37,99,235,0.1)` 而非 `component.css` 的 `#eff6ff`）→ 改指 `--yd-ai-accent-strong` = 浅 5.83 / 暗 6.38；② `--yd-layout-sidebar-active` 浅 4.24 / 暗 4.42（**激活态是独立配色对**，此前被误以为已被「侧边栏」那对覆盖）→ 5.49 / 6.26；③ 顺带修 `corporate` 主题同款问题（4.24 → 8.65，改用更深实心品牌色）。另修守卫自身的 `color-mix()` 解析缺陷（会静默丢掉混合比例，见下） |
| 11  | **【新增】隐式 `$attrs` 冒充 prop** | ✅ 已修复                          | `YdLogin`/`YdLoginCentered` 的 `loading`/`error` **未声明**，裸 `loading` 靠 `$attrs` 透传恰好生效（无类型检查、`error` 会渲染成原生属性）。已改显式受控 prop + `immediate` 同步；`tests/login-controlled-state.test.ts`（10 用例）证伪                                                                                                                                                                                                                                                                                                                                                                                                                |

> **守卫数量由 7 → 8**：`prop-drift` 已并入 `pnpm guard` 链，`package.json` 的 `guard` 脚本与
> `guard:prop-drift` 单跑脚本均已注册。

### 全链验证结果（2026-09-29 11:18 最终收口）

> 本轮（#10 补正）改了 `src/styles/tokens/*.css` 与 `scripts/check-contrast.js`，
> 已**重出 dist** 后复跑下列环节。括号内为 08:30 上一轮的数值（供对比）。

| 环节                                 | 结果                                                                                                                        |
| ------------------------------------ | --------------------------------------------------------------------------------------------------------------------------- |
| 八项守卫 `pnpm guard`                | ✅ 8/8 `EXIT=0`                                                                                                             |
| ↳ `check-contrast`（本轮重点）       | ✅ `34/34 pairs checked, 0 uncovered, 8 exempt`（上轮 18/18 且 2 处未覆盖）                                                 |
| ↳ `check-registration`               | ✅ `130 exported, 130 registered, 143 reachable, 0 unexported`                                                              |
| ↳ `tests/mermaid-sanitize-allowlist` | ✅ 7 passed                                                                                                                 |
| 格式 `vp check`（格式部分）          | ✅ 1323 files correctly formatted                                                                                           |
| 类型 `vue-tsc --noEmit`              | ✅ `EXIT=0`                                                                                                                 |
| `oxlint`                             | ✅ 531 files，0 warnings / 0 errors（`tsgolint` 走 231 环境错，已用 oxlint 独立复核）                                       |
| 全量测试 `vp test run`               | ✅ **391 files / 8077 tests passed**，`EXIT=0`                                                                              |
| 构建 `vp pack --clean`               | ✅ 76 files，3.53 MB（`Cleaning 86 files` → 无陈旧残留）                                                                    |
| `validate:exports`                   | ✅ passed                                                                                                                   |
| `validate:size`                      | ✅ **76 files / 3444.42 kB raw / 764.19 kB gz**（上轮 3442.59 / 763.21）；重依赖隔离检查通过                                |
| `pnpm docs:build`                    | ⚠️ 环境性失败 `spawnSync git EBUSY`（**落于 `configResolved` 阶段，早于任何页面渲染**，非本次改动所致）；已改用静态体检代替 |

> **⚠️ PowerShell 执行提示**：`./node_modules/.bin/vp` 会撞执行策略
> （`vp.ps1 ... 禁止运行脚本`），改用 `vp.cmd` / `npx --no-install vp` /
> `node .\node_modules\vitest\vitest.mjs`；或直接调 node 入口
> （`node scripts/*.js`、`node .\node_modules\vue-tsc\bin\vue-tsc.js --noEmit`）。

---

## 结论速览

| 维度       | 结论                                                   | 真问题数    |
| ---------- | ------------------------------------------------------ | ----------- |
| 安全       | ⚠️ **1 个已实证的可利用 XSS**，其余防线完好            | 1 高        |
| 性能       | ⚠️ 流式长对话存在 **O(n²) 退化**，机制被响应式依赖绕过 | 1 高 · 2 中 |
| API 合理性 | ⚠️ **demo 与 docs 大面积 prop 漂移**（静默空壳）       | 2 高 · 6 中 |
| 规范符合性 | ⚠️ **门禁存在结构性盲区**（demo/docs 不在任何守卫内）  | 3 高        |

**总体判断**：代码架构与既有防线（sanitize 全链路、令牌体系、七项守卫）设计水平高，但存在 **3 类系统性缺口**——① 消毒与 DOM 操作的**顺序错误**；② **响应式依赖链**导致的隐形性能退化；③ **`apps/demo` 与 `docs/**` 无任何门禁**导致的 API 漂移长期无人发现。
（①②③ 均已在本次复检中修复，其中 ③ 已新增守卫补上。）

---

## 一、安全审计

### 🔴【高 · 已实证】未消毒 SVG 经 `innerHTML` 挂载到 body，真实浏览器可执行脚本

**位置**：`src/utils/mermaid-render.ts:344`（`host.innerHTML = svg`）+ `:345`（`owner.body.appendChild(host)`）

**调用链**：`renderMermaidSvg:424`

```ts
return applyPresentSize(sanitizeMermaidSvg(normalizeSvgViewBox(raw)), options);
//                     ↑ 先消毒           ↑ 但这一步已经用未消毒的 raw 做过 innerHTML
```

**消毒发生在 `normalizeSvgViewBox` 之后** —— 而 `normalizeSvgViewBox` 内部已经用 `innerHTML` 把**原始未消毒的 mermaid 输出**解析并**挂载到了 `document.body`**。

**真机实证（CDP + Edge headless，非推断）**：
复刻该函数的 DOM 动作，喂 6 类 SVG 载荷，**正对照通过**（确认探针 JS 确实在该页面执行）后测得：

```
命中 3 个载荷：img-onerror, fo-img-onerror, animate-onbegin
```

即 `<image onerror>`、`<foreignObject><img onerror>`、`<animate onbegin>` 三类 SVG 事件处理器
**在真实浏览器中确实被执行**。`<script>` 元素与 `javascript:` href 未命中（被浏览器/SVG 规范拦）。

**为什么现有防线拦不住**：

1. `sanitizeHtml` 在 `innerHTML` **之后**才跑，来不及拦。
2. `host` 用的是 `createElement("div")` + `innerHTML` + `appendChild(body)`，而**不是**
   `DOMParser` / `template.content`（后者解析出的文档是 inert 的，不会执行任何东西）。
3. `securityLevel: "strict"`（`mermaid-render.ts:90`）是 mermaid 自己的消毒层，它能拦住**大部分**
   注入，但**它保护的是「mermaid 生成的 SVG」，不是「项目对 SVG 做的二次 DOM 操作」**——
   这里绕过它的正是项目自己新增的这一步。
4. **测试环境掩盖**：`tests/mermaid-render.test.ts:94-97` 的注释明确写着
   「happy-dom 环境下 DOMPurify 对 SVG 内容不可靠……payload 剥除断言以真实浏览器验证为准」——
   **这句话本该被视为「必须有真机核验」的待办，实际只做了 `sanitizeMermaidSvg` 单函数的验证，
   没有验证「顺序」**。

**可利用性评估（诚实结论）**：

- 触发前提是**恶意 mermaid 源码产出带 `on*` 的 SVG**。本项目 mermaid 用户输入来自 **LLM 输出**
  （`YdMarkdown` 渲染流式回答里的 ```mermaid 围栏），属**不可信输入源**。
- `securityLevel: "strict"` 会显著收窄可达性（mermaid 会剥掉多数内联 HTML），
  但**不能证明不可达** —— 攻击面还包括 mermaid 自身解析漏洞、未来版本回退、
  以及 `raw` 来自 `api.render` 的任何非预期路径。
- **判定：真实漏洞，不是理论风险。** 修复成本极低（调换顺序），没有理由不修。

**修法（推荐）**：

```ts
// 方案：先消毒，再量 bbox（量 bbox 必须挂载，但挂载的已是消毒产物）
const safe = sanitizeMermaidSvg(raw);
return applyPresentSize(sanitizeMermaidSvg(normalizeSvgViewBox(safe)), options);
```

⚠️ 顺序约束仍然成立（定尺寸依赖 viewBox，viewBox 依赖 bbox），只需把 `sanitize` 提到最内层。
消毒两次是幂等的、零额外语义风险。（或让 `normalizeSvgViewBox` 内部改用
`DOMParser` 解析后先消毒再挂载。）

**回归守卫建议**：新增断言「`normalizeSvgViewBox` 的入参必须已消毒」不宜靠 mock 断言顺序，
更稳的是**直接断言 `renderMermaidSvg` 传给 `normalizeSvgViewBox` 的字符串已被消毒**
（mock `sanitizeMermaidSvg` 让它打标记，断言标记出现在 `normalizeSvgViewBox` 的入参里）。
⚠️ 必须**证伪**：改回旧顺序 → 断言必须红。

### 🟡【中 · 需真机复验】`sanitizeMermaidSvg` 白名单偏宽

`sanitizeMermaidSvg`（`:148`）用 `USE_PROFILES: { html: true, svg: true, svgFilters: true }`，
**未显式 `FORBID_TAGS: ["foreignObject"]`**，也未限制 `href`/`xlink:href`。
考虑 `htmlLabels:false` 后节点标签已走 `<text>`，`foreignObject` 是否还需要保留值得复核
（注释说「边标签可能仍产出」）。**建议实机验证** `<use href>` / `foreignObject` 路径。

### 🟢 确认无问题

- 全部 `v-html` 渲染点（markdown / mermaid / code-block / streaming-markdown / icon / menu /
  flow-node / tab-bar）**均经 `sanitizeHtml` 或 `escapeHtml`**。
- `artifact.vue` 的 iframe 沙箱配置**正确**：`sandbox="allow-scripts"` 且**无** `allow-same-origin`
  → 脚本运行在 opaque origin，无法读父页 DOM/cookie。
- `localStorage` 明文点（主题配置、表格列可见性）**均非敏感数据**；聊天内容强制走 `secure-storage` 加密。
- 未发现硬编码密钥/token；无 `eval` / `new Function` / `document.write` 注入点。

---

## 二、性能审计

### 🔴【高】流式输出下虚拟滚动前缀和退化为 O(n²)

**位置**：`chat-page.vue:508` + `use-chat-scroll-virtual.ts:52-63`

```ts
// chat-page.vue:508
keys: computed(() => allMessages.value.map((m) => m.id)),

// use-chat-scroll-virtual.ts:52
const prefix = computed(() => {
  const n = count.value;
  for (let i = 0; i < n; i++) { arr.push(acc); acc += heightAt(i); }  // heightAt → cacheKeyOf → keys.value[index]
});
```

**缺陷链**：

1. `prefix` 通过 `heightAt(i)` → `cacheKeyOf(i)` → **隐式依赖 `keys.value`**。
2. `keys` 是 `allMessages.map(...)`，而 `allMessages`（`:226-250`）依赖 **`props.streamingContent`**。
3. 流式期间**每来一个 token 就触发 `allMessages` 重算** → 即便消息数与 id 都没变，
   `.map()` 也**每次产出新数组** → `keys` 每次变化 → **`prefix` 每次 O(n) 全量重建**。
4. 整场流式输出 N 个 token ⇒ **O(N·n)**。

**后果**：长对话（n 大）流式输出时主线程持续卡顿。**这正是该项目声称用「height 缓存 + 二分」
要避免的退化**，被 `keys` 的响应式依赖链绕过去了。

**修法方向**：让 `prefix` 不依赖 `keys` 的**数组身份**，只依赖其**内容**：

- 方案 A：`keys` 改为只在「消息 id 序列真正变化」时才产生新引用（用 shallowRef + 显式比较）。
- 方案 B：`cacheKeyOf` 读一个**非响应式的 id 快照**（在 `count`/`measuredVersion` 变化时同步），
  切断 `prefix` → `keys` 的隐式响应式边。
- 方案 C：`prefix` 改为增量更新（append-only 时只算尾部），配合缓存失效版本号。

⚠️ 修完必须验证「`keys` 引用变化不再触发 `prefix` 重建」，并**证伪**（改回旧写法 → 断言红）。

### 🟠【中】4 处 `watch(() => [...])` 返回新数组 —— 恒触发 / 恒失效

**项目自己的记忆里已明确警告过这个坑**（多源必须写 `watch([() => a, () => b], cb)`），但仍在 4 处存在：

| 文件                       | 行  | 影响                                                                                                                  |
| -------------------------- | --- | --------------------------------------------------------------------------------------------------------------------- |
| `login/login.vue`          | 483 | **功能静默失效**：`showAccountLogin`/`showPhoneLogin` 运行时翻转**不触发**「当前 tab 失效则切首个可用」→ 停在空白 tab |
| `login/login-centered.vue` | 403 | 同上                                                                                                                  |
| `watermark/watermark.vue`  | 193 | **性能**：额外带 `deep: true`，任意依赖变化都触发全量 canvas 重绘                                                     |
| `captcha/captcha.vue`      | 206 | 低：误触发仅多做一次 `draw()`                                                                                         |

**判据**：`() => [a, b]` 每次求值返回**新数组**，`Object.is` 恒不等 → watch 源永远「变化」。
**正确写法**：`watch([() => a, () => b], cb)`。

### 🟠【中】列表模板内联函数调用，每次渲染全量重算

`chat-page.vue:859/865/868/880/893` 在 `v-for` 内直接调用
`toolCallsOf(msg)` / `isApprovalPending(msg, tool)` / `toolOutputOf(tool)` / `imagePartsOf(msg)` / `filePartsOf(msg)`。
其中 `imagePartsOf`/`filePartsOf`（`types/ai-message.ts:205-218`）每次对 `content` 做 `filter`，**无 memo**。
流式期间每 token 触发整条重渲染 ⇒ 反复 filter。量级可控但可观测。

### 🟢 确认无问题

- **流式块级增量实现正确**：`streaming-block-split` + `streaming-markdown` 的缓存有上限
  （`BLOCK_CACHE_LIMIT=500` 满则 clear），`fixBrokenMarkdown` 确实只扫增量尾部，O(尾块) 成立。
- **mermaid / shiki 缓存均有上限**（50/100 满则 clear）且 key 带 theme，无无限增长。
- **监听与定时器**：`conversation` / `use-table-virtual` / `use-chat-scroll-virtual` 均 rAF 节流
  且卸载 `cancelAnimationFrame`；`watermark`/`anchor`/`mermaid` 的 Observer 均 disconnect；
  `event-registry` 单例引用计数正确；**全文无 `{ permanent: true }`**。

### 附：两处小瑕疵

- `affix.vue:140` 在 `document` 上 `removeEventListener("scroll", onScroll)` —— 从未在该对象上 add，属无效调用（无害，但说明清理逻辑靠猜）。
- `tab-bar.vue:645,653,655` 三个 `setTimeout` 未保存 id，卸载期间会执行到已卸载实例（Vue 容忍，潜在 no-op）。

---

## 三、API 合理性审计

### 🔴【高】`apps/demo/src/App.vue` 传了不存在的 prop（静默空壳）

| 行   | 传入                                          | 组件实际认的                                | 后果                                 |
| ---- | --------------------------------------------- | ------------------------------------------- | ------------------------------------ |
| 4183 | `<YdStreamingText :text="..." :speed="50" />` | **文本走默认 slot**，无 `text`/`speed` prop | **组件渲染为空**，流式文本完全不显示 |
| 4072 | `<YdReasoning :loading="false" />`            | prop 名是 `streaming`                       | 推理组件不进流式态                   |
| 4215 | `<YdSuggestion :items="..." />`               | prop 名是 `suggestions`                     | 建议列表恒为空                       |
| 1636 | `<YdUpload :auto-upload="false" />`           | 无 `autoUpload`                             | prop 无效                            |

> 已逐条核验源码：`streaming-text.vue` 的 `Props` 接口无 `text`/`speed`（第 31-51 行），
> 内容确实是 `<slot />`（模板第 9 行）。

### 🔴【高】`docs/**` 文档示例大面积 prop 漂移（会直接误导使用者）

| 文档                                                                            | 传入                              | 实际 prop                            | 后果                                            |
| ------------------------------------------------------------------------------- | --------------------------------- | ------------------------------------ | ----------------------------------------------- |
| `docs/components/form.md:16,31,46,61,76`<br>`docs/guide/getting-started.md:140` | `:model`                          | **`modelValue`**                     | **表单数据未绑定**，校验/提交全空（影响面最大） |
| `docs/components/progress.md:14,23,24`                                          | `:percentage`                     | **`percent`**                        | 进度恒为 0%                                     |
| `docs/components/context-menu.md:18`                                            | `:menus`                          | **`items`**                          | 菜单不渲染                                      |
| `docs/components/auto-complete.md:15`                                           | `:suggestions`                    | **`options`**                        | 无候选                                          |
| `docs/components/steps.md:16`                                                   | `:active` + `<template #default>` | **`current`**；且**全文零 `<slot>`** | 自定义步骤模板从不渲染                          |
| `docs/components/statistic.md:31`                                               | `:formatter`                      | 无此 prop                            | 格式化示例无效                                  |

> `form.vue:27` 确认 prop 为 `modelValue`；`:105` 的 `model: toRef(props, "modelValue")` 是
> **内部 provide 的 key**，不是 prop —— 文档很可能是照着这个内部 key 写的。

### 🟢 确认无问题

- **slot 声明/使用**：132 处声明全部有消费，未发现「用了但没声明」。
- **emits 一致性**：`change` 全库统一回传原始 value（上轮收敛已到位），无漏网。
- **导出完整性**：6 个分类 barrel 与 `index.ts` 一致；`ai-action-button`/`ai-feedback-panel`
  是**有意不导出**的库内基件（有注释说明），非缺陷。
- **可选值语义**：未发现 `0`/`false` 被 `||` 吞掉的实质缺陷（`|| ` 多用于文案 i18n 兜底）。
- **类型收窄**：`size`/`variant`/`fit`/`status` 等已收窄到字面量联合或 `ComponentSize`。

---

## 四、规范符合性与门禁盲区

### 🔴【高】`apps/demo/**` 与 `docs/**` 不在任何门禁覆盖内

- `vite.config.ts` 的 test include 仅 `tests/**`；`tsconfig.json:29` 的 include 仅 `src` + `docs/.vitepress/theme`。
- ⇒ 这两个目录里的「传了不存在的 prop」「交互没接线」「类型错误」**零拦截**。
- **这正是上面第三节所有问题的成因** —— 它们不是「不小心」，而是**结构上没人管**。
- 项目已有 `scripts/browser-verify.mjs` 能做真机核验，但它是**独立命令，不在 `pnpm check` 链上**。

### 🔴【高】新增组件时，「忘加分类 `index.ts` 导出」不会报错

`check-registration.js` 从 **barrel 出发**做匹配 —— 组件目录**没被导出时根本不在检查集合里**，
既不报 missing 也不报 unnamed。后果：`yd-admin/base` 等子路径入口缺组件，消费者按需导入失败。
同类：**「忘加 i18n key」也不报**（`check-locales.js` 只比对两份语言包的 key 集合是否一致，
**两处都不加则通过**，运行时回落到 key 字符串）。

### 🟠 其它守卫盲区

| 守卫                   | 盲区                                                                                                                                      |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `check-tokens.js`      | **只扫 `.css` 独立文件**，漏 `<style scoped>` 内联样式里的幽灵令牌                                                                        |
| `check-contrast.js`    | 18 组检查项是**手工枚举**的，新组件新配色**永不自动纳入**                                                                                 |
| `check-docs.js`        | **不校验文档 props 表与实际 props 是否一致**（第三节的文档漂移因此长期存在）；`mentioned` 分支只要页面里出现 `YdXxx` 字符串即算「有文档」 |
| `check-naming.js` §9.8 | 属性白名单仅 7 个，`value`/`content`/`summary` 等漏；`:aria-label="'Delete ' + name"` 这类动态拼接拦不住                                  |
| `pnpm check`           | **不做类型检查**（`typeCheck: false`），类型错误只有 `validate:types` 拦，而它同样**不含 `apps/demo`**                                    |

### 🟢 确认无问题

- `scripts/naming-baseline.json` 当前为 **`{"entries": []}`（空基线）** —— 意味着任何新违规立即阻断，机制正常。
- `scripts/size-baseline.json` 为真实快照（76 files / 3.48 MB / 765 KB gz），`GROWTH_LIMIT=1.5`，门禁有效。
- 七项守卫本身**均能真实失败**（本轮多次触发），不是空壳。

---

## 五、建议的处理优先级

| #   | 事项                                                                       | 严重度 | 修复成本             |
| --- | -------------------------------------------------------------------------- | ------ | -------------------- |
| 1   | `mermaid-render.ts` 消毒顺序（未消毒 SVG 挂 body）                         | 🔴 高  | **极低**（调换一行） |
| 2   | 4 处 `watch(() => [...])` → 多源形式                                       | 🔴 高  | 低（4 行）           |
| 3   | `chat-page` 流式 O(n²)（切断 `prefix`→`keys` 响应式边）                    | 🔴 高  | 中                   |
| 4   | `docs/**` prop 漂移（`model`/`percentage`/`menus`/`suggestions`/`active`） | 🔴 高  | 低（改文档）         |
| 5   | `apps/demo` prop 漂移（`StreamingText`/`Reasoning`/`Suggestion`）          | 🟠 中  | 低                   |
| 6   | 把 `apps/demo` + `docs` 纳入类型检查/真机核验链                            | 🟠 中  | 中（治本）           |
| 7   | `check-docs.js` 增加「文档 prop 表 vs 实际 props」校验                     | 🟠 中  | 中（治本）           |
| 8   | `sanitizeMermaidSvg` 白名单复核（`foreignObject`/`href`）                  | 🟠 中  | 低（需真机）         |
| 9   | `check-registration` 增加「组件目录未被导出」检测                          | 🟠 中  | 中                   |
| 10  | `check-contrast` 检查项自动发现（替代手工枚举）                            | 🟡 低  | 中                   |

### 两条贯穿性建议

1. **「顺序」是一类未被守卫覆盖的缺陷**：同类的还有「判断与取值必须同一次调用」（URL 安全）。
   建议在规范里把「安全处理与 DOM/字符串操作的先后顺序」单独列条，并要求**真机验证顺序**。
2. **测试环境能力必须显式标注**：`mermaid-render.test.ts:94` 已经诚实写了「happy-dom 不可靠、
   以真机为准」，但**没有对应的真机核验清单项** → 建议注释里出现「以真机为准」时，
   必须在 `scripts/browser-verify.mjs` 里有对应用例，否则视为未验证。
