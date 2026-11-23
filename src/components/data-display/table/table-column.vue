<script setup lang="ts">
/**
 * YdTableColumn — 声明式列（D10）
 *
 * 把「列」从 `columns` 数组搬进模板，形状对齐 vxe-table 的 `<vxe-column>`：
 *
 * 把列写进 `YdTable` 的 `columns` 插槽（即 `#columns`）：
 *
 * ```html
 * <YdTable :data="rows">
 *   <!-- #columns -->
 *   <YdTableColumn field="name" title="姓名" sortable />
 *   <YdTableColumn field="status" title="状态">
 *     <!-- #default="{ row }" -->
 *     <YdTag>{{ row.status }}</YdTag>
 *   </YdTableColumn>
 * </YdTable>
 * ```
 *
 * 设计要点（每一条都是刻意的）：
 *
 * 多级表头：分组列自身**不写 `field` / `columnKey`**（它不承载数据），把子列放进
 * 它的 `#columns` 插槽即可 —— 子列会登记成它的 `Column.children`：
 *
 * 分组列自身不写 `field` / `columnKey`（它不承载数据），子列放进它的 `#columns`：
 *
 * ```html
 * <YdTableColumn title="个人信息">
 *   <!-- #columns -->
 *   <YdTableColumn field="name" title="姓名" />
 *   <YdTableColumn field="age" title="年龄" />
 * </YdTableColumn>
 * ```
 *
 * 设计要点（每一条都是刻意的）：
 *
 * 1. **本组件不渲染任何 DOM**（`render` 返回 `null`）—— 它的唯一职责是
 *    「把自己这一列**登记**给最近的父级」。`YdTable` 的根元素末尾有一个
 *    `#columns` 插槽承接它们；因为每列都渲染 `null`，所以
 *    **一个节点也不会多出来**。
 *    ⚠️ 入口是**具名插槽 `#columns`，不是默认插槽** —— 表格的 `default` 插槽是
 *    **单元格内容**插槽，会经 `forwardedColumnSlots` 透传进 `YdTableBody` 的每一个
 *    单元格。列定义若走默认插槽，会被当成「每个单元格的内容」渲染：N 行 × M 列份
 *    的 `<YdTableColumn>` 实例，每个都登记一次 → 列数无限增长（实测：2 秒内
 *    100 次渲染后 Vue 直接抛 `Maximum recursive updates exceeded`）。
 * 2. **登记发生在 `onMounted`**（不是 `setup` / `onBeforeMount`）：`setup` 与
 *    `onBeforeMount` 期间父组件正在渲染，写它的依赖会白排一次重算；更要紧的是
 *    嵌套 —— `onMounted` 的入队顺序是**先子后父**，父列此刻才看得到自己的子列，
 *    才分得清「无 key 的分组列（合法，自动补 key）」与「无 key 的叶子列（漏写，
 *    告警并丢弃）」。同级之间仍是**文档顺序**。
 *    代价是**首帧列数为 0**，但整条链路都在同一个 flush 内完成
 *    （Vue 的调度器在浏览器绘制前 flush），肉眼不可见。
 * 3. **插槽 → `Column` 上的 render 函数**（`renderCell` / `renderHeader` /
 *    `renderEdit`），而不是「插槽名」。`YdTable` 的插槽透传链（`forwardedColumnSlots`
 *    → `YdTableBody` / `YdTableHeader` 的具名插槽）只认**表格自己的**插槽，
 *    列组件持有的插槽进不去；render 函数是 `Column` 上已有的、两条渲染路径
 *    （普通 / 虚拟）都接好的落点。
 * 4. **插槽优先于同名 prop**：与表格既有的优先级一致
 *    （`col.slots.default` 盖过 `col.renderCell`）。两个都写时插槽生效。
 */

import {
  Fragment,
  computed,
  h,
  onMounted,
  onUnmounted,
  provide,
  shallowRef,
  useSlots,
  watchEffect,
} from "vue";
import type { VNode, VNodeArrayChildren, VNodeChild } from "vue";
import {
  TABLE_COLUMN_REGISTRY_KEY,
  useTableColumnRegistry,
  type ColumnRegistry,
} from "../../../constants/injection-keys";
import type {
  Column,
  ColumnType,
  FilterMethod,
  FilterState,
  FormatterFunction,
  SortMethod,
} from "./types.js";

defineOptions({ name: "YdTableColumn", inheritAttrs: false });

const props = defineProps<{
  /** 列 key 的 vxe 风格别名（与 `columnKey` 二选一，同时给出时 `columnKey` 优先） */
  field?: string;
  /**
   * 列 key —— 渲染 / 筛选 / 排序 / 合并的**唯一标识**，对应 `Column.key`。
   *
   * ⚠️ 不叫 `key`：`key` 是 Vue 的**保留属性**（vnode diff 用），声明成 prop 会被
   * Vue 直接告警丢弃，写 `<YdTableColumn key="x">` 只会把 `x` 变成 vnode key，
   * 组件拿不到它。
   */
  columnKey?: string;
  /** 列头文本（省略时为空列头） */
  title?: string;
  /** 特殊列类型：seq=序号列, checkbox=复选框列, radio=单选框列 */
  type?: ColumnType;
  width?: string | number;
  minWidth?: string | number;
  maxWidth?: string | number;
  sortable?: boolean;
  multipleSortable?: boolean;
  resizable?: boolean;
  draggable?: boolean;
  align?: "left" | "center" | "right";
  headerAlign?: "left" | "center" | "right";
  formatter?: FormatterFunction;
  fixed?: "left" | "right";
  showOverflowTooltip?: boolean;
  filterable?: boolean;
  filterType?: "text" | "number" | "select" | "date";
  filterOptions?: Array<{ label: string; value: string | number }>;
  filterMethod?: FilterMethod;
  filterDefault?: Partial<Omit<FilterState, "key">>;
  editable?: boolean;
  editor?: "input" | "select" | "number" | "date" | "textarea";
  editorOptions?: Column["editorOptions"];
  sortMethod?: SortMethod;
  /** 自定义单元格渲染函数（`#default` 插槽存在时被插槽盖过） */
  renderCell?: Column["renderCell"];
  /** 自定义列头渲染函数（`#header` 插槽存在时被插槽盖过） */
  renderHeader?: Column["renderHeader"];
  /** 自定义编辑器渲染函数（`#edit` 插槽存在时被插槽盖过） */
  renderEdit?: Column["renderEdit"];
}>();

/** DEV 告警去重表（同一类问题只报一次，避免长列表刷屏） */
const warned = new Set<string>();

function warnOnce(kind: string, message: string): void {
  if (!import.meta.env?.DEV || warned.has(kind)) return;
  warned.add(kind);
  console.warn(message);
}

/**
 * 无 `key` / `field` 的**分组列**（多级表头的中间层）自动补的 key 序号。
 *
 * 分组列不承载数据（`getLeafColumns` 只收叶子），所以 key 取什么值都无所谓，
 * 但**必须唯一** —— `table-header.vue` 的分组表头是 `v-for :key="cell.col.key"`，
 * 两个分组列的 key 都是空串会直接撞 key（Vue 报 "Duplicate keys"）。
 */
let groupSeq = 0;

const slots = useSlots();
const parentRegistry = useTableColumnRegistry();

/**
 * 本列对象 —— **创建一次、原地改写**。
 *
 * 表格那侧持有的是这个引用（`getLeafColumns` / 固定列偏移 / 拖拽覆盖都按引用或
 * key 找列）；每次 props 变化换一个新对象会让「拖拽覆盖是否被外部接管」之类的
 * 判据反复抖动。改写后由 `touch()` 显式通知表格重算。
 */
const column: Column = { title: "", key: "" };

/** 分组列自动补出来的 key（`undefined` = 未补 / 用不上） */
let generatedKey = "";

/** 嵌套 `<YdTableColumn>` 收集到的子列（多级表头） */
const childColumns = shallowRef<Column[]>([]);

/** 包成单个 VNode：`renderCell` 等契约返回 `VNode`，而插槽返回的是数组 */
function asVNode(children: VNodeChild): VNode {
  // `h(Fragment, …)` 的 children 形参收窄成 `VNodeArrayChildren`，比 `VNodeChild` 少一档
  // （后者含裸 VNode / 标量 ⇒ 直接传 `VNodeChild` 匹配不上 Fragment 专属重载，
  // 会一路落到最后那个 `Component` 重载上并报 `__isFragment` 不兼容）。
  return h(Fragment, children as VNodeArrayChildren);
}

// ── render 函数：**稳定包装**，调用时才现读 props / 插槽 ──────────────────────
//
// 为什么不能直接把 `props.renderCell` 塞进 `column`：
//   模板里的内联箭头（`:render-cell="(r) => …"`）**每次父级渲染都是一个新引用**。
//   引用一变 → 通知表格重算 → 表格重渲染 → 插槽再产出一个新箭头 → 再通知 …
//   实测 100 次渲染后 Vue 抛 `Maximum recursive updates exceeded`。
// 包装函数**创建一次、引用恒定**，每次调用现读 props，于是：
//   ① 引用永不变化 → 不会自我触发；
//   ② 用户换了实现 → 下一次调用立刻生效（不存在「用着旧函数」的陈旧渲染）。
//
// 优先级：**插槽 > 同名 prop**（与表格既有的「`col.slots.default` 盖过
// `col.renderCell`」一致）。
const renderCellWrapper: Column["renderCell"] = (row, col, rowIndex) => {
  const slot = slots.default;
  if (slot) {
    return asVNode(slot({ row, column: col, rowIndex, index: rowIndex, value: row[col.key] }));
  }
  const fn = props.renderCell;
  return fn ? fn(row, col, rowIndex) : asVNode(null);
};

const renderHeaderWrapper: Column["renderHeader"] = (col) => {
  const slot = slots.header;
  if (slot) return asVNode(slot({ column: col }));
  const fn = props.renderHeader;
  return fn ? fn(col) : asVNode(null);
};

const renderEditWrapper: Column["renderEdit"] = (row, col, value, rowIndex) => {
  const slot = slots.edit;
  if (slot) return asVNode(slot({ row, column: col, value, index: rowIndex, rowIndex }));
  const fn = props.renderEdit;
  return fn ? fn(row, col, value, rowIndex) : asVNode(null);
};

/** 有没有自定义渲染来源 —— 没有时 `column.render*` 必须是 `undefined`（回落到默认渲染） */
const hasCellRenderer = computed(() => typeof props.renderCell === "function" || !!slots.default);
const hasHeaderRenderer = computed(
  () => typeof props.renderHeader === "function" || !!slots.header,
);
const hasEditRenderer = computed(() => typeof props.renderEdit === "function" || !!slots.edit);

/** 取函数源码用于「变没变」判据；非函数返回空串 */
function fnSource(fn: unknown): string {
  return typeof fn === "function" ? fn.toString() : "";
}

/**
 * 变更指纹 —— 决定**要不要通知表格重算**。
 *
 * 表格那侧持有的是 `shallowRef` 快照 + 一个**普通对象**（`column`），
 * 所以「值变了」不会自动传播，必须显式 `touch()`。但反过来，**任何** props
 * 变动都 `touch()` 会踩到上面那个内联箭头循环，因此指纹按下面的口径构造：
 *
 * - 原始值 / 对象 / 数组 → `JSON.stringify` 比**内容**（`:filter-options="[{…}]"`
 *   这类内联字面量每次都是新对象，比引用同样会循环）；
 * - `formatter` / `filterMethod` / `sortMethod` 是**原样透传**的函数 → 比**源码**
 *   （`Function.prototype.toString()`）：同源的内联箭头视为没变，真换了实现才通知；
 * - `renderCell` / `renderHeader` / `renderEdit` 存的是上面的稳定包装 → 只需要
 *   「有没有」这个布尔量。
 *
 * 已知取舍：`fn.bind(x)` 的源码恒为 `function () { [native code] }`，两个不同的
 * 绑定函数会被判成同一个 —— 影响面极小，换取的是「不可能死循环」。
 */
function changeSignature(): string {
  return JSON.stringify([
    props.columnKey,
    props.field,
    props.title,
    props.type,
    props.width,
    props.minWidth,
    props.maxWidth,
    props.sortable,
    props.multipleSortable,
    props.resizable,
    props.draggable,
    props.align,
    props.headerAlign,
    props.fixed,
    props.showOverflowTooltip,
    props.filterable,
    props.filterType,
    props.filterOptions,
    props.filterDefault,
    props.editable,
    props.editor,
    props.editorOptions,
    hasCellRenderer.value,
    hasHeaderRenderer.value,
    hasEditRenderer.value,
    fnSource(props.formatter),
    fnSource(props.filterMethod),
    fnSource(props.sortMethod),
    childColumns.value.length,
  ]);
}

/** 把 props + 插槽同步到 `column` 上（`watchEffect` 内调用，故所有读取都会被追踪） */
function applyProps(): void {
  column.title = props.title ?? "";
  // 用户显式给的 key / field 永远优先；两者都没有时才用分组列的自动 key
  column.key = props.columnKey ?? props.field ?? generatedKey;
  column.type = props.type;
  column.width = props.width;
  column.minWidth = props.minWidth;
  column.maxWidth = props.maxWidth;
  column.sortable = props.sortable;
  column.multipleSortable = props.multipleSortable;
  column.resizable = props.resizable;
  column.draggable = props.draggable;
  column.align = props.align;
  column.headerAlign = props.headerAlign;
  column.formatter = props.formatter;
  column.fixed = props.fixed;
  column.showOverflowTooltip = props.showOverflowTooltip;
  column.filterable = props.filterable;
  column.filterType = props.filterType;
  column.filterOptions = props.filterOptions;
  column.filterMethod = props.filterMethod;
  column.filterDefault = props.filterDefault;
  column.editable = props.editable;
  column.editor = props.editor;
  column.editorOptions = props.editorOptions;
  column.sortMethod = props.sortMethod;
  // 存**稳定包装**而不是 props 里的函数引用（见上方说明）；没有来源时留 `undefined`
  column.renderCell = hasCellRenderer.value ? renderCellWrapper : undefined;
  column.renderHeader = hasHeaderRenderer.value ? renderHeaderWrapper : undefined;
  column.renderEdit = hasEditRenderer.value ? renderEditWrapper : undefined;
  column.children = childColumns.value.length > 0 ? childColumns.value : undefined;
}

// ── 登记 / 注销 ───────────────────────────────────────────────────────────────
//
// 登记放在 **`onMounted`**（不是 `setup`、也不是 `onBeforeMount`）：
//   - `setup` / `onBeforeMount` 期间父组件正在渲染，写它的依赖会白排一次重算；
//   - 更要紧的是**嵌套**：`onMounted` 的入队顺序是「先子后父」，所以父列在这一刻
//     已经能看到自己的子列 —— 才分得清「无 key 的分组列」（合法）与
//     「无 key 的叶子列」（用户漏写，必须告警）。
//     若放在 `onBeforeMount`，分组列会被误判成漏写。
// 同级之间仍是**文档顺序**（post 队列按挂载顺序入队）。
let unregister: (() => void) | null = null;
let mounted = false;

/** 无 `key` / `field` 时的收尾：分组列补 key，叶子列告警并放弃登记 */
function resolveMissingKey(): void {
  if (props.columnKey || props.field) return;
  if (childColumns.value.length > 0) {
    generatedKey = `__yd_group_${++groupSeq}`;
    return;
  }
  warnOnce(
    "no-key",
    "[YdTableColumn] 缺少 `key` / `field`，该列已被忽略 —— 列 key 是渲染、筛选、" +
      "排序、合并的唯一标识，没有它这一列无法参与任何一条链路。",
  );
}

function syncRegistration(): void {
  if (!mounted) return;
  const canRegister = column.key !== "" && parentRegistry !== null;
  if (canRegister && !unregister) {
    unregister = parentRegistry!.add(column);
  } else if (!canRegister && unregister) {
    // key 被清空 / 父级消失 → 撤下这一列，而不是留一个 key 为空的幽灵列
    unregister();
    unregister = null;
  }
}

onMounted(() => {
  mounted = true;
  if (parentRegistry === null) {
    warnOnce(
      "no-parent",
      "[YdTableColumn] 未在 <YdTable>（或外层 <YdTableColumn>）内部使用，该列不会生效。",
    );
  }
  resolveMissingKey();
  // 子列此刻已登记完毕 → 这里补一次同步，`column.children` 不必等到下一个 flush
  applyProps();
  syncRegistration();
});

onUnmounted(() => {
  unregister?.();
  unregister = null;
});

// 子列通道：嵌套列登记到这里，最终汇总成本列的 `children`
provide<ColumnRegistry>(TABLE_COLUMN_REGISTRY_KEY, {
  add(child) {
    childColumns.value = [...childColumns.value, child];
    return () => {
      childColumns.value = childColumns.value.filter((c) => c !== child);
    };
  },
  // 子列自身的 props 变了 → 一路向上转告表格
  touch() {
    parentRegistry?.touch();
  },
});

/** 上一次同步时的变更指纹（`""` = 还没同步过） */
let lastSignature = "";

watchEffect(() => {
  applyProps();
  const signature = changeSignature();
  // `column` 是原地改写的普通对象 + 表格那侧的 `shallowRef` 快照 ⇒ 值变了不会自动
  // 传播，必须显式换一次引用。**但只在指纹真的变了时才换**（理由见 `changeSignature`）。
  if (signature !== lastSignature) {
    lastSignature = signature;
    parentRegistry?.touch();
  }
  syncRegistration();
});
</script>

<template>
  <!--
    只承接**子列**（多级表头）：分组列的子列写在自己的 `#columns` 里。
    子列自身也渲染 null，所以这里同样一个节点都不会多出来。
    ⚠️ 用 `#columns` 而不是默认插槽：默认插槽已经给了**单元格内容**（→ `renderCell`），
    两者混用会让「分组列」和「有内容的叶子列」无法区分。
  -->
  <slot name="columns" />
</template>
