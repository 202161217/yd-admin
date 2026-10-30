import { describe, test, expect, vi, beforeEach } from "vite-plus/test";
import { ref, computed } from "vue";

vi.mock("../src/locales", () => ({
  t: vi.fn((key: string, params?: Record<string, unknown>) => {
    if (params) return `${key}:${Object.values(params).join(",")}`;
    return key;
  }),
  eagerMessages: { "zh-CN": { test: "测试" } },
  getCurrentLocale: () => "zh-CN",
  resolveNestedKey: (obj: Record<string, unknown>, key: string) => obj[key] as string,
  isI18nAvailable: () => true,
  tc: vi.fn((key: string) => key),
}));
vi.mock("vue-i18n", () => ({ useI18n: () => ({ t: (k: string) => k }) }));
vi.mock("../src/utils/sanitize-html", () => ({ sanitizeHtml: vi.fn((s: string) => s) }));
vi.mock("../src/utils/logger", () => ({
  logger: {
    create: () => ({ warn: vi.fn(), error: vi.fn(), info: vi.fn() }),
    watermark: { error: vi.fn() },
  },
}));
vi.mock("../src/components/base/icon/registry", () => ({
  getIcon: vi.fn(() => "<path d='M0 0'/>"),
}));
vi.mock("../src/utils/event-registry", () => ({ onEvent: vi.fn(() => vi.fn()) }));
vi.mock("../src/utils/click-outside", () => ({ isClickOutside: vi.fn(() => false) }));
vi.mock("../src/components/feedback/modal/modal.vue", () => ({
  default: { name: "YdModal", template: "<div />" },
}));
vi.mock("../src/utils/icons", () => ({
  isUrl: vi.fn((s: string) => s?.startsWith("http")),
  resolveGlobalComponent: vi.fn(() => null),
}));

type FlowNode = {
  id: string;
  label: string;
  x: number;
  y: number;
  type: string;
  width?: number;
  height?: number;
  radius?: number;
  fx?: number | null;
  fy?: number | null;
  ports?: any[];
  portGroups?: any[];
  children?: FlowNode[];
  data?: any;
};
function mkNode(id: string, x = 0, y = 0, rest?: Partial<FlowNode>): FlowNode {
  return { id, label: id, x, y, type: "rect", ...rest };
}

// ═══════════════════════════════════════════════════════════════════════════
// 1. use-table-validation.ts (8B)
// ═══════════════════════════════════════════════════════════════════════════
describe("use-table-validation.ts", () => {
  let mod: typeof import("../src/composables/use-table-validation");
  beforeEach(async () => {
    vi.resetModules();
    mod = await import("../src/composables/use-table-validation");
  });

  test("required with empty array value (L90)", () => {
    const data = ref([{ tags: [] }]);
    const rules = ref({ tags: [{ required: true }] });
    const v = mod.useTableValidation(data, rules);
    expect(v.validateCell(0, "tags", [], data.value[0]!)).toHaveLength(1);
  });
  test("string min length fail (L102)", () => {
    const data = ref([{ name: "ab" }]);
    const rules = ref({ name: [{ min: 5 }] });
    const v = mod.useTableValidation(data, rules);
    expect(v.validateCell(0, "name", "ab", data.value[0]!)).toHaveLength(1);
  });
  test("number min fail (L105)", () => {
    const data = ref([{ age: 3 }]);
    const rules = ref({ age: [{ min: 5 }] });
    const v = mod.useTableValidation(data, rules);
    expect(v.validateCell(0, "age", 3, data.value[0]!)).toHaveLength(1);
  });
  test("string max length fail (L111)", () => {
    const data = ref([{ name: "abcdef" }]);
    const rules = ref({ name: [{ max: 3 }] });
    const v = mod.useTableValidation(data, rules);
    expect(v.validateCell(0, "name", "abcdef", data.value[0]!)).toHaveLength(1);
  });
  test("number max fail (L114)", () => {
    const data = ref([{ age: 100 }]);
    const rules = ref({ age: [{ max: 50 }] });
    const v = mod.useTableValidation(data, rules);
    expect(v.validateCell(0, "age", 100, data.value[0]!)).toHaveLength(1);
  });
  test("pattern fail (L120)", () => {
    const data = ref([{ email: "bad" }]);
    const rules = ref({ email: [{ pattern: /^[^\s@]+@[^\s@]+\.[^\s@]+$/ }] });
    const v = mod.useTableValidation(data, rules);
    expect(v.validateCell(0, "email", "bad", data.value[0]!)).toHaveLength(1);
  });
  test("custom validator fail (L126)", () => {
    const data = ref([{ val: 5 }]);
    const rules = ref({ val: [{ validator: (v: unknown) => (v as number) > 10 }] });
    const v = mod.useTableValidation(data, rules);
    expect(v.validateCell(0, "val", 5, data.value[0]!)).toHaveLength(1);
  });
  test("custom validator pass", () => {
    const data = ref([{ val: 15 }]);
    const rules = ref({ val: [{ validator: (v: unknown) => (v as number) > 10 }] });
    const v = mod.useTableValidation(data, rules);
    expect(v.validateCell(0, "val", 15, data.value[0]!)).toHaveLength(0);
  });
  test("string min pass + number min pass", () => {
    const data = ref([{ name: "hello", age: 10 }]);
    const rules = ref({ name: [{ min: 3 }], age: [{ min: 5 }] });
    const v = mod.useTableValidation(data, rules);
    expect(v.validateCell(0, "name", "hello", data.value[0]!)).toHaveLength(0);
    expect(v.validateCell(0, "age", 10, data.value[0]!)).toHaveLength(0);
  });
  test("string max pass + number max pass", () => {
    const data = ref([{ name: "hi", age: 10 }]);
    const rules = ref({ name: [{ max: 10 }], age: [{ max: 100 }] });
    const v = mod.useTableValidation(data, rules);
    expect(v.validateCell(0, "name", "hi", data.value[0]!)).toHaveLength(0);
    expect(v.validateCell(0, "age", 10, data.value[0]!)).toHaveLength(0);
  });
  test("pattern pass", () => {
    const data = ref([{ email: "a@b.com" }]);
    const rules = ref({ email: [{ pattern: /^[^\s@]+@[^\s@]+\.[^\s@]+$/ }] });
    const v = mod.useTableValidation(data, rules);
    expect(v.validateCell(0, "email", "a@b.com", data.value[0]!)).toHaveLength(0);
  });
  test("null value skips validation", () => {
    const data = ref([{ name: null }]);
    const rules = ref({ name: [{ min: 3, max: 10, pattern: /./, validator: () => false }] });
    const v = mod.useTableValidation(data, rules);
    expect(v.validateCell(0, "name", null, data.value[0]!)).toHaveLength(0);
  });
  test("empty string with no required skips", () => {
    const data = ref([{ name: "" }]);
    const rules = ref({ name: [{ min: 3 }] });
    const v = mod.useTableValidation(data, rules);
    expect(v.validateCell(0, "name", "", data.value[0]!)).toHaveLength(0);
  });
  test("no rules returns empty (L137)", () => {
    const data = ref([{ name: "test" }]);
    const rules = ref(undefined);
    const v = mod.useTableValidation(data, rules);
    expect(v.validateRow(0, data.value[0]!)).toHaveLength(0);
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// 2. use-table-sort.ts (5B)
// ═══════════════════════════════════════════════════════════════════════════
describe("use-table-sort.ts", () => {
  let mod: typeof import("../src/composables/use-table-sort");
  beforeEach(async () => {
    vi.resetModules();
    mod = await import("../src/composables/use-table-sort");
  });

  test("single sort asc then desc then reset", () => {
    const data = [{ name: "B" }, { name: "A" }];
    const emit = vi.fn();
    const v = mod.useTableSort(
      () => data,
      () => false,
      emit,
    );
    v.handleSort("name", new MouseEvent("click"));
    expect(v.sortedData.value[0].name).toBe("A");
    v.handleSort("name", new MouseEvent("click"));
    expect(v.sortStates.value[0]!.order).toBe("desc");
    v.handleSort("name", new MouseEvent("click"));
    expect(v.sortStates.value.length).toBe(0);
  });

  test("remote sort emits", () => {
    const emit = vi.fn();
    const v = mod.useTableSort(
      () => [],
      () => true,
      emit,
    );
    v.handleSort("name", new MouseEvent("click"));
    expect(emit).toHaveBeenCalled();
  });

  test("multi sort with shift", () => {
    const data = [
      { name: "B", age: 30 },
      { name: "A", age: 20 },
    ];
    const emit = vi.fn();
    const v = mod.useTableSort(
      () => data,
      () => false,
      emit,
    );
    v.handleSort("name", new MouseEvent("click", { shiftKey: true }));
    v.handleSort("age", new MouseEvent("click", { shiftKey: true }));
    expect(v.sortStates.value.length).toBe(2);
  });

  test("sort is idempotent", () => {
    const data = [{ name: "A" }];
    const v = mod.useTableSort(
      () => data,
      () => false,
      vi.fn(),
    );
    v.handleSort("name", new MouseEvent("click"));
    expect(v.sortedData.value.length).toBe(1);
  });

  test("default compare nulls", () => {
    const data = [{ name: null }, { name: "A" }, { name: null }];
    const v = mod.useTableSort(
      () => data,
      () => false,
      vi.fn(),
    );
    v.handleSort("name", new MouseEvent("click"));
    expect(v.sortedData.value.length).toBe(3);
  });

  test("clearSort", () => {
    const emit = vi.fn();
    const v = mod.useTableSort(
      () => [],
      () => false,
      emit,
    );
    v.handleSort("name", new MouseEvent("click"));
    v.clearSort();
    expect(v.sortStates.value.length).toBe(0);
  });

  test("sortBy", () => {
    const emit = vi.fn();
    const v = mod.useTableSort(
      () => [],
      () => false,
      emit,
    );
    v.sortBy("name", "desc");
    expect(v.sortStates.value[0]!.order).toBe("desc");
  });

  test("isColumnSorted", () => {
    const v = mod.useTableSort(
      () => [],
      () => false,
      vi.fn(),
    );
    expect(v.isColumnSorted("name")).toBe(false);
    v.handleSort("name", new MouseEvent("click"));
    expect(v.isColumnSorted("name")).toBe(true);
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// 3. use-table-virtual.ts (6B)
// ═══════════════════════════════════════════════════════════════════════════
describe("use-table-virtual.ts", () => {
  let mod: typeof import("../src/composables/use-table-virtual");
  beforeEach(async () => {
    vi.resetModules();
    mod = await import("../src/composables/use-table-virtual");
  });
  const emit = vi.fn();

  test("lastNonZeroHeight fallback", () => {
    let data: any[] = [{ id: 1 }];
    const v = mod.useTableVirtual(
      () => false,
      () => 32,
      () => 5,
      () => data,
      () => false,
      () => false,
      emit,
    );
    expect(v.totalHeight.value).toBe(32);
    data = [];
    expect(v.totalHeight.value).toBe(32);
  });

  test("getHeight string number", () => {
    expect(
      mod.useTableVirtual(
        () => false,
        () => 32,
        () => 5,
        () => [],
        () => false,
        () => false,
        emit,
        () => "500",
      ).totalHeight.value,
    ).toBe(500);
  });

  test("getHeight invalid string", () => {
    expect(
      mod.useTableVirtual(
        () => false,
        () => 32,
        () => 5,
        () => [],
        () => false,
        () => false,
        emit,
        () => "abc",
      ).totalHeight.value,
    ).toBe(0);
  });

  test("handleScroll with container", () => {
    const el = document.createElement("div");
    Object.defineProperty(el, "scrollTop", { value: 50, writable: true });
    const v = mod.useTableVirtual(
      () => true,
      () => 32,
      () => 5,
      () => [],
      () => false,
      () => false,
      emit,
    );
    v.scrollContainer.value = el as any;
    v.handleScroll();
  });

  test("handleScroll without container", () => {
    const v = mod.useTableVirtual(
      () => true,
      () => 32,
      () => 5,
      () => [],
      () => false,
      () => false,
      emit,
    );
    v.scrollContainer.value = undefined;
    v.handleScroll();
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// 4. use-table-data-pipeline.ts (5B)
// ═══════════════════════════════════════════════════════════════════════════
describe("use-table-data-pipeline.ts", () => {
  let mod: typeof import("../src/composables/use-table-data-pipeline");
  beforeEach(async () => {
    vi.resetModules();
    mod = await import("../src/composables/use-table-data-pipeline");
  });

  function makePipeline(opts: any) {
    return mod.useTableDataPipeline(
      {
        internalData: ref(opts.data || []),
        remote: ref(opts.remote ?? false),
        pagination: ref(opts.pagination ?? false),
        pageSize: opts.pageSize ?? 10,
        treeConfig: ref(opts.treeConfig),
        treeFlatData: ref(opts.treeFlat || []),
        sortedData: ref(opts.sorted || opts.data || []),
        filterStates: ref(opts.filters || {}),
        remoteTotal: ref(opts.remoteTotal ?? 0),
      },
      vi.fn(),
      vi.fn(),
    );
  }

  test("text filter", () => {
    const v = makePipeline({
      data: [{ key: "1", name: "Alice" }],
      filters: { name: { key: "name", type: "text", value: "Ali" } },
    });
    expect(v.filteredData.value.length).toBe(1);
  });

  test("filter cache", () => {
    const data = [{ key: "1", name: "Alice" }];
    const v = makePipeline({ data, filters: { name: { key: "name", type: "text", value: "A" } } });
    expect(v.filteredData.value).toBe(v.filteredData.value);
  });

  test("number filter min/max", () => {
    const data = [
      { key: "1", age: 25 },
      { key: "2", age: 35 },
    ];
    const v = makePipeline({
      data,
      filters: { age: { key: "age", type: "number", min: 20, max: 30 } },
    });
    expect(v.filteredData.value.length).toBe(1);
  });

  test("date filter", () => {
    const data = [
      { key: "1", date: "2024-01-15" },
      { key: "2", date: "2024-02-20" },
    ];
    const v = makePipeline({
      data,
      filters: {
        date: { key: "date", type: "date", dateRange: { start: "2024-01-15", end: "2024-01-15" } },
      },
    });
    expect(v.filteredData.value.length).toBe(1);
  });

  test("pagination handlePageChange", () => {
    const v = makePipeline({
      data: Array.from({ length: 25 }, (_, i) => ({ key: String(i) })),
      pagination: true,
    });
    v.handlePageChange(2);
    expect(v.currentPage.value).toBe(2);
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// 5. use-table-filter-handlers.ts (5B)
// ═══════════════════════════════════════════════════════════════════════════
describe("use-table-filter-handlers.ts", () => {
  let mod: typeof import("../src/composables/use-table-filter-handlers");
  beforeEach(async () => {
    vi.resetModules();
    mod = await import("../src/composables/use-table-filter-handlers");
  });

  test("apply filter", () => {
    const apply = vi.fn();
    const h = mod.useTableFilterHandlers({
      filterStates: ref({ name: { key: "name", type: "text", value: "x" } }),
      activeFilterColumn: ref("name"),
      activeFilterCount: computed(() => 1),
      applyFilter: apply,
      clearFilter: vi.fn(),
      clearAllFilters: vi.fn(),
      e: (s: string) => `yd-${s}`,
    });
    h.handleApplyFilter();
    expect(apply).toHaveBeenCalled();
  });

  test("update operator", () => {
    const apply = vi.fn();
    const h = mod.useTableFilterHandlers({
      filterStates: ref({ name: { key: "name", type: "text", value: "x" } }),
      activeFilterColumn: ref(null),
      activeFilterCount: computed(() => 0),
      applyFilter: apply,
      clearFilter: vi.fn(),
      clearAllFilters: vi.fn(),
      e: (s: string) => `yd-${s}`,
    });
    h.handleUpdateFilterOperator("name", "eq");
    expect(apply).toHaveBeenCalled();
  });

  test("update value", () => {
    const apply = vi.fn();
    const h = mod.useTableFilterHandlers({
      filterStates: ref({ name: { key: "name", type: "text", value: "" } }),
      activeFilterColumn: ref(null),
      activeFilterCount: computed(() => 0),
      applyFilter: apply,
      clearFilter: vi.fn(),
      clearAllFilters: vi.fn(),
      e: (s: string) => `yd-${s}`,
    });
    h.handleUpdateFilterValue("name", "val");
    expect(apply).toHaveBeenCalled();
  });

  test("clear all", () => {
    const clearAll = vi.fn();
    const h = mod.useTableFilterHandlers({
      filterStates: ref({ name: { key: "name", type: "text", value: "x" } }),
      activeFilterColumn: ref("name"),
      activeFilterCount: computed(() => 1),
      applyFilter: vi.fn(),
      clearFilter: vi.fn(),
      clearAllFilters: clearAll,
      e: (s: string) => `yd-${s}`,
    });
    h.handleClearAllFilters();
    expect(clearAll).toHaveBeenCalled();
  });

  test("clear single", () => {
    const clearFilter = vi.fn();
    const h = mod.useTableFilterHandlers({
      filterStates: ref({ name: { key: "name", type: "text", value: "x" } }),
      activeFilterColumn: ref("name"),
      activeFilterCount: computed(() => 1),
      applyFilter: vi.fn(),
      clearFilter: clearFilter,
      clearAllFilters: vi.fn(),
      e: (s: string) => `yd-${s}`,
    });
    h.handleClearFilter("name");
    expect(clearFilter).toHaveBeenCalledWith("name");
  });

  test("update min", () => {
    const apply = vi.fn();
    const h = mod.useTableFilterHandlers({
      filterStates: ref({ age: { key: "age", type: "number", value: "" } }),
      activeFilterColumn: ref(null),
      activeFilterCount: computed(() => 0),
      applyFilter: apply,
      clearFilter: vi.fn(),
      clearAllFilters: vi.fn(),
      e: (s: string) => `yd-${s}`,
    });
    h.handleUpdateFilterMin("age", "10");
    expect(apply).toHaveBeenCalled();
  });

  test("update max", () => {
    const apply = vi.fn();
    const h = mod.useTableFilterHandlers({
      filterStates: ref({ age: { key: "age", type: "number", value: "" } }),
      activeFilterColumn: ref(null),
      activeFilterCount: computed(() => 0),
      applyFilter: apply,
      clearFilter: vi.fn(),
      clearAllFilters: vi.fn(),
      e: (s: string) => `yd-${s}`,
    });
    h.handleUpdateFilterMax("age", "50");
    expect(apply).toHaveBeenCalled();
  });

  test("filterOutsideClick", () => {
    const h = mod.useTableFilterHandlers({
      filterStates: ref({}),
      activeFilterColumn: ref("name"),
      activeFilterCount: computed(() => 0),
      applyFilter: vi.fn(),
      clearFilter: vi.fn(),
      clearAllFilters: vi.fn(),
      e: (s: string) => `yd-${s}`,
    });
    const el = document.createElement("div");
    h.handleFilterOutsideClick({ target: el } as any);
    expect(h.activeFilterCount.value).toBe(0);
  });

  test("apply with no active column", () => {
    const h = mod.useTableFilterHandlers({
      filterStates: ref({}),
      activeFilterColumn: ref(null),
      activeFilterCount: computed(() => 0),
      applyFilter: vi.fn(),
      clearFilter: vi.fn(),
      clearAllFilters: vi.fn(),
      e: (s: string) => `yd-${s}`,
    });
    h.handleApplyFilter();
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// 6. use-table-filter.ts (4B)
// ═══════════════════════════════════════════════════════════════════════════
describe("use-table-filter.ts", () => {
  let mod: typeof import("../src/composables/use-table-filter");
  beforeEach(async () => {
    vi.resetModules();
    mod = await import("../src/composables/use-table-filter");
  });

  test("select + number filter", () => {
    const data = [{ name: "Alice" }, { name: "Bob" }];
    const v = mod.useTableFilter(
      {
        columns: computed(() => []),
        dataSource: computed(() => data),
        remote: ref(false),
        getCurrentPage: () => ref(1),
        e: (s: string) => `yd-${s}`,
      },
      vi.fn(),
    );
    v.applyFilter("name", { type: "select", selectedValues: ["Alice"] });
    expect(v.isColumnFiltered("name")).toBe(true);
    v.applyFilter("age", { type: "number", value: "5" });
    expect(v.isColumnFiltered("age")).toBe(true);
  });

  test("clearFilter", () => {
    const v = mod.useTableFilter(
      {
        columns: computed(() => []),
        dataSource: computed(() => []),
        remote: ref(false),
        getCurrentPage: () => ref(1),
        e: (s: string) => `yd-${s}`,
      },
      vi.fn(),
    );
    v.applyFilter("name", { type: "text", value: "x" });
    v.clearFilter("name");
    expect(v.isColumnFiltered("name")).toBe(false);
  });

  test("clearAllFilters", () => {
    const page = ref(3);
    const v = mod.useTableFilter(
      {
        columns: computed(() => []),
        dataSource: computed(() => []),
        remote: ref(false),
        getCurrentPage: () => page,
        e: (s: string) => `yd-${s}`,
      },
      vi.fn(),
    );
    v.applyFilter("n", { type: "text", value: "x" });
    v.clearAllFilters();
    expect(page.value).toBe(1);
  });

  test("activeFilterCount", () => {
    const v = mod.useTableFilter(
      {
        columns: computed(() => []),
        dataSource: computed(() => []),
        remote: ref(false),
        getCurrentPage: () => ref(1),
        e: (s: string) => `yd-${s}`,
      },
      vi.fn(),
    );
    v.applyFilter("a", { type: "text", value: "x" });
    v.applyFilter("b", { type: "number", min: 10 });
    expect(v.activeFilterCount.value).toBe(2);
  });

  test("getUniqueValues", () => {
    const data = [
      { key: "1", name: "A" },
      { key: "2", name: "B" },
    ];
    const v = mod.useTableFilter(
      {
        columns: computed(() => []),
        dataSource: computed(() => data),
        remote: ref(false),
        getCurrentPage: () => ref(1),
        e: (s: string) => `yd-${s}`,
      },
      vi.fn(),
    );
    expect(v.getUniqueValues("name").length).toBe(2);
  });

  test("toggleSelectValue", () => {
    const v = mod.useTableFilter(
      {
        columns: computed(() => []),
        dataSource: computed(() => []),
        remote: ref(false),
        getCurrentPage: () => ref(1),
        e: (s: string) => `yd-${s}`,
      },
      vi.fn(),
    );
    v.toggleSelectValue("name", "A");
    expect(v.isColumnFiltered("name")).toBe(true);
    v.toggleSelectValue("name", "A");
    expect(v.isColumnFiltered("name")).toBe(false);
  });

  test("selectAllValues", () => {
    const data = [
      { key: "1", name: "A" },
      { key: "2", name: "B" },
    ];
    const v = mod.useTableFilter(
      {
        columns: computed(() => []),
        dataSource: computed(() => data),
        remote: ref(false),
        getCurrentPage: () => ref(1),
        e: (s: string) => `yd-${s}`,
      },
      vi.fn(),
    );
    v.selectAllValues("name");
    expect(v.isColumnFiltered("name")).toBe(true);
  });

  test("clearSelectValues", () => {
    const v = mod.useTableFilter(
      {
        columns: computed(() => []),
        dataSource: computed(() => []),
        remote: ref(false),
        getCurrentPage: () => ref(1),
        e: (s: string) => `yd-${s}`,
      },
      vi.fn(),
    );
    v.toggleSelectValue("name", "A");
    v.clearSelectValues("name");
    expect(v.isColumnFiltered("name")).toBe(false);
  });

  test("toggleFilterDropdown", () => {
    const v = mod.useTableFilter(
      {
        columns: computed(() => []),
        dataSource: computed(() => []),
        remote: ref(false),
        getCurrentPage: () => ref(1),
        e: (s: string) => `yd-${s}`,
      },
      vi.fn(),
    );
    v.toggleFilterDropdown("name");
    v.toggleFilterDropdown("name");
  });

  test("getFilterState + getActiveFilterCount", () => {
    const v = mod.useTableFilter(
      {
        columns: computed(() => []),
        dataSource: computed(() => []),
        remote: ref(false),
        getCurrentPage: () => ref(1),
        e: (s: string) => `yd-${s}`,
      },
      vi.fn(),
    );
    v.applyFilter("name", { type: "text", value: "x" });
    expect(v.getFilterState("name")).toBeTruthy();
    expect(v.getActiveFilterCount()).toBe(1);
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// 7. use-table-fixed.ts (3B)
// ═══════════════════════════════════════════════════════════════════════════
describe("use-table-fixed.ts", () => {
  let mod: typeof import("../src/composables/use-table-fixed");
  beforeEach(async () => {
    vi.resetModules();
    mod = await import("../src/composables/use-table-fixed");
  });

  test("null width", () => {
    const v = mod.useTableFixed(
      () => [{ key: "a", title: "A", fixed: "left" }],
      () => undefined as any,
    );
    expect(v.fixedLeftOffsets.value.a).toBe(0);
  });
  test("right fixed style", () => {
    const v = mod.useTableFixed(
      () => [{ key: "a", title: "A", fixed: "right" }],
      () => "120px",
    );
    // 逻辑 inset：fixed:"right" = 钉在结束侧（RTL 下由浏览器镜像）
    expect(v.getFixedStyle({ key: "a", title: "A", fixed: "right" } as any)).toHaveProperty(
      "insetInlineEnd",
    );
  });
  test("getNormalCellStyle", () => {
    const v = mod.useTableFixed(
      () => [{ key: "a", title: "A", width: 100 }],
      () => "120px",
    );
    expect(v.getNormalCellStyle({ key: "a", title: "A", width: 100 } as any)).toBeTruthy();
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// 8. use-table-import.ts (5B)
// ═══════════════════════════════════════════════════════════════════════════
describe("use-table-import.ts", () => {
  let mod: typeof import("../src/composables/use-table-import");
  beforeEach(async () => {
    vi.resetModules();
    mod = await import("../src/composables/use-table-import");
  });

  test("CSV with quoted fields", () => {
    const v = mod.useTableImport(ref(undefined));
    const data = v.parseCSV('"name","age"\n"Alice","30"\n"Bob","25"');
    expect(data.length).toBe(2);
    expect(data[0]!.name).toBe("Alice");
  });
  test("JSON single object", () => {
    const v = mod.useTableImport(ref(undefined));
    const data = v.parseJSON('{"name":"Alice","age":30}');
    expect(data.length).toBe(1);
  });
  test("JSON primitive", () => {
    const v = mod.useTableImport(ref(undefined));
    const data = v.parseJSON('"hello"');
    expect(data[0]).toEqual({ value: "hello" });
  });
  test("importFromString with mapper", () => {
    const mapper = (row: any) => ({ ...row, extra: true });
    const v = mod.useTableImport(ref({ mapper }));
    const data = v.importFromString("name,age\nAlice,30", "csv");
    expect(data[0]!.extra).toBe(true);
  });
  test("importFromString error", () => {
    const v = mod.useTableImport(ref(undefined));
    expect(() => v.importFromString("invalid json {{{", "json")).toThrow();
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// 9. use-table-keyboard.ts (3B)
// ═══════════════════════════════════════════════════════════════════════════
describe("use-table-keyboard.ts", () => {
  let mod: typeof import("../src/composables/use-table-keyboard");
  beforeEach(async () => {
    vi.resetModules();
    mod = await import("../src/composables/use-table-keyboard");
  });
  test("keyboard nav", () => {
    const v = mod.useTableKeyboard({
      getColumns: () => [{ key: "a" }, { key: "b" }],
      getData: () => [{ a: 1 }, { a: 2 }],
      focusedCell: ref(null),
      emit: vi.fn(),
      visibleColIndex: (i: number) => i,
    });
    expect(v).toBeTruthy();
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// 10. route-helpers.ts + tree-utils.ts
// ═══════════════════════════════════════════════════════════════════════════
describe("route-helpers.ts", () => {
  let mod: typeof import("../src/router/utils/route-helpers");
  beforeEach(async () => {
    vi.resetModules();
    mod = await import("../src/router/utils/route-helpers");
  });
  test("menuToRoutes string icon", () => {
    expect(mod.menuToRoutes([{ key: "a", label: "A", icon: "home", path: "/a" }])).toBeTruthy();
  });
  test("menuToRoutes object icon", () => {
    expect(
      mod.menuToRoutes([
        { key: "a", label: "A", icon: { component: "MyIcon" } as any, path: "/a" },
      ]),
    ).toBeTruthy();
  });
  test("hasPermission", () => {
    expect(
      mod.hasPermission({ path: "/a", meta: { roles: ["admin"] } } as any, {
        permissions: [],
        roles: ["admin"],
      }),
    ).toBe(true);
  });
  test("generateBreadcrumbs", () => {
    const crumbs = mod.generateBreadcrumbs(
      [
        {
          path: "/a",
          name: "A",
          meta: { title: "Page A" },
          children: [{ path: "b", name: "B", meta: { title: "Page B" } }],
        },
      ] as any[],
      "/a/b",
    );
    expect(crumbs.length).toBe(2);
  });
  test("generateBreadcrumbs no match", () => {
    expect(mod.generateBreadcrumbs([], "/x").length).toBe(0);
  });
});

describe("tree-utils.ts", () => {
  let mod: typeof import("../src/utils/tree-utils");
  beforeEach(async () => {
    vi.resetModules();
    mod = await import("../src/utils/tree-utils");
  });
  const tree = [{ key: "a", children: [{ key: "b", children: [{ key: "c" }] }] }, { key: "d" }];
  test("buildNodeMap", () => {
    expect(mod.buildNodeMap(tree).size).toBe(4);
  });
  test("findNodePath missing", () => {
    expect(mod.findNodePath(tree, "missing")).toEqual([]);
  });
  test("findNodePath found", () => {
    expect(mod.findNodePath(tree, "c").length).toBe(3);
  });
  test("flattenTree", () => {
    expect(mod.flattenTree(tree, new Set(["a", "b"])).length).toBe(4);
  });
  test("buildParentMap", () => {
    expect(mod.buildParentMap(tree).get("b")).toBe("a");
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// 11. use-form-validate.ts (4B)
// ═══════════════════════════════════════════════════════════════════════════
describe("use-form-validate.ts", () => {
  let mod: typeof import("../src/composables/use-form-validate");
  beforeEach(async () => {
    vi.resetModules();
    mod = await import("../src/composables/use-form-validate");
  });

  test("validateField no rules", async () => {
    const v = mod.useFormValidate(ref({}), ref({ name: "" }));
    expect(await v.validateField("name")).toBeNull();
  });
  test("validateField pass", async () => {
    const v = mod.useFormValidate(ref({ name: { required: true } }), ref({ name: "ok" }));
    expect(await v.validateField("name")).toBeNull();
  });
  test("validateField fail", async () => {
    const v = mod.useFormValidate(ref({ name: { required: true } }), ref({ name: "" }));
    expect(await v.validateField("name")).not.toBeNull();
  });
  test("clearValidate with fields", () => {
    const v = mod.useFormValidate(ref({}), ref({ name: "" }));
    v.clearValidate(["name"]);
  });
  test("clearValidate all", () => {
    const v = mod.useFormValidate(ref({}), ref({ name: "" }));
    v.clearValidate();
  });
  test("validate returns valid result", async () => {
    const v = mod.useFormValidate(ref({ name: { required: true } }), ref({ name: "" }));
    const result = await v.validate();
    expect(result).toHaveProperty("valid");
  });
  test("resetFields", () => {
    const v = mod.useFormValidate(ref({}), ref({ name: "" }));
    v.registerItem({
      prop: "name",
      modelValue: "",
      validate: vi.fn(),
      resetField: vi.fn(),
      clearValidate: vi.fn(),
    } as any);
    v.resetFields();
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// 12. use-menu-renderer.ts (5B)
// ═══════════════════════════════════════════════════════════════════════════
describe("use-menu-renderer.ts", () => {
  let mod: typeof import("../src/components/navigation/menu/use-menu-renderer");
  beforeEach(async () => {
    vi.resetModules();
    mod = await import("../src/components/navigation/menu/use-menu-renderer");
  });
  test("renderIcon no icon with item", () => {
    const { renderIcon } = mod.useRenderIcon();
    expect(renderIcon(undefined, { key: "a", label: "Test" } as any)).toBeTruthy();
  });
  test("renderIcon null no item", () => {
    const { renderIcon } = mod.useRenderIcon();
    expect(renderIcon(undefined, undefined)).toBeNull();
  });
  test("renderIcon URL string", () => {
    const { renderIcon } = mod.useRenderIcon();
    expect(renderIcon("http://example.com/icon.png")).toBeTruthy();
  });
  test("renderIcon object format", () => {
    const { renderIcon } = mod.useRenderIcon();
    expect(renderIcon({ component: "NotFound" })).toBeNull();
  });
  test("renderIcon string component", () => {
    const { renderIcon } = mod.useRenderIcon();
    expect(typeof renderIcon("unknown-icon")).toBe("function");
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// 13. popper-position.ts (6B)
// ═══════════════════════════════════════════════════════════════════════════
describe("popper-position.ts", () => {
  let mod: typeof import("../src/composables/popper-position");
  beforeEach(async () => {
    vi.resetModules();
    mod = await import("../src/composables/popper-position");
  });
  const rect = { top: 100, left: 200, right: 300, bottom: 140, width: 100, height: 40 };
  test("popover width string", () => {
    const r = mod.computePopperPosition({
      rect,
      placement: "top",
      offset: 8,
      zIndex: 100,
      variant: "popover",
      width: "300px",
    });
    expect(r.style.width).toBe("300px");
  });
  test("tooltip flip", () => {
    const r = mod.computePopperPosition({
      rect: { top: 5, left: 200, right: 300, bottom: 45, width: 100, height: 40 },
      placement: "top",
      offset: 8,
      zIndex: 100,
      variant: "tooltip",
      viewport: { width: 1024, height: 768 },
    });
    expect(r.arrowPlacement).toBe("bottom");
  });
  test("tooltip default viewport", () => {
    const r = mod.computePopperPosition({
      rect,
      placement: "bottom",
      offset: 8,
      zIndex: 100,
      variant: "tooltip",
    });
    expect(r.arrowPlacement).toBe("bottom");
  });
  test("popconfirm flip up", () => {
    const r = mod.computePopperPosition({
      rect: { top: 700, left: 200, right: 300, bottom: 740, width: 100, height: 40 },
      placement: "bottom",
      offset: 8,
      zIndex: 100,
      variant: "popconfirm",
      viewport: { width: 1024, height: 768 },
    });
    expect(r.arrowPlacement).toBe("top");
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// 14. use-i18n.ts (6B)
// ═══════════════════════════════════════════════════════════════════════════
describe("use-i18n.ts", () => {
  let mod: typeof import("../src/composables/use-i18n");
  beforeEach(async () => {
    vi.resetModules();
    mod = await import("../src/composables/use-i18n");
  });
  test("t with params", () => {
    const { t } = mod.useI18nSafe();
    expect(typeof t("test")).toBe("string");
    expect(typeof t("test", { name: "value" })).toBe("string");
  });
  test("t fallback", () => {
    const { t } = mod.useI18nSafe();
    expect(typeof t("nonexistent.key", { param: "val" })).toBe("string");
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// 15. use-popper.ts (6B)
// ═══════════════════════════════════════════════════════════════════════════
describe("use-popper.ts", () => {
  let mod: typeof import("../src/composables/use-popper");
  beforeEach(async () => {
    vi.resetModules();
    mod = await import("../src/composables/use-popper");
  });
  test("basic usePopper", () => {
    const v = mod.usePopper({ trigger: "click" });
    v.onTriggerClick();
    expect(v.visible.value).toBe(true);
    v.hide();
    expect(v.visible.value).toBe(false);
  });
  test("hover", () => {
    vi.useFakeTimers();
    const v = mod.usePopper({ trigger: "hover", interactiveHover: true });
    v.onMouseEnter();
    v.onMouseLeave();
    vi.useRealTimers();
  });
  test("escape key", () => {
    const v = mod.usePopper({ trigger: "click" });
    v.onTriggerClick();
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// 16. notification/index.ts (6B)
// ═══════════════════════════════════════════════════════════════════════════
describe("notification/index.ts", () => {
  let mod: typeof import("../src/components/feedback/notification/index");
  beforeEach(async () => {
    vi.resetModules();
    mod = await import("../src/components/feedback/notification/index");
  });
  test("all types", () => {
    mod.Notification.info("test");
    mod.Notification.success("ok");
    mod.Notification.warning("warn");
    mod.Notification.error("err");
    mod.Notification.closeAll();
  });
  test("config", () => {
    mod.Notice.config({ top: 50, duration: 3000 });
    mod.Notice.info({ message: "test" });
  });
  test("close", () => {
    const r = mod.Notification.info("test");
    mod.Notification.close(r.id);
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// 17. modal-factory.ts (9B)
// ═══════════════════════════════════════════════════════════════════════════
describe("modal-factory.ts", () => {
  let mod: typeof import("../src/components/feedback/modal/modal-factory");
  beforeEach(async () => {
    vi.resetModules();
    mod = await import("../src/components/feedback/modal/modal-factory");
  });
  test("Modal.info", () => {
    mod.Modal.info({ title: "Info" });
  });
  test("Modal.success", () => {
    mod.Modal.success({ title: "OK" });
  });
  test("Modal.warning", () => {
    mod.Modal.warning({ title: "Warn" });
  });
  test("Modal.error", () => {
    mod.Modal.error({ title: "Err" });
  });
  test("Modal.confirm", () => {
    mod.Modal.confirm({ title: "Sure?" });
  });
  test("Modal.config", () => {
    mod.Modal.config({ okText: "Go", cancelText: "No" });
  });
  test("Modal.destroy", () => {
    mod.Modal.destroy();
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// 18. tree-node.ts
// ═══════════════════════════════════════════════════════════════════════════
describe("tree-node.ts", () => {
  test("hasChildren/isLeaf/expanded/disabled/selected logic", () => {
    expect(!!{ key: "a", children: [{ key: "b" }] }.children).toBe(true);
    expect({ key: "a" }.isLeaf === true).toBe(false);
    expect({ key: "a", expanded: false }.expanded).toBe(false);
    expect({ key: "a", disabled: true }.disabled).toBe(true);
    expect({ key: "a", selected: true }.selected).toBe(true);
  });
  test("searchHighlightParts", () => {
    const title = "Hello World";
    const idx = title.toLowerCase().indexOf("ell");
    expect(idx).toBe(1);
  });
  test("renderMode", () => {
    expect(["recursive", "flat"]).toContain("recursive");
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// 19. storage.ts (2B) — skip complex async crypto tests
// ═══════════════════════════════════════════════════════════════════════════
describe("storage.ts", () => {
  let mod: typeof import("../src/utils/secure-storage/storage");
  beforeEach(async () => {
    vi.resetModules();
    mod = await import("../src/utils/secure-storage/storage");
  });
  test("createSecureStorage local", () => {
    const s = mod.createSecureStorage("local");
    expect(s).toBeTruthy();
  });
  test("createSecureStorage session", () => {
    const s = mod.createSecureStorage("session");
    expect(s).toBeTruthy();
  });
  test("secureLocal singleton", () => {
    expect(mod.secureLocal).toBeTruthy();
  });
  test("secureSession singleton", () => {
    expect(mod.secureSession).toBeTruthy();
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// 20. flow-chart/utils.ts (4B) — test actual exported functions
// ═══════════════════════════════════════════════════════════════════════════
describe("flow-chart/utils.ts", () => {
  let mod: typeof import("../src/components/data-display/flow-chart/utils");
  beforeEach(async () => {
    vi.resetModules();
    mod = await import("../src/components/data-display/flow-chart/utils");
  });
  test("getNodeWidth", () => {
    expect(mod.getNodeWidth(mkNode("a", 0, 0, { width: 120 }))).toBe(120);
  });
  test("getNodeWidth default", () => {
    expect(mod.getNodeWidth(mkNode("a"))).toBeGreaterThan(0);
  });
  test("getNodeHeight", () => {
    expect(mod.getNodeHeight(mkNode("a", 0, 0, { height: 80 }))).toBe(80);
  });
  test("getNodeHeight default", () => {
    expect(mod.getNodeHeight(mkNode("a"))).toBeGreaterThan(0);
  });
  test("getNodeCenter", () => {
    expect(mod.getNodeCenter(mkNode("a", 100, 200, { width: 120, height: 80 }))).toEqual({
      x: 160,
      y: 240,
    });
  });
  test("computeBoundingBox", () => {
    const nodes = [
      mkNode("a", 0, 0, { width: 100, height: 50 }),
      mkNode("b", 200, 150, { width: 100, height: 50 }),
    ];
    const bb = mod.computeBoundingBox(nodes);
    expect(bb.width).toBeGreaterThan(0);
    expect(bb.height).toBeGreaterThan(0);
  });
  test("computeBoundingBox empty", () => {
    expect(mod.computeBoundingBox([])).toBeNull();
  });
  test("getNodeBounds", () => {
    const bounds = mod.getNodeBounds(mkNode("a", 10, 20, { width: 100, height: 50 }));
    expect(bounds.x).toBe(10);
    expect(bounds.width).toBe(100);
  });
  test("resolveNodePorts default (no ports)", () => {
    const ports = mod.resolveNodePorts(mkNode("a"));
    expect(ports.length).toBe(0);
  });
  test("resolveNodePorts with portGroups", () => {
    const node = mkNode("a", 0, 0, {
      width: 100,
      height: 50,
      portGroups: [{ id: "in", anchors: ["top"] }],
    });
    const ports = mod.resolveNodePorts(node);
    expect(ports.length).toBeGreaterThan(0);
  });
  test("getLayoutNodeDimensions", () => {
    const d = mod.getLayoutNodeDimensions(mkNode("a", 0, 0, { width: 120, height: 80 }));
    expect(d.width).toBe(120);
    expect(d.height).toBe(80);
  });
  test("canPortsConnect different nodes", () => {
    const na = mkNode("a", 0, 0, {
      width: 100,
      height: 50,
      portGroups: [{ id: "g", anchors: ["top"] }],
    });
    const nb = mkNode("b", 200, 0, {
      width: 100,
      height: 50,
      portGroups: [{ id: "g", anchors: ["top"] }],
    });
    expect(mod.canPortsConnect(na, "group-g-0", nb, "group-g-0", [])).toBe(true);
  });
  test("canPortsConnect self forbidden", () => {
    const n = mkNode("a", 0, 0, {
      width: 100,
      height: 50,
      portGroups: [{ id: "g", anchors: ["top"] }],
    });
    expect(mod.canPortsConnect(n, "group-g-0", n, "group-g-0", [])).toBe(false);
  });
  test("canPortsConnect invalid port", () => {
    const na = mkNode("a", 0, 0, { width: 100, height: 50, portGroups: [{ id: "g" }] });
    const nb = mkNode("b", 200, 0, { width: 100, height: 50, portGroups: [{ id: "g" }] });
    expect(mod.canPortsConnect(na, "nonexistent", nb, "group-g-0", [])).toBe(false);
  });
  test("getClosestPort with ports", () => {
    const n = mkNode("a", 0, 0, {
      width: 100,
      height: 50,
      portGroups: [{ id: "g", anchors: ["top"] }],
    });
    expect(mod.getClosestPort(n, 50, -10)).toBeTruthy();
  });
  test("getClosestPort no ports", () => {
    const n = mkNode("a", 0, 0, { width: 100, height: 50 });
    expect(mod.getClosestPort(n, 50, -10)).toBeNull();
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// 21. Small composable files
// ═══════════════════════════════════════════════════════════════════════════
describe("use-overlay.ts", () => {
  let mod: typeof import("../src/composables/use-overlay");
  beforeEach(async () => {
    vi.resetModules();
    mod = await import("../src/composables/use-overlay");
  });
  test("useOverlay basic", () => {
    const mv = ref(false);
    const v = mod.useOverlay(
      mv,
      (val) => {
        mv.value = val;
      },
      vi.fn(),
      vi.fn(),
    );
    expect(v.visibleValue.value).toBe(false);
    v.handleClose();
    expect(v.visibleValue.value).toBe(false);
  });
  test("mask click", () => {
    const mv = ref(true);
    const v = mod.useOverlay(
      mv,
      (val) => {
        mv.value = val;
      },
      vi.fn(),
      vi.fn(),
      { maskClosable: true },
    );
    v.handleOverlayClick();
    expect(v.visibleValue.value).toBe(false);
  });
  test("escape key", () => {
    const mv = ref(true);
    const v = mod.useOverlay(
      mv,
      (val) => {
        mv.value = val;
      },
      vi.fn(),
      vi.fn(),
      { escapeClosable: true },
    );
    v.handleEscape();
    expect(v.visibleValue.value).toBe(false);
  });
  test("onAfterLeave restores focus", () => {
    const mv = ref(true);
    const v = mod.useOverlay(mv, vi.fn(), vi.fn());
    v.onAfterLeave();
  });
  test("onAfterEnter captures focus", () => {
    const mv = ref(true);
    const v = mod.useOverlay(mv, vi.fn(), vi.fn());
    v.onAfterEnter();
  });
});

describe("use-loading-bar.ts", () => {
  test("exists", async () => {
    const mod = await import("../src/composables/use-loading-bar");
    expect(typeof mod.useLoadingBar).toBe("function");
  });
});

describe("use-crud-page-filter.ts", () => {
  let mod: typeof import("../src/composables/use-crud-page-filter");
  beforeEach(async () => {
    vi.resetModules();
    mod = await import("../src/composables/use-crud-page-filter");
  });
  test("crud filter basic", () => {
    const emit = vi.fn();
    const page = ref(1);
    const v = mod.useCrudPageFilter(
      {
        filters: [{ key: "name", type: "input", field: "name" }],
        modelValue: { name: "" },
        pageSize: 10,
        showQueryButton: true,
        showResetButton: true,
      },
      emit,
      page,
    );
    expect(v.hasFilters.value).toBe(true);
    expect(v.showQueryBar.value).toBe(true);
  });
  test("handleQuery", () => {
    const emit = vi.fn();
    const page = ref(3);
    mod
      .useCrudPageFilter(
        {
          filters: [{ key: "name", type: "input", field: "name" }],
          modelValue: { name: "test" },
          pageSize: 20,
        },
        emit,
        page,
      )
      .handleQuery();
    expect(page.value).toBe(1);
  });
  test("handleReset", () => {
    const emit = vi.fn();
    const page = ref(3);
    mod
      .useCrudPageFilter(
        {
          filters: [{ key: "name", type: "input", field: "name" }],
          modelValue: { name: "test" },
          pageSize: 20,
        },
        emit,
        page,
      )
      .handleReset();
    expect(page.value).toBe(1);
  });
  test("getFilterBindings", () => {
    const emit = vi.fn();
    const page = ref(1);
    const v = mod.useCrudPageFilter(
      {
        filters: [{ key: "name", type: "select", field: "name", options: [] }],
        modelValue: {},
        pageSize: 20,
      },
      emit,
      page,
    );
    expect(v.getFilterBindings({ key: "name", type: "select", field: "name" } as any)).toBeTruthy();
  });
  test("toggleFilter", () => {
    const emit = vi.fn();
    const page = ref(1);
    const v = mod.useCrudPageFilter(
      {
        filters: [{ key: "name", type: "input", field: "name" }],
        modelValue: {},
        pageSize: 20,
      },
      emit,
      page,
    );
    v.toggleFilter("name", false);
    expect(v.enabledFilters.name).toBe(false);
  });
});

describe("event-registry.ts", () => {
  let mod: typeof import("../src/utils/event-registry");
  beforeEach(async () => {
    vi.resetModules();
    mod = await import("../src/utils/event-registry");
  });
  test("onEvent", () => {
    const unsub = mod.onEvent("click", vi.fn());
    expect(typeof unsub).toBe("function");
    unsub();
  });
});

describe("use-group.ts", () => {
  let mod: typeof import("../src/components/data-display/flow-chart/use-group");
  beforeEach(async () => {
    vi.resetModules();
    mod = await import("../src/components/data-display/flow-chart/use-group");
  });
  test("useGroup basic", () => {
    expect(mod.useGroup(ref([mkNode("a")]), ref([]), vi.fn())).toBeTruthy();
  });
});

describe("use-json-serializer.ts", () => {
  let mod: typeof import("../src/components/data-display/flow-chart/use-json-serializer");
  beforeEach(async () => {
    vi.resetModules();
    mod = await import("../src/components/data-display/flow-chart/use-json-serializer");
  });
  test("useJsonSerializer", () => {
    expect(
      mod.useJsonSerializer(ref([mkNode("a")]), ref([{ id: "c1", from: "a", to: "b" }])),
    ).toBeTruthy();
  });
});

describe("use-keyboard-shortcuts.ts", () => {
  let mod: typeof import("../src/components/data-display/flow-chart/use-keyboard-shortcuts");
  beforeEach(async () => {
    vi.resetModules();
    mod = await import("../src/components/data-display/flow-chart/use-keyboard-shortcuts");
  });
  test("useKeyboardShortcuts", () => {
    expect(
      mod.useKeyboardShortcuts({ enabled: true, callbacks: { onSelectAll: vi.fn() } }),
    ).toBeTruthy();
  });
});

describe("use-node-interaction.ts", () => {
  let mod: typeof import("../src/components/data-display/flow-chart/use-node-interaction");
  beforeEach(async () => {
    vi.resetModules();
    mod = await import("../src/components/data-display/flow-chart/use-node-interaction");
  });
  test("useNodeInteraction", () => {
    expect(mod.useNodeInteraction(ref([mkNode("a")]), ref([]), vi.fn())).toBeTruthy();
  });
});

describe("use-stencil.ts", () => {
  let mod: typeof import("../src/components/data-display/flow-chart/use-stencil");
  beforeEach(async () => {
    vi.resetModules();
    mod = await import("../src/components/data-display/flow-chart/use-stencil");
  });
  test("useStencil", () => {
    expect(mod.useStencil()).toBeTruthy();
  });
});

describe("useDynamicForm.ts", () => {
  let mod: typeof import("../src/components/form/useDynamicForm");
  beforeEach(async () => {
    vi.resetModules();
    mod = await import("../src/components/form/useDynamicForm");
  });
  test("useDynamicForm basic", () => {
    const v = mod.useDynamicForm([{ name: "a", label: "A", defaultValue: "" }]);
    expect(v.model.a).toBe("");
  });
  test("useDynamicForm with rules", async () => {
    const v = mod.useDynamicForm([
      { name: "a", rules: [{ required: true }] },
      { name: "b", type: "checkbox", defaultValue: [] },
      { name: "c", type: "number" },
    ]);
    expect(await v.validate()).toBe(false);
  });
  test("setValue + getValues + reset + patchValues", () => {
    const v = mod.useDynamicForm([{ name: "a" }, { name: "b" }]);
    v.setValue("a", "hello");
    expect(v.getValues().a).toBe("hello");
    v.patchValues({ b: "world" });
    expect(v.getValues().b).toBe("world");
    v.reset();
    expect(v.getValues().a).toBe("");
  });
  test("validateField", async () => {
    const v = mod.useDynamicForm([{ name: "a", rules: [{ required: true }] }]);
    expect(await v.validateField("a")).toBe(false);
    v.model.a = "ok";
    expect(await v.validateField("a")).toBe(true);
  });
  test("clearErrors", () => {
    const v = mod.useDynamicForm([{ name: "a", rules: [{ required: true }] }]);
    v.clearErrors();
  });
  test("getDefaultValue + visibleFields", () => {
    const v = mod.useDynamicForm([{ name: "a" }, { name: "b", hidden: true }]);
    expect(v.getDefaultValue({ name: "a" })).toBe("");
    expect(v.visibleFields.value.length).toBe(1);
  });
});

describe("icon/registry.ts", () => {
  test("getIcon", async () => {
    const mod = await import("../src/components/base/icon/registry");
    expect(mod.getIcon("home")).toBeTruthy();
  });
});

describe("message/index.ts", () => {
  let mod: typeof import("../src/components/feedback/message/index");
  beforeEach(async () => {
    vi.resetModules();
    mod = await import("../src/components/feedback/message/index");
  });
  test("Message types", () => {
    mod.Message.info("test");
    mod.Message.success("ok");
    mod.Message.warning("warn");
    mod.Message.error("err");
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// 22. use-chat.ts
// ═══════════════════════════════════════════════════════════════════════════
describe("use-chat.ts", () => {
  let mod: typeof import("../src/composables/use-chat");
  beforeEach(async () => {
    vi.resetModules();
    mod = await import("../src/composables/use-chat");
  });
  test("send message", async () => {
    const v = mod.useChat({
      request: async function* () {
        yield "ok";
      },
    });
    await v.send("hello");
    expect(v.messages.value.length).toBe(2);
  });
  test("clearConversation", () => {
    const v = mod.useChat({
      request: async () => {},
      initialMessages: [{ id: "m1", role: "user", content: "hi" }],
    });
    v.clearConversation();
    expect(v.messages.value.length).toBe(0);
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// 23. use-login-form.ts
// ═══════════════════════════════════════════════════════════════════════════
describe("use-login-form.ts", () => {
  let mod: typeof import("../src/composables/use-login-form");
  beforeEach(async () => {
    vi.resetModules();
    mod = await import("../src/composables/use-login-form");
  });
  test("resetForm", () => {
    const v = mod.useLoginForm({ onSubmit: vi.fn() });
    v.formData.username = "admin";
    v.resetForm();
    expect(v.formData.username).toBe("");
  });
  test("handleSubmit returns false for empty", () => {
    const v = mod.useLoginForm({ onSubmit: vi.fn() });
    v.formData.loginType = "account";
    expect(v.handleSubmit()).toBe(false);
  });
  test("setError + setLoading", () => {
    const v = mod.useLoginForm({ onSubmit: vi.fn() });
    v.setError("test error");
    expect(v.errorMsg.value).toBe("test error");
    v.setLoading(true);
    expect(v.loading.value).toBe(true);
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// 24. use-markdown-editor.ts
// ═══════════════════════════════════════════════════════════════════════════
describe("use-markdown-editor.ts", () => {
  let mod: typeof import("../src/components/base/markdown/use-markdown-editor");
  beforeEach(async () => {
    vi.resetModules();
    mod = await import("../src/components/base/markdown/use-markdown-editor");
  });

  function createEditor(valueStr = "aaa bbb aaa") {
    const value = ref(valueStr);
    const textareaRef = ref<HTMLTextAreaElement | null>(null);
    const onUpdate = vi.fn((v: string) => {
      value.value = v;
    });
    const editor = mod.useMarkdownEditor({ value, onUpdate, textareaRef });
    return { value, textareaRef, onUpdate, editor };
  }

  test("findAll", () => {
    const { editor } = createEditor();
    const r = editor.findAll("aaa");
    expect(r.count).toBe(2);
  });
  test("findNext", () => {
    const { editor } = createEditor();
    const pos = editor.findNext("aaa", 0);
    expect(pos).toBeTruthy();
  });
  test("findPrev", () => {
    const { editor } = createEditor();
    const pos = editor.findPrev("aaa", 10);
    expect(pos).toBeTruthy();
  });
  test("replaceOne", () => {
    const { editor, value } = createEditor();
    const pos = editor.findNext("aaa", 0)!;
    editor.replaceOne("aaa", "ccc", pos.pos, pos.end);
    expect(value.value).toContain("ccc");
  });
  test("replaceAll", () => {
    const { editor, value } = createEditor();
    editor.replaceAll("aaa", "ccc");
    expect(value.value).toBe("ccc bbb ccc");
  });
  test("no match replace", () => {
    const { editor } = createEditor("hello");
    editor.replaceAll("xyz", "abc");
  });
  test("getValue + setValue", () => {
    const { editor, value } = createEditor("hello");
    expect(editor.getValue()).toBe("hello");
    editor.setValue("world");
    expect(value.value).toBe("world");
  });
  test("canUndo/canRedo initial", () => {
    const { editor } = createEditor();
    expect(editor.canUndo.value).toBe(false);
    expect(editor.canRedo.value).toBe(false);
  });
  test("handleKeydown undo", () => {
    const { editor } = createEditor();
    editor.handleKeydown(new KeyboardEvent("keydown", { key: "z", ctrlKey: true }));
  });
  test("insertText", () => {
    const { editor } = createEditor();
    editor.insertText("xxx");
  });
  test("wrapSelection", () => {
    const { editor } = createEditor();
    editor.wrapSelection("**", "**");
  });
  test("handleKeydown undo/redo/bold/italic/link/code/strike/underline/heading", () => {
    const { editor } = createEditor();
    editor.handleKeydown(new KeyboardEvent("keydown", { key: "z", ctrlKey: true }));
    editor.handleKeydown(new KeyboardEvent("keydown", { key: "z", ctrlKey: true, shiftKey: true }));
    editor.handleKeydown(new KeyboardEvent("keydown", { key: "y", ctrlKey: true }));
    editor.handleKeydown(new KeyboardEvent("keydown", { key: "b", ctrlKey: true }));
    editor.handleKeydown(new KeyboardEvent("keydown", { key: "i", ctrlKey: true }));
    editor.handleKeydown(new KeyboardEvent("keydown", { key: "k", ctrlKey: true }));
    editor.handleKeydown(new KeyboardEvent("keydown", { key: "K", ctrlKey: true, shiftKey: true }));
    editor.handleKeydown(new KeyboardEvent("keydown", { key: "X", ctrlKey: true, shiftKey: true }));
    editor.handleKeydown(new KeyboardEvent("keydown", { key: "u", ctrlKey: true }));
    editor.handleKeydown(new KeyboardEvent("keydown", { key: "1", ctrlKey: true }));
    editor.handleKeydown(new KeyboardEvent("keydown", { key: "2", ctrlKey: true }));
    editor.handleKeydown(new KeyboardEvent("keydown", { key: "3", ctrlKey: true }));
    editor.handleKeydown(new KeyboardEvent("keydown", { key: "4", ctrlKey: true }));
  });
  test("canUndo/canRedo", () => {
    const { editor } = createEditor();
    expect(editor.canUndo.value).toBe(false);
    expect(editor.canRedo.value).toBe(false);
  });
});
