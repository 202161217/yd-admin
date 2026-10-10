/**
 * useTableDataPipeline 测试 — 排序→过滤→分页管线、缓存、总数/页数与分页处理器。
 */
import { describe, test, expect, vi } from "vite-plus/test";
import { computed, ref } from "vue";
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
    remoteTotal: number;
    filterStates: Record<string, FilterState>;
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
  const filterStates = computed(() => overrides.filterStates ?? {});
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
      remoteTotal: overrides.remoteTotal ?? 0,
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

  test("date filter checks substring inclusion", () => {
    const { api } = setup({
      filterStates: { name: makeFilter({ key: "name", type: "date", value: "ana" }) },
    });
    expect(api.filteredData.value.map((r) => r.id)).toEqual([2]);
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
});

describe("useTableDataPipeline — total & pages", () => {
  test("total is remoteTotal in remote mode", () => {
    const { api } = setup({ remote: true, remoteTotal: 99 });
    expect(api.total.value).toBe(99);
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
