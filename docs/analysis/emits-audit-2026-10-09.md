# emits 声明真实性审计 + YdPagination 语义事件评估

> 日期：2026-10-09 · 范围：`src/**`（119 个组件 / 534 条 `defineEmits` 声明）+ `docs/components/*.md`（60 页含「事件」表）
> 复现命令：`node scripts/audit-emits.mjs`（本次一并固化，只读、不阻断 CI）

---

## 0. 结论摘要

| 问题                                                        | 结论                                                                                                                                                                                                                                                |
| ----------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Q1：YdPagination 要不要加 `page-change` / `size-change`** | **要加。** 而且这不是「锦上添花」——`YdCrudPage` 已经写好了 `@size-change` 监听器，**因为事件不存在，它是一条死接线**（实测 0 次调用）。                                                                                                             |
| **Q2：`.d.ts` 标注的 emits 是否真实对应实现**               | **不是。** 534 条声明里有 **9 条全库零发射**（涉及 6 个组件）；另有 **3 个组件**的文档承诺了 4 个永不触发的事件；`YdTable` 文档的 `update:pageSize` 与实现的 `update:currentPageSize` 命名不一致。                                                  |
| **为什么门禁没拦住**                                        | **三重失守**：① TS 语义上不检查「声明即必须使用」；② `oxlintrc.json` 里那条本该抓它的 `vue/no-unused-emit-declarations` **在 oxlint 1.85 里根本不存在**；③ `vp lint` **没启用 vue 插件**（oxlint 的 vue 插件默认关闭）→ 整个 `vue` 规则块双重失效。 |
| **风险等级**                                                | 死事件本身**不产生运行时错误**，是「静默失效」类缺陷：类型里有、文档里有、IDE 会补全，但永远不会触发。属于本项目已归档的「声明了但不生效」同一族。                                                                                                  |

---

## 1. Q1：YdPagination 是否应增加 `page-change` / `size-change`

### 1.1 现状

`pagination.vue` 只声明两个事件（都是 `v-model` 语法糖通道）：

```ts
interface Emits {
  (e: "update:currentPage", value: number): void;
  (e: "update:pageSize", value: number): void;
}
```

文档 `docs/components/pagination.md` **完全没有「事件」章节**，属性表也只列了 `v-model` / `total` / `pageSize` 三项（实际有 9 个 prop）。

### 1.2 关键实证：`@size-change` 已经在被使用，但永远不触发

`src/components/layout/crud-page/crud-page.vue:143`：

```vue
<YdPagination
  :current-page="internalPage"
  :page-size="internalPageSize"
  ...
  @update:currentPage="(page: number) => handlePageChange(page, internalPageSize)"
  @size-change="(size: number) => handlePageSizeChange(size)"   <!-- ← YdPagination 没有这个事件 -->
/>
```

实测（挂载真实组件 + `setValue` 改每页条数）：

- `onSizeChange` 调用次数 = **0**
- 容器组件的 `pageSize` 仍为 `10`，而 DOM `<select>` 显示 `50`

**链路解释**：SFC 模板把 `@size-change` 编译成 `onSizeChange`；`YdPagination` 没声明该 emit，于是它落进 `$attrs`，被 Vue 当作**原生事件**挂到根 `<div>` 上（`addEventListener("size-change", …)`）——而 `size-change` 不是原生 DOM 事件，**永不触发**。

**后果**：在 `YdCrudPage` 里改每页条数 → 页面条数选择器视觉上变了、但 `internalPageSize` 不变、`change` 事件不发、`page` 不重置。这是一个**可复现的功能缺陷**，且现有测试完全没覆盖（`tests/crud-page.test.ts` / `crud-page-extra.test.ts` 只 stub 了 `currentPage/pageSize/total` 三个 prop，没有任何 size 变更用例）。

> 这条同时暴露了「事件名写错」是本项目的**第四类静默缺陷**：`check-prop-drift` 只查 prop（含裸属性 fallthrough），**不查事件监听器**；`vue-tsc` 未开 `strictTemplates` 也不报。监听一个不存在的事件 = 静默 no-op。

### 1.3 为什么「只靠 `update:*`」不够

`update:*` 是 **v-model 回写通道**，语义是「我要把内部值同步给父组件的这个绑定」。把它当业务行为通道用，有三个具体问题：

1. **无法区分「用户翻页」与「改每页条数导致的页码重置」**。当前 `handleSizeChange` 一次操作同时 emit `update:pageSize(50)` + `update:currentPage(1)`。消费者若只监听 `update:currentPage` 发请求，拿到的是 `page=1` 但**不知道 pageSize 变了**；若两个都监听，同一 tick 触发**两次请求**（`docs/analysis/table-audit-2026-10-08.md` 记录过同类「改 pageSize 发 2 次参数相同的请求」）。
2. **无法区分「用户交互」与「父组件自己改 prop」**。将来若给受控 prop 加 watcher，`update:*` 会混淆两个来源；语义事件可以明确只在用户交互时触发。
3. **生态惯例就是双轨**。Element Plus：`update:current-page`（v-model）+ `current-change` / `size-change`（行为）；antd：`change(page, pageSize)` / `showSizeChange`。两者并存不是冗余，是职责分离。

### 1.4 建议的 API（含待定项）

```ts
interface Emits {
  // ── v-model 通道（保留，语义不变）
  (e: "update:currentPage", value: number): void;
  (e: "update:pageSize", value: number): void;
  // ── 语义通道（新增）
  (e: "page-change", page: number, pageSize: number): void;
  (e: "size-change", pageSize: number, page: number): void;
}
```

需要拍板的四个点：

| 决策点                                 | 建议                                                  | 理由                                                                                                                                                                          |
| -------------------------------------- | ----------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 命名 `page-change` vs `current-change` | **`page-change`**                                     | 与 `size-change` 对称；`currentPage` 这个词已经被 `update:currentPage` 占用。**关键是选定后写进 `CODING_STANDARDS.md` 第 9 章**（`oxlintrc.json` 的注释明确指向那张映射表）。 |
| 参数是否带另一个值                     | **带**（`(page, pageSize)`）                          | `size-change` 天然会改两个值；不带就得让消费者自己去读 prop，而在 `v-model` 未双向绑定时 prop 可能还没更新。                                                                  |
| 触发时机                               | **只在用户交互**（点页码 / 上下一页 / 跳页 / 改条数） | 与「prop 变化」解耦。`size-change` 触发时 `page` 已重置为 1（与现行为及 CrudPage 期望一致）。                                                                                 |
| 与 `update:*` 是否同时触发             | **是，必须同时触发**                                  | 保证 `v-model` 仍可用。因此**文档必须显式写「二选一，不要同时监听同一件事」**，否则重复请求。                                                                                 |

### 1.5 影响面清单

| 文件                                                     | 改动                                                                                                                                                                        |
| -------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/components/navigation/pagination/pagination.vue`    | `Emits` 加两条；`handlePageChange` / `handleSizeChange` 各补一次语义 emit                                                                                                   |
| `src/components/layout/crud-page/crud-page.vue`          | 死接线现在会「活过来」→ 必须复核 `handlePageSizeChange` 与 `@update:currentPage` 是否造成 `change` 双发（它内部还会 `internalPage.value = 1` → 再 emit 一次 `update:page`） |
| `docs/components/pagination.md`                          | 补「事件」表；顺带补全属性表（缺 `pageSizes` / `showTotal` / `showSizeChanger` / `showQuickJumper` / `simple` / `size`）                                                    |
| `tests/pagination-extra.test.ts`                         | 补：① 语义事件在用户交互时触发；② **负例**：仅改 `pageSize` 时不应触发 `page-change`；③ 组件级断言（`@size-change` 从模板真的能收到）                                       |
| `src/components/data-display/table/table-pagination.vue` | 内部另有一套分页实现（同样只 emit `update:*`）。要不要一并对齐需决策；**不必须**，但不对齐就是第二处漂移                                                                    |
| `CODING_STANDARDS.md` §9                                 | 事件命名映射表登记 `page-change` / `size-change`                                                                                                                            |
| `package.json` + `CHANGELOG.md`                          | 纯新增 emit、不改既有行为 → **非 breaking → 只升 patch**                                                                                                                    |

### 1.6 反方意见（诚实列出）

- **「不加，直接让 CrudPage 监听 `update:pageSize`」**：能修 bug，改动最小。但把业务副作用挂在 v-model 通道上，且无法区分交互来源——是权宜，不是设计。
- **「只加 `change(page, pageSize)` 一个事件」（antd 风格）**：API 面最小。但丢掉「是改条数还是翻页」的语义，且与 Element Plus 不一致，迁移心智成本更高。
- **「只加 `size-change`」**：因为已有消费者只有它。但 `page-change` 同样有「无法区分来源」的价值，且成对提供更符合直觉。**建议两个都加。**

---

## 2. Q2：全库 emits 声明 vs 实现

### 2.1 方法

`scripts/audit-emits.mjs` 用 TypeScript 编译器 API（不是正则）解析：

- 每条 `defineEmits<T>()` 的 `T` —— 支持 inline 类型字面量、命名 interface、`interface X extends Y` 继承链（⚠️ 继承子句是 `ExpressionWithTypeArguments` 不是 `TypeReferenceNode`，漏了会少算）；
- 「本组件 + 相对 import 闭包」内所有 `emit("x")` / `$emit('x')`（**含 `<template>`**，只扫 `<script>` 会漏掉一大半）；
- ⚠️ `Emits` 这个名字在几十个文件里重名，**绝不能取全库并集**（会得到虚假的「全都实现了」）。

### 2.2 死事件清单：9 条 / 6 个组件

| 组件                 | 事件                  | 性质                                                                                                                             |
| -------------------- | --------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `chat-page.vue`      | `update-conversation` | **文档承诺但实现不存在**（`docs/components/chat-page.md` 事件表有它）                                                            |
| `table.vue`          | `cell-validate`       | **文档承诺但实现不存在**（`docs/components/table.md` + `table/README.md` 都有）                                                  |
| `table.vue`          | `cell-focus`          | 同上                                                                                                                             |
| `table.vue`          | `import`              | 同上。导入走的是 `useTableImport(...).pickAndImport()` + `ImportOptions.onImported` 回调，**`emit` 从未被传进 `useTableImport`** |
| `table.vue`          | `proxy-data-load`     | `table/README.md` 有，`docs/components/table.md` 没有                                                                            |
| `login.vue`          | `tab-change`          | 模板里点击 tab 只改 `activeTab`，不 emit（`login-centered` 也没有）                                                              |
| `login-centered.vue` | `captcha-click`       | 整份 `LoginEmits` 被继承，但该组件用内部 `YdCaptcha`，从不需要这个事件                                                           |
| `cascader.vue`       | `clear`               | 连同 prop `clearable`（默认 `false`，**零读取点**）一起悬空 → 「可清除」功能不存在                                               |
| `schema-form.vue`    | `reset`               | `actions.resetFields` 存在，但从不 emit `reset`                                                                                  |

**`cascader.clearable` 的额外发现**：`check-config-consumers` **抓不到它**——该守卫按「字段名」匹配消费者，而 `clearable` 在 `input` / `select` / `tree-select` / `color-picker` / `input-tag` 里都有真实读取点，于是 cascader 这一处零读取被淹没。这是守卫已知的「常见词字段名被无关命中淹没」类漏报（记忆里记过 `Column.type` 的同类误判）。

### 2.3 动态拼接发射（类型检查完全覆盖不到）

`layout.vue:789-794`：

```ts
const emitLoose = emit as (event: string, ...args: unknown[]) => void;
watchAndEmit(internalHeaderHeight, "headerHeight", emitLoose);
// composables/use-layout-settings.ts
watch(source, (val) => {
  emit(`update:${event}`, val);
});
```

`update:headerHeight` 是**真的会触发**的（不是死事件），但：

- 事件名在运行时拼接 → **`Emits` 接口对它零约束**；
- `emitLoose` 把 emit 降级成 `(event: string, ...)` → **连「名字拼错」都不会报**；
- 审计脚本若不识别模板字符串会把它误报成死事件（第一版就踩了这个坑）。

**这是唯一一处「能跑但类型完全失守」的 emits 接线**，`update:theme` / `update:siderWidth` / `update:waterfall` / `update:popupAlign` 同源。

### 2.4 文档漂移

**文档承诺了、组件没有（真缺陷）：**

| 文档                                                    | 承诺的事件                                                                          | 实际                                                                                                                                                                                                                                                               |
| ------------------------------------------------------- | ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `stepper.md`                                            | `update:modelValue`（属性表还写了 `v-model` / `min` / `max` / `step` / `disabled`） | **`YdStepper` 是「步骤条」不是「数字步进器」**：props 是 `items/current/direction/clickable/readonly`，emit 是 `change/click`。文档整页描述的是另一个组件，demo 里 `<YdStepper v-model="stepperValue" />` 只会渲染空步骤条 + 一个 fallthrough 的 `modelvalue` 属性 |
| `login.md` / `login-centered.md`                        | `login`                                                                             | 实际是 `submit`                                                                                                                                                                                                                                                    |
| `layout-sidebar.md`                                     | `select`                                                                            | 实际是 `menu-click`                                                                                                                                                                                                                                                |
| `table.md`                                              | `update:pageSize`                                                                   | 实际是 **`update:currentPageSize`**（命名漂移，见 2.5）                                                                                                                                                                                                            |
| `calendar.md` / `voice-input.md` / `knowledge-graph.md` | —                                                                                   | 审计脚本的解析噪声（表格用多行单元格/二级表头），**非缺陷**                                                                                                                                                                                                        |

**组件声明了、文档没写（覆盖缺口，量大）：** `table`（25 声明 / 文档 24 条，其中 1 条还是错的）、`tree`（11 / 3）、`chat-page`（22 / 20）、`input`（7 / 5）、`calendar`（7 / 0）……说明 docs 事件表普遍滞后于实现。

**反例（澄清一个易误判点）**：`upload.md` 写 `update:file-list`，实现是 `update:fileList` —— 实测**能用**。Vue 3 的 SFC 模板编译器会把 `@update:file-list` 编译成 `onUpdate:fileList`（`update:` 前缀走 model-listener 路径）。所以 kebab/camel 不一致在 `update:*` 上是安全的；但**非 `update:` 前缀的事件名不一致就是死的**。

### 2.5 命名漂移（分页域）

| 位置                        | 事件名                                       |
| --------------------------- | -------------------------------------------- |
| `YdPagination`              | `update:pageSize`                            |
| `YdTablePagination`（内部） | `update:pageSize`                            |
| **`YdTable`**               | **`update:currentPageSize`**                 |
| `YdCrudPage`                | `update:pageSize` + `update:page`            |
| `useCrudPagePagination`     | `update:pageSize` + `update:page` + `change` |

同一件事有 `pageSize` / `currentPageSize` / `page` 三种叫法。**这本身不是 bug**（`YdTable` 的 prop 就叫 `currentPageSize`），但它是文档写错（`table.md` 写 `update:pageSize`）的直接原因，也让「换组件时要改事件名」变成隐性成本。

### 2.6 为什么没有任何门禁拦住这类缺陷

`oxlintrc.json` 里其实**配了**那条正好能抓它的规则：

```json
"vue": { "no-unused-emit-declarations": "warn", ... }
```

**⚠️ 但真正的根因比「vue 插件默认关闭」更靠前一步：`vp lint` / `vp check` 根本不读
根目录的 `oxlintrc.json`** —— 它们只读 `vite.config.ts` 的 `lint` 字段。也就是说，
**整套 lint（不只 vue 块）从未生效过**。实测（可复现）：

```bash
printf 'export const x: any = 1;\nconsole.log(x);\n' > src/__tmp.ts
npx --no-install vp lint src/__tmp.ts   # → Found 0 warnings and 0 errors
```

`any` 应命中 `typescript/no-explicit-any: error`、`console.log` 应命中 `no-console: warn`
—— 全部静默通过。把同样两条规则写进 `vite.config.ts` 的 `lint.rules` 后**立即生效**
（`Found 1 warning and 1 error`），且 `vp lint` 对 error 会返回退出码 1。

三层叠加解释：

1. **配置文件根本没被读取**（主因）。`vp lint --help` 写着「Options are forwarded to Oxlint」，
   而 vp 不传 `-c`；它把 `vite.config.ts` 的 `lint` 字段作为配置传给 oxlint。
   根目录那个 `oxlintrc.json`（**注意没有前导点**）既不是 oxlint 默认发现的 `.oxlintrc.json`，
   也不是 vp 读取的位置 —— 纯装饰。（实测：把它复制成 `.oxlintrc.json` 同样 0 问题。）
2. **配置里 9 条 `vue/*` 规则有 7 条在 oxlint 1.85 里不存在**（vue 插件实际只有 46 条）：
   `no-unused-emit-declarations` / `no-mutating-props` / `no-undef-components` /
   `no-useless-v-bind` / `require-toggle-inside-transition` / `no-multi-spaces` /
   `prefer-true-attribute-shorthand`。只有 `define-emits-declaration` / `define-props-declaration` 存在。
   **讽刺的是：正因为配置不生效，这 7 条非法规则才没让 oxlint 直接报
   `Failed to parse oxlint configuration file` 而整体失败**（实测：写进生效配置即整体失败）。
3. **`vue-tsc` 语义上不查**：TS 没有「声明了就必须使用」的检查。

**结论：`.d.ts` 里的 emits 声明此前是「零自动化验证」的**。唯一能兜住的是组件级测试，
而这类缺陷恰恰最难被测试发现（测试通常只断言「该触发时触发了」，不会断言「不该存在的事件不存在」）。

> **通用判据（本项目已归档，本次再验证）：配置里能配 ≠ 生效。任何 lint 规则都必须用
> 「已知违例样本」实测过才算数** —— 与「门禁必须有证伪」同源。

---

## 3. 可行性与合理性总评

### 3.1 分档

**A. 立刻做（低风险、纯增量、有明确消费者）**

1. `YdPagination` 加 `page-change` / `size-change`（§1.4 方案）+ 修 `CrudPage` 接线 + 补测试与文档。
   - 理由：**已经有一个写好的消费者在等它**，不加就是让 bug 留着。
   - 风险：唯一的风险是「一次操作双事件」导致重复请求 → 用文档 + 测试负例钉死。
   - 工作量：1 个组件 + 1 个消费点 + 测试 + 文档，半天内可完成。
   - 版本：patch。

**B. 排期做（清账，无行为变更）**

2. 删掉 9 条死事件里的「纯悬空项」，或补齐实现：
   - **建议删除**：`cascader.clear`（连带 `clearable` prop）、`login.tab-change`、`login-centered.captcha-click`（改为不继承整份 `LoginEmits`，只声明它真正用到的）、`schema-form.reset`。
   - **需产品决策**：`table.cell-validate` / `cell-focus` / `proxy-data-load` / `import`、`chat-page.update-conversation` —— 这 5 条是**文档承诺过的能力**。删事件就要同步删文档（等于承认能力不存在）；补实现则是新功能。**不能默默删了了事。**
3. 修文档漂移：`stepper.md`（整页重写，它描述的是另一个组件）、`login.md` / `login-centered.md`、`layout-sidebar.md`、`table.md` 的 `update:pageSize` → `update:currentPageSize`。
4. 消除 `layout.vue` 的动态事件名：把 `watchAndEmit` 的 5 个 key 改成显式 `emit("update:theme", …)`，或给 `watchAndEmit` 加泛型 `K extends keyof LayoutEmits` 让事件名进类型系统。

**C. 基建（防止复发，价值最高）**

5. **修 lint 配置**：给 `vp lint` 传 `--vue-plugin`（或在 `oxlintrc.json` 加 `plugins`），并把 6 条不存在的规则换成 oxlint 实际支持的等价项——否则 `oxlintrc.json` 的 `vue` 块是**装饰性的**。
   - ⚠️ 打开 vue 插件后可能冒出大量存量告警（`vue/require-default-prop`、`vue/prop-name-casing` 等），需要先跑一遍评估基线。
6. **把 `scripts/audit-emits.mjs` 接进 `pnpm guard`**（或先作为 `guard:emits` 手动项），把「死事件数」钉成**只能收缩的基线**——与 `check-naming` / `check-config-consumers` 的基线机制同构。
   - 建议先只对 **①死事件** 建基线（当前 9 条），文档比对（③）噪声较大，先只输出报告不阻断。
7. 补一条 `check-prop-drift` 的姊妹守卫：**`@event-name` 必须能在目标组件声明的 emits 里找到**。这次的 `@size-change` 死接线就是它的第一号案例，而且这类缺陷目前**任何门禁都不覆盖**。

### 3.2 优先级建议（含本轮落地状态）

```
1. 修 lint 基建          ✅ 已完成（见 §4）—— 真相比预想严重：整套配置从未生效
2. YdPagination 语义事件 + CrudPage 死接线  ✅ 已完成（见 §4）
3. check-emits 守卫 + 基线  ✅ 已完成（见 §4）
4. 文档漂移清理（stepper 最急）  ✅ 已完成（见 §4）
5. 死事件清账（9 条中 5 条需产品决策）  ⏳ 待决策（见 §5）
6. 消除 layout.vue 动态事件名  ⏳ 未做
7. 新增 @event-name 校验守卫（prop-drift 姊妹）  ⏳ 未做
```

### 3.3 一句话总结

`YdPagination` **应该**加语义事件——不是因为它「更规范」，而是因为**已经有人按它写了代码却永远不会执行**；而「emits 声明是否真实」这件事，此前是**零自动化验证**的，本次审计的 9 条死事件 + 文档漂移只是第一次全量清点，审计脚本已固化成守卫，以后只能收缩不能新增。

---

## 4. 本轮落地（2026-10-09，v0.4.12）

### 4.1 代码

| 文件                                                  | 改动                                                                                                                                  |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `src/components/navigation/pagination/pagination.vue` | `Emits` 新增 `page-change(page, pageSize)` / `size-change(pageSize, page)`；`handlePageChange` / `handleSizeChange` 各补一次语义 emit |
| `src/components/layout/crud-page/crud-page.vue`       | 死接线 `@update:currentPage` + `@size-change` → 语义事件 `@page-change` + `@size-change`                                              |
| `src/composables/use-crud-page-pagination.ts`         | `handlePageSizeChange` 补发 `update:pageSize`（此前该 emit 声明了但 setter 无人调用 → 不可达）                                        |

### 4.2 测试（证伪过）

- `tests/pagination-semantic-events.test.ts`（新增 6 例）：用**真实** `YdPagination` 挂载 `YdCrudPage`。
  ⚠️ **既有 `crud-page.test.ts` 把 `YdPagination` 整个 stub 掉 —— 这正是死接线长期无人发现的原因**，
  新测试刻意不 stub。含「改条数只发一次 `change`」的**次数**断言。
- **证伪实验**：临时把接线还原成旧版 → 测试变红，实测 `change` 发了 **2 次**
  （`[{page:1,pageSize:10}]` + `[{page:1,pageSize:50}]`，第一次带**过期 pageSize**）。还原后复绿。
- `tests/use-crud-page-pagination.test.ts`：`handlePageSizeChange` 用例更新为三连发
  `update:pageSize` → `change` → `update:page`。

### 4.3 lint 基建（本轮最大发现）

`vp lint` / `vp check` **只读 `vite.config.ts` 的 `lint` 字段**，根目录 `oxlintrc.json` 从未生效。

- 规则迁入 `vite.config.ts`：`plugins: [eslint, typescript, unicorn, oxc, import, vue]`
  （⚠️ 设 `plugins` 会**覆盖**默认集，必须列全默认 4 个）+ 9 条真实存在的规则。
- **删掉 7 条 oxlint 1.85 不存在的 vue 规则**（写进生效配置会让 oxlint 整体解析失败）。
- `ignorePatterns` 收敛为 `src/**`（`tests/**` 等暂不纳入：实测 1427 处 `no-explicit-any`）。
- 修掉 5 处 `no-explicit-any`（`use-node-interaction.ts` ×2 / `code-block.vue` ×1 / `use-mcp.ts` ×2）。
- 结果：`src/**` 535 文件 → **134 warnings / 0 errors**（warning 不阻断，作为可见债务保留）。
- 删除 `oxlintrc.json`。

### 4.4 门禁

- `scripts/audit-emits.mjs --check` + `scripts/emits-baseline.json`（9 条死事件）已入
  `pnpm guard` / `pnpm guard:emits` / `pnpm guard:emits:update`。
  **证伪**：注入一个死事件 → 退出码 1；移除 → 退出码 0。

### 4.5 文档

`stepper.md`（整页重写）/ `layout-sidebar.md`（属性表 + demo 全错）/ `login.md` /
`login-centered.md`（`@login` → `@submit`）/ `table.md`（`update:pageSize` →
`update:currentPageSize`）/ `pagination.md`（补事件表 + 属性表，`v-model` 修正为 `v-model:current-page`）。

---

## 5. 待决策：9 条死事件

`emits-baseline.json` 现钉住 9 条。按「是否已被文档承诺」分两类：

**A. 纯悬空（无文档承诺）→ 建议直接删声明**

| 组件                 | 事件            | 备注                                                                           |
| -------------------- | --------------- | ------------------------------------------------------------------------------ |
| `cascader.vue`       | `clear`         | 连带 prop `clearable`（默认 `false`、零读取点）一起悬空 → 「可清除」功能不存在 |
| `login.vue`          | `tab-change`    | 模板点击 tab 只改 `activeTab`                                                  |
| `login-centered.vue` | `captcha-click` | 整份 `LoginEmits` 被继承，但该组件用内部 `YdCaptcha`，从不需要它               |
| `schema-form.vue`    | `reset`         | `actions.resetFields` 存在，但从不 emit `reset`                                |

**B. 文档已承诺 → 删事件等于承认能力不存在，需产品决策**

| 组件            | 事件                  | 文档位置                                                                                                  |
| --------------- | --------------------- | --------------------------------------------------------------------------------------------------------- |
| `chat-page.vue` | `update-conversation` | `docs/components/chat-page.md`                                                                            |
| `table.vue`     | `cell-validate`       | `docs/components/table.md` + `table/README.md`                                                            |
| `table.vue`     | `cell-focus`          | 同上                                                                                                      |
| `table.vue`     | `import`              | 同上（导入走 `useTableImport(...).pickAndImport()` + `ImportOptions.onImported` 回调，`emit` 从未传进去） |
| `table.vue`     | `proxy-data-load`     | `table/README.md`                                                                                         |

→ **二选一**：① 补实现（新功能）；② 删声明 + 同步删文档（承认能力不存在）。
**不能默默删了了事** —— 删完记得跑 `pnpm guard:emits:update` 收缩基线。
