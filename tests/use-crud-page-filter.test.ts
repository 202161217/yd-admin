/**
 * useCrudPageFilter 测试 — 筛选绑定、启用开关、查询/重置事件与响应式同步。
 */
import { describe, test, expect } from "vite-plus/test";
import { nextTick, reactive, ref } from "vue";
import type {
  CrudPageButtonConfig,
  CrudPageFilter,
} from "../src/components/layout/crud-page/types";
import { useCrudPageFilter } from "../src/composables/use-crud-page-filter";

function setup(
  overrides?: Partial<
    Record<
      | "filters"
      | "modelValue"
      | "showQueryButton"
      | "showResetButton"
      | "queryButton"
      | "resetButton"
      | "pageSize"
      | "size"
      | "queryDebounceMs",
      unknown
    >
  >,
) {
  const events: unknown[][] = [];
  const emit = (event: string, ...args: unknown[]) => events.push([event, ...args]);
  const internalPage = ref(3);
  const props = reactive({
    filters: (overrides?.filters as CrudPageFilter[]) ?? [],
    modelValue: (overrides?.modelValue as Record<string, unknown>) ?? {},
    showQueryButton: (overrides?.showQueryButton as boolean | undefined) ?? true,
    showResetButton: (overrides?.showResetButton as boolean | undefined) ?? true,
    queryButton: overrides?.queryButton as CrudPageButtonConfig | undefined,
    resetButton: overrides?.resetButton as CrudPageButtonConfig | undefined,
    size: (overrides?.size as string | undefined) ?? undefined,
    pageSize: (overrides?.pageSize as number | undefined) ?? 20,
    queryDebounceMs: (overrides?.queryDebounceMs as number | undefined) ?? 0,
  });
  const api = useCrudPageFilter(props, emit, internalPage);
  return { ...api, events, props, internalPage };
}

const filters: CrudPageFilter[] = [
  { field: "name", type: "input", label: "姓名" },
  { field: "status", type: "select", options: [{ label: "A", value: "a" }], showCheckbox: true },
  { field: "created", type: "daterange" },
];

describe("useCrudPageFilter — state", () => {
  test("initializes enabledFilters from filter definitions", () => {
    const { enabledFilters } = setup({ filters });
    expect(enabledFilters["name"]).toBe(true);
    expect(enabledFilters["status"]).toBe(true);
  });

  test("respects enabled:false in filter definitions", () => {
    const withDisabled = [{ ...filters[0]!, enabled: false }];
    const { enabledFilters } = setup({ filters: withDisabled });
    expect(enabledFilters["name"]).toBe(false);
  });

  test("hasFilters and showQueryBar reflect props", () => {
    const empty = setup();
    expect(empty.hasFilters.value).toBe(false);
    const bothHidden = setup({ filters, showQueryButton: false, showResetButton: false });
    expect(bothHidden.showQueryBar.value).toBe(false);
    const onlyQuery = setup({ filters, showQueryButton: true, showResetButton: false });
    expect(onlyQuery.showQueryBar.value).toBe(true);
  });

  test("resolvedFilters fills label and clearable defaults", () => {
    const { resolvedFilters } = setup({ filters });
    const resolved = resolvedFilters.value;
    expect(resolved[0]!.label).toBe("姓名");
    expect(resolved[1]!.label).toBe("status");
    expect(resolved.every((f) => f.clearable === true)).toBe(true);
  });
});

describe("useCrudPageFilter — bindings", () => {
  test("getFilterBindings builds type-specific defaults", () => {
    const { getFilterBindings } = setup({ filters });
    const input = getFilterBindings(filters[0]!);
    expect(input.variant).toBe("bordered");
    expect(input.size).toBe("mini");
    expect(input.clearable).toBe(true);

    const daterange = getFilterBindings(filters[2]!);
    expect(Array.isArray(daterange.placeholder)).toBe(true);
  });

  test("filter.props override defaults", () => {
    const f: CrudPageFilter = {
      field: "x",
      type: "input",
      props: { size: "large", disabled: true },
    };
    const { getFilterBindings } = setup({ filters: [f] });
    const bindings = getFilterBindings(f);
    expect(bindings.size).toBe("large");
    expect(bindings.disabled).toBe(true);
  });

  test("toggleFilter updates enabled state", () => {
    const { enabledFilters, toggleFilter } = setup({ filters });
    toggleFilter("status", false);
    expect(enabledFilters["status"]).toBe(false);
  });
});

describe("useCrudPageFilter — button props", () => {
  test("defaults to primary query and outline reset", () => {
    const { queryButtonProps, resetButtonProps } = setup();
    expect(queryButtonProps.value.variant).toBe("primary");
    expect(resetButtonProps.value.variant).toBe("outline");
    expect(queryButtonProps.value.text).toBe("查询");
  });
});

describe("useCrudPageFilter — query and reset", () => {
  test("handleQuery emits query with page reset and active values", () => {
    const modelValue = { name: "zhang", status: "a", note: "" };
    const { handleQuery, events, internalPage } = setup({ filters, modelValue });
    handleQuery();
    expect(events[0]).toEqual(["update:modelValue", modelValue]);
    expect(events[1]).toEqual(["query", { page: 1, pageSize: 20, name: "zhang", status: "a" }]);
    expect(events[2]).toEqual(["change", { page: 1, pageSize: 20 }]);
    expect(internalPage.value).toBe(1);
  });

  test("query excludes values of checkbox filters that are disabled", () => {
    const modelValue = { name: "zhang", status: "a" };
    const { handleQuery, events, toggleFilter } = setup({ filters, modelValue });
    toggleFilter("status", false);
    handleQuery();
    const queryEvent = events.find((e) => e[0] === "query");
    expect(queryEvent![1]).toEqual({ page: 1, pageSize: 20, name: "zhang" });
  });

  /**
   * `pageSize` 是组件 prop（`number` 类型），`0` / `NaN` / 负数全部合法，而
   * `query` 事件的载荷就是消费方拿去请求后端的参数 —— `?? 20` 只兜
   * `null` / `undefined`，坏值会原样进 `pageSize: 0`（后端 500 或返回全量）。
   * 与 `useCrudPage.buildParams` / `use-table-data-pipeline.effectivePageSize`
   * 同口径钳制到 ≥1。
   */
  test("degenerate pageSize never reaches the query payload", () => {
    for (const bad of [0, Number.NaN, -5, 2.7]) {
      const { handleQuery, events } = setup({ pageSize: bad });
      handleQuery();
      const queryEvent = events.find((e) => e[0] === "query");
      const payload = queryEvent![1] as { pageSize: number };
      expect(payload.pageSize).toBeGreaterThanOrEqual(1);
      expect(Number.isInteger(payload.pageSize)).toBe(true);
    }
  });

  test("handleReset clears values and resets enabled state", () => {
    const modelValue = { name: "zhang", status: "a" };
    const { handleReset, events, filterValues, enabledFilters, toggleFilter } = setup({
      filters,
      modelValue,
    });
    filterValues["name"] = "zhang";
    toggleFilter("status", false);
    handleReset();
    expect(filterValues["name"]).toBeUndefined();
    expect(filterValues["status"]).toBeUndefined();
    expect(enabledFilters["status"]).toBe(true);
    expect(events.some((e) => e[0] === "reset")).toBe(true);
    expect(events.some((e) => e[0] === "query")).toBe(true);
  });

  test("handleReset 的快照覆盖所有已声明筛选字段（含从未赋值的）", () => {
    const { handleReset, events } = setup({
      filters: [
        { field: "name", type: "input" },
        { field: "created", type: "daterange" },
      ],
      // created 从未出现在 v-model 中
      modelValue: { name: "zhang" },
    });
    handleReset();
    const upd = events.find((e) => e[0] === "update:modelValue");
    expect(Object.keys((upd?.[1] ?? {}) as object).sort()).toEqual(["created", "name"]);
  });
});

describe("useCrudPageFilter — watchers", () => {
  test("deep modelValue changes sync into filterValues", async () => {
    const { filterValues, props } = setup({ filters, modelValue: {} });
    props.modelValue = { name: "wang" };
    await nextTick();
    expect(filterValues["name"]).toBe("wang");
  });

  test("清空外部 modelValue 会清掉内部残留值（不只是合并）", async () => {
    const { filterValues, props } = setup({ filters, modelValue: { name: "wang", status: "a" } });
    expect(filterValues["name"]).toBe("wang");

    props.modelValue = {};
    await nextTick();
    // 合并式同步会让旧值残留，父级清空 v-model 后表单看起来没被重置
    expect(filterValues["name"]).toBeUndefined();
    expect(filterValues["status"]).toBeUndefined();
  });

  test("外部删掉单个字段时该字段同步消失，其余字段保留", async () => {
    const { filterValues, props } = setup({ filters, modelValue: { name: "wang", status: "a" } });
    props.modelValue = { name: "wang" };
    await nextTick();
    expect(filterValues["name"]).toBe("wang");
    expect(filterValues["status"]).toBeUndefined();
  });

  test("动态移除筛选项后，query 不再携带已删除字段的值", async () => {
    const { props, handleQuery, events, enabledFilters } = setup({
      filters: [
        { field: "name", type: "input" },
        { field: "status", type: "input" },
      ],
      modelValue: { name: "a", status: "b" },
    });
    props.filters = [{ field: "name", type: "input" }];
    await nextTick();
    handleQuery();

    const query = events.find((e) => e[0] === "query");
    expect(query?.[1]).toEqual({ page: 1, pageSize: 20, name: "a" });
    expect(Object.keys(enabledFilters)).toEqual(["name"]);
  });
});
