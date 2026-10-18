# yd-admin 组件审计报告（功能 / 规范 / 文档齐全度）

> 检查日期：2026-10-18 · 版本 `0.4.7-dev.2`（`master` @ `37c2db5`，工作区干净）
> 范围：**组件定义规范性 / 潜在功能缺陷 / 文档齐全度**（B4-5② 弱断言治理收官后的全量复核）
> 方法：既有 15 项守卫 + `vue-tsc` + `docs`/`demo` 类型检查 + 只读审计脚本（E1~E6 / C1~C7）+ **逐条人工复核**
> 关联：上一份报告 `docs/analysis/component-audit-2026-09-29.md`（P0/P1/P2-1/P2-2 已修并固化）

---

## 一、结论速览

| 维度                                   | 结论                                              | 真问题 |
| -------------------------------------- | ------------------------------------------------- | ------ |
| 自动化门禁（15 项守卫 + 3 项 vue-tsc） | 全绿                                              | 0      |
| 测试（436 文件 / 8714 用例）           | 全绿，弱断言治理后扫描器 0 空洞                   | 0      |
| i18n（`t()` 引用不存在的 key）         | ✅ 无（上一轮 P0-1 的 7 个 key 已修，本轮复扫 0） | 0      |
| emit / slot 声明未用                   | ✅ 0（含同目录 composable 的 emit 已纳入扫描）    | 0      |
| 组件标签属性名写错（裸属性）           | 13 组初报 → **1 组真**（`theme` 应为 `type`）     | 1      |
| 声明但从不渲染的 prop                  | 2 组初报 → **2 组真**                             | 2      |
| 文档属性表覆盖不足（< 50%）            | 101 个 ≥5 props 的页面中 **30 页**                | 30     |
| 残留调试语句                           | 4 组初报 → **0 真**（全部有开关 / 是 JSDoc 示例） | 0      |

**核心结论：功能层面没有新的「完全失效」缺陷，但有 1 个用户可见的 demo 错误（主题不生效）+ 1 个死 prop + 2 个声明未用的 prop + 大面积的文档属性表缺失。**

---

## 二、门禁基线（本轮实测）

| 项                              | 结果                                                             |
| ------------------------------- | ---------------------------------------------------------------- |
| `pnpm check`                    | ✅ 15 项守卫全过                                                 |
| `vp test`                       | ✅ 436 文件 / 8714 用例，EXIT=0                                  |
| `vue-tsc --noEmit`（库）        | ✅ EXIT=0                                                        |
| `validate:types:demo` / `:docs` | ✅ EXIT=0                                                        |
| `vp pack --clean`               | ✅ 81 files / 3.81 MB                                            |
| 审计脚本规模                    | 131 导出组件 / 129 文档页 / 129 侧边栏 link / 145 接口注册表文件 |

> **门禁全绿 ≠ 无问题**：下面每条都给了「为什么这 15 项拦不到」。

---

## 三、真实缺陷

### 🟠 P1-1 · demo 的登录卡片传错 prop 名：`theme` 应为 `type`（主题变体全部失效）

**位置**

- `apps/demo/src/App.vue:4849` `theme="default"`
- `apps/demo/src/App.vue:4868` `theme="gradient"`
- `apps/demo/src/App.vue:4887` `theme="minimal"`

**现象**：`login-centered.vue` 的 prop 叫 **`type`**（`login-centered.vue:259`
`type?: "default" | "gradient" | "minimal" | "dark"`），根元素类名是
`e(\`theme--${type}\`)`。demo 传的是 `theme`（不是 prop）⇒ 作为 fallthrough attr
落到根 `<div theme="gradient">` 上，**完全不起作用**；`type`保持默认`"default"`。

后果：demo 里三张「default / Gradient / minimal 主题」卡片**长得一模一样**，
而 CSS 里 `.yd-login-centered__theme--gradient` / `--minimal` 两套样式**永远不生效**。

**为什么门禁拦不到**

- `check-prop-drift` 只扫**绑定属性**（`:prop`），`theme="gradient"` 是裸属性 → 不在扫描范围。
- `vue-tsc` 未开 `strictTemplates`（仓库任何 tsconfig 都没有该选项）⇒ 组件上的未知属性不报错。
- 文档也没兜住：`docs/components/login-centered.md` 的属性表**只有 `title` 一行**，`type` 从未被文档记录。

**修法**：`theme=` → `type=`（3 处）；顺带把 `type` 写进文档属性表。

---

### 🟡 P2-1 · `YdFileManager` 的 `title` 是死 prop（文档 + 类型都承诺，组件不渲染）

**位置**：`src/components/base/file-manager/types.ts:14`（`title?: string`）、
`docs/components/file-manager.md:26`（属性表 `title` → 说明「标题」）、
`src/components/base/file-manager/file-manager.vue`（全文 **0 次** `title`）

**现象**：用户按文档写 `<YdFileManager :data="..." title="我的文件" />`，**界面上不会出现任何标题**。
props 里声明了、文档里写了、模板里没有 —— 三处互相矛盾，且都不报错。

**为什么门禁拦不到**：`check-docs` 只校验「页面存在 / 被提到」，不校验「文档里的属性是否真被渲染」；
`vue-tsc` 只保证类型成立（声明了就成立），不保证被使用；E2 类检查（声明未用）**不在任何门禁里**。

**修法**（二选一，建议后者）：

1. 删文档 + 删 prop（承认没有标题功能）；
2. 补实现：在文件树上方渲染 `title`（需同时补一条「删掉渲染会红」的接线断言）。

---

### 🟡 P2-2 · 文档属性表大面积缺失（30 / 101 页覆盖不足 50%）

**判据**：`defineProps` 声明的 prop 数 vs 文档里「属性 / Props / API」章节的表格行数。
**最严重的 12 页**：

| 文档页           | props | 文档行 | 覆盖率 |
| ---------------- | ----- | ------ | ------ |
| `color-picker`   | 15    | 1      | 7%     |
| `login-centered` | 15    | 1      | 7%     |
| `layout-header`  | 20    | 2      | 10%    |
| `tabs`           | 20    | 3      | 15%    |
| `drawer`         | 13    | 2      | 15%    |
| `textarea`       | 12    | 2      | 17%    |
| `login`          | 17    | 3      | 18%    |
| `divider`        | 5     | 1      | 20%    |
| `captcha`        | 9     | 2      | 22%    |
| `cascader`       | 9     | 2      | 22%    |
| `chart-bar`      | 27    | 6      | 22%    |
| `dropdown`       | 8     | 2      | 25%    |

**为什么门禁拦不到**：`check-docs` 只判「有页面 + 被侧边栏登记 + 有 `## 属性` 章节」，
**不校验行数**。`login-centered` 的 1 行 `title` 就能让门禁通过 —— 这也是 P1-1 没被发现的直接原因。

**修法**：优先补**高频组件**（`tabs` / `drawer` / `textarea` / `login*` / `color-picker` / `cascader`）；
若要一次性封死，可加守卫「props ≥ 5 的组件，属性表行数 ≥ props 的 60%」（宁漏勿误，先按白名单跳过函数式 API 页）。

---

### 🔵 P3-1 · `YdLoginCentered` 的 `minHeight` 声明但从不使用

**位置**：`src/components/base/login/types.ts:29`（`minHeight?: string`）、
`login.vue:558` 有 `min-height: v-bind("props.minHeight")`，
但 `login-centered.vue` 全文 **0 次** `minHeight`（它通过 `...getLoginBaseDefaults()` 继承了该 prop）。

**现象**：`<YdLoginCentered min-height="60vh">` 静默无效；同一 prop 在 `YdLogin` 上有效 —— 两个组件的同名 prop 行为不一致。

**为什么门禁拦不到**：同 P2-1（声明未用不在任何门禁里）。

**修法**：给 centered 的根元素加 `style="min-height: ..."`（与 `login.vue` 一致），或从 centered 的 props 里剔除。

---

### 🔵 P3-2 · `YdIcon` 上的 `focusable="false"` 落到了 `<span>` 上（无效属性）

**位置**：`src/components/base/model-selector/model-selector.vue:15`
`<YdIcon v-if="showIcon" name="model" :size="16" focusable="false" />`

**现象**：`YdIcon` 的根是 `<span :class="cn('yd-icon')" ... v-bind="$attrs">`，
`focusable` 是 **SVG** 属性，落到 `span` 上没有任何效果（本意大概是给内层 `<svg>`，
但内层是 `v-html` 填充的，属性传不进去）。

**为什么门禁拦不到**：裸属性 + 无 `strictTemplates`（同 P1-1）。

**修法**：删掉该属性（`YdIcon` 不需要它）；若确实要防 IE 的 SVG 焦点，应在组件内部的 `<svg>` 上固定写死。

---

### 🔵 P3-3 · `YdTreeNode` 仍无独立文档页（2026-09-29 报告遗留项）

**位置**：`src/components/data-display/index.ts:9` 导出 `YdTreeNode`，但 `docs/components/tree-node.md` 不存在。

**为什么门禁拦不到**：`check-docs` 的覆盖判据是「被任一页**提到**即算覆盖」，
`tree.md` 里出现了 `YdTreeNode` 字样 → 通过。

**修法**：若定位为「对外可用」→ 补 `tree-node.md` + 侧边栏 link；若定位为内部实现 → 从 barrel 移除导出（二者择一，别继续悬空）。

---

## 四、已排除的误报（**必读，省后人重复怀疑**）

| 初报                                                            | 初判         | 真相                                                                                                                                                   |
| --------------------------------------------------------------- | ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| E1 `YdChatPage model` / `show-sidebar`                          | prop 名写错  | **误报**：`model?: string` / `showSidebar?: boolean` 都在 inline `defineProps<{...}>()` 里（脚本只解析 `defineProps<Props>()` 形态）                   |
| E1 `YdInput disabled` / `YdSwitch disabled`                     | prop 名写错  | **误报**：`input.vue:140` / `switch.vue:37` 都有 `disabled: false`                                                                                     |
| E1 `YdMenu popup-align / dropdown-theme / layout / image-style` | prop 名写错  | **误报**：`popupAlign` / `dropdownTheme` / `layout` / `imageStyle` 均声明（kebab 归一化后命中）                                                        |
| E1 `YdKnowledgeGraph mode`                                      | prop 名写错  | **误报**：`mode?: "single" &#124; "multiple" &#124; "none"` 在 inline 字面量里                                                                         |
| E1 `YdTableColumn field / sortable`                             | prop 名写错  | **误报**：两者都是真 prop（`field` 是 vxe 风格别名，`sortable` 在 `table-column.vue:108`）；脚本命中的是 **JSDoc 代码块**                              |
| E2 `file-manager title`                                         | 声明未用     | **真**（见 P2-1）                                                                                                                                      |
| E2 `login-centered minHeight`                                   | 声明未用     | **真**（见 P3-1）                                                                                                                                      |
| E6 `modal-factory.ts console.*`                                 | 调试残留     | **排除**：`console.error` 在 `onOk` 回调的 catch 里（异常上报），另两处是 JSDoc 示例                                                                   |
| E6 `types.ts console.*`                                         | 调试残留     | **排除**：JSDoc 示例代码                                                                                                                               |
| E6 `crypto-helper.ts console.*`                                 | 调试残留     | **排除**：被 `if (debugMode)` 包裹                                                                                                                     |
| E6 `menu.vue @ts-ignore`                                        | 残留         | **误报**：`src/components` 全库 `grep "@ts-ignore"` = 0 命中                                                                                           |
| C1 `YdTreeNode`                                                 | 无文档       | **真**（见 P3-3，2026-09-29 已记录，仍未修）                                                                                                           |
| C2 13 页「无 demo」                                             | 文档缺示例   | **误报 10/13**：`<YdXxx>` 裸标签写在代码块里（第三种写法）；`message` / `notification` 是函数式 API，代码片段即正确形态；`voice-chat` 为 composable 页 |
| C3 `use-chat` / `voice-chat` 缺属性章节                         | 文档缺章     | **排除**：composable 页，无 props 可写                                                                                                                 |
| C7 95 页「深路径 import」                                       | 未走公共入口 | **按设计**：docs 在仓库内、直连源码以保证示例与源码同步；`validate:types:docs` 已覆盖这些文件，改名会立刻红                                            |
| C5 / C6 / E3 / E4 / E5 / E5b                                    | —            | **0 命中**（侧边栏无死链、无未登记页、无未用 emit/slot、无缺失 i18n key）                                                                              |

> ⚠️ 初报 13 组裸属性里真问题只有 1 组，误报率 92% —— 与上一轮（153 组里 5 组真）同源，
> 根因都是**脚本解析不到 inline `defineProps<{...}>()` 与「Props 在 types.ts」两种形态**。
> 因此 E1 若要固化进门禁，必须先修这两条解析路径，否则会立刻被误报淹没。

---

## 五、建议修复顺序

1. **P1-1（3 行）**：demo `theme=` → `type=`；同时补 `login-centered.md` 的 `type` 属性行。**收益最高、风险最低**。
2. **P2-1**：`YdFileManager title` 二选一（建议补实现 + 接线断言），顺手消掉「文档承诺但不渲染」。
3. **P3-1**：`minHeight` 对齐（补样式或剔除 prop）。
4. **P2-2**：按使用频率补文档属性表（先 `tabs` / `drawer` / `textarea` / `login*` / `color-picker`）。
5. **P3-2 / P3-3**：清理 `focusable`；`YdTreeNode` 补页或移除导出。
6. **加固门禁**（一次性封死整类问题，优先级高于逐条改数据）：
   - 给 `apps/demo` 与 `docs` 的 tsconfig 打开 `vueCompilerOptions.strictTemplates` —— 能一次性抓住 P1-1 这类**未知属性**（需先修完现存告警再开）；
   - 把「声明未用 prop」纳入守卫（E2 类）；
   - `check-docs` 增加「属性表行数 ≥ props×60%」的软门禁（白名单跳过函数式 API 页）。

---

## 六、复核记录

- E1 的 13 组逐条对照 `defineProps` 源码核实（含 kebab→camel 归一化与 inline 字面量）；
- E2 的 2 组逐条 `grep` 组件全文确认「0 次使用」；
- E6 的 4 组逐条查看上下文（catch 上报 / JSDoc / `debugMode` 开关）；
- C2 的 13 页逐页 `grep ":::demo"` 与 `"<Yd"` 计数；
- 文档覆盖率用「属性/Props/API 章节内表格行数」统计（**已排除** 只认 `## 属性` 造成的 7 页假零，例如 `calendar` 用 `## Props`、`flow-chart` 用 `## API`、`checkbox` 用 `## Checkbox 属性`）。
