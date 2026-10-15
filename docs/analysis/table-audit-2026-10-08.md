# YdTable 综合评估（2026-10-08）

> **评估范围**：`src/components/data-display/table/**`（约 5,700 行）+ `src/composables/use-table-*.ts`
> （23 个文件，约 3,900 行），合计约 9,600 行。
> **方法**：静态扫描 + **可执行探针实测**。下表中每个数字都来自真实运行，探针脚本已删除。
> **基线**：紧接「编辑数据回传 API 改造」（该批内容已并入 `0.4.5` 发布条目）之后。
>
> 说明：本轮只做**评估**，未改动任何产品代码。

---

## 一、结论摘要

| #   | 问题                                             | 严重度 | 触发条件                     | 修法风险 |
| --- | ------------------------------------------------ | ------ | ---------------------------- | -------- |
| 1   | `useTableProxy` 改每页条数时**重复请求**         | **P1** | 代理模式 + 改 `pageSize`     | 低       |
| 2   | `useTableProxy` **卸载后仍发请求**（定时器泄漏） | **P1** | 代理模式 + `debounce > 0`    | 极低     |
| 3   | `useTableProxy` **竞态**：旧请求结果覆盖新结果   | **P1** | 代理模式 + 快速连续切换条件  | 低       |
| 4   | **5 个死配置**，其中 3 个在文档里被宣传为可用    | **P1** | 所有用户（静默失效、零警告） | 中       |
| 5   | `resolveRowKey` 在默认配置下退化为 **O(n²)**     | **P2** | 未传 `rowKey` + 非虚拟滚动   | 低       |

**正面结论**：a11y 覆盖扎实、类型逃逸极少、定时器/监听器清理配对基本完整（唯一例外是 #2）。
详见第四节。

---

## 二、P1-1 ～ P1-3：`useTableProxy` 的三个真实缺陷

三个问题同在 `src/composables/use-table-proxy.ts`，都**有实测证据**，且都**未被现有测试覆盖**
（`tests/use-table-proxy.test.ts` 覆盖了参数、字段映射、loading、错误、debounce，但没覆盖
请求次数、卸载、乱序返回）。

### P1-1 改每页条数 → 2 次参数完全相同的请求

**根因**：两个独立 watcher 都被触发。

```ts
// use-table-proxy.ts:115-120
watch(currentPage, debouncedLoad);
watch(localPageSize, () => {
  void loadData(); // ← 不走 debounce，且与上面的 watcher 重复
});
```

`use-table-data-pipeline.ts:301-304` 的 `setPageSize` 会**同步**把 `currentPage` 置 1：

```ts
localPageSize.value = newPageSize;
currentPage.value = 1;
```

于是 `pageSize` 与 `page` 同 tick 变化 → 两个 watcher 各发一次请求。

**实测**（探针）：

```
[假设B] 当前实现请求次数=2
[假设B] 各次参数=[{"page":1,"pageSize":20,"sorts":[],"filters":{}},
                  {"page":1,"pageSize":20,"sorts":[],"filters":{}}]
```

两次请求**参数完全一致**，是纯浪费。

**修法（已实测验证可行）**：合并为一个 watcher，利用 Vue 的批处理。

```ts
// 同一 tick 内两个源都变 → 回调只执行一次
watch([currentPage, localPageSize], debouncedLoad);
```

**验证证据**：

```
[假设A] 合并 watch 触发=1 次（期望 1）
[假设A] 独立 watch 触发=2 次（期望 2）
```

**风险**：低。需回归 `tests/use-table-proxy.test.ts` 的「page size change triggers a query」用例
（该用例只断言 `toHaveBeenCalledWith`，没断言次数，所以不会因修法变红——**这也说明它拦不住这个缺陷**）。

### P1-2 卸载后挂起的 debounce 定时器仍触发请求

**根因**：`debounceTimer` 只在 `debouncedLoad` 内被清（下次调用时），**没有 `onUnmounted` 清理**。

```ts
let debounceTimer: ReturnType<typeof setTimeout> | null = null;

function debouncedLoad() {
  if (debounceTimer) clearTimeout(debounceTimer); // 只在自己被再次调用时清
  if (delay > 0) debounceTimer = setTimeout(loadData, delay);
  else void loadData();
}
// ← 没有 onUnmounted
```

**实测**：`[探针2] 卸载后请求次数=1（期望 0）`

**影响**：组件卸载后仍会发出网络请求，并把结果 `setData()` 写回一个已销毁的组件；
闭包同时保留 `setData` / `setTotal` / 组件数据引用，延迟回收。

**修法**：

```ts
import { onUnmounted } from "vue";
onUnmounted(() => {
  if (debounceTimer) {
    clearTimeout(debounceTimer);
    debounceTimer = null;
  }
});
```

**风险**：极低。与 `use-table-tooltip.ts:72` / `use-table-virtual.ts:109` 的既有写法一致。

### P1-3 竞态：慢的旧请求覆盖新请求结果

**根因**：`loadData` 没有请求序号或取消机制，`await` 返回后**无条件**写入。

```ts
const response = await config.ajax.query(params);
setData(resolvedField(...)); // ← 无论这次请求是否已被更新的请求取代
```

**实测**（让新请求先返回、旧请求后返回）：

```
[探针3] setData 调用序列=["[{\"id\":\"NEW\"}]","[{\"id\":\"OLD\"}]"]
[探针3] 最终留在表格里的是=[{"id":"OLD"}]（期望 NEW）
```

**影响**：快速连续切换页码/排序/筛选时，用户看到的可能是**过期数据**，且 `total` 也会被旧值覆盖，
导致分页器显示错乱。

**修法**（请求序号，丢弃过期结果）：

```ts
let requestSeq = 0;

async function loadData() {
  const config = proxyConfig.value;
  if (!config) return;

  const seq = ++requestSeq;
  proxyLoading.value = true;
  try {
    const response = await config.ajax.query(params);
    if (seq !== requestSeq) return; // 已有更新的请求，丢弃本次结果
    setData(...);
    proxyTotal.value = resolvedTotal;
    setTotal(resolvedTotal);
  } catch (error) {
    if (seq === requestSeq) console.error("[YdTable Proxy] query failed:", error);
  } finally {
    if (seq === requestSeq) proxyLoading.value = false; // 别让旧请求关掉新请求的 loading
  }
}
```

**风险**：低。手动调 `loadData()`（刷新按钮）也会递增序号，语义正确。
**注意**：`finally` 里必须也判 `seq`，否则被丢弃的旧请求会把新请求的 loading 关掉。

---

## 三、P1-4：5 个死配置，其中 3 个文档宣传为可用

**判定方法**：对 `types.ts` 的每个接口字段，统计它在 `table/**` + `use-table-*.ts` 全部源码里的
出现次数，再逐个人工核对引用位置（排除 `types.ts` 自身声明）。

**结果**：以下 5 个字段**除类型声明外零引用**——写了不生效：

| 字段               | 所属接口         | 文档表述                               | 实际 | 诚实标注？ |
| ------------------ | ---------------- | -------------------------------------- | ---- | ---------- |
| `showInsertStatus` | `EditConfig`     | 新增高亮（仅登记，当前版本未参与渲染） | 死   | ✅ 有      |
| `editLock`         | `EditConfig`     | 编辑锁（仅登记，当前版本未参与渲染）   | 死   | ✅ 有      |
| `editOnNavigate`   | `KeyboardConfig` | **方向键移动时是否自动开始编辑**       | 死   | ❌ **无**  |
| `defaultSortOrder` | `Column`         | **默认排序方向**                       | 死   | ❌ **无**  |
| `showAll`          | `CheckboxConfig` | **是否显示全选复选框**                 | 死   | ❌ **无**  |

**为什么这是 P1**：后三个在 `docs/components/table.md`（第 315 / 362 / 370 行）被描述成**正常可用
的功能**，`types.ts` 里也没有 `@remarks` 标注。用户按文档写了配置，组件行为毫无变化，**且没有任何
警告**——属于「静默失效 + 文档背书」，比直接报错更难排查。

**修法（三选一，需产品决策，故风险标「中」）**：

1. **实现它**（推荐给 `defaultSortOrder` / `showAll`，语义清晰、改动局部）；
2. **明确标注未实现**（最小改动，与 `showInsertStatus` 一致，加 `@remarks` + 文档注明）；
3. **删除字段**（彻底，但是破坏性变更）。

**建议**：`defaultSortOrder` 与 `showAll` 实现成本低、用户预期强 → 走 ①；`editOnNavigate` 与键盘
导航耦合较深 → 先走 ②，后续再评估。

---

> ### ⚠️ 本节结论已被 2026-10-09 的复核**修正并扩充**（0.4.9）
>
> 上面的「5 个字段」是**按字段名逐个 grep** 得到的，漏掉了两类：
>
> 1. **「有读取点、但输入恒为 `undefined`」**：`CheckboxConfig.disabled` / `beforeCheck` /
>    `RadioConfig.disabled` 在 `use-table-selection.ts` 里**确实**被读，但 `table.vue` 传进去的是
>    字面 `undefined`（`// Will be passed via column config` 这个 TODO 从未实现）→
>    「禁用行选择」这个文档功能根本不存在。同类的还有 `Column.checkboxConfig` / `radioConfig`（错位声明）。
> 2. **整条子系统不可达**：`keyboardHandleKeydown` 被传给 `YdTableBody` 却**从未绑定到任何
>    DOM 事件** → `KeyboardConfig` 四项全部观察不到效果（不止 `editOnNavigate`）。
>    **→ 0.4.10 已接线**（绑到 `table.vue` 根元素 + 点击设焦点 + `enabled` 改 opt-in +
>    刻意不拦 `Tab`），`editOnNavigate` 仍不恢复 —— 详见 CHANGELOG 0.4.10。
>
> 另外本节把 `defaultSortOrder` 判为「值得实现」是**错的** —— 组件里已有能用的**表级**
> `defaultSort` prop（3 个测试覆盖），再实现一个逐列入口等于制造第二套入口。
> `_rowSpan` 也未在本节出现（它的注释「由组件内部计算」同样是假的）。
>
> 复核后的完整清单、逐项判据、证伪记录见
> [`table-config-audit-2026-10-09.md`](./table-config-audit-2026-10-09.md)。

---

## 四、P2-1：`resolveRowKey` 默认路径退化为 O(n²)

> **✅ 2026-10-12 已修复**（`use-table-cell-editing.ts:56-89`）。
>
> ⚠️ **实际落地方案与下方「修法」不同，且下方方案是错的**：它给的是**懒填充**
> （未命中才 `source.indexOf`），但这**并没有消除 O(n²)** —— n 行各查一次仍是
> **n 次 `indexOf` × 每次 O(n) = O(n²)**。原方案把它写成「总复杂度降到 O(n)」是
> 想当然（「每个单元格都调」只让**同一行**的后续调用命中缓存，行与行之间毫无复用）。
>
> 正解 = **预建全量索引**：一次 O(n) 遍历建 `WeakMap<row, index>`，之后全 O(1)，总 **O(n)**。
> 另存 `length`（`WeakMap<source, { map, length }>`）作纵深防御：万一有 `triggerRef`
> 配合原地 `push` / `splice`，长度不一致会强制重建，不会给出陈旧下标
> （陈旧下标会让新行退化成 `__row_unknown`，与其它定位失败的行撞 key → 勾选 / 高亮串行）。
>
> ⚠️ 判别器刻意**不数 `indexOf` 调用次数**：把实现改成「每次调用都重建索引」同样 O(n²)，
> 却一次 `indexOf` 都不调 → 会假绿。改数**元素读取次数**：200 行实测 **20100 次**（≈ n²/2），
> 修后 < 800（≈ n）。
>
> 保留原文仅作存档。

**根因**：`use-table-cell-editing.ts` 的 `resolveRowKey` 在拿不到显式 key 时回落到
`source.indexOf(row)`，这是 O(n)。而**默认 `rowKey` 是 `"__key"`，业务数据通常没有这个字段**
→ 默认就命中这条路径。

**实测**（每行调用一次，best-of-3 取最小值）：

```
n=  500  无显式rowKey=0.4ms   有rowKey=0.1ms
n= 1000  无显式rowKey=1.4ms   有rowKey=0.3ms
n= 2000  无显式rowKey=2.5ms   有rowKey=0.2ms
n= 4000  无显式rowKey=8.9ms   有rowKey=0.1ms
[增长倍数] 无rowKey n 翻倍→耗时倍数: 3.50, 1.79, 3.56（O(n²) 应≈4，O(n) 应≈2）
```

**影响被放大**：`getRowKeyStr` 不是每行调一次，而是**每个单元格**都调
（`table-body.vue` 的 `isModified()` L791、`getCellKey()` L993、`:key` L228、`isInserted()` L884），
所以真实量级是 **O(行 × 列 × n)**。非虚拟滚动下 1000 行 × 10 列 ≈ 千万次比较。

**修法（存档：此方案未采纳 —— 懒填充仍是 O(n²)，理由见上方引用块）**：

```ts
/** source 数组 → (行对象 → 下标)。source 每次整体替换时自动失效（WeakMap 键是数组引用） */
const rowIndexCache = new WeakMap<object, WeakMap<object, number>>();

export function resolveRowKey(row, rowKey, treeConfig, source): string | number {
  const explicit = pickExplicitKey(row, rowKey, treeConfig);
  if (explicit !== undefined) return explicit;

  let map = rowIndexCache.get(source);
  if (!map) {
    map = new WeakMap();
    rowIndexCache.set(source, map);
  }
  let idx = map.get(row);
  if (idx === undefined) {
    idx = source.indexOf(row);
    map.set(row, idx);
  }
  return idx === -1 ? `${ROW_KEY_FALLBACK_PREFIX}unknown` : `${ROW_KEY_FALLBACK_PREFIX}${idx}`;
}
```

**为什么安全**：

- `internalData` 是**整体替换**（`internalData.value = next`），数组引用一变，WeakMap 缓存自动失效；
- 缓存只对**同一个数组引用 + 同一个行对象**生效，是幂等的，不改变任何返回值；
- 保持了「`table.vue` 的 `getRowKey` 与编辑标记 key 共用同一实现」这一既有约束
  （不新增第二份 key 逻辑——那会导致高亮静默失效）。

**风险**：低。但**必须**加一条测试：同一 `source` 下重复调用结果一致 + 换 `source` 后结果随新数组更新。

---

## 五、做得好的地方（避免只报忧）

- **a11y 覆盖扎实**：容器 `role="table"` + `aria-busy` + `aria-label`；排序按钮有 `aria-label` +
  `aria-sort`；筛选按钮有 `aria-expanded`；汇总行有 `aria-rowindex="summary"`。
- **类型逃逸极少**：`table/**` + `use-table-*.ts` 全库只有 **2 处** `as unknown as`，
  **0 处** `any` / `@ts-ignore`。
- **资源清理配对基本完整**：`use-table-tooltip` / `use-table-virtual` / `use-table-column-resize` /
  `table-body.vue`（blurTimer）都有对应的 `onUnmounted` 清理，唯一遗漏是 P1-2。
- **单一实现约束被显式文档化**：`resolveRowKey` 的 JSDoc 明确写了「必须与 `table.vue` 的
  `getRowKey` 共用同一实现，否则高亮静默失效」——这是防「声明了但没接线」的正确做法。
- **守卫体系完备**：10 项静态守卫（naming / locales / docs / prop-drift / demo-tags / registration /
  tokens / contrast / icons / docs-sidebar）覆盖了大部分结构性漂移。

---

## 六、建议实施顺序

| 阶段 | 内容                                      | 依据                                               |
| ---- | ----------------------------------------- | -------------------------------------------------- |
| 1    | P1-2 卸载清理（3 行）                     | 零风险，可立即合入                                 |
| 2    | P1-1 合并 watcher + P1-3 请求序号         | 同文件、同测试文件，一起改一起验                   |
| 3    | P2-1 `resolveRowKey` 缓存                 | ✅ 已落地（0.4.5）；**改为预建索引**（懒填充不够） |
| 4    | P1-4 死配置（先补 `@remarks` + 文档注明） | 需产品决策「实现还是标注」，建议单独一轮           |

每个阶段都应补**能红的测试**（当前 `use-table-proxy.test.ts` 对 #1/#2/#3 全都拦不住——
它只断言「调用过」不断言「调用几次」，也不测卸载与乱序返回）。

---

## 七、本轮未覆盖 / 待确认

- **可维护性**：`table.vue` 1,651 行、`table-body.vue` 1,075 行、`table.css` 1,030 行。
  是否拆分属于架构决策，风险与收益都高，本轮**不建议动**，仅记录。
- **`deriveRows` 在大表格双向绑定下的开销**：开启 `v-model:data` 后每次编辑会做 2 次全量
  派生（内部派生 + 回抛载荷）。1 万行 × 20 字段实测单次浅拷贝约 50ms，即约 100ms/次编辑。
  属设计权衡（换取引用隔离），非缺陷，本轮未深挖。
- **`watch(sortStates, debouncedLoad, { deep: true })`** 的深度遍历开销未测量。
