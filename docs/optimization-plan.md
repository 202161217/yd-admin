# yd-admin 组件库优化计划

> ⚠️ **历史快照**：本文记录 v0.1.x–v0.4.x 时代的第 1–8 轮优化，**全部轮次已于 2026-10-14 前执行完毕**，仅作过程存档保留。文中依赖表、guard 检查项数量、临时脚本路径等均为当时状态，与当前仓库不一致处（如 highlight.js 已于 v0.4.9 移除、guard 现为 19 项）以 `AGENTS.md` 与 `CHANGELOG.md` 为准。

> 优化目标：消除不必要的计算属性包装器、死代码、冗余模式，提升代码质量和可维护性
>
> 最新更新：2026-10-14（全部轮次执行完成 ✅；新增第八轮 vxe-table 功能对标，详见文末）

---

## ✅ 第一轮：`computed(() => props.X)` 无营养包装器（已完成 ✅）

| #   | 文件                                            | 改动                                                                                            | 状态      |
| --- | ----------------------------------------------- | ----------------------------------------------------------------------------------------------- | --------- |
| 1   | `src/components/base/radio/radio-group.vue`     | 删除 `const groupName = computed(() => props.name)`，模板改用 `props.name`                      | ✅ 已完成 |
| 2   | `src/components/base/suggestion/suggestion.vue` | 删除 `const localSuggestions = computed(() => props.suggestions)`，模板改用 `props.suggestions` | ✅ 已完成 |
| 3   | `src/components/data-display/image/image.vue`   | 删除 `const lazyLoad = computed(() => props.loading)`，模板改用 `props.loading`                 | ✅ 已完成 |

### 审计确认合法的 computed（无需改动）

| 文件                                  | 表达式                                                    | 原因                                                     |
| ------------------------------------- | --------------------------------------------------------- | -------------------------------------------------------- |
| `base/select/select.vue`              | `disabled: computed(() => props.disabled)`                | 传给 `useDropdown()` composable，接口要求 `Ref<boolean>` |
| `config-provider/config-provider.vue` | `locale/size/zIndex: computed(...)`                       | 用于 `provide()`，需要响应式更新传递给注入值             |
| `form/form/form.vue`                  | `layout/labelWidth/labelPosition/disabled: computed(...)` | 用于 `provide()`，注入值需要响应式                       |
| `base/login/login.vue`                | `captchaAnswer: computed(() => props.captchaCode)`        | 传入 `useLoginForm()`，接口要求 `Ref<string>`            |
| `feedback/drawer/drawer.vue`          | `computed(() => props.modelValue)`                        | `useOverlay()` 接口要求 `Ref<boolean>`                   |
| `feedback/modal/modal.vue`            | `computed(() => props.modelValue)`                        | `useOverlay()` 接口要求 `Ref<boolean>`                   |
| `data-display/table/table.vue`        | `remote/dataSource: computed(...)`                        | `useTableFilter()` 接口要求 `Ref<T>`                     |
| `navigation/menu/menu.vue`            | `h` import                                                | 在 render 函数第 445/464 行确实使用了 `h()`              |

### 全局扫描结论

- `computed(() => props.X)` 模式全局仅 **12 处**（3 处已修 + 9 处合法）
- `?? props.` 在非 layout 模式：仅 `table.vue:913` 且为合法列级覆盖
- **全部 12 处 `ref(props.X)` 已验证合法**（layout 内部状态 7 处、v-model 本地副本 4 处、拖拽宽度 1 处）

---

## ✅ 第二轮：`.then()` 异步代码 → async/await（已完成 ✅）

将独立的 `.then()` 回调转换为更可读的 `async/await` 模式。

| #   | 文件                                              | 位置                  | 当前代码                      | 目标代码                                                              | 影响           |
| --- | ------------------------------------------------- | --------------------- | ----------------------------- | --------------------------------------------------------------------- | -------------- |
| 1   | `src/components/form/form/form.vue`               | `handleSubmit()` 函数 | `validate().then(...)`        | `async handleSubmit() { const result = await validate(); ... }`       | 低风险，已完成 |
| 2   | `src/components/form/schema-form/schema-form.vue` | `handleSubmit()` 函数 | `actions.submit().then(...)`  | `async handleSubmit() { const values = await actions.submit(); ... }` | 低风险，已完成 |
| 3   | `src/components/navigation/tabs/tabs.vue`         | `watch()` 内部        | `loadFromStorage().then(...)` | `;(async () => { const stored = await loadFromStorage(); ... })()`    | 低风险，已完成 |

> 注意：`src/secure-storage.ts` 的 `void storageReady.then(restore)` 是 fire-and-forget，未改动 ✅

### 评审说明

此轮为纯风格改动，零性能收益、零 bug 修复。在计划评审中评估为 **低优先级**，执行顺序延后至最后。

---

## ✅ 第三轮：barrel index.ts 死导出审查（已完成 ✅）

### 扫描方法（自动化脚本）

使用 PowerShell 脚本扫描全部 barrel 文件，对每个 `from "./path"` 相对导入，按 Vite 解析规则尝试以下路径：

- 字面路径 → `.ts` 后缀 → `.vue` 后缀 → `index.ts` → `index.vue`
- `.js` 后缀自动尝试 `.ts` 和 `.vue`（Vite 标准行为）

### 扫描结果

- **83 个 barrel 文件扫描完毕**
- **186 个相对导入全部验证通过**
- **零死导出** ✅

### 关键发现

脚本首次运行时报告了 7 个"死导出"——全部为**假阳性**，均由 Vite 的 `.js`→`.ts` 自动解析引起：

- `base/index.ts` `from "./icon/registry.js"` → 实际文件为 `registry.ts`
- `feedback/index.ts` `from "./message/index.js"` → 实际目录 `message/` 含 `index.ts`
- `layout/index.ts` `from "./layout/layout-types.js"` → 实际文件为 `types.ts`

### 扫描脚本保留

`C:\Users\User\AppData\Local\Temp\opencode\check-barrels-final.ps1`（可在 CI 中复用）

---

## ❌ 第四轮：未使用组件 import 审计（已跳过）

### 跳过原因

经深度评估，此轮**不建议投入精力**：

1. Vue SFC 编译时已忽略未使用的 import，不会产生运行时开销
2. Tree-shaking 在构建时已去除未使用的组件，不影响产物体积
3. 对 73+ 文件逐一人工检查投入产出比极低

### 替代检查

- 已通过 `grep` 验证：所有 `import { h } from "vue"` 均确实使用了 `h()` 函数
- 无其他已知的未使用组件 import 问题

---

## ✅ 第五轮：扩展扫描范围（已完成 ✅）

### R5a: Composables — use-config.ts 修复

将 5 处不必要的 `computed(() => constant)` 改为 `ref(constant)`：

| #   | 文件                            | 改动                                                             | 说明              |
| --- | ------------------------------- | ---------------------------------------------------------------- | ----------------- |
| 1   | `src/composables/use-config.ts` | `const defaultTheme = computed(() => "light")` → `ref("light")`  | 常量无需 computed |
| 2   | `src/composables/use-config.ts` | `const defaultLocale = computed(() => "zh-CN")` → `ref("zh-CN")` | 同上              |
| 3   | `src/composables/use-config.ts` | `const defaultSize = computed(() => "md")` → `ref("md")`         | 同上              |
| 4   | `src/composables/use-config.ts` | `const defaultZIndex = computed(() => 1000)` → `ref(1000)`       | 同上              |
| 5   | `src/composables/use-config.ts` | `useLocale(path).locale = computed(() => path)` → `ref(path)`    | 同上              |

同时更新了 `ConfigContext` 接口和 `useLocale` 返回类型签名（`ComputedRef` → `Ref`），移除了未使用的 `ComputedRef` import。

### R5b: Composables 整体扫描

- **13 个 composable 文件全部扫描**
- `composables/index.ts` barrel 交叉引用验证 —— 12 个源文件全部正确重新导出
- 仅剩的 `computed()` 调用全部为合法响应式逻辑：
  - `use-breakpoint.ts`：媒体查询 `matchMedia` 响应式计算
  - `use-config.ts`：`useSizeClass` 真实尺寸映射逻辑

### R5c: Utils 扫描

| 文件                          | 结果                                                     |
| ----------------------------- | -------------------------------------------------------- |
| `src/utils/crypto.ts`         | ✅ 已导出 AES/Base64 函数，在 `secure-storage/` 中被引用 |
| `src/utils/debounce.ts`       | ⚠️ **被删除** —— 整个文件零引用（`grep` 全局搜索无匹配） |
| `src/utils/icons.ts`          | ✅ 图标映射表，无 computed 调用                          |
| `src/utils/logger.ts`         | ✅ 日志工具，无 computed 调用                            |
| `src/utils/secure-storage.ts` | ✅ 加密存储工具，无 computed 调用                        |
| `src/utils/secure-storage/`   | ✅ 子模块导入完整                                        |
| `src/utils/index.ts` barrel   | ✅ 导出链验证通过                                        |

### R5d: Constants 扫描

| 文件                              | 行数  | 结果                                                     |
| --------------------------------- | ----- | -------------------------------------------------------- |
| `src/constants/injection-keys.ts` | 20 行 | ✅ 9 个注入 key 全部在对应 composable/component 中被消费 |
| `src/constants/index.ts`          | 16 行 | ✅ 重新导出完整，与 `styles/` 模块交叉引用正确           |

### R5e: Types 扫描

| 文件                   | 结果                      |
| ---------------------- | ------------------------- |
| `src/types/base.ts`    | ✅ 全局基础类型           |
| `src/types/utility.ts` | ✅ 工具类型               |
| 其他 8 个类型模块      | ✅ 桶导出与源文件完全匹配 |

### R5f: `ref(props.X)` 12 处必要性核验 ✅

| #    | 文件                     | 变量                                    | 必要性                                 |
| ---- | ------------------------ | --------------------------------------- | -------------------------------------- |
| 1    | `auto-complete.vue:62`   | `inputValue = ref(props.modelValue)`    | ✅ v-model 本地副本，有 watch 同步     |
| 2    | `markdown.vue:108`       | `localValue = ref(props.modelValue)`    | ✅ v-model 本地副本，有 watch 同步     |
| 3    | `model-selector.vue:118` | `localModel = ref(props.modelValue)`    | ✅ 选中项本地状态                      |
| 4    | `prompt-input.vue:167`   | `inputValue = ref(props.modelValue)`    | ✅ 输入框本地值，可被清空              |
| 5    | `layout-sidebar.vue:199` | `localWidth = ref(props.expandedWidth)` | ✅ 拖拽时可变，有 `onMounted` 同步     |
| 6-12 | `layout.vue:459-507`     | `internal*` 共 7 处                     | ✅ 设置抽屉内部状态，均有 watcher 同步 |

### R5g: 未使用 props 审计 ✅

- 扫描 **85 个 `.vue` 文件**（含 `interface Props` 声明）
- 逐个 prop 名称在模板/脚本中的出现次数
- **结果：零未使用 props**

### R5h: `withDefaults` 冗余默认值检查

| 模式              | 出现次数 | 判定        | 行动                                                                  |
| ----------------- | -------- | ----------- | --------------------------------------------------------------------- |
| `disabled: false` | 27 次    | ℹ️ 信息型   | TypeScript boolean 类型默认值为 `false`，但 in 显式写出有类型澄清作用 |
| `required: false` | 4 次     | ℹ️ 信息型   | 同上                                                                  |
| `closable: true`  | 3 次     | ✅ 设计意图 | drawer/modal/notification 默认显示关闭按钮，是产品决策                |

**结论：34 项均为低价值信息型发现，已记录但无需修改。**

---

## 执行总结

### 执行顺序（实际执行）

```
R1 (computed包装器清理) ─→ 用时 0.5h
    ↓
R3 (barrel 死导出扫描) ─→ 用时 0.5h（自动化脚本）
    ↓
R5a-c (扩展扫描: composables/utils/constants/types) ─→ 用时 1h
    ↓
R5d (ref(props.X)核验) ─→ 用时 0.3h
    ↓
R5e (未使用props审计) ─→ 用时 0.3h（自动化脚本）
    ↓
R5f (withDefaults检查) ─→ 用时 0.2h
    ↓
R2 (.then→async/await) ─→ 用时 0.2h（最后执行，低优先级）
```

### 文件变更统计

| 类别         | 文件                                              | 说明                             |
| ------------ | ------------------------------------------------- | -------------------------------- |
| **删除**     | `src/utils/debounce.ts`                           | 零引用的死代码                   |
| **修改**     | `src/composables/use-config.ts`                   | 5 处 computed→ref + 类型签名更新 |
| **修改**     | `src/components/form/form/form.vue`               | .then → async/await              |
| **修改**     | `src/components/form/schema-form/schema-form.vue` | .then → async/await              |
| **修改**     | `src/components/navigation/tabs/tabs.vue`         | .then → async/await              |
| **修改**     | 3 个第一轮文件                                    | computed 包装器删除              |
| **审计通过** | 130+ 个文件                                       | 零问题                           |

### 全局验证

```
$ vp check --fix
249 文件，0 错误，0 警告 ✅
```

---

## 第六轮（新）：深层代码质量扫描（2026-05-25 新增）

### R6a: 组件名称完整性检查

检查所有 `.vue` 组件是否都有 `defineOptions({ name: "..." })`。

| 文件                                          | 问题                                         | 状态          |
| --------------------------------------------- | -------------------------------------------- | ------------- |
| `src/components/base/chat-page/chat-page.vue` | 缺少 `defineOptions({ name: "YdChatPage" })` | ⚠️ **待修复** |

影响：缺少组件名称会导致 Vue DevTools 显示为 `<AnonymousComponent>`，且 unplugin-vue-components 无法按名称匹配。

### R6b: CSS 死代码 + `!important` 治理

扫描结果：**16 个组件 CSS 块超过 150 行**，可能存在大量未使用的样式：

| 组件                 | CSS 行数   | `!important` 次数 | 风险  |
| -------------------- | ---------- | ----------------- | ----- |
| `menu.vue`           | 856 行     | 2                 | 🔴 高 |
| `tabs.vue`           | 724 行     | 8                 | 🔴 高 |
| `table.vue`          | 568 行     | 0                 | 🟡 中 |
| `layout-sidebar.vue` | 508 行     | 0                 | 🟡 中 |
| `chat-page.vue`      | 593 行     | 4                 | 🟡 中 |
| `login.vue`          | 362 行     | 0                 | 🟢 低 |
| `login-centered.vue` | 339 行     | 0                 | 🟢 低 |
| 其他 9 个            | 150-250 行 | 2                 | 🟢 低 |

### R6b: `!important` 治理结果（✅ 已完成）

**扫描结果**：共 16 处 `!important`

| 文件            | 发现数 | 处理      | 方式                                                |
| --------------- | ------ | --------- | --------------------------------------------------- |
| `calendar.vue`  | 2      | ✅ 已移除 | 用双类选择器 `&.yd-calendar--accent` 替代           |
| `menu.vue`      | 2      | ✅ 已移除 | 用双类选择器 `&.yd-menu--transparent` 替代          |
| `chat-page.vue` | 4      | 🔒 保留   | 必须覆盖外部组件预设宽度                            |
| `tabs.vue`      | 8      | 🔒 保留   | 暗色主题覆盖需要最高优先级                          |
| `tabs.vue`      | 2      | 🔒 保留   | 激活/悬停状态已用 scoped 但 inline style 优先级更高 |

### R6c: 未审计模块扫描结果（✅ 已完成）

`src/index.ts` 导出但之前未检查的模块：

| 模块     | 路径            | 文件数 | 结果                               |
| -------- | --------------- | ------ | ---------------------------------- |
| Stores   | `src/stores/`   | 2 文件 | ✅ 全部通过                        |
| Locales  | `src/locales/`  | 1 文件 | ✅ 全部通过                        |
| Router   | `src/router/`   | 5 文件 | ⚠️ **6 个死类型 + 1 个未实现 API** |
| Resolver | `src/resolver/` | 2 文件 | ✅ 全部通过                        |

**Router 模块发现问题**：

| #   | 问题                                                                 | 文件                      | 严重度        |
| --- | -------------------------------------------------------------------- | ------------------------- | ------------- |
| 1   | **RouteContentRenderer** — 定义+导出，全域零引用                     | `router/types.ts`         | 🔴 死代码     |
| 2   | **RenderPriority** — 同上                                            | `router/types.ts`         | 🔴 死代码     |
| 3   | **RouterBuildOptions** — 同上                                        | `router/types.ts`         | 🔴 死代码     |
| 4   | **RouteNavigateResult** — 同上                                       | `router/types.ts`         | 🔴 死代码     |
| 5   | **ResolverConfig** — 同上                                            | `resolver/types.ts`       | 🔴 死代码     |
| 6   | **ResolverResult** — 同上                                            | `resolver/types.ts`       | 🔴 死代码     |
| 7   | **GuardConfig.beforeLeave** — 接口中声明但 `setupGuards()` 未实现    | `router/guard.ts`         | 🟡 未实现 API |
| 8   | **filterMenuItems** — `route-helpers.ts` 仅从 `use-menu.ts` 重新导出 | `router/route-helpers.ts` | ℹ️ 间接包装   |

### R6d: 依赖分析结果（✅ 已完成）

| 依赖              | 类型          | 分析结果                                                                           |
| ----------------- | ------------- | ---------------------------------------------------------------------------------- |
| `async-validator` | runtime 依赖  | ✅ 表单组件中实际使用                                                              |
| `dompurify@3.4.2` | runtime 依赖  | ⚠️ **全项目零引用**（扫描 `src/` 下所有 .ts/.vue/.js 文件，无任何 import/require） |
| `highlight.js`    | devDependency | ✅ markdown 组件中使用（历史状态；已于 v0.4.9 移除，切换为 shiki）                 |
| `marked`          | devDependency | ✅ markdown 组件中实际使用                                                         |
| `vue-router`      | neverBundle   | ✅ 已正确配置不打包                                                                |
| `vue-i18n`        | neverBundle   | ✅ 已正确配置不打包                                                                |

### 第二轮执行结果（✅ 全部已完成）

```
R6a (chat-page defineOptions) ✅ ──→ R6b (!important 治理) ✅
    ↓
R6c (stores/locales/router/resolver) ✅
    ↓
R6d (依赖分析) ✅
    ↓
最终验证: vp check --fix → 249 文件 0 错误 ✅
```

### 第三轮（未来优化方向）—— 结案状态（2026-10-13 复核）

| #   | 事项                                                           | 状态            | 结论                                                                                                                                                  |
| --- | -------------------------------------------------------------- | --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | 路由死类型清理（`RouteContentRenderer` / `RenderPriority` 等） | ✅ 已完成       | 第七轮 R7a：从 `router/index.ts` 移除 **5** 个破碎导出（原清单写「6 个」为计数不准）；`types.ts` 侧无残留、无 `beforeLeave`。                         |
| 2   | `GuardConfig.beforeLeave` 接口                                 | ✅ 已结案       | 第七轮 R7b：**移除**而非实现——`setupGuards()` 只处理 `beforeEach`/`afterEach`/`beforeResolve`，该字段全域零读取点，属「声明了但永远不生效」。         |
| 3   | `filterMenuItems` 简化为直接调用 `use-menu`                    | 🔒 保留（不改） | 第七轮 R7c：`route-helpers.ts` 的再导出是**有意为之的 API 聚合层**（统一路由辅助函数入口），value/effort 比过低。                                     |
| 4   | `dompurify` 依赖移除                                           | 🔒 保留（不改） | 第七轮 R7d：**确实在用**（`icon.vue` SVG 消毒 / `markdown.vue` XSS 防护）。早期「零引用」结论是 `ripgrep` 不可用导致的假阴性。                        |
| 5   | `tabs.vue` 8 处 `!important` 的可维护性改进                    | ✅ 已完成       | 第二轮 R6b（`!important` 治理）：实测 `tabs.vue` / `tabs.css` 当前 **`!important` 计数 = 0**；全库仅剩 113 处（多为覆盖宿主样式的必要声明）。         |
| 6   | 全局 CSS 死代码扫描（建议用 PurgeCSS）                         | ❌ 不采纳       | 见下方「CSS 死代码扫描可行性实测」——本仓库的 class 名在**运行时**由 `useNamespace` 拼装，且刻意暴露大量公开工具类，基于名字的扫描器实测误报率约 90%。 |

#### CSS 死代码扫描可行性实测（2026-10-13）

按「第三轮」建议尝试引入 PurgeCSS 式死代码扫描，**实测结论：在本仓库不可行**。证据：

- **规模**：`src/` 下 **162** 个 `.css` 文件 / **23,419** 行；`.vue` 内的 `<style>` 块仅 **3** 个。
- **误报机制（根本原因）**：BEM class 名由 `useNamespace`（`src/composables/use-namespace.ts`）在**运行时**拼装 —— 例如 `ns.e("th")` → `yd-table__th`。该字符串在源码中**从不以字面量出现**（`grep -rn "yd-table__th\b" src/` 只命中 `.css` 自身），因此任何「按字面量 grep class 名」的扫描器都会把它判成死代码。
- **改造后仍不成立**：把扫描器改成**命名空间感知**（收集 `e/b/m/em/is(...)` 的字符串实参 + 静态 `class="…"` token，再反推该 class 是否可能被挂载），声明 2219 个 class 中**仍有 1998 个**被标为「查无引用」——因为仓库刻意保留了**面向使用者的公开工具类**（`yd-button`、`yd-icon`、`yd-input--mini`、`yd-calendar`、`yd-markdown__toc` 等），它们本就不在库内部被引用，只在文档里对外承诺。
- **结论**：基于**名字**的死 CSS 扫描在本仓库结构性地不可用，无法区分「真死代码」与「对外承诺的公开类」。若要真正治理，只能走**渲染期覆盖**（真机加载 demo 全量页面 + `getComputedStyle` 采集实际命中的 class 再取差集），成本远高于收益，**不列入优化项**。

---

## ✅ 第七轮：路由系统深度清理（已完成 ✅）

### R7a: 路由 barrel 死类型导出移除

从 `router/index.ts` 移除 5 个破碎的类型导出（类型定义已删除但 barrel 仍在导出）：

| #   | 移除的导出             | 说明                                 |
| --- | ---------------------- | ------------------------------------ |
| 1   | `RenderPriority`       | `types.ts` 中已删除，barrel 仍在导出 |
| 2   | `RenderContext`        | 同上                                 |
| 3   | `RouteContentRenderer` | 同上                                 |
| 4   | `RouterBuildOptions`   | 同上                                 |
| 5   | `RouteNavigateResult`  | 同上                                 |

### R7b: `GuardConfig.beforeLeave` 死接口移除

- `types.ts:144` 定义了 `beforeLeave?: AsyncRouteGuard | AsyncRouteGuard[]`
- `setupGuards()` 处理了 `beforeEach`/`afterEach`/`beforeResolve` 三个守卫但从未实现 `beforeLeave`
- 全域搜索仅定义处一处引用，`node_modules` 中 Vue 的 `Transition.onBeforeLeave` 不相关
- **已从 GuardConfig 接口移除**

### R7c: `filterMenuItems` 间接包装（已评估，未修改）

- `route-helpers.ts` 从 `use-menu.ts` 导入后立即重新导出
- 评估结论：**有意为之的 API 聚合层**，用于统一路由相关辅助函数的导入入口
- value-to-effort 比过低，保留现有设计

### R7d: `dompurify` 依赖（已评估，保留）

- 前序搜索因 `ripgrep` 不可用产生假阴性，误判为未使用
- **实际在 `icon.vue:22/59` 和 `markdown.vue:67/140` 中确实被使用**（SVG 消毒 + XSS 防护）
- 保留 `dompurify: 3.4.2` 依赖

### 第七轮文件变更

| 文件                  | 改动                                    |
| --------------------- | --------------------------------------- |
| `src/router/index.ts` | 移除 5 个破碎的类型导出                 |
| `src/router/types.ts` | 移除 `GuardConfig.beforeLeave` 接口定义 |

---

## 第八轮（补充）：vxe-table 功能对标（2026-10-14 并入总进度）

> 前七轮是「自审式」质量清理；0.4.5 开发主线另以 **vxe-table 4.22.3** 为外部参照，对 `YdTable`
> 做系统化能力补齐。完整功能点逐项对照表见 **`docs/analysis/vxe-table-4.22.3-feature-matrix.md`**，
> 本处仅并入总进度视图。

### 总进度

| 层       | 含义                                             | 项数 | 状态                                                           |
| -------- | ------------------------------------------------ | ---- | -------------------------------------------------------------- |
| A 层     | 排序 / 筛选 / 选择 / 编辑 / 合并                 | 28   | ✅ 全部对齐                                                    |
| B 层     | 虚拟滚动 / 列宽 / 渲染优化                       | 9    | ✅ 全部对齐                                                    |
| C 层     | 树形 / 导出 / 导入 / 键盘 / 工具栏 / 右键        | 12   | ✅ 全部对齐                                                    |
| D 层     | 声明式列 / 国际化 / 无障碍 / 全局配置 / 实例方法 | 12   | ✅ 全部完成（D6 打印 / D7 聚合透视为**有意不采纳**）           |
| **合计** | —                                                | 61   | ✅ 已对齐 + 6 项 ❌ 有意不采纳 = **100% 闭环**（无 ⏸/➕ 悬挂） |

### 关键交付（按用户「优化清单」逐项落地）

- **D10 声明式列 `<YdTableColumn>`**（本轮收官）：新增组件经 `provide/inject` 注册进 `YdTable`，
  合并 `props.columns` 与声明式列为单一列源 `mergedColumns`；`#default`/`#header`/`#edit` 槽映射到
  `renderCell`/`renderHeader`/`renderEdit`，子列走 `#columns` 槽。
- **D8 国际化**：新增 `zh-Hant` 语言包（OpenCC 生成，与基准包 870 key 一致）；
  `locales` 守卫改为**发现**语言包，避免第三种语言静默失效。
- **D11 全局配置下发**：`YdConfigProvider` 的 `table` 域（显式传 `false` 与没传靠 `vnode.props` 区分）。
- **A29 / A30 合并单元格 / 表尾合并**：共享布局计算 `merge-layout.ts`。
- **B7 列宽 `auto` 自适应** · **B8 渲染优化开关**（横向虚拟滚动条件降级）。
- **树形补齐**：`transform` 扁平转树 / `lazy` 懒加载 / `filterDeep` 深度筛选 / `showLine` 连接线 /
  `expandRowKeys` 受控展开。
- **横向虚拟滚动 `virtualXConfig`** · **变高行 `autoRowHeight`** · **日期筛选区间语义** ·
  **多列排序时序 `sortConfig.chronological`** 等。

### 不采纳项（论证后有意保留，非未完成）

- **D6 打印**：`window.print()` 即可，无需独立 `printConfig`。
- **D7 数据聚合 / 透视**：独立业务域，不进组件库。
- **A22 树扁平化重写**：经实测证伪（稳定行身份换不来渲染收益），不采纳。
- 其余 ❌ 为 `rowspan` 合并、服务端代理等超出组件库边界的能力。

> 本层与上方 P0–P3 审查清单相互独立：前者是「自审清理」、后者是「外部对标补齐」，合起来构成
> 0.4.5 的完整优化清单。所有代码已随 `0.4.5-dev.4`（commit `c8b064f`）一并提交，全量
> `vp test` 429 文件 / 8683 用例通过。

---

## 保留的扫描脚本

| 脚本                      | 用途                  | 路径                                                                |
| ------------------------- | --------------------- | ------------------------------------------------------------------- |
| `check-barrels-final.ps1` | barrel 文件死导出扫描 | `C:\Users\User\AppData\Local\Temp\opencode\check-barrels-final.ps1` |
| `check-unused-props.ps1`  | 未使用 props 审计     | `C:\Users\User\AppData\Local\Temp\opencode\check-unused-props.ps1`  |
| `check-withdefaults.ps1`  | withDefaults 冗余检查 | `C:\Users\User\AppData\Local\Temp\opencode\check-withdefaults.ps1`  |

以上为**一次性审计脚本**（位于系统临时目录，非仓库内）。本仓库**不接入 CI**（见 `CODING_STANDARDS.md` §6.3），这些脚本仅在需要时手工执行；仓库内的常驻门禁是 `pnpm guard` 的检查项（当前 19 项，本文写作时为 15 项）与 `scripts/check-*.js`。

---

> 创建日期：2026-05-25
> 最近更新：2026-10-14（第三轮清单逐项结案；新增 CSS 死代码扫描可行性实测；第八轮 vxe-table 功能对标并入总进度）
> 基于多轮代码审计结果整理
