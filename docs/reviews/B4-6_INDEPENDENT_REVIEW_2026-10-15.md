# B4-6 独立评审与优化方案（2026-10-15）

> **评审对象**：B4-6「`table.vue` 拆分 —— `useTableSubComponentProps` 装配段外移」
> （新增/重写 `src/composables/use-table-sub-component-props.ts`、`table.vue` 装配段 158 → 58 行、契约测试 7 → 17 例）
> **评审性质**：独立、对抗性 —— 目标是「找出这条契约在**什么条件下会静默失效**」，不是复述实现。
> **基线**：`HEAD` = `rebuild/ai-r1-r10`；工作树 = B4-6 未提交改动（4 文件）。
> **日期**：2026-10-15

---

## 〇、结论摘要（TL;DR）

1. **B4-6 自身无现存缺陷**，且相对 `HEAD` 是**输出侧净改进**（旧版连类型接口都没有）。
2. 但它留下的 77 字段契约里，**48 个字段的「输出名 → 子组件 prop 名」映射无任何门禁** ——
   名字漂移会**静默失效**（子组件拿不到值 + 值 fallthrough 成根元素属性）。
3. 这是**遗留缺口**，不是 B4-6 引入的；当下**零漂移**（已实测，非推测），属**预防性**问题。
4. 根因：装配器输出接口是**手写**的，子组件 props 是**另一处手写**的，两者只靠
   `v-bind="obj"` 的**必填性检查**相连 —— 而 48/77 字段在子组件侧是**可选**的。
5. **推荐**：把「装配器输出类型」从「子组件 props 类型」**派生**（一处手写、另一处自动跟随）⇒
   名字漂移**结构上不可能**。仓库已有 20+ 组件在用同款范式（`defineProps<导入类型>()`），风险低。
   若暂不动子组件，则退而求其次：新增「键集一致性守卫」检测漂移。

---

## 一、评审方法（可复现）

所有结论均来自**实测**，不来自阅读推断。手段：

| #   | 手段                                                         | 用途                                       |
| --- | ------------------------------------------------------------ | ------------------------------------------ |
| 1   | 脚本解析成员块（花括号配对）→ 双向差集                       | 逐字段核对「接口 ↔ 子组件 prop」           |
| 2   | **受控变异** + 跑门禁（把字段名改错，看哪道门禁报/不报）     | 钉死覆盖边界（**这是本次评审的核心证据**） |
| 3   | 全库 `grep` 交叉验证「零读取出口」                           | 避免把死代码当契约                         |
| 4   | 与 `HEAD` 版本对照（`git show HEAD:<path>`，**未动工作树**） | 判定缺口是「引入」还是「遗留」             |

证据脚本用后即删（`scripts/zz-review-field-map.mjs`，未入库）。所有变异文件用 `/tmp/yd-b46-review/`
的 `cp` 备份还原（**未用** `git checkout --`），还原后 `tr -cd '\r' < f | wc -c` = 0。

---

## 二、发现

### F1（核心）输出字段名的覆盖矩阵 —— 48/77 字段无门禁

**契约形状**：`useTableSubComponentProps` 产出 `headerProps` / `bodyProps` 两个 computed，
在 `table.vue` 里以 `v-bind="headerProps"` / `v-bind="bodyProps"` 展开到 `<YdTableHeader>` /
`<YdTableBody>`。字段总数 **77**（header 27 + body 50）。

**实测证据（三次受控变异）**：

| 变异场景                                            | 子组件侧该字段 | `validate:types`<br>(`vue-tsc`)                        | `prop-drift`<br>守卫 | `lint`          |
| --------------------------------------------------- | -------------- | ------------------------------------------------------ | -------------------- | --------------- |
| `startIndex` → `startIndexX`（接口 + 字面量同步改） | **必填**       | ✅ **抓到**<br>`TS2345` ×2<br>`table.vue:112` / `:242` | ❌ 漏<br>exit 0      | ❌ 漏<br>exit 0 |
| `insertedRows` → `insertedRowSet`（同上）           | **可选**       | ❌ **漏**<br>exit 0 / 0 error                          | ❌ 漏                | ❌ 漏           |
| 追加 `zzPhantom`（接口 + 字面量）                   | **不存在**     | ❌ **漏**<br>exit 0                                    | —                    | —               |

**覆盖矩阵（结论）**：

| 通道                                                    | 覆盖                         | 依据                                                   |
| ------------------------------------------------------- | ---------------------------- | ------------------------------------------------------ |
| 装配器字面量 ↔ `TableBodyProps`/`TableHeaderProps` 接口 | ✅ **双向**                  | 对象字面量 assignability：缺 → `TS2741`；多 → `TS2353` |
| 接口 ↔ 子组件 **必填** prop（**29** 个）                | ✅                           | `v-bind` 展开 assignability → `TS2345`                 |
| 接口 ↔ 子组件 **可选** prop（**48** 个）                | ❌ **静默**                  | 缺失不报（可选）；多余不报（非字面量无 excess check）  |
| 接口 ↔ 子组件**未声明**的字段                           | ❌ **静默**                  | 同上，且 fallthrough 成根元素 attr                     |
| `prop-drift` 守卫                                       | ❌ **结构性不适用**（见 F3） | —                                                      |
| `lint`                                                  | ❌ 无相关规则                | —                                                      |

**功能性影响已证**：`table-body.vue:1126-1127` 真的读 `props.insertedRows`
（`if (!props.insertedRows) return false;`）⇒ 名字漂移会让**新增行高亮静默消失**，
而 `validate:types` / `pnpm check` / `lint` **全绿**。

**逐字段核对（当下状态，实测）**：

| 维度                               | BODY    | HEADER  | 合计        |
| ---------------------------------- | ------- | ------- | ----------- |
| 接口字段数                         | 50      | 27      | **77**      |
| 子组件声明 prop 数                 | 50      | 27      | **77**      |
| 只在接口里（→ 静默 fallthrough）   | **0**   | **0**   | **0**       |
| 只在子组件里（→ 永远 `undefined`） | **0**   | **0**   | **0**       |
| 子组件**必填** / **可选**          | 14 / 36 | 15 / 12 | **29 / 48** |

⇒ **当下零漂移**。F1 是**预防性缺口**，不是现存 bug —— 这一点必须明确，不得夸大。

### F2 注释承诺 > 实际保障

`use-table-sub-component-props.ts:230` / `:261` 写：

> `/** headerProps 的形状（供**子组件**与测试引用） */`
> `/** bodyProps 的形状（供**子组件**与测试引用） */`

**事实**：`table-header.vue:593` / `table-body.vue:654` 用的是**内联** `defineProps<{...}>()`，
**从未引用**这两个接口（两文件内 `interface Props` 计数 = 0）。接口的**唯一**读者是契约测试。

⇒ 后续维护者读注释会**以为**「改了子组件会报错」，而 F1 已证 48/77 字段不会。
本仓库的注释已经出现过一次「承诺 > 保障」，**再加注释不是解法**。

### F3 `prop-drift` 守卫对本漂移类**结构性不适用**（我的初始假设被证伪）

评审初稿的假设是：「`prop-drift` 因为只认 `interface Props` / extends / 同目录 `types.ts`
三种约定，且目录遍历只取 `<name>/<name>.vue`，所以漏扫了这两个兄弟文件 ⇒ 扩展它即可」。

**实测推翻**：读 `scripts/check-prop-drift.js` 头注释（1–39 行）可知，该守卫的输入是
**模板里写死的属性名**（`<YdXxx :prop="..." static-attr />`），再与该组件自己的 props 成员表比对。
而 `v-bind="bodyProps"` 是 **opaque spread** —— **没有任何属性名可提取**。
即便让它支持内联 `defineProps`、即便把兄弟文件纳入遍历，它**仍然看不到** `bodyProps` 里有什么键。

⇒ 结论：**「扩展 prop-drift」这条路是错的**，不是「配置没开」。要覆盖本漂移类必须换机制。

### F4 B4-6 是输出侧**净改进**（缺口是遗留的）

`HEAD` 版本的 `use-table-sub-component-props.ts`（304 行）：

- `headerProps = computed(() => ({ ... }))` —— **无类型参数**
- `bodyProps = computed(() => ({ ... }))` —— **无类型参数**
- **不存在** `TableHeaderProps` / `TableBodyProps` 接口

⇒ 旧版连「接口 ↔ 字面量」这条锁都**没有**，输出形状纯推断。B4-6 **新增**了这条锁
（77 字段的手写字面量必须与手写接口**精确相等**）⇒ 在装配器内部，拼错字段名/漏字段会**立刻报错**。

但**跨到子组件**的那一段（F1）**新旧一致**，均只有必填性检查 ⇒ 本缺口属**遗留**，非 B4-6 引入。

### F5 唯一有效通道只在**手动**验证链里

F1 里唯一能抓住漂移的通道是 `validate:types`（`vue-tsc --noEmit`），而：

- `pnpm check` = `vp check && pnpm guard` ⇒ **不含类型检查**（format + lint + 守卫）；
- 据项目记忆，CI 从未运行过（唯一流水线在 `.github/workflows/ci.yml`，远端只有 Gitee）。

⇒ 即便「必填 prop 漂移」这条**唯一**的保护，也**只在有人手动跑验证链时**才生效。

### F6（低）`getCellStyle` 是「零生产读者」的出口

composable 返回 `{ headerProps, bodyProps, getCellStyle }`，但：

- `table.vue` 只解构 `{ headerProps, bodyProps }`；
- `useTableSubComponentProps` **不在** `src/index.ts` / `src/composables/index.ts` 里 ⇒ 非公开 API；
- 全库读取点只有 `tests/use-table-sub-component-props.test.ts`。

⇒ 返回的顶层 `getCellStyle` 只有测试在用（测试在维护一条没有生产读者的身份断言）。
非缺陷，但属可清理项；`check-config-consumers` 守卫扫不到它（守卫范围不含 `src/composables`）。

---

## 三、被证伪的假设（对抗性自查，逐条记录）

| #   | 初始假设                                                               | 实测结果                                                        | 处置                                            |
| --- | ---------------------------------------------------------------------- | --------------------------------------------------------------- | ----------------------------------------------- |
| 1   | 「输出字段名漂移无任何门禁能抓」                                       | ❌ 错。**必填** prop 漂移被 `vue-tsc` 抓（`TS2345`）            | 修正为「**可选**字段（48/77）+ 多余字段无门禁」 |
| 2   | 「`prop-drift` 漏扫是因为目录遍历只取 `<name>.vue`」                   | ❌ 错。根因是 **spread 无属性名可提取**，与该守卫的输入模型不符 | 放弃「扩展 prop-drift」路线（F3）               |
| 3   | 「`TableHeaderProps`/`TableBodyProps` 是子组件与装配器之间的共享契约」 | ❌ 错。子组件**未引用**，接口只被测试读（F2）                   | 定性为「文档与实现不符」                        |
| 4   | 「B4-6 可能引入了这条缺口」                                            | ❌ 错。`HEAD` 版连接口都没有 ⇒ 缺口是遗留                       | 定性为「净改进 + 遗留缺口」                     |

---

## 四、优化方案

### 方案一（推荐 · 目标态）：装配器输出类型从「子组件 props 类型」**派生**

**一句话**：把 77 个字段名从「两处手写、靠注释同步」变成「**一处手写、另一处自动跟随**」，
使名字漂移在**编译期不可能**。

**做法**：

1. **搬迁**：把 `table-header.vue:593-631` / `table-body.vue:654-743` 的内联 `defineProps<{...}>()`
   搬到 `src/components/data-display/table/types.ts`，导出 `TableHeaderProps` / `TableBodyProps`，
   **可选性照抄现状**（header 15 必填 / 12 可选；body 14 必填 / 36 可选）。
   两个子组件改为 `defineProps<TableHeaderProps>()`（仓库既有 **20+ 先例**：`tool-call` /
   `affix` / `tour` / `segmented` / `copilot` / `file-manager` …，且 `prop-drift` 约定③专门支持）。
   - 可行性加分项：这两个接口所需的**全部**依赖类型（`Column` / `TableRow` / `CheckboxConfig` /
     `HeaderClassNameFunction` / `FooterData` / `TreeConfig` / `TableSize` …）**已经在 `types.ts` 里**
     ⇒ 搬迁**零新增 import、无循环依赖**。

2. **删掉** composable 里手写的 `TableHeaderProps` / `TableBodyProps`，改为导入 + 派生：
   ```ts
   import type { TableHeaderProps, TableBodyProps } from "../components/data-display/table/types";

   /** 装配器输出：键集 ≡ 子组件 prop 名；且全部必填（保证不漏输出）。
    *  `-?` 只去可选性、**保留 `| undefined`** ⇒ `headerClassName?: F` 变为 `headerClassName: F | undefined`，
    *  与当前接口完全等价。 */
   export type TableHeaderOutput = { [K in keyof TableHeaderProps]-?: TableHeaderProps[K] };
   export type TableBodyOutput = { [K in keyof TableBodyProps]-?: TableBodyProps[K] };
   ```
3. `headerProps = computed<TableHeaderOutput>(...)`、`bodyProps = computed<TableBodyOutput>(...)`。
4. 契约测试改从新位置导入类型（17 例断言逻辑**不变**）。

**为什么这样能**同时**拿到两条性质**（当前只能二选一）：

| 性质                                      | 现状              | 方案一                               |
| ----------------------------------------- | ----------------- | ------------------------------------ |
| **完整性**（不漏输出任何字段）            | ✅ 接口全必填     | ✅ `-?` 保持全必填                   |
| **名字同一性**（输出名 ≡ 子组件 prop 名） | ❌ 两处手写，无锁 | ✅ `keyof TableHeaderProps` 自动跟随 |

**影响面 / 风险**：

- 触及 5 个文件（2 个 `.vue` + `types.ts` + composable + 测试）；**纯搬迁，不改运行时语义**。
- **风险点**：`defineProps<导入类型>()` 依赖 SFC 编译器在**编译期**解析导入类型；解析失败会
  退化成「无 runtime props」（全部变 attrs）⇒ 灾难性。**但**该范式在仓库已有 20+ 现网先例
  ⇒ 风险已被证明为低（**不是**推断）。
- **~~正向副作用~~（2026-10-15 实测推翻）**：原以为搬迁后这两个文件会落进 `prop-drift` 约定③ ⇒
  从「被静默跳过」变为「被守卫覆盖」。**实测不成立**：搬迁后 `pnpm check` 里仍是
  `Prop-drift guard: 111 components parsed, ..., 2 components skipped`，与搬迁前**逐字相同**。
  根因：该守卫的**目录遍历**只取 `src/components/<cat>/<name>/<name>.vue` ——
  `table-header.vue` / `table-body.vue` 是 `table/` 目录下的**兄弟文件**，**从未进入扫描集合**
  （既不是 parsed 也不是 skipped，是**看不见**）。**搬迁不改变这一点**，别再据此期待守卫覆盖。
- 两个子组件均**未使用** `withDefaults` ⇒ 无默认值语义需搬运。

### 方案二（兜底 · 若暂不动子组件）：键集一致性守卫

新增 `scripts/check-subcomponent-props.js`（或一条契约测试），用**花括号配对**解析两侧成员块，
断言 `keyof TableBodyProps` ≡ `table-body.vue` 的 `defineProps` 键集（header 同理），**双向差集非空即 exit 1**。

- ✅ **零源码改动、零运行时风险、当天可落地**；覆盖 F1 的全部 3 类漂移。
- ❌ 仍是「**检测**」而非「**消除**」；文本解析对写法敏感（锚点必须锚**语义结构**，不能锚字面量位置）。
- 取舍：想要低风险增量 ⇒ 选它；想让缺口**永久消失** ⇒ 选方案一。

### 不采纳 / 需先量化的项

- **扩展 `check-prop-drift` 覆盖 spread**：❌ 不采纳。输入模型不符（F3），要做「变量 → 类型 → 键集」
  的跨文件求值，与该脚本「宁可漏报，不可误报」的设计直接冲突。
- **开 `strictTemplates`**：⚠️ **先量化再谈**。理论上可能把「多余字段 fallthrough」变错误，
  但代价是全库**合法** fallthrough 属性（`class` / `data-*` / 自定义 attr）一并报错 ⇒ 影响面覆盖整个
  组件库；且它**是否**覆盖 `v-bind` spread **也需实测**（不得推断）。属**独立高风险变更**，不在本次范围内。
- **仅加注释警告**：❌ 不采纳为主措施（F2 已有一次「注释承诺 > 保障」的先例）。

### 推荐路线

1. **先做方案二**（当天、零风险，立刻堵住漏网）；
2. **方案一作为单独一批**推进（触及 2 个子组件 + 需运行时探针验收，符合「大工程单独评审」的既有约定）；
   方案一落地后方案二可退役（名字同一性已结构性保证），或保留作 defense-in-depth。

---

## 五、验收判据（方案一落地时必须全绿）

1. `validate:types` / `validate:types:demo` / `validate:types:docs` exit 0；
2. **运行时探针（决定性）**：`import TableBody from ".../table-body.vue"` 后断言
   `TableBody.props` 含全部 50 个键、`TableHeader.props` 含 27 个键。
   —— 这是唯一能**结构性**证明「runtime props 未退化成 attrs」的判据（若 SFC 未解析出类型，`props` 会为空 ⇒ 直接红）；
3. 回归子集（117 文件 / 2062 用例）全绿 + 全量 `vp test` 全绿（**改动冻结后**启动）；
4. `vp pack --clean` exit 0 + 5 项 `validate` exit 0，且 `find dist -type f | wc -l` == 报告数；
5. **变异验证**：把 `types.ts` 里任一**可选**字段改名 ⇒ 必须报错（当前漏，修后必须抓）。

---

## 六、待拍板

1. 是否推进**方案一**（推荐），还是只做**方案二**？
2. 若做方案一：`TableHeaderProps` / `TableBodyProps` 落到 `table/types.ts`（推荐）还是新建
   `table/table-sub-props.types.ts`？
3. 是否顺带清理 F6（返回的 `getCellStyle` 零生产读者）？

> **用户决策（2026-10-15）**：选**方案一**。执行记录见下。

---

## 七、方案一执行记录（2026-10-15 已完成）

### 7.1 改动清单（4 个文件 + 测试）

| 文件                                          | 改动                                                                                                                                                                                                                                         |
| --------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `table/types.ts`                              | 887 → **1070**：新增 `RowKeyGetter` / `RowDragEndParams`（从 composable 上移）、`TableHeaderProps`（27）/ `TableBodyProps`（50）**接口**（从两个 `.vue` 上移，JSDoc 与可选性**逐字保留**）、`TableHeaderOutput` / `TableBodyOutput` 派生类型 |
| `table-header.vue`                            | 748：内联 `defineProps<{...39 行...}>()` → `defineProps<TableHeaderProps>()`（导入类型）；清掉因此失效的 `CheckboxConfig` / `FilterState` 导入                                                                                               |
| `table-body.vue`                              | 1293：同上（90 行 → 1 行）；清掉 15 个失效的类型导入                                                                                                                                                                                         |
| `use-table-sub-component-props.ts`            | 435 → **346**：删掉**手写**的 `TableHeaderProps` / `TableBodyProps`（88 行）与本地 `RowKeyGetter` / `RowDragEndParams`，改为导入 + `computed<TableHeaderOutput>` / `computed<TableBodyOutput>`                                               |
| `tests/use-table-sub-component-props.test.ts` | 17 → **19 例**：新增「子组件 runtime props 键集 ≡ 装配器输出键集」×2                                                                                                                                                                         |

净行数：`+183 −89 −86 −34` ≈ **−26**（不是重点：重点是**契约从两处手写变成一处派生**）。

### 7.2 ⚠️ 实测推翻的一条技术前提（写进代码注释了）

原方案写的是 `TableHeaderOutput = { [K in keyof T]-?: T[K] }`，前提是「`-?` 只去可选性、
保留 `| undefined`」。**该前提是错的**。`vue-tsc --noEmit` 立刻报：
`Type 'CheckboxConfig | undefined' is not assignable to type 'CheckboxConfig'`。

用**布尔字面量断言**探针（`undefined extends X ? true : false`，`false` 不可赋给 `true`）实测：

| 写法                                                  | 保住 `\| undefined`？ | 备注                                                              |
| ----------------------------------------------------- | --------------------- | ----------------------------------------------------------------- |
| `{ [K in keyof T]-?: T[K] }`（同态）                  | ❌ **剥掉**           | `x?: number` → `x: number`                                        |
| `{ [K in keyof T]-?: T[K] \| undefined }`（显式）     | ❌ **仍剥**           | 写在映射体内也一样                                                |
| `Required<T>`                                         | ❌ **剥**             | 与上面同源                                                        |
| `{ [K in keyof T as K]-?: ... }`（键重映射）          | ❌ **仍剥**           |                                                                   |
| `{ [K in keyof T & string]-?: ... }`                  | ✅ 保住               | 但触发 lint `no-redundant-type-constituents`（键本就是 `string`） |
| **`{ [K in Keys]-?: ... }`（`type Keys = keyof T`）** | ✅ **保住**           | **最终采用**；非严格同态，且 lint 0 warning                       |

最终写法（`types.ts`）：

```ts
type HeaderPropKeys = keyof TableHeaderProps;
type BodyPropKeys = keyof TableBodyProps;

export type TableHeaderOutput = {
  [K in HeaderPropKeys]-?: undefined extends TableHeaderProps[K]
    ? TableHeaderProps[K] | undefined
    : TableHeaderProps[K];
};
export type TableBodyOutput = {/* 同构 */};
```

**该写法自我验证**：语义一旦变化，装配器里的 `computed<TableHeaderOutput>` 立刻编译报错。
（附带实测：`pnpm check` 若用 `& string` 会从「0 warning」退化成 2 warning ⇒ 已换掉。）

### 7.3 核心验收：变异验证（**修前漏 / 修后抓**）

把 `types.ts` 里一个**可选**字段改名 `insertedRows` → `insertedRowSet`（即评审 F1 里
「实测完全静默」的那个场景）：

|                  | 修前（评审时实测）                  | 修后（本次实测）                                                                                                                                                        |
| ---------------- | ----------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `validate:types` | ❌ **exit 0 / 0 error**（静默失效） | ✅ **exit 2，3 处报错**：`table-body.vue:1023` `TS2551` ×2（模板读 `props.insertedRows` 找不到）+ `use-table-sub-component-props.ts:291` `TS2769`（装配器字面量不匹配） |

⇒ **方案一的目标（把一条静默失效路径变成编译期错误）已达成并实证。**

### 7.4 另一条验收：运行时 props 未退化（+ 已证伪）

新增用例断言「子组件 `.props` 键集 ≡ 装配器输出键集」（自维护，无硬编码计数）。

- **证伪**：把 `table-body.vue` 临时改成 `defineProps<{}>()`（模拟「编译期没解析出导入类型」）
  → 用例**精确变红**（`expected 0 to be greater than 0`）⇒ 不是空壳；还原后复绿。
- 该用例是「`defineProps<导入类型>()` 在 SFC 编译期解析失败会**静默**退化成无 runtime props」
  这条路径的**唯一**运行期判据（`vue-tsc` / lint / 守卫都不报）。

### 7.5 验证证据

| 项                                                       | 结果                                                                                                                    |
| -------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `pnpm check`                                             | ✅ `pass: Found no warnings or lint errors in 544 files` + `All 1421 files are correctly formatted` + **15 项守卫全过** |
| `validate:types` / `:demo` / `:docs` / `exports`         | ✅ 4/4 exit 0                                                                                                           |
| 回归子集（`tests/*table*` + `branch-push-*` + 契约测试） | ✅ **90 文件 / 2256 用例全绿**（256.9s）                                                                                |
| 全量 `vp test`                                           | ✅ **434 文件 / 8786 用例全绿**（exit 0，1105.95s；改动冻结后启动）                                                     |
| `vp pack --clean`                                        | ✅ exit 0，`81 files, total: 3.80 MB`                                                                                   |
| `validate:size`                                          | ✅ `✅ 体积门禁通过`；**`find dist -type f \| wc -l` = 81 = 报告数**                                                    |

### 7.6 未做 / 已知边界

- **F6**（返回的 `getCellStyle` 零生产读者）**未清理** —— 属独立小项，未纳入本批。
- **方案二**（键集一致性守卫）**未做**：方案一已把名字同一性做成结构性保证，守卫会变成冗余。
- `prop-drift` 守卫**仍不覆盖**这两个兄弟文件（见上文更正的「正向副作用」）——
  这是**另一个独立缺口**（守卫的目录遍历约定），本批未动。
- `TableHeaderProps` / `TableBodyProps` 的**可选性仍是子组件视角**（`?`）；装配器侧由
  `TableHeaderOutput` / `TableBodyOutput` 派生为「全部必填」⇒ 两边各自表达自己的语义。
