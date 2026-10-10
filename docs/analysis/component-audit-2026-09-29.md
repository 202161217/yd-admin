# yd-admin 组件规范与文档完整性检查报告

> 检查日期：2026-09-29 · 版本 `0.4.3`（`master` @ `8e0a5f0`，工作区干净）
> 范围：**每个组件的定义规范性 / 潜在 bug / 文档齐全度**
> 方法：复用既有 10 项门禁 + **新写审计脚本**（130 导出组件 × 未绑定属性 / 声明未用 / i18n key / 文档结构）+ **实测类型检查**（把 `docs/**/demos` 临时纳入 tsconfig）
> **状态：P0 / P1 / P2-1 / P2-2 已修复并固化为门禁，详见 §六。**

---

## 一、结论速览

| 维度                                         | 结论                                                                       | 真问题 |
| -------------------------------------------- | -------------------------------------------------------------------------- | ------ |
| 自动化门禁（10 项）                          | 全绿，但**覆盖不到本报告下半部分**                                         | 0      |
| 组件结构规范（目录 / index / barrel / 注册） | ✅ 良好：130 导出 = 130 注册，0 未导出顶层组件                             | 0      |
| 类型安全                                     | 库内 `vue-tsc` 0 错；**`docs/**/demos` 实测 6 错（无门禁覆盖）**           | 6      |
| 组件定义正确性                               | 发现 **5 处「prop 名写错 → 静默失效」**（1 处在库内、4 处在 demo/docs）    | 5      |
| i18n                                         | **7 个 `t()` key 在语言包中不存在 → 界面直接显示 key 原文**                | 7      |
| 文档齐全度                                   | 129 页 / 130 组件；**6 页未登记侧边栏**、1 组件无独立页、95 页绕过公共入口 | 见 §四 |
| 残留调试语句                                 | 0（`console.debug` 有 `debugMode` 开关、`@ts-expect-error` 有说明）        | 0      |

---

## 二、自动化门禁结果（全部通过）

| 门禁                     | 结果                                                           |
| ------------------------ | -------------------------------------------------------------- |
| `check-naming`           | ✅ `0 current, 0 baselined, 0 new`                             |
| `check-locales`          | ✅ `zh-CN 860 keys / en-US 860 keys / 0 duplicate`             |
| `check-docs`             | ✅ `114 components, 129 pages`                                 |
| `check-prop-drift`       | ✅ `111 components parsed, 618 bound props, 2 skipped`         |
| `check-demo-tags`        | ✅ `未解析标签 0 / 未使用导入 0`                               |
| `check-registration`     | ✅ `130 exported, 130 registered, 143 reachable, 0 unexported` |
| `check-tokens`           | ✅ `517 tokens defined, 0 dangling`                            |
| `check-contrast`         | ✅ `34/34 pairs, 0 uncovered, 8 exempt`                        |
| `check-icons`            | ✅ `163 registered`                                            |
| `vue-tsc --noEmit`（库） | ✅ `EXIT=0`                                                    |

> **⚠️ 门禁全绿 ≠ 无问题。** 下面 §三 / §四 的每一项都**逃过了这 10 项门禁**，原因见各条「为什么没被拦住」。

---

## 三、真实缺陷（按严重度）

### 🔴 P0-1 · 7 个 i18n key 不存在 → 界面直接显示 key 原文

`fallbackT()` 的兜底是 **`return key`**（`src/locales/index.ts:83`）。vue-i18n 是**可选** peer 依赖，未安装时走 fallback → 用户看到的是 `select.loading` 这样的字面量。

| 缺失 key                    | 位置                                 | 用户可见后果                                                         |
| --------------------------- | ------------------------------------ | -------------------------------------------------------------------- |
| `select.loading`            | `base/select/select.vue:87`          | 下拉加载中文案变成 `select.loading`                                  |
| `table.refresh`             | `data-display/table/table.vue:287`   | **`aria-label` 变成 `table.refresh`**（读屏念「table dot refresh」） |
| `chatPage.inputPlaceholder` | `base/chat-page/chat-page.vue:252`   | 未传 `placeholder` 时输入框显示 `chatPage.inputPlaceholder`          |
| `chatPage.anonymous`        | `base/chat-page/chat-page.vue`       | 匿名用户名显示 key                                                   |
| `colorPicker.ariaLabel`     | `base/color-picker/color-picker.vue` | 可访问名变成 key                                                     |
| `colorPicker.clear`         | `base/color-picker/color-picker.vue` | 「清空」按钮文案变成 key                                             |
| `inputTag.remove`           | `base/input-tag/input-tag.vue`       | 删除按钮文案变成 key                                                 |

**为什么没被拦住**：`check-locales` 只做 **zh-CN ↔ en-US 双向比对**（键数一致 + 无重复）。**只要两边都不加，就一致通过**。它从不校验「组件里 `t("x")` 引用的 key 是否真的存在」。

**修法**：补 7 个 key（zh/en 同步）；并给 `check-locales.js` 加**反向检查**：扫 `src/**/*.vue` 的 `t("...")` 字面量 key，不在语言包里即报错。

### 🔴 P0-2 · `t()` 对「数组型」语言项返回 key 原文 → 日期范围占位符显示字母 `a`

`date-range-picker.vue:176`：

```ts
if (s) return `${s} ~ ${t("datePicker.rangePlaceholder")[1]}`;
```

`datePicker.rangePlaceholder` 在语言包里是**数组** `["开始日期","结束日期"]`，而 `t()` 的返回类型是 `string`，`fallbackT` 判定 `typeof val === "string"` 失败 → **返回 key 原文**，于是 `[1]` 取到字符串第 2 个字符 = **`"a"`** → 占位符渲染成 `2024-01-01 ~ a`。（装了 vue-i18n 时它恰好返回数组，所以只在 fallback 路径暴露。）

`chat-welcome.vue:68` 的 `chatWelcome.suggestions` 同属数组型，但它**有防御**（`Array.isArray(items) ? items : []`）→ 无可见问题，可作为修法范本。

**修法**：数组型语言项不要走 `t()`（它是 string API）；改用 `resolveNestedKey(eagerMessages[locale], key)` 或给 `t()` 增加数组重载。

### 🟠 P1-1 · `YdButton` 传 `type` 而非 `variant` → 按钮丢样式 + 产出非法 HTML

`YdButton` 的语义 prop 是 **`variant`**；`type` 是保留给原生 `<button type>` 的（组件内用 `nativeType` prop 驱动，见 `button.vue:5`）。传 `type="danger"` 时它不匹配任何 prop → 作为 fallthrough attr 落到根 `<button type="danger">`。

| 位置                                               | 写法                                                            | 后果                                                             |
| -------------------------------------------------- | --------------------------------------------------------------- | ---------------------------------------------------------------- |
| **`base/chat-page/chat-page.vue:778`**（**库内**） | `<YdButton size="small" type="danger" @click="deleteSelected">` | 「删除选中」按钮**没有危险色样式**，且渲染出非法 `type="danger"` |
| `apps/demo/src/App.vue:4717`                       | `<YdButton type="primary">`                                     | 同上，demo 里按钮无主色                                          |

**为什么没被拦住**：`check-prop-drift` 只扫**绑定属性**（`:prop`）；裸属性（`type="danger"`）完全不在扫描范围。`vue-tsc` 默认不做 `strictTemplates`，未知属性不报错。

**修法**：改 `variant="danger"` / `variant="primary"`；给 `check-prop-drift.js` 增加**裸属性**检测（把本报告 §三 的方法固化）。

### 🟠 P1-2 · `YdResult` 传 `description`（真名是 `subTitle`）→ 描述文案静默丢失

`apps/demo/src/App.vue:3855`：`<YdResult title="操作成功" description="请检查您的信息" status="success" />`
`YdResult` 的 props 是 `title` + **`subTitle`**（`result.vue:31` 的 defaults 即为证）。同一文件 3700/3701 行用的是正确的 `sub-title` → **同页两种写法并存**，`description` 那条的描述**完全不渲染**。

### 🟠 P1-3 · `YdColorPicker` 传 `alpha`（真名是 `showAlpha`）→ 透明度滑条不渲染

`apps/demo/src/App.vue:1397`：`<YdColorPicker v-model="colorPickerAlpha" placeholder="选择颜色" alpha />`
`ColorPicker` 的 prop 是 **`showAlpha`**（`color-picker.vue:198`）。`alpha` 落到根元素，`v-if="showAlpha"` 为 false → **透明度控制整块不出现**。

### 🟠 P1-4 · `YdLoginCentered` 传 `theme`（已更名为 `type`）→ 视觉预设不生效

`apps/demo/src/App.vue:4836`：`<YdLoginCentered theme="default" ... />`
`login-centered.vue:258` 的注释写得很明确：**「§9.11：结构形态归 `type`；`theme` 名保留给主题模式」**。`LoginBaseProps` 中**没有 `theme`** → `theme="default"` 是纯 no-op，demo 的「居中登录框」用的是默认形态。

### 🟠 P1-5 · `docs/components/demos/` 的 CrudPage 示例用了不存在的列字段 → 文档示例不可用

4 个 demo 文件（`CrudPageBasic` / `CrudPageActions` / `CrudPageFilters` / `CrudPageCheckboxFilters`，共 22 处）写成：

```js
{ field: "id", label: "ID", width: 80 }   // ← 但 Column 要求 { key, title }
```

`Column` 的必填字段是 **`key` + `title`**（`table/types.ts:94`），`table-header.vue` 读的正是 `cell.col.title` / `cell.col.key`。所以这些示例渲染出来**表头空白、单元格取 `row[undefined]`**。`crud-page.vue` 也不做 `field→key` 归一化（它只对 `filter.field` 用 `field`，demo 作者应是把它抄到了列上）。

**为什么没被拦住**：见 P2-1（docs demos 不在任何类型检查范围）。

### 🟡 P2-1 · `docs/**/demos/*.vue`（27 个）不在任何 tsconfig 内 → 6 个真实类型错误

`tsconfig.json` 的 `include` 只有 `["src", "docs/.vitepress/theme"]`。把 `docs/components/demos` + `docs/ai/demos` 临时纳入后，`vue-tsc` 报 **6 个错误**：

```
docs/components/demos/CrudPageActions.vue(3,6)            TS2322  Column 缺 title/key
docs/components/demos/CrudPageBasic.vue(2,16)             TS2322  Column 缺 title/key
docs/components/demos/CrudPageCheckboxFilters.vue(2,16)   TS2322  Column 缺 title/key
docs/components/demos/CrudPageCheckboxFilters.vue(2,69)   TS2322  CrudPageFilter.type 应为联合而非 string
docs/components/demos/CrudPageFilters.vue(2,16)           TS2322  Column 缺 title/key
docs/components/demos/CrudPageFilters.vue(2,79)           TS2322  CrudPageFilter.type 应为联合而非 string
```

这正是 `apps/demo` 在 `v0.4.3` 刚补上的那类盲区（当时一次性暴露 48 个错误），**docs 侧还留着**。`check-prop-drift` 只能查 prop **名字**，查不出**值的形状**。

**修法**：给 `docs/**/demos` 建独立 tsconfig（对齐 `validate:types:demo`），加 `validate:types:docs` 到验证链；或把它们并入根 `include`。

### 🟡 P2-2 · 6 个文档页未登记侧边栏 → 用户无法从导航到达

`affix`、`artifact`、`descriptions`、`input-tag`、`segmented`、`tour` —— 页面存在且组件都存在（`YdAffix` / `YdArtifact` / `YdDescriptions` / `YdInputTag` / `YdSegmented` / `YdTour`），但 `docs/.vitepress/config.ts` 的 `/components/` 侧边栏里没有它们的 `link`。侧边栏死链 0（反向没问题）。

### 🟡 P2-3 · 95/129 文档页从深路径 import，绕过公共入口

```js
import YdButton from "../../src/components/base/button/button.vue"; // 95 页这样写
import { YdButton } from "yd-admin"; // 0 页这样写
```

后果：**文档永远走不到 barrel**。barrel 里漏一个导出、或 `exports` 子路径配错，文档一律照常渲染（`validate:exports` 只查产物文件存在性）。文档示例也因此不是用户真实会写的代码。

### 🟡 P2-4 · 13 个文档页无「活」示例

`artifact`、`file-manager`、`filter-criteria`、`generative-ui`、`knowledge-graph`、`mermaid`、`message`、`notification`、`thought-chain`、`voice-input`，以及 3 个 composable 页（`use-chat`、`chat-store`、`voice-chat`）。
其中 `message` / `notification` / 3 个 composable 页**以代码片段为主是合理的**（函数式 API / 组合式 API）；其余 9 页是纯组件却只有静态代码块，建议补 `:::demo`。

### 🟡 P2-5 · `YdTreeNode` 无独立文档页

130 个导出组件 / 129 个文档页，缺的正是 `YdTreeNode`。它靠 `check-docs` 的宽松判据（**被任一页「提到」即算覆盖** —— `tree.md` 里出现了 `YdTreeNode` 字样）通过。是否可接受取决于定位；若要对外暴露就该有独立页。

### ⚪ P3 · 两个「声明了但没生效」的小口子

- `base/login/login-centered.vue` 继承 `LoginBaseProps` 的 `minHeight`，但**从不使用**它（`login.vue:558` 用了 `v-bind("props.minHeight")`，居中版没有）→ 传 `min-height` 无效。
- `base/file-manager/types.ts:14` 声明 `title?: string`，但 `file-manager.vue` 全文**不出现 `title`** → 传 `title` 无任何渲染。

---

## 四、已排除的误报（记录以免后人重复怀疑）

审计脚本初版报出、经**逐条人工核实**后确认为误报，**不要照修**：

| 初判                                                                             | 真相                                                                                                                                                                     |
| -------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `YdInput disabled` / `YdSwitch disabled` 不是 prop                               | ✅ 是 prop，来自 `BaseComponentProps`（`src/types/base.ts:32`），解析器未追 `extends`                                                                                    |
| `YdMenu popup-align` / `dropdown-theme` / `grid-style` / `image-style` 不是 prop | ✅ 都是 prop（`menu.vue:402/406/408`），解析器被含 `;` 的注释截断                                                                                                        |
| `YdKnowledgeGraph mode` 不是 prop                                                | ✅ 是 prop（`defineProps<{...}>` 内联字面量形式）                                                                                                                        |
| `YdChatPage model` / `show-sidebar` 不是 prop                                    | ✅ 是 prop（`chat-page.vue:56-60`），`:models` 也是对的                                                                                                                  |
| `calendar.vue` 5 个 emit 从未发出                                                | ✅ 在 `use-calendar-nav.ts` 里发出（`emit` 被作为参数传入）                                                                                                              |
| `flow-chart.vue` 的 `connection`/`start`/`end`/`x`/`y` 插槽未渲染                | ✅ 是 `#edge` 插槽**作用域参数**名，被误当插槽名；`edge` 已正确转发                                                                                                      |
| 87 个 CSS 缺 `prefers-reduced-motion`                                            | ✅ `src/styles/tokens/animation.css:63` 有全局 `*` 兜底                                                                                                                  |
| `tag.md` 等 13 页「无 demo」                                                     | 部分误判：`tag.md` 用的是**围栏外裸 `<YdTag>`** 作为活示例（已计入「活示例」判定）                                                                                       |
| 4 处 `console.*` / 1 处 `@ts-expect-error` 是残留                                | ✅ 2 处在 JSDoc 示例里；`crypto-helper` 的 `console.debug` 有 `debugMode` 开关；`console.error` 是回调异常上报；`@ts-expect-error` 带说明且**确实被消费**（否则 TS2578） |

---

## 五、建议修复顺序

1. **P0-1 补 7 个 i18n key** + 给 `check-locales.js` 加「`t()` 引用键存在性」反向检查（一次性封死这类问题）。
2. **P0-2 数组型语言项不走 `t()`**（照抄 `chat-welcome.vue` 的 `Array.isArray` 防御）。
3. **P1-1 ~ P1-4 四处 prop 名改对**（1 处在库内、3 处在 demo）→ 并给 `check-prop-drift.js` 增加**裸属性**检测，把这类「静默失效」纳入门禁。
4. **P2-1 给 `docs/**/demos` 建类型检查门禁**（`validate:types:docs`）→ 修 6 个错误 + 4 个 CrudPage demo。
5. **P2-2 补 6 个侧边栏 link**；**P2-5 视定位决定是否补 `tree-node.md`**。
6. **P2-3 文档 import 改走 `yd-admin`**（工作量大、收益是「文档即真实用法」，可分批）。
7. **P3 两个小口子**随下次改动顺手修。

> 附：本次审计脚本（只读，未入库）位于临时目录 `yd-audit/audit3.cjs`。其中「组件标签裸属性 vs 组件 Props」这一检查建议**固化进 `check-prop-drift.js`** —— 它是本轮唯一发现 P1-1~P1-4 的手段。

---

## 六、修复进度（同日完成）

### 已修复

| 编号 | 修复内容                                                                                                                                                                                                                                            |
| ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| P0-1 | 补 7 个 i18n key（`select.clear/loading`、`table.filterConfirm/refresh`、`chatPage.selectionActions/inputPlaceholder/anonymous`、`colorPicker.*`、`inputTag.remove`）；`check-locales.js` 加**反向检查**（扫 `t("...")` 调用，key 不存在即 exit 1） |
| P0-2 | 新增 `tArray()`（`src/locales/index.ts`）；`date-range-picker.vue` / `chat-welcome.vue` 改用它；`check-locales.js` 加「数组型键被 `t()` 下标取值」检查                                                                                              |
| P1-1 | `<YdButton type="…">` → `variant="…"`（库内 `chat-page.vue` 1 处 + docs 4 页 + demo 1 处）；`text` → `variant="text"`（`chat-page.vue`）                                                                                                            |
| P1-2 | `<YdResult description>` → `sub-title`；`type` → `status`（`result.md` 示例与属性表 + demo）                                                                                                                                                        |
| P1-3 | `<YdColorPicker alpha>` → `show-alpha`（demo）                                                                                                                                                                                                      |
| P1-5 | 4 个 CrudPage demo 的 16 列 `{ field, label }` → `{ key, title }`；`CrudPageAction.type` → `variant`；并给 `columns` / `filters` / `actions` 加类型标注                                                                                             |
| P2-1 | 新增 `docs/tsconfig.demos.json` + `pnpm validate:types:docs`；修 6 个类型错误（含 `.vitepress/plugins/demo-container-hydration-fix.ts` 的隐式 `any`）                                                                                               |
| P2-2 | 补 6 个侧边栏 link（affix / artifact / descriptions / input-tag / segmented / tour）→ 129/129                                                                                                                                                       |
| 文档 | `tag.md` 的 `border` → `bordered`（示例 8 处 + 属性表）；`form-item.md` 删除不存在的 `error` 属性并改写示例                                                                                                                                         |

### 新增的两项门禁

| 门禁                 | 覆盖的洞                                                                                                                                                                                                       |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `check-prop-drift` ② | **裸（静态）属性漂移**：不匹配的静态属性会静默 fallthrough 到根元素，`vue-tsc` 未开 `strictTemplates` 不报错。范围含 `src/**`（库内自己也踩）。已实证可拦 `type="danger"` / `description` / `border` / `alpha` |
| `check-docs-sidebar` | **双向**：`docs/components/*.md` 必须登记侧边栏（否则导航到不了）；已登记的 `/components/*` 必须有对应文件（否则 404）。实测 129 pages / 129 links / 0 orphan / 0 dead                                         |

### ⚠️ 本轮新发现的「第二类静默缺陷」：prop 名对了，值不在联合里

`check-prop-drift` 只比对 **prop 名**，不校验**值**。把 P1-1 的 `type="danger"` 机械改成 `variant="danger"` 后，
`validate:types:docs` 立刻报：

```
src/components/base/chat-page/chat-page.vue(780,19): error TS2322:
  Type '"danger"' is not assignable to type 'ComponentVariant | undefined'.
```

`ComponentVariant`（`src/types/base.ts:9`）只有 `default / primary / success / warning / error / info / outline / dashed / text / link`
—— **没有 `danger`**，危险态叫 `error`。已改为 `variant="error"`。

> **判据：`prop-drift` 全绿 ≠ 调用点正确。** 名对了值还可能错，这类只有类型检查能拦。
