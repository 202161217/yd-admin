/**
 * useTableSubComponentProps 契约测试。
 *
 * 本模块是「表级 props / 各 composable 状态」→「`YdTableHeader` / `YdTableBody` props」
 * 的**唯一**装配点，契约有三条：
 *
 * 1. **字段落位**：每个源映射到哪个子组件 prop（含改名，如 `formatter` → `globalFormatter`）；
 * 2. **⚠️⚠️ 只接受「源」不接受快照**：所有源变化都必须传导到 `headerProps` / `bodyProps`。
 *    这条曾经只能靠注释 + `tests/table-props-reactivity.test.ts`（端到端）兜住，
 *    本文件用「全源扫描」在**单元层**把它钉死 —— 逐字段列举容易漏，所以这里改成
 *    「把**所有**源切到另一组取值，断言**没有一个**输出字段原地不动」；
 * 3. **列源三路选择**：表头拿叶子列还是列树，取决于渲染路径（列虚拟化 / 虚拟滚动 / 普通）；
 * 4. **⚠️ 子组件 runtime props 未退化**：`table-header.vue` / `table-body.vue` 写的是
 *    `defineProps<导入类型>()` —— SFC 编译器在**编译期**解析导入类型并生成 runtime props，
 *    一旦解析失败会**静默**变成「无 runtime props」（所有 prop 退化成 fallthrough attr），
 *    而 `vue-tsc` / lint / 其它守卫都不报。本文件用「子组件 `.props` 键集 ≡ 装配器输出键集」
 *    在运行期把它钉死。
 */
import { describe, test, expect, vi } from "vite-plus/test";
import { computed, defineComponent, h, reactive, ref, type Ref } from "vue";
import { mount } from "@vue/test-utils";
import {
  useTableSubComponentProps,
  type TableSubPropsSources,
} from "../src/composables/use-table-sub-component-props";
import type { Column, SortState, TableSize } from "../src/components/data-display/table/types";
import type { TableRow } from "../src/types";
import YdTableBody from "../src/components/data-display/table/table-body.vue";
import YdTableHeader from "../src/components/data-display/table/table-header.vue";

// ============================================================
// 夹具
// ============================================================

const COLS_A: Column[] = [{ title: "name", key: "name" }];
const COLS_B: Column[] = [{ title: "age", key: "age" }];
const LEAF_A: Column[] = [{ title: "name", key: "name" }];
const LEAF_B: Column[] = [{ title: "age", key: "age" }];
/** 可见性剪枝后的列树 / 可见叶子列（D-1：与 `effectiveColumns` 刻意用不同数组） */
const VIS_A: Column[] = [{ title: "vis-name", key: "vis-name" }];
const VIS_B: Column[] = [{ title: "vis-age", key: "vis-age" }];
const VIS_LEAF_A: Column[] = [{ title: "vis-leaf-name", key: "vis-leaf-name" }];
const VIS_LEAF_B: Column[] = [{ title: "vis-leaf-age", key: "vis-leaf-age" }];
const ROWS_A: TableRow[] = [{ id: 1, name: "A" }];
const ROWS_B: TableRow[] = [{ id: 2, name: "B" }];
const SORT_A: SortState[] = [{ key: "name", order: "asc" }];

/** 固定列偏移样式取值器（普通函数 —— 换源必须传导，故 A / B 两组身份不同） */
const FIXED_A = () => ({ left: "1px" });
const FIXED_B = () => ({ left: "2px" });

/** A / B 两组 props 取值：每一项都必须**互不相等**（`toBe` 判据） */
const PROPS_A = {
  stickyHeader: true,
  expandable: true,
  hover: true,
  seqColumn: true,
  checkboxColumn: true,
  radioColumn: true,
  formatter: (v: unknown) => `A:${String(v)}`,
  rowClassName: () => "row-a",
  cellClassName: () => "cell-a",
  rowStyle: () => ({ color: "red" }),
  headerClassName: () => "h-a",
  headerStyle: () => ({ color: "red" }),
  headerHeight: 30,
  cellHeight: 40,
  checkboxConfig: { showAll: true },
  footerData: [{ a: 1 }],
  spanMethod: () => ({ rowspan: 1, colspan: 1 }),
  mergeCells: [{ row: 0, col: "name" }],
  editConfig: { trigger: "click" },
  editRules: { name: [{ required: true }] },
  treeConfig: { treeKey: "children" },
  customConfig: { persistKey: "a" },
  keyboardConfig: { enabled: true },
  rowDrag: { enabled: true },
};

const PROPS_B = {
  stickyHeader: false,
  expandable: false,
  hover: false,
  seqColumn: false,
  checkboxColumn: false,
  radioColumn: false,
  formatter: (v: unknown) => `B:${String(v)}`,
  rowClassName: () => "row-b",
  cellClassName: () => "cell-b",
  rowStyle: () => ({ color: "blue" }),
  headerClassName: () => "h-b",
  headerStyle: () => ({ color: "blue" }),
  headerHeight: 60,
  cellHeight: 70,
  checkboxConfig: { showAll: false },
  footerData: [{ b: 2 }],
  spanMethod: () => ({ rowspan: 2, colspan: 2 }),
  mergeCells: [{ row: 1, col: "age" }],
  editConfig: { trigger: "dblclick" },
  editRules: { age: [{ required: true }] },
  treeConfig: { treeKey: "nodes" },
  customConfig: { persistKey: "b" },
  keyboardConfig: { enabled: false },
  rowDrag: { enabled: false },
};

/** 横向虚拟滚动的两个可写源（测试里要能改；装配侧看到的仍是只读的 computed） */
interface VirtualXRefs {
  active: Ref<boolean>;
  columns: Ref<Column[]>;
}

interface Fixture {
  sources: TableSubPropsSources;
  propsReactive: typeof PROPS_A;
  vx: VirtualXRefs;
  /** 把**全部**源切到 A 组或 B 组取值 */
  applyPhase: (phase: "A" | "B") => void;
}

function makeSources(overrides: Partial<TableSubPropsSources> = {}): Fixture {
  const propsReactive = reactive({ ...PROPS_A });

  const isAllCheckedRef = ref(false);
  const isIndeterminateRef = ref(false);
  const startIndexRef = ref(0);
  const totalHeightRef = ref(0);
  const visibleRowsRef = ref<TableRow[]>([]);
  const virtualXActive = ref(false);
  const virtualXColumns = ref<Column[]>([]);
  const autoRowHeight = ref(false);
  const radioValue = ref<string | number | null>(null);
  const focusedCell = ref<{ rowIndex: number; columnKey: string } | null>(null);
  const sortedKeysRef = ref<string[]>([]);
  const sortOrdersRef = ref<Record<string, string>>({});
  const sortPrioritiesRef = ref<Record<string, number>>({});

  const sources: TableSubPropsSources = {
    props: propsReactive,
    resolvedStripe: ref(false),
    resolvedRowHeight: ref(48),
    resolvedShowOverflowTooltip: ref(false),
    resolvedSize: ref<TableSize>("medium"),
    effectiveColumns: ref<Column[]>(COLS_A),
    leafColumns: ref<Column[]>(LEAF_A),
    visibleColumns: ref<Column[]>(VIS_A),
    visibleLeafColumns: ref<Column[]>(VIS_LEAF_A),
    getFixedStyle: FIXED_A,
    virtualX: {
      active: computed(() => virtualXActive.value),
      columns: computed(() => virtualXColumns.value),
    },
    virtualScroll: ref(false),
    autoRowHeight,
    measureRow: vi.fn(),
    displayData: ref<TableRow[]>(ROWS_A),
    expandedRows: ref(new Set<string | number>()),
    isAllExpanded: ref(false),
    insertedRows: ref(new Set<string | number>()),
    sort: {
      sortStates: ref<SortState[]>([]),
      sortedKeys: computed(() => sortedKeysRef.value),
      sortOrders: computed(() => sortOrdersRef.value),
      sortPriorities: computed(() => sortPrioritiesRef.value),
    },
    filterStates: ref({}),
    activeFilterColumn: ref<string | null>(null),
    filteredKeys: ref<string[]>([]),
    filterOptions: ref<Record<string, Array<{ label: string; value: unknown }>>>({}),
    draggedColumnIndex: ref<number | null>(null),
    draggedOverColumnIndex: ref<number | null>(null),
    selection: {
      isAllChecked: computed(() => isAllCheckedRef.value),
      isIndeterminate: computed(() => isIndeterminateRef.value),
      radioValue,
      isRowSelected: () => false,
      isRowRadioSelected: () => false,
      isRowDisabled: () => false,
      isRowRadioDisabled: () => false,
    },
    virtual: {
      startIndex: computed(() => startIndexRef.value),
      totalHeight: computed(() => totalHeightRef.value),
      visibleRows: computed(() => visibleRowsRef.value),
    },
    tree: { toggleExpand: () => {} },
    validation: {
      getCellErrors: () => [],
      hasCellError: () => false,
      getCellErrorMessage: () => "",
    },
    custom: { isColumnVisible: () => true },
    keyboard: { focusedCell },
    editingCell: ref<{ rowIndex: number; columnKey: string } | null>(null),
    editingRow: ref<{ rowIndex: number } | null>(null),
    modifiedCells: ref(new Set<string>()),
    handleEditSave: () => {},
    handleRowDragEnd: () => {},
    getVirtualCellStyle: () => ({ width: "10px" }),
    getNormalCellStyle: () => ({ padding: "0px" }),
    getRowKey: (row: TableRow) => row.id as string | number,
    ...overrides,
  };

  function applyPhase(phase: "A" | "B") {
    const a = phase === "A";
    const s = sources;
    Object.assign(propsReactive, a ? PROPS_A : PROPS_B);
    s.resolvedStripe.value = a;
    s.resolvedRowHeight.value = a ? 40 : 80;
    s.resolvedShowOverflowTooltip.value = a;
    s.resolvedSize.value = a ? "medium" : "small";
    s.effectiveColumns.value = a ? COLS_A : COLS_B;
    s.leafColumns.value = a ? LEAF_A : LEAF_B;
    s.visibleColumns.value = a ? VIS_A : VIS_B;
    s.visibleLeafColumns.value = a ? VIS_LEAF_A : VIS_LEAF_B;
    s.getFixedStyle = a ? FIXED_A : FIXED_B;
    s.virtualScroll.value = a;
    autoRowHeight.value = a;
    s.displayData.value = a ? ROWS_A : ROWS_B;
    s.expandedRows.value = new Set(a ? ["k1"] : ["k2"]);
    s.isAllExpanded.value = a;
    s.insertedRows.value = new Set(a ? ["i1"] : ["i2"]);
    s.sort.sortStates.value = a ? SORT_A : [...SORT_A, { key: "age", order: "desc" }];
    sortedKeysRef.value = a ? ["name"] : ["age"];
    sortOrdersRef.value = a ? { name: "asc" } : { age: "desc" };
    sortPrioritiesRef.value = a ? { name: 1 } : { age: 2 };
    s.filterStates.value = a ? { name: { key: "name", type: "text", value: "x" } } : {};
    s.activeFilterColumn.value = a ? "name" : "age";
    s.filteredKeys.value = a ? ["name"] : ["age"];
    s.filterOptions.value = a ? { name: [{ label: "n", value: "n" }] } : {};
    s.draggedColumnIndex.value = a ? 0 : 1;
    s.draggedOverColumnIndex.value = a ? 2 : 3;
    isAllCheckedRef.value = a;
    isIndeterminateRef.value = !a;
    radioValue.value = a ? 1 : 2;
    startIndexRef.value = a ? 0 : 3;
    totalHeightRef.value = a ? 100 : 200;
    visibleRowsRef.value = a ? ROWS_A : ROWS_B;
    focusedCell.value = a ? { rowIndex: 0, columnKey: "name" } : { rowIndex: 1, columnKey: "age" };
    s.editingCell.value = a ? { rowIndex: 0, columnKey: "name" } : null;
    s.editingRow.value = a ? { rowIndex: 0 } : null;
    s.modifiedCells.value = new Set(a ? ["m1"] : ["m2"]);
  }

  return {
    sources,
    propsReactive,
    vx: { active: virtualXActive, columns: virtualXColumns },
    applyPhase,
  };
}

function setup(overrides: Partial<TableSubPropsSources> = {}) {
  const built = makeSources(overrides);
  const slot = {} as Record<string, unknown>;
  const Comp = defineComponent({
    setup() {
      slot.api = useTableSubComponentProps(built.sources);
      return () => h("div");
    },
  });
  mount(Comp);
  return { ...built, api: slot.api as ReturnType<typeof useTableSubComponentProps> };
}

/**
 * 不随源变化的字段：**函数引用**。
 * 装配只做转发（`onEditSave: sources.handleEditSave`），不会重建函数 —— 换源也还是同一个引用。
 */
const FUNCTION_FIELDS = new Set([
  "getCellStyle",
  "getRowKey",
  "measureRow",
  "isColumnVisible",
  "isRowSelected",
  "isRowRadioSelected",
  "isRowDisabled",
  "isRowRadioDisabled",
  "validationErrors",
  "validationHasError",
  "validationErrorMessage",
  "treeToggleExpand",
  "onEditSave",
  "onRowDragEnd",
]);

// ============================================================
// 1. 字段落位
// ============================================================

describe("useTableSubComponentProps — 字段落位", () => {
  test("headerProps 的每个字段取自预期源（含改名）", () => {
    const { sources, api, applyPhase } = setup();
    applyPhase("A");
    // ⚠️ 显式关掉虚拟滚动：本用例只验「字段落位」，列源路径由「列源选择」一组建单独钉。
    //    （不关的话 A 组取值里 `virtualScroll = true` 会让表头走叶子列分支。）
    sources.virtualScroll.value = false;
    const p = api.headerProps.value;

    // 列（普通模式 → **可见性剪枝后的**列树；全量列树另走 `allColumns`）
    expect(p.columns).toBe(sources.visibleColumns.value);
    expect(p.allColumns).toBe(sources.effectiveColumns.value);
    // 固定列偏移与表体共用同一个函数（列源 = 可见叶子列）
    expect(p.getFixedStyle).toBe(sources.getFixedStyle);
    expect(p.virtualScroll).toBe(false);
    // 直接来自 props 对象
    // ⚠️ 对象 / 数组取值的 props 走 `reactive` 会被**深层代理** → 只能与「源」比引用
    //    （与原始字面量比会失败，而这恰好证明它确实是从源上读的）。函数值不会被代理。
    expect(p.stickyHeader).toBe(true);
    expect(p.expandable).toBe(true);
    expect(p.headerClassName).toBe(PROPS_A.headerClassName);
    expect(p.headerStyle).toBe(PROPS_A.headerStyle);
    expect(p.headerHeight).toBe(30);
    expect(p.cellHeight).toBe(40);
    expect(p.seqColumn).toBe(true);
    expect(p.checkboxColumn).toBe(true);
    expect(p.radioColumn).toBe(true);
    expect(p.checkboxConfig).toBe(sources.props.checkboxConfig);
    // 来自 composable 状态
    expect(p.allExpanded).toBe(true);
    expect(p.sortedKeys).toEqual(["name"]);
    expect(p.sortOrders).toEqual({ name: "asc" });
    expect(p.sortPriorities).toEqual({ name: 1 });
    expect(p.sortStatesLength).toBe(1);
    // ⚠️ 改名：源是 `activeFilterColumn`，子组件侧叫 `activeFilterKey`
    expect(p.activeFilterKey).toBe("name");
    expect(p.filteredKeys).toEqual(["name"]);
    expect(p.filterStates).toEqual(sources.filterStates.value);
    expect(p.filterOptions).toEqual(sources.filterOptions.value);
    expect(p.draggedColIndex).toBe(0);
    expect(p.draggedOverColIndex).toBe(2);
    expect(p.isAllChecked).toBe(true);
    expect(p.isIndeterminate).toBe(false);
    expect(p.radioValue).toBe(1);
  });

  test("bodyProps 的每个字段取自预期源（含改名）", () => {
    const { sources, api, applyPhase } = setup();
    applyPhase("A");
    sources.virtualScroll.value = false;
    const p = api.bodyProps.value;

    expect(p.columns).toBe(sources.leafColumns.value);
    expect(p.data).toBe(sources.displayData.value);
    expect(p.hover).toBe(true);
    // 斑马纹走的是「已解析」值，不是裸 prop
    expect(p.stripe).toBe(sources.resolvedStripe.value);
    expect(p.virtualScroll).toBe(false);
    expect(p.rowHeight).toBe(sources.resolvedRowHeight.value);
    expect(p.adaptiveRowHeight).toBe(true);
    expect(p.measureRow).toBe(sources.measureRow);
    expect(p.cellHeight).toBe(40);
    expect(p.startIndex).toBe(sources.virtual.startIndex.value);
    expect(p.totalHeight).toBe(sources.virtual.totalHeight.value);
    expect(p.visibleRows).toBe(sources.virtual.visibleRows.value);
    expect(p.expandable).toBe(true);
    expect(p.expandedRows).toBe(sources.expandedRows.value);
    expect(p.showOverflowTooltip).toBe(sources.resolvedShowOverflowTooltip.value);
    expect(p.getCellStyle).toBe(api.getCellStyle);
    expect(p.getRowKey).toBe(sources.getRowKey);
    // ⚠️ 改名：表级入口叫 `formatter`，子组件侧叫 `globalFormatter`
    expect(p.globalFormatter).toBe(PROPS_A.formatter);
    expect(p.rowClassName).toBe(PROPS_A.rowClassName);
    expect(p.cellClassName).toBe(PROPS_A.cellClassName);
    expect(p.rowStyle).toBe(PROPS_A.rowStyle);
    expect(p.insertedRows).toBe(sources.insertedRows.value);
    expect(p.footerData).toBe(sources.props.footerData);
    expect(p.spanMethod).toBe(PROPS_A.spanMethod);
    expect(p.mergeCells).toBe(sources.props.mergeCells);
    expect(p.treeConfig).toBe(sources.props.treeConfig);
    expect(p.treeToggleExpand).toBe(sources.tree.toggleExpand);
    expect(p.editRules).toBe(sources.props.editRules);
    expect(p.validationErrors).toBe(sources.validation.getCellErrors);
    expect(p.validationHasError).toBe(sources.validation.hasCellError);
    expect(p.validationErrorMessage).toBe(sources.validation.getCellErrorMessage);
    expect(p.customConfig).toBe(sources.props.customConfig);
    expect(p.isColumnVisible).toBe(sources.custom.isColumnVisible);
    expect(p.keyboardConfig).toBe(sources.props.keyboardConfig);
    expect(p.focusedCell).toBe(sources.keyboard.focusedCell.value);
    expect(p.editingCellState).toBe(sources.editingCell.value);
    expect(p.editConfig).toBe(sources.props.editConfig);
    expect(p.onEditSave).toBe(sources.handleEditSave);
    expect(p.modifiedCells).toBe(sources.modifiedCells.value);
    expect(p.editingRow).toBe(sources.editingRow.value);
    expect(p.rowDrag).toBe(sources.props.rowDrag);
    expect(p.onRowDragEnd).toBe(sources.handleRowDragEnd);
    expect(p.size).toBe(sources.resolvedSize.value);
  });
});

// ============================================================
// 2. 防快照：全源扫描
// ============================================================

describe("useTableSubComponentProps — 防快照（全源扫描）", () => {
  test("把所有源切到另一组取值后，headerProps 没有一个字段原地不动", () => {
    const { api, applyPhase } = setup();
    applyPhase("A");
    const before = { ...api.headerProps.value };
    applyPhase("B");
    const after = { ...api.headerProps.value };

    const frozen = Object.entries(before)
      .filter(([k, v]) => after[k as keyof typeof after] === v)
      .map(([k]) => k);
    expect(frozen).toEqual([]);
  });

  test("把所有源切到另一组取值后，bodyProps 除函数引用外没有一个字段原地不动", () => {
    const { api, applyPhase } = setup();
    applyPhase("A");
    const before = { ...api.bodyProps.value };
    applyPhase("B");
    const after = { ...api.bodyProps.value };

    const frozen = Object.entries(before)
      .filter(([k]) => !FUNCTION_FIELDS.has(k))
      .filter(([k, v]) => after[k as keyof typeof after] === v)
      .map(([k]) => k);
    expect(frozen).toEqual([]);
  });

  test("props 对象本身是源：改它（而非换对象）也会传导", () => {
    const { api, propsReactive } = setup();
    expect(api.bodyProps.value.hover).toBe(true);
    expect(api.headerProps.value.stickyHeader).toBe(true);

    propsReactive.hover = false;
    propsReactive.stickyHeader = false;

    expect(api.bodyProps.value.hover).toBe(false);
    expect(api.headerProps.value.stickyHeader).toBe(false);
  });

  test("函数的**身份**变化也要传导（不能把函数缓存成常量）", () => {
    const { api, propsReactive } = setup();
    expect(api.bodyProps.value.globalFormatter).toBe(PROPS_A.formatter);
    propsReactive.formatter = PROPS_B.formatter;
    expect(api.bodyProps.value.globalFormatter).toBe(PROPS_B.formatter);
  });
});

// ============================================================
// 3. 列源三路选择
// ============================================================

describe("useTableSubComponentProps — 列源选择", () => {
  test("普通模式：表头拿**可见性剪枝后的列树**，表体拿**叶子列**", () => {
    const { api, sources } = setup();
    expect(api.headerProps.value.columns).toBe(sources.visibleColumns.value);
    expect(api.bodyProps.value.columns).toBe(sources.leafColumns.value);
    // ⚠️ D-1：表头**不能**再拿全量列树 —— 否则列自定义隐藏列只作用于表体，表头表体错列
    expect(api.headerProps.value.columns).not.toBe(sources.effectiveColumns.value);
  });

  test("虚拟滚动模式：表头改为拿**可见叶子列**（单层表头）", () => {
    const { api, sources } = setup();
    sources.virtualScroll.value = true;
    expect(api.headerProps.value.columns).toBe(sources.visibleLeafColumns.value);
    expect(api.bodyProps.value.columns).toBe(sources.leafColumns.value);
  });

  test("列虚拟化**正在折叠**时：表头与表体都拿切片列（同源）", () => {
    const slice: Column[] = [{ title: "sliced", key: "sliced" }];
    const { api, sources, vx } = setup();
    sources.virtualScroll.value = true;
    vx.columns.value = slice;
    vx.active.value = true;

    // ⚠️ 与 `vx.columns.value` 比（`ref` 会深层代理对象，和原始 `slice` 不是同一引用）
    expect(api.headerProps.value.columns).toBe(vx.columns.value);
    expect(api.bodyProps.value.columns).toBe(vx.columns.value);
  });

  test("列虚拟化**未折叠**（配置层启用但降级）时回落到可见列树 —— 分组表头不能丢", () => {
    const slice: Column[] = [{ title: "sliced", key: "sliced" }];
    const { api, sources, vx } = setup();
    vx.columns.value = slice;
    vx.active.value = false; // = renderOptimize 挡下 / 容器宽未知

    expect(api.headerProps.value.columns).toBe(sources.visibleColumns.value);
  });

  test("`allColumns` 未提供时回落 `effectiveColumns`；提供时优先", () => {
    const other: Column[] = [{ title: "other", key: "other" }];
    const fallback = setup();
    expect(fallback.api.headerProps.value.allColumns).toBe(fallback.sources.effectiveColumns.value);

    const explicit = setup({ allColumns: ref<Column[]>(other) });
    expect(explicit.api.headerProps.value.allColumns).toBe(explicit.sources.allColumns!.value);
  });
});

// ============================================================
// 4. 可选源回落（「未提供 = 历史行为」）
// ============================================================

describe("useTableSubComponentProps — 可选源回落", () => {
  test("未提供 `virtualX` 时视为未折叠（历史行为）", () => {
    const { api, sources } = setup({ virtualX: undefined });
    // 未折叠 ⇒ 表头拿**可见列树**（而非切片列）
    expect(api.headerProps.value.columns).toBe(sources.visibleColumns.value);
  });

  test("未提供 `autoRowHeight` 时 `adaptiveRowHeight` 为 false", () => {
    const { api } = setup({ autoRowHeight: undefined });
    expect(api.bodyProps.value.adaptiveRowHeight).toBe(false);
  });

  test("未提供 `measureRow` 时透传 undefined（表体自行跳过测量）", () => {
    const { api } = setup({ measureRow: undefined });
    expect(api.bodyProps.value.measureRow).toBeUndefined();
  });

  test("`treeConfig` 直接透传（树形上下文只有 `toggleExpand` 一个入口）", () => {
    const { api } = setup();
    expect(api.bodyProps.value.treeConfig).toEqual({ treeKey: "children" });
    expect(api.bodyProps.value.treeToggleExpand).toBeTypeOf("function");
  });
});

// ============================================================
// 5. getCellStyle 分发
// ============================================================

describe("useTableSubComponentProps — getCellStyle", () => {
  test("按当前 `virtualScroll` 分发到虚拟 / 普通样式取值器，且**在调用时**判分支", () => {
    const { api, sources } = setup();
    const col = COLS_A[0]!;
    expect(api.getCellStyle(col)).toEqual({ padding: "0px" });

    // ⚠️ 关键：`getCellStyle` 是普通函数（不是 computed）—— 分支必须在**调用时**读源，
    //    否则运行期切换虚拟滚动后，单元格样式会永远停在旧分支。
    sources.virtualScroll.value = true;
    expect(api.getCellStyle(col)).toEqual({ width: "10px" });
  });

  test("`bodyProps.getCellStyle` 与返回的 `getCellStyle` 是同一个引用", () => {
    const { api } = setup();
    expect(api.bodyProps.value.getCellStyle).toBe(api.getCellStyle);
  });
});

// ============================================================
// 6. 子组件 runtime props（防「导入类型未被 SFC 解析 ⇒ props 退化成 attrs」）
// ============================================================

describe("子组件 runtime props ≡ 装配器输出键集", () => {
  /**
   * ⚠️ 本组是 `types.ts` 那条「props 类型单一事实来源 + 派生输出」设计的**验收判据**。
   *
   * 子组件现在写 `defineProps<导入类型>()`：SFC 编译器在**编译期**解析导入类型并生成
   * runtime props；解析失败会**静默**退化成「无 runtime props」（prop 全变 fallthrough
   * attr，功能整块失效），而 `vue-tsc` / lint / 守卫都不报。
   *
   * 判据 = 子组件 `.props` 键集必须**逐字等于**装配器输出键集。两边同源于
   * `TableHeaderProps` / `TableBodyProps` ⇒ 任一侧漂移（含编译期解析失败）都在这里红。
   */
  test("`YdTableBody` 的 runtime props 键集 ≡ `bodyProps` 键集", () => {
    const { api } = setup();
    const declared = Object.keys(
      (YdTableBody as { props?: Record<string, unknown> }).props ?? {},
    ).sort();
    // 空 = 编译期没解析出导入类型（退化成无 runtime props）
    expect(declared.length).toBeGreaterThan(0);
    expect(declared).toEqual(Object.keys(api.bodyProps.value).sort());
  });

  test("`YdTableHeader` 的 runtime props 键集 ≡ `headerProps` 键集", () => {
    const { api } = setup();
    const declared = Object.keys(
      (YdTableHeader as { props?: Record<string, unknown> }).props ?? {},
    ).sort();
    expect(declared.length).toBeGreaterThan(0);
    expect(declared).toEqual(Object.keys(api.headerProps.value).sort());
  });
});
