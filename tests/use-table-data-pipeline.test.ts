/**
 * useTableDataPipeline 测试 — 排序→过滤→分页管线、缓存、总数/页数与分页处理器。
 */
import { describe, test, expect, vi } from "vite-plus/test";
import { computed, nextTick, ref } from "vue";
import type { Ref } from "vue";
import { useTableDataPipeline } from "../src/composables/use-table-data-pipeline";
import type { FilterState, FilterMethod } from "../src/components/data-display/table/types";

type Row = Record<string, unknown>;

const DATA: Row[] = [
  { id: 1, name: "Apple", age: 10, tag: "fruit", nested: { a: 1 } },
  { id: 2, name: "Banana", age: 20, tag: "fruit" },
  { id: 3, name: "Cherry", age: 30, tag: "berry" },
  { id: 4, name: "date", age: 5, tag: "fruit" },
];

function makeFilter(overrides: Partial<FilterState> & { key: string }): FilterState {
  return { key: overrides.key, type: overrides.type ?? "text", ...overrides } as FilterState;
}

function setup(
  overrides: Partial<{
    remote: boolean;
    pagination: boolean;
    pageSize: number;
    tree: boolean;
    remoteTotal: Ref<number>;
    filterStates: Record<string, FilterState>;
    /** 可变筛选状态：用于验证缓存失效（`filterStates` 是静态快照，无法改） */
    filterStatesRef?: Ref<Record<string, FilterState>>;
    sortedData: Row[];
    externalCurrentPage?: { value: number };
    externalPageSize?: { value: number };
  }> = {},
) {
  const internalData = ref<Row[]>(DATA);
  const remote = computed(() => overrides.remote ?? false);
  const pagination = computed(() => overrides.pagination ?? true);
  const treeConfig = computed(() => (overrides.tree ? { treeKey: "children" } : undefined));
  const treeFlatData = computed<Row[]>(() => [DATA[0]!, DATA[1]!]);
  const sortedData = computed<Row[]>(() => overrides.sortedData ?? internalData.value);
  const filterStates = computed(
    () => overrides.filterStatesRef?.value ?? overrides.filterStates ?? {},
  );
  const emitUpdate = vi.fn();
  const emitPageSizeUpdate = vi.fn();
  const api = useTableDataPipeline(
    {
      internalData,
      remote,
      pagination,
      pageSize: overrides.pageSize ?? 10,
      treeConfig,
      treeFlatData,
      sortedData,
      filterStates,
      remoteTotal: ref(overrides.remoteTotal ?? 0),
      externalCurrentPage: overrides.externalCurrentPage as never,
      externalPageSize: overrides.externalPageSize as never,
    },
    emitUpdate as never,
    emitPageSizeUpdate as never,
  );
  return { api, emitUpdate, emitPageSizeUpdate };
}

describe("useTableDataPipeline — filteredData", () => {
  test("remote mode returns sortedData unchanged", () => {
    const subset = [DATA[0]!, DATA[2]!];
    const { api } = setup({ remote: true, sortedData: subset });
    expect(api.filteredData.value).toEqual(subset);
  });

  test("no active filters returns sortedData", () => {
    const { api } = setup();
    expect(api.filteredData.value.map((r) => r.id)).toEqual([1, 2, 3, 4]);
  });

  test("text filter contains (case-insensitive)", () => {
    const { api } = setup({
      filterStates: { name: makeFilter({ key: "name", value: "apple", operator: "contains" }) },
    });
    expect(api.filteredData.value.map((r) => r.id)).toEqual([1]);
  });

  test("text operators equals / startsWith / endsWith", () => {
    const eq = setup({
      filterStates: { name: makeFilter({ key: "name", value: "cherry", operator: "equals" }) },
    });
    expect(eq.api.filteredData.value.map((r) => r.id)).toEqual([3]);
    const sw = setup({
      filterStates: { name: makeFilter({ key: "name", value: "ban", operator: "startsWith" }) },
    });
    expect(sw.api.filteredData.value.map((r) => r.id)).toEqual([2]);
    const ew = setup({
      filterStates: { name: makeFilter({ key: "name", value: "ate", operator: "endsWith" }) },
    });
    expect(ew.api.filteredData.value.map((r) => r.id)).toEqual([4]);
  });

  test("number filter min/max and exact value", () => {
    const mn = setup({
      filterStates: { age: makeFilter({ key: "age", type: "number", min: 20 }) },
    });
    expect(mn.api.filteredData.value.map((r) => r.id)).toEqual([2, 3]);
    const mx = setup({
      filterStates: { age: makeFilter({ key: "age", type: "number", max: 10 }) },
    });
    expect(mx.api.filteredData.value.map((r) => r.id)).toEqual([1, 4]);
    const eq = setup({
      filterStates: { age: makeFilter({ key: "age", type: "number", value: "20" }) },
    });
    expect(eq.api.filteredData.value.map((r) => r.id)).toEqual([2]);
  });

  test("select filter uses selectedValues membership", () => {
    const { api } = setup({
      filterStates: {
        tag: makeFilter({ key: "tag", type: "select", selectedValues: ["berry"] }),
      },
    });
    expect(api.filteredData.value.map((r) => r.id)).toEqual([3]);
  });

  test("select multi-value is OR across values, preserving order", () => {
    const { api } = setup({
      filterStates: {
        tag: makeFilter({ key: "tag", type: "select", selectedValues: ["berry", "fruit"] }),
      },
    });
    expect(api.filteredData.value.map((r) => r.id)).toEqual([1, 2, 3, 4]);
  });

  test("select with no matching value returns empty", () => {
    const { api } = setup({
      filterStates: {
        tag: makeFilter({ key: "tag", type: "select", selectedValues: ["vegetable"] }),
      },
    });
    expect(api.filteredData.value).toEqual([]);
  });

  test("multiple select filters combine as AND", () => {
    const { api } = setup({
      filterStates: {
        tag: makeFilter({ key: "tag", type: "select", selectedValues: ["fruit", "berry"] }),
        name: makeFilter({
          key: "name",
          type: "select",
          selectedValues: ["Apple", "Banana", "Cherry"],
        }),
      },
    });
    expect(api.filteredData.value.map((r) => r.id)).toEqual([1, 2, 3]);
  });

  test("select membership is case-sensitive (exact match)", () => {
    const { api } = setup({
      filterStates: {
        name: makeFilter({ key: "name", type: "select", selectedValues: ["apple"] }),
      },
    });
    expect(api.filteredData.value).toEqual([]);
  });

  test("select combined with text filter (mixed index + scan)", () => {
    const { api } = setup({
      filterStates: {
        tag: makeFilter({ key: "tag", type: "select", selectedValues: ["fruit"] }),
        name: makeFilter({ key: "name", value: "an", operator: "contains" }),
      },
    });
    expect(api.filteredData.value.map((r) => r.id)).toEqual([2]);
  });

  test("select combined with number filter (mixed)", () => {
    const { api } = setup({
      filterStates: {
        tag: makeFilter({ key: "tag", type: "select", selectedValues: ["fruit"] }),
        age: makeFilter({ key: "age", type: "number", max: 10 }),
      },
    });
    expect(api.filteredData.value.map((r) => r.id)).toEqual([1, 4]);
  });

  test("date filter without dateRange applies no constraint", () => {
    // 0.4.5 起 `type: "date"` 的匹配只读 `dateRange`；只带 `value` 的状态视为**无约束**。
    // 旧实现是 `strValue.includes(String(value))`（"Banana" 含 "ana" 即命中），属缺陷，已移除。
    const { api } = setup({
      filterStates: { name: makeFilter({ key: "name", type: "date", value: "ana" }) },
    });
    expect(api.filteredData.value.map((r) => r.id)).toEqual([1, 2, 3, 4]);
  });

  test("object cell values are matched via JSON.stringify", () => {
    const { api } = setup({
      filterStates: { nested: makeFilter({ key: "nested", value: "a" }) },
    });
    expect(api.filteredData.value.map((r) => r.id)).toEqual([1]);
  });

  test("repeated reads return the cached result reference", () => {
    const { api } = setup({
      filterStates: { name: makeFilter({ key: "name", value: "apple" }) },
    });
    const first = api.filteredData.value;
    const second = api.filteredData.value;
    expect(second).toBe(first);
  });

  test("⚠️ 引用稳定性：筛选状态换成**等价新对象**触发重算后，仍返回同一数组引用", () => {
    // 这条才是「闭包缓存」的真正判别器（上面那条连读两次命中的是 Vue computed
    // 自身的备忘，对本缓存无区分力 —— 属假绿）。
    // 语义前提：`table.vue` 有 `watch(filteredData, () => treeCtx.initExpandState())`，
    // 而 `watch` 默认按 `Object.is` 比较 —— 重算若返回新数组，树展开状态会被反复重置。
    const filterStatesRef = ref<Record<string, FilterState>>({
      name: makeFilter({ key: "name", value: "apple" }),
    });
    const { api } = setup({ filterStatesRef });
    const first = api.filteredData.value;

    // 内容完全相同、只有对象身份变化：filterKey 不变，但依赖失效会让 computed 重算
    filterStatesRef.value = { name: makeFilter({ key: "name", value: "apple" }) };
    const second = api.filteredData.value;

    expect(second.map((r) => r.id)).toEqual([1]);
    expect(second).toBe(first);
  });
});

describe("useTableDataPipeline — 日期筛选（dateRange）", () => {
  // 覆盖各种「日期样值」：字面不同但同一天 / 带时间 / Date 实例 / 不存在的日期 / 非日期 / 空值
  const DATE_DATA: Row[] = [
    { id: 1, d: "2026-01-01" },
    { id: 2, d: "2026-1-1" },
    { id: 3, d: "2026-01-01 10:30:00" },
    { id: 4, d: "2026-03-31" },
    { id: 5, d: "2026-04-01" },
    { id: 6, d: new Date(2026, 0, 1) },
    { id: 7, d: "2026-02-30" },
    { id: 8, d: "apple" },
    { id: 9, d: null },
    { id: 10, d: "2025-06-01" },
  ];

  function idsFor(range: { start?: string; end?: string } | undefined): number[] {
    const { api } = setup({
      sortedData: DATE_DATA,
      filterStates: { d: makeFilter({ key: "d", type: "date", dateRange: range }) },
    });
    return api.filteredData.value.map((r) => r.id) as number[];
  }

  test("单日区间命中同一天的所有写法（旧实现因字面不同而失配）", () => {
    expect(idsFor({ start: "2026-01-01", end: "2026-01-01" })).toEqual([1, 2, 3, 6]);
  });

  test("跨日区间含两端（含 start 当天末尾与 end 当天开头）", () => {
    expect(idsFor({ start: "2026-01-01", end: "2026-03-31" })).toEqual([1, 2, 3, 4, 6]);
  });

  test("只给 start 只约束下界", () => {
    expect(idsFor({ start: "2026-01-02" })).toEqual([4, 5]);
  });

  test("只给 end 只约束上界", () => {
    expect(idsFor({ end: "2025-12-31" })).toEqual([10]);
  });

  test("非日期单元格、空值与不存在的日期一律排除", () => {
    expect(idsFor({ start: "2026-01-01", end: "2026-12-31" })).toEqual([1, 2, 3, 4, 5, 6]);
  });

  test("边界为空对象 / 全空串 / undefined → 无约束", () => {
    const all = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
    expect(idsFor({})).toEqual(all);
    expect(idsFor({ start: "", end: "" })).toEqual(all);
    expect(idsFor(undefined)).toEqual(all);
  });

  test("无法解析的边界被忽略，另一侧仍生效", () => {
    expect(idsFor({ start: "not-a-date" })).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(idsFor({ start: "not-a-date", end: "2025-12-31" })).toEqual([10]);
  });

  test("⚠️ 区间变化必须让缓存失效（filterKey 必须含 dateRange）", () => {
    const states = ref<Record<string, FilterState>>({
      d: makeFilter({
        key: "d",
        type: "date",
        dateRange: { start: "2026-01-01", end: "2026-01-01" },
      }),
    });
    const { api } = setup({ sortedData: DATE_DATA, filterStatesRef: states });
    expect(api.filteredData.value.map((r) => r.id)).toEqual([1, 2, 3, 6]);

    states.value = {
      d: makeFilter({
        key: "d",
        type: "date",
        dateRange: { start: "2026-03-01", end: "2026-03-31" },
      }),
    };
    expect(api.filteredData.value.map((r) => r.id)).toEqual([4]);
  });

  test("select 索引 + 日期扫描混合", () => {
    const { api } = setup({
      sortedData: [
        { id: 1, d: "2026-01-01", tag: "a" },
        { id: 2, d: "2026-01-01", tag: "b" },
        { id: 3, d: "2026-05-01", tag: "a" },
      ],
      filterStates: {
        tag: makeFilter({ key: "tag", type: "select", selectedValues: ["a"] }),
        d: makeFilter({
          key: "d",
          type: "date",
          dateRange: { start: "2026-01-01", end: "2026-01-31" },
        }),
      },
    });
    expect(api.filteredData.value.map((r) => r.id)).toEqual([1]);
  });
});

describe("useTableDataPipeline — total & pages", () => {
  test("total is remoteTotal in remote mode", () => {
    const { api } = setup({ remote: true, remoteTotal: 99 });
    expect(api.total.value).toBe(99);
  });

  test("remote total 是引用而非快照：.value 变化后 total / totalPages 跟随", () => {
    const totalRef = ref(99);
    const api = useTableDataPipeline(
      {
        internalData: ref<Row[]>(DATA),
        remote: computed(() => true),
        pagination: computed(() => true),
        pageSize: 10,
        treeConfig: computed(() => undefined),
        treeFlatData: computed<Row[]>(() => []),
        sortedData: computed<Row[]>(() => DATA),
        filterStates: computed(() => ({})),
        remoteTotal: totalRef,
      },
      vi.fn() as never,
      vi.fn() as never,
    );
    expect(api.total.value).toBe(99);
    expect(api.totalPages.value).toBe(10);
    totalRef.value = 100;
    expect(api.total.value).toBe(100);
    expect(api.totalPages.value).toBe(10);
  });

  test("total equals filtered length locally", () => {
    const { api } = setup();
    expect(api.total.value).toBe(4);
    expect(api.totalPages.value).toBe(1);
    const small = setup({ pageSize: 3 });
    expect(small.api.totalPages.value).toBe(2);
  });
});

describe("useTableDataPipeline — displayData", () => {
  test("tree mode returns treeFlatData", () => {
    const { api } = setup({ tree: true });
    expect(api.displayData.value).toEqual([DATA[0], DATA[1]]);
  });

  test("remote mode returns filteredData", () => {
    const { api } = setup({ remote: true });
    expect(api.displayData.value).toBe(api.filteredData.value);
  });

  test("pagination slices by current page", () => {
    const { api } = setup({ pageSize: 2 });
    expect(api.displayData.value.map((r) => r.id)).toEqual([1, 2]);
    api.currentPage.value = 2;
    expect(api.displayData.value.map((r) => r.id)).toEqual([3, 4]);
  });

  test("no pagination returns full filtered data", () => {
    const { api } = setup({ pagination: false });
    expect(api.displayData.value).toHaveLength(4);
  });
});

describe("useTableDataPipeline — page handlers", () => {
  test("handlePageChange clamps out-of-range pages", () => {
    const { api, emitUpdate } = setup({ pageSize: 2 });
    api.handlePageChange(0);
    expect(api.currentPage.value).toBe(1);
    expect(emitUpdate).not.toHaveBeenCalled();
    api.handlePageChange(9);
    expect(api.currentPage.value).toBe(1);
    expect(emitUpdate).not.toHaveBeenCalled();
  });

  test("handlePageChange emits update:currentPage", () => {
    const { api, emitUpdate } = setup({ pageSize: 2 });
    api.handlePageChange(2);
    expect(api.currentPage.value).toBe(2);
    expect(emitUpdate).toHaveBeenCalledWith("update:currentPage", 2);
  });

  test("handlePageSizeChange resets to page 1 and emits size events", () => {
    const { api, emitPageSizeUpdate, emitUpdate } = setup({ pageSize: 2 });
    api.currentPage.value = 2;
    api.handlePageSizeChange(5);
    expect(api.localPageSize.value).toBe(5);
    expect(api.currentPage.value).toBe(1);
    expect(emitPageSizeUpdate).toHaveBeenCalledWith("update:currentPageSize", 5);
    expect(emitUpdate).toHaveBeenCalledWith("update:currentPage", 1);
  });

  test("uses external refs when provided", () => {
    const current = { value: 3 };
    const size = { value: 8 };
    const { api } = setup({ externalCurrentPage: current, externalPageSize: size });
    expect(api.currentPage.value).toBe(3);
    expect(api.localPageSize.value).toBe(8);
  });
});

// ── P1-a：filterMethod（列级 + 表级自定义匹配）───────────────────────────
// 契约：某列解析到 filterMethod 时，该列的内置匹配（text/number/date/select）
// 被**整体短路**；列级优先于表级兜底；函数身份纳入缓存键。
describe("useTableDataPipeline — filterMethod", () => {
  function setupWithMethod(
    filterStates: Ref<Record<string, FilterState>>,
    getFilterMethod: (key: string) => FilterMethod | undefined,
  ) {
    return useTableDataPipeline(
      {
        internalData: ref<Row[]>(DATA),
        remote: computed(() => false),
        pagination: computed(() => true),
        pageSize: 10,
        treeConfig: computed(() => undefined),
        treeFlatData: computed<Row[]>(() => []),
        sortedData: computed<Row[]>(() => DATA),
        filterStates: computed(() => filterStates.value),
        remoteTotal: 0,
        getFilterMethod,
      },
      vi.fn() as never,
      vi.fn() as never,
    );
  }

  test("表级 filterMethod 接管该列匹配（内置 contains 被短路）", () => {
    const api = setupWithMethod(
      ref({ name: makeFilter({ key: "name", value: "a", operator: "contains" }) }),
      () => (value) => String(value).toUpperCase().startsWith("B"),
    );
    // 内置 contains('a') 会命中 1/2/4；自定义方法只放行 Banana
    expect(api.filteredData.value.map((r) => r.id)).toEqual([2]);
  });

  test("列级 filterMethod 优先于表级兜底", () => {
    const columnMethod: FilterMethod = (value) => String(value).toUpperCase().startsWith("C");
    const tableMethod: FilterMethod = (value) => String(value).toUpperCase().startsWith("B");
    const api = setupWithMethod(
      ref({ name: makeFilter({ key: "name", value: "a", operator: "contains" }) }),
      (key) => (key === "name" ? columnMethod : tableMethod),
    );
    expect(api.filteredData.value.map((r) => r.id)).toEqual([3]);
  });

  test("filterMethod 返回 false 的行全部被过滤", () => {
    const api = setupWithMethod(
      ref({ name: makeFilter({ key: "name", value: "a" }) }),
      () => () => false,
    );
    expect(api.filteredData.value).toEqual([]);
  });

  test("filterMethod 收到 (value, row) 两个参数", () => {
    const seen: Array<[unknown, unknown]> = [];
    const api = setupWithMethod(
      ref({ age: makeFilter({ key: "age", type: "number", min: 0 }) }),
      () => (value, row) => {
        seen.push([value, row.id]);
        return true;
      },
    );
    expect(api.filteredData.value).toHaveLength(4);
    expect(seen).toEqual([
      [10, 1],
      [20, 2],
      [30, 3],
      [5, 4],
    ]);
  });

  test("select 列带 filterMethod 时退出倒排索引，改走自定义匹配", () => {
    const api = setupWithMethod(
      ref({ tag: makeFilter({ key: "tag", type: "select", selectedValues: ["vegetable"] }) }),
      // 自定义方法完全无视 selectedValues：只排除 berry
      () => (value) => value !== "berry",
    );
    // 若仍走集合索引，selectedValues=["vegetable"] 无命中 → 空数组
    expect(api.filteredData.value.map((r) => r.id)).toEqual([1, 2, 4]);
  });

  test("缓存键纳入 filterMethod 身份：换函数后不返回旧结果", () => {
    const filterStates = ref<Record<string, FilterState>>({
      name: makeFilter({ key: "name", value: "a" }),
    });
    let method: FilterMethod = (value) => value === "Apple";
    const api = setupWithMethod(filterStates, () => method);

    expect(api.filteredData.value.map((r) => r.id)).toEqual([1]);

    // 换一个函数引用；筛选状态内容不变（仅对象身份变化以触发重算）
    method = (value) => value === "Banana";
    filterStates.value = { ...filterStates.value };

    // 若缓存键不含函数身份，这里会命中旧缓存并返回 [1]
    expect(api.filteredData.value.map((r) => r.id)).toEqual([2]);
  });
});

describe("useTableDataPipeline — B2-4 分页边界", () => {
  test("pageSize=0 不再产出 NaN 页数与空表（钳制为 1）", () => {
    const { api } = setup({ pageSize: 0 });
    expect(api.totalPages.value).toBe(4); // 4 行 / 1
    expect(Number.isNaN(api.totalPages.value)).toBe(false);
    expect(api.displayData.value.map((r) => r.id)).toEqual([1]);
  });

  test("负页长同样被钳制", () => {
    const { api } = setup({ pageSize: -5 });
    expect(api.totalPages.value).toBe(4);
    expect(api.displayData.value).toHaveLength(1);
  });

  test("handlePageSizeChange 拒绝把非法页长写进状态", () => {
    const { api, emitPageSizeUpdate } = setup({ pageSize: 10 });
    api.handlePageSizeChange(0);
    expect(api.localPageSize.value).toBe(1);
    expect(emitPageSizeUpdate).toHaveBeenCalledWith("update:currentPageSize", 1);
    api.handlePageSizeChange(-3);
    expect(api.localPageSize.value).toBe(1);
  });

  test("筛选后当前页越界 → 非受控自动回收到最后一页", async () => {
    const filterStatesRef = ref<Record<string, FilterState>>({});
    const { api, emitUpdate } = setup({
      filterStatesRef,
      pageSize: 2, // 4 行 → 2 页
    });
    api.handlePageChange(2);
    expect(api.displayData.value.map((r) => r.id)).toEqual([3, 4]);

    // 筛选剩 1 行 → 只剩 1 页，第 2 页越界
    filterStatesRef.value = { name: makeFilter({ key: "name", value: "Apple" }) };
    await nextTick();

    expect(api.totalPages.value).toBe(1);
    expect(api.currentPage.value).toBe(1);
    expect(api.displayData.value.map((r) => r.id)).toEqual([1]);
    expect(emitUpdate).toHaveBeenCalledWith("update:currentPage", 1);
  });

  test("受控模式下不内部改页码（由父组件决定）", async () => {
    const filterStatesRef = ref<Record<string, FilterState>>({});
    const externalCurrentPage = ref(2);
    const { api } = setup({
      filterStatesRef,
      pageSize: 2,
      externalCurrentPage: { value: 2 } as never,
    });
    // 让 internal ref 与外部的同一引用保持同步语义（controlled）
    externalCurrentPage.value = 2;
    filterStatesRef.value = { name: makeFilter({ key: "name", value: "Apple" }) };
    await nextTick();
    expect(api.currentPage.value).toBe(2); // 不被内部回收
    // 但切片仍夹到最后一页，不会静默空白
    expect(api.displayData.value.map((r) => r.id)).toEqual([1]);
  });

  test("改页长后 currentPage 归 1（既有行为不回退）", () => {
    const { api } = setup({ pageSize: 2 });
    api.handlePageChange(2);
    api.handlePageSizeChange(4);
    expect(api.currentPage.value).toBe(1);
    expect(api.displayData.value).toHaveLength(4);
  });
});

describe("useTableDataPipeline — B3-4 筛选缓存键不撞键", () => {
  test("筛选 key/value 含分隔符时不再撞键（旧格式必然相撞的证明 + 行为断言）", () => {
    // 旧格式：`${key}:${value}:${operator}:${token}` 直接拼接。
    // 列名 "a" + 值 "c:contains"  与  列名 "a:c" + 值 "contains"
    // 会拼出完全相同的字符串 → 后者命中前者的缓存，静默返回上一次的筛选结果。
    const legacyKey = (key: string, value: string, operator: string, token = "-") =>
      `${key}:${value}:${operator}:${token}`;
    expect(legacyKey("a", "c:contains", "contains")).toBe(legacyKey("a:c", "contains", "contains"));

    const rows = [
      { a: "c:contains", "a:c": "zzz" },
      { a: "other", "a:c": "contains" },
    ];
    const filterStates = ref<Record<string, FilterState>>({
      a: makeFilter({ key: "a", value: "c:contains", operator: "contains" }),
    });
    const { api } = setup({ filterStatesRef: filterStates, sortedData: rows });
    expect(api.filteredData.value.map((r) => r["a:c"])).toEqual(["zzz"]);

    // 换一组「旧格式下键相同」的筛选状态 → 必须重新扫描，不能返回上一次的结果
    filterStates.value = {
      "a:c": makeFilter({ key: "a:c", value: "contains", operator: "contains" }),
    };
    expect(api.filteredData.value.map((r) => r.a)).toEqual(["other"]);
  });
});
