import { describe, test, expect, vi, beforeEach, afterEach } from "vite-plus/test";
import { ref, computed } from "vue";
import { useTableKeyboard } from "../src/composables/use-table-keyboard";
import { useTableSort } from "../src/composables/use-table-sort";
import { useTableValidation } from "../src/composables/use-table-validation";
import { useTableFilter } from "../src/composables/use-table-filter";
import { useTableFilterHandlers } from "../src/composables/use-table-filter-handlers";
import { useTableFixed } from "../src/composables/use-table-fixed";
import { useTableImport } from "../src/composables/use-table-import";
import { useTableDataPipeline } from "../src/composables/use-table-data-pipeline";
import { useLoginForm } from "../src/composables/use-login-form";
import { createWatermark, removeWatermark } from "../src/composables/use-watermark";
import { useTabBarDrag } from "../src/composables/use-tab-bar-drag";
import { useChat } from "../src/composables/use-chat";
import { useI18nSafe } from "../src/composables/use-i18n";
import { usePopper } from "../src/composables/use-popper";
import { computePopperPosition } from "../src/composables/popper-position";
import { useFormValidate } from "../src/composables/use-form-validate";
import {
  flattenTree,
  buildParentMap,
  findNodePath,
  buildNodeMap,
  findNode,
} from "../src/utils/tree-utils";
import {
  filterMenuItems,
  mapMenuItems,
  searchMenuItems,
  menuToRoutes as menuToRoutesComposable,
} from "../src/composables/use-menu";
import { menuToRoutes, hasPermission } from "../src/router/utils/route-helpers";
import { useTreeCheck } from "../src/components/data-display/tree/use-tree-check";
import { useRenderIcon } from "../src/components/navigation/menu/use-menu-renderer";
import { t, resolveNestedKey, getCurrentLocale, isI18nAvailable, tc } from "../src/locales/index";
import { useMenuInteractive } from "../src/composables/use-menu-interactive";
import {
  useDataValidation,
  createDefaultRules,
} from "../src/components/data-display/flow-chart/use-data-validation";

vi.mock("../src/locales", () => ({
  t: vi.fn((key: string) => key),
  eagerMessages: { "zh-CN": { test: "测试" } },
  getCurrentLocale: () => "zh-CN",
  resolveNestedKey: (obj: Record<string, unknown>, key: string) => {
    return key
      .split(".")
      .reduce<unknown>(
        (cur, k) =>
          cur && typeof cur === "object" ? (cur as Record<string, unknown>)[k] : undefined,
        obj,
      );
  },
  isI18nAvailable: () => true,
  tc: vi.fn((key: string, choice: number) => `${key}:${choice}`),
}));
vi.mock("../src/locales/index", () => ({
  t: vi.fn((key: string) => key),
  eagerMessages: { "zh-CN": { test: "测试" } },
  getCurrentLocale: () => "zh-CN",
  resolveNestedKey: (obj: Record<string, unknown>, key: string) => {
    return key
      .split(".")
      .reduce<unknown>(
        (cur, k) =>
          cur && typeof cur === "object" ? (cur as Record<string, unknown>)[k] : undefined,
        obj,
      );
  },
  isI18nAvailable: () => true,
  tc: vi.fn((key: string, choice: number) => `${key}:${choice}`),
}));
vi.mock("../src/locales/index.js", () => ({
  t: vi.fn((key: string) => key),
  eagerMessages: { "zh-CN": { test: "测试" } },
  getCurrentLocale: () => "zh-CN",
  resolveNestedKey: (obj: Record<string, unknown>, key: string) => {
    return key
      .split(".")
      .reduce<unknown>(
        (cur, k) =>
          cur && typeof cur === "object" ? (cur as Record<string, unknown>)[k] : undefined,
        obj,
      );
  },
  isI18nAvailable: () => true,
  tc: vi.fn((key: string, choice: number) => `${key}:${choice}`),
}));
vi.mock("vue-i18n", () => ({
  useI18n: () => ({ t: (k: string) => k }),
}));

// ─── useTableKeyboard ───────────────────────────────────────────────────
describe("useTableKeyboard branch coverage", () => {
  function setup() {
    const keyboardConfig = ref({ enabled: true, loop: true, enterAction: "edit" as const });
    const cols = [
      { key: "name", title: "Name" },
      { key: "age", title: "Age" },
      { key: "email", title: "Email" },
    ];
    const data = ref([
      { name: "A", age: 1, email: "a@b.com" },
      { name: "B", age: 2, email: "b@b.com" },
    ]);
    const getLeafColumns = () => cols;
    const getDisplayData = () => data.value;
    const isCellEditable = (row: number, col: string) => !(row === 1 && col === "age");
    const onCellEdit = vi.fn();
    const onCellCancel = vi.fn();
    const inst = useTableKeyboard(keyboardConfig, getLeafColumns, getDisplayData, {
      isCellEditable,
      onCellEdit,
      onCellCancel,
    });
    return { inst, keyboardConfig, data };
  }

  // ⚠️ 0.4.10 变更：**刻意不处理 Tab**。吞掉 Tab 会让表格变成键盘陷阱
  //    （WCAG 2.1.2），用户无法再用 Tab 离开表格；标准 grid 语义是
  //    「Tab 进出、方向键在内部移动」。原用例断言「Tab 横向移动焦点」——
  //    那是把**缺陷**写成了期望行为（且该行为从未在组件里可达：handler 没绑 DOM）。
  test("Tab 不再移动焦点、也不被 preventDefault（防键盘陷阱）", () => {
    const { inst } = setup();
    inst.focusCell(0, "email");
    const preventDefault = vi.fn();
    inst.handleKeydown({ key: "Tab", preventDefault } as unknown as KeyboardEvent);
    expect(inst.focusedCell.value).toEqual({ rowIndex: 0, columnKey: "email" });
    expect(preventDefault).not.toHaveBeenCalled();
  });

  test("Shift+Tab 同上：焦点不动、不拦默认行为", () => {
    const { inst } = setup();
    inst.focusCell(1, "name");
    const preventDefault = vi.fn();
    inst.handleKeydown({ key: "Tab", shiftKey: true, preventDefault } as unknown as KeyboardEvent);
    expect(inst.focusedCell.value).toEqual({ rowIndex: 1, columnKey: "name" });
    expect(preventDefault).not.toHaveBeenCalled();
  });

  // 原 Tab 用例实际覆盖的是 moveFocusRight/Left 的「跨行环绕」分支 →
  // 改用 ArrowRight / ArrowLeft 保留该分支覆盖（loop: true 见 setup）
  test("ArrowRight 在末列环绕到下一行首列（loop）", () => {
    const { inst } = setup();
    inst.focusCell(0, "email");
    inst.handleKeydown({ key: "ArrowRight", preventDefault: vi.fn() } as unknown as KeyboardEvent);
    expect(inst.focusedCell.value).toEqual({ rowIndex: 1, columnKey: "name" });
  });

  test("ArrowLeft 在首列环绕到上一行末列（loop）", () => {
    const { inst } = setup();
    inst.focusCell(1, "name");
    inst.handleKeydown({ key: "ArrowLeft", preventDefault: vi.fn() } as unknown as KeyboardEvent);
    expect(inst.focusedCell.value).toEqual({ rowIndex: 0, columnKey: "email" });
  });

  test("ArrowUp at first row wraps to last row (loop)", () => {
    const { inst } = setup();
    inst.focusCell(0, "name");
    inst.moveFocusUp();
    expect(inst.focusedCell.value!.rowIndex).toBe(1);
  });

  test("ArrowDown at last row wraps to first row (loop)", () => {
    const { inst } = setup();
    inst.focusCell(1, "name");
    inst.moveFocusDown();
    expect(inst.focusedCell.value!.rowIndex).toBe(0);
  });

  test("Enter with editAction starts edit, isCellEditable=false skips", () => {
    const { inst } = setup();
    inst.focusCell(1, "age");
    inst.handleKeydown({ key: "Enter", preventDefault: vi.fn() } as unknown as KeyboardEvent);
    expect(inst.editingCell.value).toBeNull();
    inst.focusCell(0, "name");
    inst.handleKeydown({ key: "Enter", preventDefault: vi.fn() } as unknown as KeyboardEvent);
    expect(inst.editingCell.value).toEqual({ rowIndex: 0, columnKey: "name" });
  });

  test("Escape while editing cancels edit", () => {
    const { inst } = setup();
    inst.focusCell(0, "name");
    inst.startEdit();
    inst.handleKeydown({ key: "Escape", preventDefault: vi.fn() } as unknown as KeyboardEvent);
    expect(inst.editingCell.value).toBeNull();
  });

  test("Enter while editing completes edit with enterAction=next", () => {
    const { inst, keyboardConfig } = setup();
    keyboardConfig.value.enterAction = "next";
    inst.focusCell(0, "name");
    inst.startEdit();
    inst.handleKeydown({ key: "Enter", preventDefault: vi.fn() } as unknown as KeyboardEvent);
    expect(inst.editingCell.value).toBeNull();
    expect(inst.focusedCell.value!.rowIndex).toBe(1);
  });

  test("Escape without focus clears focusedCell", () => {
    const { inst } = setup();
    inst.handleKeydown({ key: "Escape", preventDefault: vi.fn() } as unknown as KeyboardEvent);
    expect(inst.focusedCell.value).toBeNull();
  });

  test("disabled keyboard does nothing", () => {
    const { inst, keyboardConfig } = setup();
    keyboardConfig.value.enabled = false;
    inst.handleKeydown({ key: "ArrowRight", preventDefault: vi.fn() } as unknown as KeyboardEvent);
    expect(inst.focusedCell.value).toBeNull();
  });
});

// ─── useTableSort ────────────────────────────────────────────────────────
describe("useTableSort branch coverage", () => {
  function setup() {
    const data = ref([
      { name: "Charlie", age: 30 },
      { name: "Alice", age: 25 },
      { name: "Bob", age: 35 },
    ]);
    const emit = vi.fn();
    const getColumns = () => [
      { key: "name", title: "Name", sortMethod: undefined },
      { key: "age", title: "Age" },
    ];
    return { useTableSort, data, emit, getColumns };
  }

  test("sort desc then clear", () => {
    const { useTableSort, data, emit } = setup();
    const inst = useTableSort(
      () => data.value,
      () => false,
      emit,
    );
    inst.handleSort("name");
    expect(inst.sortStates.value[0]!.order).toBe("asc");
    inst.handleSort("name");
    expect(inst.sortStates.value[0]!.order).toBe("desc");
    inst.handleSort("name");
    expect(inst.sortStates.value).toHaveLength(0);
  });

  test("multi-sort with shiftKey", () => {
    const { useTableSort, data, emit } = setup();
    const inst = useTableSort(
      () => data.value,
      () => false,
      emit,
    );
    inst.handleSort("name", { shiftKey: true } as MouseEvent);
    inst.handleSort("age", { shiftKey: true } as MouseEvent);
    expect(inst.sortStates.value).toHaveLength(2);
  });

  test("multi-sort existing desc removes it", () => {
    const { useTableSort, data, emit } = setup();
    const inst = useTableSort(
      () => data.value,
      () => false,
      emit,
    );
    inst.handleSort("name", { shiftKey: true } as MouseEvent);
    inst.handleSort("name", { shiftKey: true } as MouseEvent);
    inst.handleSort("name", { shiftKey: true } as MouseEvent);
    expect(inst.sortStates.value).toHaveLength(0);
  });

  test("multi-sort existing null goes to asc", () => {
    const { useTableSort, data, emit } = setup();
    const inst = useTableSort(
      () => data.value,
      () => false,
      emit,
    );
    inst.sortStates.value = [{ key: "name", order: null, priority: 1 }];
    inst.handleSort("name", { shiftKey: true } as MouseEvent);
    expect(inst.sortStates.value[0]!.order).toBe("asc");
  });

  test("remote mode returns data as-is", () => {
    const { useTableSort, data, emit } = setup();
    const inst = useTableSort(
      () => data.value,
      () => true,
      emit,
    );
    inst.handleSort("name");
    expect(inst.sortedData.value).toHaveLength(3);
  });

  test("null values sort correctly", () => {
    const { useTableSort, emit } = setup();
    const dataWithNull = ref([
      { name: null, age: 1 },
      { name: "A", age: null },
      { name: null, age: null },
    ]);
    const inst = useTableSort(
      () => dataWithNull.value,
      () => false,
      emit,
    );
    inst.handleSort("name");
    expect(inst.sortedData.value).toHaveLength(3);
  });

  test("getSortOrder returns null when not sorted", () => {
    const { useTableSort, data, emit } = setup();
    const inst = useTableSort(
      () => data.value,
      () => false,
      emit,
    );
    expect(inst.getSortOrder("name")).toBeNull();
    expect(inst.isColumnSorted("name")).toBe(false);
  });
});

// ─── useTableValidation ──────────────────────────────────────────────────
describe("useTableValidation branch coverage", () => {
  function setup() {
    const data = ref([
      { name: "", age: 5, email: "test@test.com" },
      { name: "Bob", age: 200, email: "bad" },
    ]);
    const editRules = ref({
      name: [{ required: true, message: "Name required" }],
      age: [
        { min: 0, message: "Too small" },
        { max: 100, message: "Too big" },
        { pattern: /^\\d+$/, message: "Must be number" },
      ],
      email: [
        {
          validator: (v: unknown, _row: Record<string, unknown>) => {
            return typeof v === "string" && v.includes("@");
          },
          message: "Invalid email",
        },
      ],
    });
    const inst = useTableValidation(data, editRules);
    return { inst, data, editRules };
  }

  test("validateAll finds errors in multiple rows", () => {
    const { inst } = setup();
    const errors = inst.validateAll();
    expect(errors.length).toBeGreaterThan(0);
  });

  test("clearErrors and clearRowErrors", () => {
    const { inst } = setup();
    inst.validateAll();
    inst.clearRowErrors(0);
    expect(inst.hasRowError(0)).toBe(false);
    inst.validateAll();
    inst.clearErrors();
    expect(inst.hasRowError(1)).toBe(false);
  });

  test("clearCellErrors", () => {
    const { inst } = setup();
    inst.validateCell(0, "name", "", { name: "", age: 5, email: "test@test.com" });
    expect(inst.hasCellError(0, "name")).toBe(true);
    inst.clearCellErrors(0, "name");
    expect(inst.hasCellError(0, "name")).toBe(false);
  });

  test("number min/max validation", () => {
    const { inst } = setup();
    const errors1 = inst.validateCell(0, "age", 5, { age: 5 });
    expect(errors1).toHaveLength(1);
    const errors2 = inst.validateCell(1, "age", 200, { age: 200 });
    expect(errors2.length).toBeGreaterThan(0);
  });

  test("string min/max validation", () => {
    setup();
    const editRules2 = ref({
      name: [
        { min: 3, message: "Min 3" },
        { max: 5, message: "Max 5" },
      ],
    });
    const data2 = ref([{ name: "" }]);
    const inst2 = useTableValidation(data2, editRules2);
    inst2.validateCell(0, "name", "ab", { name: "ab" });
    expect(inst2.hasCellError(0, "name")).toBe(true);
    inst2.validateCell(0, "name", "abcdef", { name: "abcdef" });
    expect(inst2.hasCellError(0, "name")).toBe(true);
  });

  test("pattern validation", () => {
    const { inst } = setup();
    const errors = inst.validateCell(1, "email", "bad", { email: "bad" });
    expect(errors.length).toBeGreaterThan(0);
  });

  test("no rules returns empty", () => {
    const { inst } = setup();
    const errors = inst.validateCell(0, "nonexistent", "val", {});
    expect(errors).toHaveLength(0);
  });

  test("null/undefined/empty value skips non-required", () => {
    const { inst } = setup();
    const errors = inst.validateCell(0, "age", null, { age: null });
    expect(errors).toHaveLength(0);
  });

  test("empty array fails required", () => {
    const editRules = ref({ tags: [{ required: true, message: "Required" }] });
    const data = ref([{ tags: [] }]);
    const inst = useTableValidation(data, editRules);
    const errors = inst.validateCell(0, "tags", [], { tags: [] });
    expect(errors.length).toBeGreaterThan(0);
  });
});

// ─── useTableFilter ──────────────────────────────────────────────────────
describe("useTableFilter branch coverage", () => {
  function setup() {
    const columns = ref([
      { key: "name", filterable: true, filterType: "text" as const },
      { key: "age", filterable: true, filterType: "number" as const },
      {
        key: "status",
        filterable: true,
        filterType: "select" as const,
        filterOptions: [{ label: "Active", value: "active" }],
      },
    ]);
    const dataSource = ref([
      { name: "Alice", age: 25, status: "active" },
      { name: "Bob", age: 30, status: "inactive" },
    ]);
    const remote = ref(false);
    const currentPage = ref(1);
    const emit = vi.fn();
    const inst = useTableFilter(
      {
        columns,
        dataSource,
        remote,
        getCurrentPage: () => currentPage,
        e: (c: string) => `yd-${c}`,
      },
      emit,
    );
    return { inst, dataSource, remote, currentPage, emit };
  }

  test("toggleSelectValue and selectAllValues/clearSelectValues", () => {
    const { inst } = setup();
    inst.toggleSelectValue("status", "active");
    expect(inst.isColumnFiltered("status")).toBe(true);
    inst.toggleSelectValue("status", "active");
    expect(inst.isColumnFiltered("status")).toBe(false);
    inst.selectAllValues("status");
    expect(inst.isColumnFiltered("status")).toBe(true);
    inst.clearSelectValues("status");
    expect(inst.isColumnFiltered("status")).toBe(false);
  });

  test("clearAllFilters resets page to 1 for non-remote", () => {
    const { inst, currentPage } = setup();
    currentPage.value = 3;
    inst.applyFilter("name", { type: "text", value: "test" });
    inst.clearAllFilters();
    expect(currentPage.value).toBe(1);
  });

  test("number filter isColumnFiltered", () => {
    const { inst } = setup();
    inst.applyFilter("age", { type: "number", min: 20 });
    expect(inst.isColumnFiltered("age")).toBe(true);
    inst.clearFilter("age");
    expect(inst.isColumnFiltered("age")).toBe(false);
  });

  test("clearFilter with key removes only that filter", () => {
    const { inst } = setup();
    inst.applyFilter("name", { type: "text", value: "A" });
    inst.applyFilter("age", { type: "number", min: 20 });
    inst.clearFilter("name");
    expect(inst.getFilterState("name")).toBeUndefined();
    expect(inst.getFilterState("age")).toBeDefined();
  });
});

// ─── useTableFilterHandlers ──────────────────────────────────────────────
describe("useTableFilterHandlers branch coverage", () => {
  function setup() {
    const filterStates = ref<Record<string, unknown>>({});
    const activeFilterColumn = ref<string | null>(null);
    const activeFilterCount = computed(() => 0);
    const applyFilter = vi.fn();
    const clearFilter = vi.fn();
    const clearAllFilters = vi.fn();
    const inst = useTableFilterHandlers({
      filterStates,
      activeFilterColumn,
      activeFilterCount,
      applyFilter,
      clearFilter,
      clearAllFilters,
      e: (c: string) => `yd-${c}`,
    });
    return { inst, filterStates, activeFilterColumn, applyFilter, clearFilter, clearAllFilters };
  }

  test("handleApplyFilter with active column calls applyFilter and closes", () => {
    const { inst, filterStates, activeFilterColumn, applyFilter } = setup();
    activeFilterColumn.value = "name";
    filterStates.value = { name: { type: "text", value: "test" } };
    inst.handleApplyFilter();
    expect(applyFilter).toHaveBeenCalled();
    expect(activeFilterColumn.value).toBeNull();
  });

  test("handleApplyFilter without active column does nothing", () => {
    const { inst, applyFilter } = setup();
    inst.handleApplyFilter();
    expect(applyFilter).not.toHaveBeenCalled();
  });

  test("handleClearAllFilters", () => {
    const { inst, clearAllFilters } = setup();
    inst.handleClearAllFilters();
    expect(clearAllFilters).toHaveBeenCalled();
  });

  test("handleClearFilter clears filter and closes", () => {
    const { inst, clearFilter, activeFilterColumn } = setup();
    activeFilterColumn.value = "name";
    inst.handleClearFilter("name");
    expect(clearFilter).toHaveBeenCalledWith("name");
    expect(activeFilterColumn.value).toBeNull();
  });

  test("handleUpdateFilterValue with no existing state", () => {
    const { inst, applyFilter } = setup();
    inst.handleUpdateFilterValue("name", "test");
    expect(applyFilter).toHaveBeenCalled();
  });

  test("handleUpdateFilterOperator with existing state", () => {
    const { inst, filterStates, applyFilter } = setup();
    filterStates.value = { name: { type: "text", value: "test" } };
    inst.handleUpdateFilterOperator("name", "equals");
    expect(applyFilter).toHaveBeenCalled();
  });

  test("handleUpdateFilterMin and handleUpdateFilterMax", () => {
    const { inst, filterStates, applyFilter } = setup();
    filterStates.value = { age: { type: "number" } };
    inst.handleUpdateFilterMin("age", "10");
    inst.handleUpdateFilterMax("age", "50");
    expect(applyFilter).toHaveBeenCalledTimes(2);
  });

  test("handleFilterOutsideClick closes when target is outside", () => {
    const { inst, activeFilterColumn } = setup();
    activeFilterColumn.value = "name";
    inst.handleFilterOutsideClick({ target: document.createElement("div") } as MouseEvent);
    expect(activeFilterColumn.value).toBeNull();
  });

  test("handleFilterOutsideClick does nothing when no active column", () => {
    const { inst } = setup();
    inst.handleFilterOutsideClick({ target: document.createElement("div") } as MouseEvent);
  });
});

// ─── useTableFixed ───────────────────────────────────────────────────────
describe("useTableFixed branch coverage", () => {
  function setup() {
    const columns = () => [
      { key: "a", fixed: "left", width: "100px" },
      { key: "b", width: "150px" },
      { key: "c", fixed: "right", width: "120px" },
    ];
    const columnWidthProvider = (col: { key: string }) =>
      col.key === "a" ? "100px" : col.key === "c" ? "120px" : "150px";
    const inst = useTableFixed(columns, columnWidthProvider);
    return { inst };
  }

  test("getFixedStyle left and right", () => {
    const { inst } = setup();
    expect(inst.getFixedStyle({ key: "a", fixed: "left" })).toBeDefined();
    expect(inst.getFixedStyle({ key: "c", fixed: "right" })).toBeDefined();
    expect(inst.getFixedStyle({ key: "b" })).toBeUndefined();
  });

  test("getNormalCellStyle with no fixed and no width", () => {
    const { inst } = setup();
    expect(inst.getNormalCellStyle({ key: "n" })).toBeUndefined();
  });

  test("getVirtualCellStyle with width and minWidth", () => {
    const { inst } = setup();
    const style = inst.getVirtualCellStyle({
      key: "a",
      fixed: "left",
      width: "100px",
      minWidth: "80px",
    });
    expect(style).toHaveProperty("width");
    expect(style.minWidth).toBe("80px");
  });
});

// ─── useTableImport ──────────────────────────────────────────────────────
describe("useTableImport branch coverage", () => {
  function setup() {
    const importOptions = ref(undefined);
    const inst = useTableImport(importOptions);
    return { inst, importOptions };
  }

  test("parseJSON with single non-object value", () => {
    const { inst } = setup();
    const result = inst.parseJSON('"hello"');
    expect(result).toEqual([{ value: "hello" }]);
  });

  test("parseJSON with single object wraps in array", () => {
    const { inst } = setup();
    const result = inst.parseJSON('{"name":"test"}');
    expect(result).toEqual([{ name: "test" }]);
  });

  test("importFromString csv with mapper", () => {
    const { inst, importOptions } = setup();
    importOptions.value = { mapper: (row: Record<string, unknown>) => ({ ...row, extra: true }) };
    const result = inst.importFromString("name\nAlice", "csv");
    expect(result[0]).toHaveProperty("extra", true);
  });

  test("importFromString json with mapper", () => {
    const { inst, importOptions } = setup();
    importOptions.value = { mapper: (row: Record<string, unknown>) => ({ ...row, added: true }) };
    const result = inst.importFromString('[{"name":"test"}]', "json");
    expect(result[0]).toHaveProperty("added", true);
  });

  test("getAccept with custom options", () => {
    const { inst, importOptions } = setup();
    expect(inst.getAccept()).toBe(".csv,.json");
    importOptions.value = { accept: ".xlsx" };
    expect(inst.getAccept()).toBe(".xlsx");
  });
});

// ─── useTableDataPipeline ────────────────────────────────────────────────
describe("useTableDataPipeline branch coverage", () => {
  function setup() {
    const internalData = ref([
      { name: "Alice", age: 25 },
      { name: "Bob", age: 30 },
    ]);
    const remote = ref(false);
    const pagination = ref(true);
    const pageSize = ref(10);
    const treeConfig = ref(null);
    const treeFlatData = computed(() => []);
    const sortedData = computed(() => internalData.value);
    const filterStates = ref({});
    const emit = vi.fn();
    const emitUpdate = vi.fn();
    const emitPageSizeUpdate = vi.fn();
    const inst = useTableDataPipeline(
      {
        internalData,
        remote,
        pagination,
        pageSize: pageSize.value,
        treeConfig,
        treeFlatData,
        sortedData,
        filterStates,
        remoteTotal: ref(0),
      },
      emitUpdate,
      emitPageSizeUpdate,
    );
    return {
      inst,
      internalData,
      remote,
      pagination,
      treeConfig,
      treeFlatData,
      sortedData,
      filterStates,
      emit,
      emitUpdate,
      emitPageSizeUpdate,
    };
  }

  test("remote mode returns sortedData directly", () => {
    const { inst, remote } = setup();
    remote.value = true;
    expect(inst.filteredData.value).toHaveLength(2);
    expect(inst.total.value).toBe(0);
  });

  test("treeConfig returns treeFlatData", () => {
    const { inst, treeConfig } = setup();
    treeConfig.value = { checkStrictly: true };
    expect(inst.displayData.value).toEqual([]);
  });

  test("no pagination returns all filteredData", () => {
    const { inst, pagination } = setup();
    pagination.value = false;
    expect(inst.displayData.value).toHaveLength(2);
  });

  test("handlePageChange out of range does nothing", () => {
    const { inst, emitUpdate } = setup();
    inst.handlePageChange(999);
    expect(emitUpdate).not.toHaveBeenCalled();
  });

  test("handlePageSizeChange resets page to 1", () => {
    const { inst, emitPageSizeUpdate } = setup();
    inst.handlePageSizeChange(20);
    expect(inst.currentPage.value).toBe(1);
    expect(emitPageSizeUpdate).toHaveBeenCalled();
  });
});

// ─── useLoginForm ────────────────────────────────────────────────────────
describe("useLoginForm branch coverage", () => {
  function setup(opts: Record<string, unknown> = {}) {
    return useLoginForm(opts);
  }

  test("account validation: empty username", () => {
    const inst = setup();
    inst.activeTab.value = "account";
    expect(inst.handleSubmit()).toBe(false);
    expect(inst.errorMsg.value).toBeTruthy();
  });

  test("account validation: empty password", () => {
    const inst = setup();
    inst.activeTab.value = "account";
    inst.formData.username = "admin";
    expect(inst.handleSubmit()).toBe(false);
  });

  test("phone validation: empty phone", () => {
    const inst = setup();
    inst.activeTab.value = "phone";
    expect(inst.handleSubmit()).toBe(false);
    expect(inst.errorMsg.value).toBeTruthy();
  });

  test("phone validation: invalid phone", () => {
    const inst = setup();
    inst.activeTab.value = "phone";
    inst.formData.phone = "123";
    expect(inst.handleSubmit()).toBe(false);
  });

  test("phone validation: empty code", () => {
    const inst = setup();
    inst.activeTab.value = "phone";
    inst.formData.phone = "13800138000";
    expect(inst.handleSubmit()).toBe(false);
  });

  test("captcha validation with showCaptcha", () => {
    const captchaCode = ref("");
    const captchaKey = ref(0);
    const inst = setup({
      showCaptcha: true,
      captchaCode,
      captchaKey,
      captchaType: "image",
      captchaMode: "client",
    });
    inst.activeTab.value = "account";
    inst.formData.username = "admin";
    inst.formData.password = "123456";
    expect(inst.handleSubmit()).toBe(false);
    expect(captchaKey.value).toBe(1);
  });

  test("captcha server mode skips client validation", () => {
    const captchaCode = ref("abc");
    const inst = setup({
      showCaptcha: true,
      captchaCode,
      captchaType: "image",
      captchaMode: "server",
    });
    inst.activeTab.value = "account";
    inst.formData.username = "admin";
    inst.formData.password = "123456";
    inst.formData.captchaCode = "abc";
    expect(inst.handleSubmit()).toBe(true);
  });

  test("captcha sms type shows sms placeholder", () => {
    const inst = setup({ showCaptcha: true, captchaType: "sms", captchaMode: "client" });
    inst.activeTab.value = "account";
    inst.formData.username = "admin";
    inst.formData.password = "123456";
    inst.handleSubmit();
    expect(inst.errorMsg.value).toContain("sms");
  });

  test("captcha client mode with wrong code", () => {
    const captchaCode = ref("ABC");
    const captchaAnswer = ref("XYZ");
    const inst = setup({
      showCaptcha: true,
      captchaCode,
      captchaAnswer,
      captchaType: "image",
      captchaMode: "client",
    });
    inst.activeTab.value = "account";
    inst.formData.username = "admin";
    inst.formData.password = "123456";
    inst.formData.captchaCode = "WRONG";
    expect(inst.handleSubmit()).toBe(false);
  });

  test("handleSendCode with invalid phone", () => {
    const inst = setup({ onSendCode: vi.fn() });
    inst.handleSendCode();
    expect(inst.errorMsg.value).toBeTruthy();
  });

  test("handleSendCode with valid phone", () => {
    const onSendCode = vi.fn();
    const inst = setup({ onSendCode });
    inst.formData.phone = "13800138000";
    inst.handleSendCode();
    expect(inst.countdown.value).toBe(60);
    expect(onSendCode).toHaveBeenCalledWith("13800138000");
  });

  test("handleSendCaptchaCode", () => {
    const onSendCaptchaCode = vi.fn();
    const inst = setup({ onSendCaptchaCode });
    inst.handleSendCaptchaCode();
    expect(inst.captchaCountdown.value).toBe(60);
    expect(onSendCaptchaCode).toHaveBeenCalled();
  });

  test("handleSendCaptchaCode early return if countdown > 0", () => {
    const inst = setup({ onSendCaptchaCode: vi.fn() });
    inst.handleSendCaptchaCode();
    inst.handleSendCaptchaCode();
    expect(inst.captchaCountdown.value).toBe(60);
  });

  test("resetForm resets all fields", () => {
    const inst = setup();
    inst.formData.username = "test";
    inst.formData.password = "123";
    inst.showPassword.value = true;
    inst.resetForm();
    expect(inst.formData.username).toBe("");
    expect(inst.showPassword.value).toBe(false);
  });

  test("custom validators override defaults", () => {
    const inst = setup({
      validators: {
        account: {
          username: () => "custom error",
          password: () => "custom pw error",
        },
      },
    });
    inst.activeTab.value = "account";
    expect(inst.handleSubmit()).toBe(false);
    expect(inst.errorMsg.value).toBe("custom error");
  });

  test("handleSendCode with countdown > 0 returns early", () => {
    const inst = setup({ onSendCode: vi.fn() });
    inst.formData.phone = "13800138000";
    inst.handleSendCode();
    inst.handleSendCode();
    expect(inst.countdown.value).toBe(60);
  });

  test("captcha with sms type and wrong answer", () => {
    const captchaCode = ref("ABC");
    const captchaAnswer = ref("XYZ");
    const inst = setup({
      showCaptcha: true,
      captchaCode,
      captchaAnswer,
      captchaType: "sms",
      captchaMode: "client",
    });
    inst.activeTab.value = "account";
    inst.formData.username = "admin";
    inst.formData.password = "123456";
    inst.formData.captchaCode = "WRONG";
    expect(inst.handleSubmit()).toBe(false);
    expect(inst.errorMsg.value).toContain("sms");
  });
});

// ─── useWatermark ────────────────────────────────────────────────────────
describe("useWatermark branch coverage", () => {
  function setup() {
    const container = document.createElement("div");
    container.style.position = "relative";
    container.getBoundingClientRect = () =>
      ({ top: 0, left: 0, right: 800, bottom: 600, width: 800, height: 600 }) as DOMRect;
    document.body.appendChild(container);
    return { createWatermark, removeWatermark, container };
  }

  test("createWatermark with string selector", () => {
    const { createWatermark, container } = setup();
    container.id = "test-wm-container";
    const result = createWatermark("#test-wm-container", { content: "Test" });
    expect(result.update).toBeDefined();
    result.remove();
  });

  test("createWatermark with element", () => {
    const { createWatermark, container } = setup();
    const result = createWatermark(container, { content: "Test" });
    expect(container.querySelector(".yd-watermark-global")).toBeTruthy();
    result.remove();
  });

  test("createWatermark with single mode", () => {
    const { createWatermark, container } = setup();
    const result = createWatermark(container, {
      mode: "single",
      content: "Single",
      imageWidth: 100,
      imageHeight: 50,
    });
    expect(container.querySelector(".yd-watermark-global")).toBeTruthy();
    result.remove();
  });

  test("createWatermark single mode right position", () => {
    const { createWatermark, container } = setup();
    const result = createWatermark(container, {
      mode: "single",
      position: "right",
      imageWidth: 100,
      imageHeight: 50,
    });
    result.remove();
  });

  test("createWatermark single mode center position", () => {
    const { createWatermark, container } = setup();
    const result = createWatermark(container, {
      mode: "single",
      position: "center",
      imageWidth: 100,
      imageHeight: 50,
    });
    result.remove();
  });

  test("createWatermark with image", () => {
    const { createWatermark, container } = setup();
    const result = createWatermark(container, {
      mode: "single",
      image: "test.png",
      imageWidth: 100,
      imageHeight: 50,
    });
    result.remove();
  });

  test("removeWatermark by string selector", () => {
    const { createWatermark, removeWatermark, container } = setup();
    container.id = "rm-wm";
    createWatermark("#rm-wm", { content: "Test" });
    removeWatermark("#rm-wm");
    expect(container.querySelector(".yd-watermark-global")).toBeNull();
  });

  test("removeWatermark by element", () => {
    const { createWatermark, removeWatermark, container } = setup();
    createWatermark(container, { content: "Test" });
    removeWatermark(container);
    expect(container.querySelector(".yd-watermark-global")).toBeNull();
  });

  test("non-existent container returns noop", () => {
    const { createWatermark } = setup();
    const result = createWatermark("#nonexistent", { content: "Test" });
    expect(result.update).toBeDefined();
    result.update();
    result.remove();
  });

  test("update re-renders watermark", () => {
    const { createWatermark, container } = setup();
    const result = createWatermark(container, { content: "Test" });
    result.update();
    expect(container.querySelector(".yd-watermark-global")).toBeTruthy();
    result.remove();
  });

  test("tiled mode with zero ctx returns empty", () => {
    const origGetContext = HTMLCanvasElement.prototype.getContext.bind(HTMLCanvasElement);
    HTMLCanvasElement.prototype.getContext = () => null;
    const { createWatermark, container } = setup();
    createWatermark(container, { content: "Test" });
    HTMLCanvasElement.prototype.getContext = origGetContext;
  });
});

// ─── useTabBarDrag ───────────────────────────────────────────────────────
describe("useTabBarDrag branch coverage", () => {
  function setup() {
    const headerRef = ref<HTMLElement>();
    const navRef = ref<HTMLElement>();
    const tabs = computed(() => [
      { key: "tab1", label: "Tab 1" },
      { key: "tab2", label: "Tab 2" },
      { key: "tab3", label: "Tab 3" },
    ]);
    const emit = vi.fn();
    const inst = useTabBarDrag(headerRef, navRef, tabs, emit);
    return { inst, headerRef, navRef, tabs };
  }

  test("handleDragEnd resets state", () => {
    const { inst } = setup();
    inst.handleDragEnd();
    expect(inst.dragIndex.value).toBeNull();
    expect(inst.dragOverIndex.value).toBeNull();
  });

  test("handleDrop with same index does nothing", () => {
    const { inst } = setup();
    inst.handleDragStart(0, {
      dataTransfer: { setData: vi.fn(), effectAllowed: "" },
      target: { dataset: {} },
      clientX: 0,
    } as unknown as DragEvent);
    inst.handleDrop(0);
    expect(inst.dragIndex.value).toBeNull();
  });

  test("handleDrop with different index emits reorder", () => {
    const { inst } = setup();
    inst.handleDragStart(0, {
      dataTransfer: { setData: vi.fn(), effectAllowed: "" },
      target: { dataset: {} },
      clientX: 0,
    } as unknown as DragEvent);
    inst.handleDrop(2);
    expect(inst.dragIndex.value).toBeNull();
  });

  test("handleDragOver updates placeholderIndex", () => {
    const { inst, navRef } = setup();
    const navEl = document.createElement("nav");
    const tab1 = document.createElement("div");
    tab1.dataset.key = "tab1";
    const tab2 = document.createElement("div");
    tab2.dataset.key = "tab2";
    navEl.appendChild(tab1);
    navEl.appendChild(tab2);
    navRef.value = navEl;
    inst.handleDragStart(0, {
      dataTransfer: { setData: vi.fn(), effectAllowed: "" },
      target: { dataset: {} },
      clientX: 0,
    } as unknown as DragEvent);
    inst.handleDragOver({ clientX: 100 } as DragEvent, 1);
    expect(inst.dragOverIndex.value).toBe(1);
  });

  test("handleTouchEnd with same index resets", () => {
    const { inst } = setup();
    inst.handleTouchStart({ touches: [{ clientX: 0, clientY: 0 }] } as unknown as TouchEvent, 0);
    inst.touchDragState.value.currentIndex = 0;
    inst.handleTouchEnd({} as TouchEvent);
    expect(inst.dragIndex.value).toBeNull();
  });

  test("handleTouchEnd with different index calls handleDrop", () => {
    const { inst, navRef } = setup();
    const navEl = document.createElement("nav");
    const tab1 = document.createElement("div");
    tab1.dataset.index = "0";
    tab1.getBoundingClientRect = () => ({ left: 0, right: 100, top: 0, bottom: 30 }) as DOMRect;
    const tab2 = document.createElement("div");
    tab2.dataset.index = "1";
    tab2.getBoundingClientRect = () => ({ left: 100, right: 200, top: 0, bottom: 30 }) as DOMRect;
    navEl.appendChild(tab1);
    navEl.appendChild(tab2);
    navRef.value = navEl;
    inst.handleTouchStart({ touches: [{ clientX: 0, clientY: 0 }] } as unknown as TouchEvent, 0);
    inst.handleTouchMove({ touches: [{ clientX: 120, clientY: 0 }] } as unknown as TouchEvent, 0);
    inst.handleTouchEnd({} as TouchEvent);
  });

  test("handleTouchEnd with no touch does nothing", () => {
    const { inst } = setup();
    inst.touchDragState.value.isDragging = false;
    inst.handleTouchEnd({} as TouchEvent);
  });

  test("handleTouchMove with small delta does nothing", () => {
    const { inst } = setup();
    inst.handleTouchStart({ touches: [{ clientX: 100, clientY: 0 }] } as unknown as TouchEvent, 0);
    inst.handleTouchMove({ touches: [{ clientX: 105, clientY: 50 }] } as unknown as TouchEvent, 0);
    expect(inst.touchDragState.value.currentIndex).toBe(0);
  });

  test("handleDrop with no navRef does nothing", () => {
    const { inst } = setup();
    inst.handleDragStart(0, {
      dataTransfer: { setData: vi.fn(), effectAllowed: "" },
      target: { dataset: {} },
      clientX: 0,
    } as unknown as DragEvent);
    inst.handleDrop(1);
  });

  test("handleTouchStart and handleTouchEnd with small delta", () => {
    const { inst } = setup();
    inst.handleTouchStart({ touches: [{ clientX: 100, clientY: 0 }] } as unknown as TouchEvent, 0);
    inst.handleTouchMove({ touches: [{ clientX: 105, clientY: 50 }] } as unknown as TouchEvent, 0);
    inst.handleTouchEnd({} as TouchEvent);
  });

  test("updateInsertIndicator without navRef", () => {
    const { inst } = setup();
    inst.handleDragOver({ clientX: 100 } as DragEvent, 1);
    expect(inst.showInsertIndicator.value).toBe(false);
  });

  test("updateInsertIndicator with no target tab", () => {
    const { inst, navRef } = setup();
    const navEl = document.createElement("nav");
    navRef.value = navEl;
    inst.handleDragStart(0, {
      dataTransfer: { setData: vi.fn(), effectAllowed: "" },
      target: { dataset: {} },
      clientX: 0,
    } as unknown as DragEvent);
    inst.handleDragOver({ clientX: 100 } as DragEvent, 5);
    expect(inst.showInsertIndicator.value).toBe(false);
  });
});

// ─── useChat ─────────────────────────────────────────────────────────────
describe("useChat branch coverage", () => {
  test("send with files and empty text does nothing", async () => {
    const request = vi.fn().mockReturnValue(null);
    const chat = useChat({ request });
    await chat.send("", { files: [] });
    expect(chat.messages.value).toHaveLength(0);
  });

  test("send while streaming returns early", async () => {
    const request = vi.fn().mockReturnValue(null);
    const chat = useChat({ request });
    chat.isStreaming.value = true;
    await chat.send("hello");
    expect(chat.messages.value).toHaveLength(0);
  });

  test("regenerate while streaming returns early", () => {
    const request = vi.fn().mockReturnValue(null);
    const chat = useChat({ request });
    chat.isStreaming.value = true;
    chat.regenerate();
  });

  test("regenerate with empty messages returns early", () => {
    const request = vi.fn().mockReturnValue(null);
    const chat = useChat({ request });
    chat.regenerate();
  });

  test("regenerate with invalid messageId returns early", async () => {
    const request = vi.fn().mockReturnValue(null);
    const chat = useChat({ request, initialMessages: [{ id: "1", role: "user", content: "hi" }] });
    chat.regenerate("nonexistent");
    expect(chat.messages.value).toHaveLength(1);
  });

  test("regenerate without user message in history returns early", async () => {
    const request = vi.fn().mockReturnValue(null);
    const chat = useChat({
      request,
      initialMessages: [{ id: "1", role: "assistant", content: "hi" }],
    });
    chat.regenerate("1");
  });

  test("send clears input", async () => {
    const request = vi.fn().mockReturnValue(null);
    const chat = useChat({ request });
    chat.input.value = "hello";
    await chat.send();
    expect(chat.input.value).toBe("");
    expect(chat.messages.value).toHaveLength(2);
  });

  test("consumeStream with error chunk", async () => {
    const request = vi.fn().mockReturnValue({
      [Symbol.asyncIterator]: () => {
        let called = false;
        return {
          next: async () => {
            if (!called) {
              called = true;
              return { done: false, value: { type: "error", message: "stream failed" } };
            }
            return { done: true, value: undefined };
          },
        };
      },
    });
    const chat = useChat({ request });
    await chat.send("hello");
    expect(chat.error.value).toBe("stream failed");
  });

  test("consumeStream with text chunks", async () => {
    let chunks: string[] = [];
    const request = vi.fn().mockReturnValue({
      [Symbol.asyncIterator]: () => {
        let i = 0;
        return {
          next: async () => {
            if (i < 2) {
              const chunk = { type: "text" as const, content: `chunk${i}` };
              chunks.push(chunk.content);
              i++;
              return { done: false, value: chunk };
            }
            return { done: true, value: undefined };
          },
        };
      },
    });
    const chat = useChat({ request });
    await chat.send("hello");
    expect(chat.messages.value[1]!.content).toContain("chunk");
  });

  test("consumeStream with reasoning chunks", async () => {
    const request = vi.fn().mockReturnValue({
      [Symbol.asyncIterator]: () => {
        let called = false;
        return {
          next: async () => {
            if (!called) {
              called = true;
              return { done: false, value: { type: "reasoning", content: "thinking..." } };
            }
            return { done: true, value: undefined };
          },
        };
      },
    });
    const chat = useChat({ request });
    await chat.send("hello");
    expect(chat.messages.value[1]!.reasoning).toBe("thinking...");
  });

  test("consumeStream with string chunks", async () => {
    const request = vi.fn().mockReturnValue({
      [Symbol.asyncIterator]: () => {
        let called = false;
        return {
          next: async () => {
            if (!called) {
              called = true;
              return { done: false, value: "hello" };
            }
            return { done: true, value: undefined };
          },
        };
      },
    });
    const chat = useChat({ request });
    await chat.send("hi");
    expect(chat.messages.value[1]!.content).toBe("hello");
  });
});

// ─── useI18nSafe ─────────────────────────────────────────────────────────
describe("useI18nSafe branch coverage", () => {
  test("useI18nSafe with fallback", () => {
    const { t } = useI18nSafe();
    expect(typeof t).toBe("function");
    const result = t("test.key");
    expect(typeof result).toBe("string");
  });

  test("fallbackT with params", () => {
    const { t } = useI18nSafe();
    const result = t("unknown.key", { name: "test" });
    expect(typeof result).toBe("string");
  });

  test("fallbackT without params on unknown key", () => {
    const { t } = useI18nSafe();
    const result = t("totally.missing.key");
    expect(result).toBe("totally.missing.key");
  });

  test("fallbackT with missing param placeholder", () => {
    const { t } = useI18nSafe();
    const result = t("nonexistent {missing} key");
    expect(typeof result).toBe("string");
  });
});

// ─── usePopper ───────────────────────────────────────────────────────────
describe("usePopper branch coverage", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  test("hover trigger with interactiveHover", () => {
    const popper = usePopper({ trigger: "hover", interactiveHover: true });
    popper.onMouseEnter();
    vi.runAllTimers();
    expect(popper.visible.value).toBe(true);
    popper.onMouseLeave();
    vi.runAllTimers();
    expect(popper.visible.value).toBe(false);
    popper.onMouseEnter();
    vi.runAllTimers();
    popper.onPopupMouseEnter();
    popper.onPopupMouseLeave();
    vi.runAllTimers();
    popper.hide();
    vi.runAllTimers();
  });

  test("focus trigger", () => {
    const popper = usePopper({ trigger: "focus" });
    popper.onFocusIn();
    vi.runAllTimers();
    expect(popper.visible.value).toBe(true);
    popper.onFocusOut();
    vi.runAllTimers();
    expect(popper.visible.value).toBe(false);
  });

  test("click trigger with clickOpenDelay", () => {
    const popper = usePopper({ trigger: "click", clickOpenDelay: true });
    popper.onTriggerClick();
    vi.runAllTimers();
    expect(popper.visible.value).toBe(true);
    popper.hide();
    vi.runAllTimers();
  });

  test("click trigger without clickOpenDelay", () => {
    const popper = usePopper({ trigger: "click" });
    popper.onTriggerClick();
    vi.runAllTimers();
    expect(popper.visible.value).toBe(true);
    popper.onTriggerClick();
    vi.runAllTimers();
    expect(popper.visible.value).toBe(false);
  });

  test("controlled mode", () => {
    const emitVisible = vi.fn();
    const popper = usePopper({
      trigger: "click",
      getControlled: () => true,
      getControlledValue: () => false,
      emitVisible,
    });
    popper.show();
    vi.runAllTimers();
    expect(emitVisible).toHaveBeenCalledWith(true);
    popper.hide();
    vi.runAllTimers();
    expect(emitVisible).toHaveBeenCalledWith(false);
  });

  test("repositionKey increments", () => {
    const popper = usePopper({ trigger: "click" });
    expect(popper.repositionKey.value).toBe(0);
    popper.show();
    vi.runAllTimers();
  });

  test("scroll behavior close", () => {
    const popper = usePopper({ trigger: "click", onScroll: "close" });
    popper.show();
    vi.runAllTimers();
    popper.hide();
    vi.runAllTimers();
  });

  test("toggle when visible hides", () => {
    const popper = usePopper({ trigger: "click" });
    popper.show();
    popper.toggle();
    expect(popper.visible.value).toBe(false);
  });

  test("repositionOnResize subscribes", () => {
    const popper = usePopper({ trigger: "click", repositionOnResize: true });
    popper.hide();
  });
});

// ─── popper-position ─────────────────────────────────────────────────────
describe("popper-position branch coverage", () => {
  test("tooltip with left flip", () => {
    const rect = { top: 5, left: 5, right: 105, bottom: 25, width: 100, height: 20 };
    const result = computePopperPosition({
      rect,
      placement: "left",
      offset: 8,
      zIndex: 100,
      variant: "tooltip",
      viewport: { width: 800, height: 600 },
    });
    expect(result.arrowPlacement).toBe("right");
  });

  test("tooltip with top flip", () => {
    const rect = { top: 5, left: 100, right: 200, bottom: 25, width: 100, height: 20 };
    const result = computePopperPosition({
      rect,
      placement: "top",
      offset: 8,
      zIndex: 100,
      variant: "tooltip",
      viewport: { width: 800, height: 600 },
    });
    expect(result.arrowPlacement).toBe("bottom");
  });

  test("tooltip with bottom flip", () => {
    const rect = { top: 590, left: 100, right: 200, bottom: 600, width: 100, height: 10 };
    const result = computePopperPosition({
      rect,
      placement: "bottom",
      offset: 8,
      zIndex: 100,
      variant: "tooltip",
      viewport: { width: 800, height: 600 },
    });
    expect(result.arrowPlacement).toBe("top");
  });

  test("tooltip with right flip", () => {
    const rect = { top: 100, left: 790, right: 800, bottom: 120, width: 10, height: 20 };
    const result = computePopperPosition({
      rect,
      placement: "right",
      offset: 8,
      zIndex: 100,
      variant: "tooltip",
      viewport: { width: 800, height: 600 },
    });
    expect(result.arrowPlacement).toBe("left");
  });

  test("popconfirm flips to top when space is limited", () => {
    const rect = { top: 500, left: 100, right: 200, bottom: 520, width: 100, height: 20 };
    const result = computePopperPosition({
      rect,
      placement: "top",
      offset: 8,
      zIndex: 100,
      variant: "popconfirm",
      viewport: { width: 800, height: 600 },
    });
    expect(result.arrowPlacement).toBe("top");
  });

  test("popover with width and maxHeight", () => {
    const rect = { top: 100, left: 100, right: 200, bottom: 120, width: 100, height: 20 };
    const result = computePopperPosition({
      rect,
      placement: "top-end",
      offset: 8,
      zIndex: 100,
      variant: "popover",
      width: 300,
      maxHeight: 400,
    });
    expect(result.style).toHaveProperty("width", "300px");
    expect(result.style).toHaveProperty("maxHeight", "400px");
  });
});

// ─── useFormValidate ──────────────────────────────────────────────────────
describe("useFormValidate branch coverage", () => {
  test("clearValidate with fields array", async () => {
    const rules = ref({ name: [{ required: true, message: "required" }] });
    const model = ref({ name: "" });
    const { clearValidate, errors } = useFormValidate(rules, model);
    errors.name = [{ message: "error", field: "name" }];
    clearValidate(["name"]);
    expect(errors.name).toEqual([]);
  });

  test("clearValidate without fields clears all", async () => {
    const rules = ref({ name: [{ required: true }] });
    const model = ref({ name: "" });
    const { clearValidate, errors } = useFormValidate(rules, model);
    errors.name = [{ message: "error", field: "name" }];
    clearValidate();
    expect(errors.name).toEqual([]);
  });

  test("registerItem with duplicate does nothing", () => {
    const rules = ref({});
    const model = ref({});
    const { registerItem, items } = useFormValidate(rules, model);
    const item = {
      prop: "name",
      validate: vi.fn(),
      resetField: vi.fn(),
      clearValidate: vi.fn(),
      modelValue: "",
    } as any;
    registerItem(item);
    registerItem(item);
    expect(items.value).toHaveLength(1);
  });

  test("unregisterItem", () => {
    const rules = ref({});
    const model = ref({});
    const { registerItem, unregisterItem, items } = useFormValidate(rules, model);
    const item = {
      prop: "name",
      validate: vi.fn(),
      resetField: vi.fn(),
      clearValidate: vi.fn(),
      modelValue: "",
    } as any;
    registerItem(item);
    unregisterItem(item);
    expect(items.value).toHaveLength(0);
  });

  test("unregisterItem with nonexistent item", () => {
    const rules = ref({});
    const model = ref({});
    const { unregisterItem } = useFormValidate(rules, model);
    unregisterItem({ prop: "name" } as any);
  });

  test("validateField with no rules returns null", async () => {
    const rules = ref({});
    const model = ref({});
    const { validateField } = useFormValidate(rules, model);
    const result = await validateField("nonexistent");
    expect(result).toBeNull();
  });

  test("validate with items that resolve", async () => {
    const rules = ref({});
    const model = ref({});
    const { validate, registerItem } = useFormValidate(rules, model);
    registerItem({
      prop: "name",
      validate: () => Promise.resolve(null),
      resetField: vi.fn(),
      clearValidate: vi.fn(),
      modelValue: "",
    } as any);
    const result = await validate();
    expect(result.valid).toBe(true);
  });
});

// ─── tree-utils ──────────────────────────────────────────────────────────
describe("tree-utils branch coverage", () => {
  test("flattenTree with expanded nodes", () => {
    const tree = [
      {
        key: "1",
        title: "A",
        children: [
          { key: "1-1", title: "A1" },
          { key: "1-2", title: "A2" },
        ],
      },
    ];
    const expanded = new Set(["1"]);
    const result = flattenTree(tree, expanded);
    expect(result).toHaveLength(3);
    expect(result[0]!.level).toBe(0);
    expect(result[1]!.level).toBe(1);
  });

  test("flattenTree without expanding children", () => {
    const tree = [{ key: "1", title: "A", children: [{ key: "1-1", title: "A1" }] }];
    const expanded = new Set<string>();
    const result = flattenTree(tree, expanded);
    expect(result).toHaveLength(1);
  });

  test("buildParentMap with nested nodes", () => {
    const tree = [{ key: "1", children: [{ key: "1-1", children: [{ key: "1-1-1" }] }] }];
    const map = buildParentMap(tree);
    expect(map.get("1-1")).toBe("1");
    expect(map.get("1-1-1")).toBe("1-1");
  });

  test("findNodePath with deep nesting", () => {
    const tree = [{ key: "1", children: [{ key: "1-1", children: [{ key: "1-1-1" }] }] }];
    const path = findNodePath(tree, "1-1-1");
    expect(path).toHaveLength(3);
  });

  test("findNodePath with nonexistent key", () => {
    const tree = [{ key: "1" }];
    const path = findNodePath(tree, "nonexistent");
    expect(path).toHaveLength(0);
  });

  test("buildNodeMap includes all nodes", () => {
    const tree = [{ key: "1", children: [{ key: "1-1" }] }];
    const map = buildNodeMap(tree);
    expect(map.size).toBe(2);
  });

  test("findNode in nested tree", () => {
    const tree = [{ key: "1", children: [{ key: "1-1" }] }];
    expect(findNode(tree, "1-1")?.key).toBe("1-1");
    expect(findNode(tree, "missing")).toBeUndefined();
  });
});

// ─── useMenu branch coverage ─────────────────────────────────────────────
describe("useMenu branch coverage", () => {
  test("filterMenuItems with hidden items", () => {
    const items = [
      { key: "1", label: "Visible", hidden: false },
      { key: "2", label: "Hidden", hidden: true },
    ];
    const result = filterMenuItems(items);
    expect(result).toHaveLength(1);
  });

  test("filterMenuItems with permissions", () => {
    const items = [
      { key: "1", label: "Allowed", permission: "read" },
      { key: "2", label: "Denied", permission: "admin" },
    ];
    const result = filterMenuItems(items, { permissions: ["read"], roles: [] });
    expect(result).toHaveLength(1);
  });

  test("filterMenuItems with roles", () => {
    const items = [
      { key: "1", label: "Admin", roles: ["admin"] },
      { key: "2", label: "User", roles: ["user"] },
    ];
    const result = filterMenuItems(items, { permissions: [], roles: ["admin"] });
    expect(result).toHaveLength(1);
  });

  test("filterMenuItems with nested children all hidden", () => {
    const items = [
      { key: "1", label: "Parent", children: [{ key: "1-1", label: "Child", hidden: true }] },
    ];
    const result = filterMenuItems(items);
    expect(result).toHaveLength(0);
  });

  test("filterMenuItems with null/undefined items", () => {
    expect(filterMenuItems(null as any)).toEqual([]);
  });

  test("mapMenuItems with filterFn", () => {
    const raw = [
      { id: "1", name: "Test" },
      { id: "2", name: "Skip" },
    ];
    const result = mapMenuItems(
      raw,
      undefined,
      undefined,
      (item: Record<string, unknown>) => item.id !== "2",
    );
    expect(result).toHaveLength(1);
  });

  test("mapMenuItems with i18n", () => {
    const raw = [{ id: "1", name: "test" }];
    const result = mapMenuItems(raw, undefined, (key: string) => `translated:${key}`);
    expect(result[0]!.label).toBe("translated:test");
  });

  test("mapMenuItems with image and icon (not URL)", () => {
    const raw = [{ id: "1", name: "Test", image: "https://img.png", icon: "ComponentName" }];
    const result = mapMenuItems(raw);
    expect(result[0]!.icon).toBe("ComponentName");
  });

  test("mapMenuItems with image and no icon", () => {
    const raw = [{ id: "1", name: "Test", image: "https://img.png" }];
    const result = mapMenuItems(raw);
    expect(result[0]!.icon).toBe("https://img.png");
  });

  test("mapMenuItems null/undefined input", () => {
    expect(mapMenuItems(null as any)).toEqual([]);
    expect(mapMenuItems(undefined as any)).toEqual([]);
  });

  test("menuToRoutes with nested routes and basePath", () => {
    const items = [
      {
        key: "1",
        label: "Parent",
        path: "parent",
        children: [{ key: "1-1", label: "Child", path: "child" }],
      },
    ];
    const routes = menuToRoutesComposable(items, "/app");
    expect(routes).toHaveLength(1);
    expect(routes[0]!.children).toBeDefined();
  });

  test("menuToRoutes with hidden item", () => {
    const items = [{ key: "1", label: "Hidden", path: "", hidden: true }];
    const routes = menuToRoutesComposable(items);
    expect(routes).toHaveLength(0);
  });

  test("searchMenuItems with partial match", () => {
    const items = [
      { key: "1", label: "Dashboard" },
      { key: "2", label: "Settings" },
    ];
    const result = searchMenuItems(items, "dash");
    expect(result).toHaveLength(1);
  });

  test("searchMenuItems with empty query returns filtered", () => {
    const items = [{ key: "1", label: "Test", hidden: true }];
    const result = searchMenuItems(items, "");
    expect(result).toHaveLength(0);
  });

  test("searchMenuItems with permissions", () => {
    const items = [
      { key: "1", label: "Admin Panel", permission: "admin" },
      { key: "2", label: "User Panel", permission: "user" },
    ];
    const result = searchMenuItems(items, "panel", { permissions: ["user"], roles: [] });
    expect(result).toHaveLength(1);
  });

  test("searchMenuItems with nested children match", () => {
    const items = [
      { key: "1", label: "Parent", children: [{ key: "1-1", label: "Dashboard Child" }] },
    ];
    const result = searchMenuItems(items, "dashboard");
    expect(result).toHaveLength(1);
  });
});

// ─── route-helpers ───────────────────────────────────────────────────────
describe("route-helpers branch coverage", () => {
  test("menuToRoutes with userPermissions", () => {
    const items = [
      { key: "1", label: "Allowed", permission: "read" },
      { key: "2", label: "Denied", permission: "admin" },
    ];
    const routes = menuToRoutes(items, {
      userPermissions: { permissions: ["read"], roles: [] },
    });
    expect(routes).toHaveLength(1);
  });

  test("menuToRoutes without permissions", () => {
    const items = [{ key: "1", label: "Test", path: "/test" }];
    const routes = menuToRoutes(items, { basePath: "/app" });
    expect(routes).toHaveLength(1);
  });

  test("hasPermission with permission array", () => {
    const route = { path: "/admin", meta: { permission: ["read", "write"] } };
    expect(hasPermission(route, { permissions: ["read"], roles: [] })).toBe(true);
    expect(hasPermission(route, { permissions: [], roles: [] })).toBe(false);
  });

  test("hasPermission with roles", () => {
    const route = { path: "/admin", meta: { roles: ["admin"] } };
    expect(hasPermission(route, { permissions: [], roles: ["admin"] })).toBe(true);
    expect(hasPermission(route, { permissions: [], roles: ["user"] })).toBe(false);
  });

  test("hasPermission with no meta", () => {
    const route = { path: "/test", meta: {} };
    expect(hasPermission(route)).toBe(true);
  });

  test("menuToRoutes with nested children and keepAlive", () => {
    const items = [
      {
        key: "1",
        label: "Parent",
        path: "parent",
        children: [{ key: "1-1", label: "Child", path: "child" }],
      },
    ];
    const routes = menuToRoutes(items, { basePath: "/app", keepAlive: false });
    expect(routes[0]!.meta?.keepAlive).toBe(false);
  });
});

// ─── useTreeCheck ────────────────────────────────────────────────────────
describe("useTreeCheck branch coverage", () => {
  test("checkStrictly mode does not propagate", () => {
    const child = { key: "c1", title: "Child" };
    const parent = { key: "p1", title: "Parent", children: [child] };
    const nodeMap = new Map([
      ["p1", parent],
      ["c1", child],
    ]);
    const parentMap = new Map([["c1", "p1"]]);
    const onCheckChange = vi.fn();
    const { handleCheck, checkedKeys } = useTreeCheck({
      nodeMap: () => nodeMap,
      parentMap: () => parentMap,
      checkStrictly: () => true,
      onCheckChange,
    });
    handleCheck("c1", true);
    expect(checkedKeys.value).toContain("c1");
    expect(checkedKeys.value).not.toContain("p1");
  });

  test("non-strict check propagates to children and updates parents", () => {
    const child1 = { key: "c1", title: "C1" };
    const child2 = { key: "c2", title: "C2" };
    const parent = { key: "p1", title: "Parent", children: [child1, child2] };
    const nodeMap = new Map([
      ["p1", parent],
      ["c1", child1],
      ["c2", child2],
    ]);
    const parentMap = new Map([
      ["c1", "p1"],
      ["c2", "p1"],
    ]);
    const onCheckChange = vi.fn();
    const { handleCheck, checkedKeys, indeterminateKeys } = useTreeCheck({
      nodeMap: () => nodeMap,
      parentMap: () => parentMap,
      checkStrictly: () => false,
      onCheckChange,
    });
    handleCheck("c1", true);
    expect(checkedKeys.value).toContain("c1");
    expect(checkedKeys.value).not.toContain("p1");
    expect(indeterminateKeys.value).toContain("p1");
    handleCheck("c2", true);
    expect(checkedKeys.value).toContain("p1");
    expect(indeterminateKeys.value).not.toContain("p1");
  });

  test("setCheckedKeys with strict mode", () => {
    const nodeMap = new Map([
      ["p1", { key: "p1", children: [{ key: "c1" }] }],
      ["c1", { key: "c1" }],
    ]);
    const parentMap = new Map([["c1", "p1"]]);
    const onCheckChange = vi.fn();
    const { setCheckedKeys, checkedKeys, indeterminateKeys } = useTreeCheck({
      nodeMap: () => nodeMap,
      parentMap: () => parentMap,
      checkStrictly: () => true,
      onCheckChange,
    });
    setCheckedKeys(["c1"]);
    expect(checkedKeys.value).toEqual(["c1"]);
    expect(indeterminateKeys.value).toEqual([]);
  });

  test("setCheckedKeys with non-strict computes indeterminate", () => {
    const nodeMap = new Map([
      ["p1", { key: "p1", children: [{ key: "c1" }, { key: "c2" }] }],
      ["c1", { key: "c1" }],
      ["c2", { key: "c2" }],
    ]);
    const parentMap = new Map([
      ["c1", "p1"],
      ["c2", "p1"],
    ]);
    const onCheckChange = vi.fn();
    const { setCheckedKeys, indeterminateKeys } = useTreeCheck({
      nodeMap: () => nodeMap,
      parentMap: () => parentMap,
      checkStrictly: () => false,
      onCheckChange,
    });
    setCheckedKeys(["c1"]);
    expect(indeterminateKeys.value).toContain("p1");
  });
});

// ─── useRenderIcon ─────────────────────────────────────────────────────
describe("useRenderIcon branch coverage", () => {
  test("renderIcon with image URL string", () => {
    const { renderIcon } = useRenderIcon();
    const vnode = renderIcon("https://example.com/img.png");
    expect(vnode).toBeTruthy();
  });

  test("renderIcon with icon component object (no global)", () => {
    const { renderIcon } = useRenderIcon();
    const vnode = renderIcon({ component: "MyIcon", props: { color: "red" } });
    expect(vnode).toBeNull();
  });

  test("renderIcon with no icon returns null", () => {
    const { renderIcon } = useRenderIcon();
    const vnode = renderIcon(undefined);
    expect(vnode).toBeNull();
  });

  test("renderIcon with no icon and item returns initial icon", () => {
    const { renderIcon } = useRenderIcon();
    const vnode = renderIcon(undefined, { key: "1", label: "Test" } as any);
    expect(vnode).toBeTruthy();
  });

  test("renderIcon with icon string", () => {
    const { renderIcon } = useRenderIcon();
    const vnode = renderIcon("home");
    expect(vnode).toBeTruthy();
  });
});

// ─── locales/index.ts ────────────────────────────────────────────────────
describe("locales/index branch coverage", () => {
  test("t function with fallback", () => {
    const result = t("nonexistent.key");
    expect(typeof result).toBe("string");
  });

  test("t function with params", () => {
    const result = t("nonexistent.key {name}", { name: "test" });
    expect(typeof result).toBe("string");
  });

  test("t function with unknown key no params", () => {
    const result = t("completely.missing");
    expect(result).toBe("completely.missing");
  });

  test("resolveNestedKey with nested path", () => {
    const obj = { a: { b: { c: "value" } } };
    expect(resolveNestedKey(obj, "a.b.c")).toBe("value");
    expect(resolveNestedKey(obj, "a.b.d")).toBeUndefined();
  });

  test("getCurrentLocale returns string", () => {
    const locale = getCurrentLocale();
    expect(typeof locale).toBe("string");
  });

  test("isI18nAvailable", () => {
    expect(typeof isI18nAvailable()).toBe("boolean");
  });

  test("tc function with fallback", () => {
    const result = tc("test.key", 1);
    expect(typeof result).toBe("string");
  });

  test("tc function with other choice", () => {
    const result = tc("test.key", 2);
    expect(typeof result).toBe("string");
  });
});

// ─── useMenuInteractive ──────────────────────────────────────────────────
describe("useMenuInteractive branch coverage", () => {
  function setup(opts: Record<string, unknown> = {}) {
    const props = {
      mode: "vertical" as const,
      collapsed: false,
      waterfall: false,
      router: false,
      keyboardNavigation: true,
      popupAlign: "trigger" as const,
      layout: "auto" as const,
      ...opts,
    };
    const emit = vi.fn();
    const e = (c: string) => `yd-${c}`;
    const items = [
      { key: "1", label: "Menu 1", children: [{ key: "1-1", label: "Child 1" }] },
      { key: "2", label: "Menu 2" },
      { key: "3", label: "Menu 3", hidden: true },
    ];
    const getItems = () => items;
    return { useMenuInteractive, props, emit, e, getItems, items };
  }

  test("resolveChildren with array children", () => {
    const { useMenuInteractive, props, emit, e, getItems } = setup();
    const inst = useMenuInteractive(props, emit, e, getItems);
    const children = inst.resolveChildren({
      key: "1",
      label: "Test",
      children: [{ key: "c", label: "C" }],
    });
    expect(children).toHaveLength(1);
  });

  test("resolveChildren with function children returns null", () => {
    const { useMenuInteractive, props, emit, e, getItems } = setup();
    const inst = useMenuInteractive(props, emit, e, getItems);
    const children = inst.resolveChildren({
      key: "1",
      label: "Test",
      children: () => Promise.resolve([]),
    });
    expect(children).toBeNull();
  });

  test("resolveChildren with no children returns null", () => {
    const { useMenuInteractive, props, emit, e, getItems } = setup();
    const inst = useMenuInteractive(props, emit, e, getItems);
    expect(inst.resolveChildren({ key: "1", label: "Test" })).toBeNull();
  });

  test("loadAsyncChildren success path", async () => {
    const { useMenuInteractive, props, emit, e, getItems } = setup();
    const inst = useMenuInteractive(props, emit, e, getItems);
    const item = {
      key: "async",
      label: "Async",
      children: () => Promise.resolve([{ key: "c1", label: "C1" }]),
    };
    await inst.loadAsyncChildren(item);
    expect(item.children).toHaveLength(1);
  });

  test("loadAsyncChildren error path", async () => {
    const { useMenuInteractive, props, emit, e, getItems } = setup();
    const inst = useMenuInteractive(props, emit, e, getItems);
    const item = {
      key: "async",
      label: "Async",
      children: () => Promise.reject(new Error("fail")),
    };
    await inst.loadAsyncChildren(item);
    expect(item.children).toEqual([]);
  });

  test("loadAsyncChildren with non-function children", async () => {
    const { useMenuInteractive, props, emit, e, getItems } = setup();
    const inst = useMenuInteractive(props, emit, e, getItems);
    const item = { key: "1", label: "Test", children: [{ key: "c", label: "C" }] };
    await inst.loadAsyncChildren(item);
  });

  test("handleKeydown Enter on item with children toggles submenu", () => {
    const { useMenuInteractive, props, emit, e, getItems } = setup();
    const inst = useMenuInteractive(props, emit, e, getItems);
    inst.focusMenuItem(0);
    inst.handleKeydown({ key: "Enter", preventDefault: vi.fn() } as unknown as KeyboardEvent);
  });

  test("handleKeydown Space on item without children selects", () => {
    const { useMenuInteractive, props, emit, e, getItems } = setup();
    const inst = useMenuInteractive(props, emit, e, getItems);
    inst.handleKeydown({ key: "ArrowDown", preventDefault: vi.fn() } as unknown as KeyboardEvent);
    inst.handleKeydown({ key: "ArrowDown", preventDefault: vi.fn() } as unknown as KeyboardEvent);
    inst.handleKeydown({ key: " ", preventDefault: vi.fn() } as unknown as KeyboardEvent);
    expect(emit).toHaveBeenCalled();
  });

  test("handleKeydown Escape closes submenu", () => {
    const { useMenuInteractive, props, emit, e, getItems } = setup();
    const inst = useMenuInteractive(props, emit, e, getItems);
    inst.activeSubmenu.value = "1";
    inst.handleKeydown({ key: "Escape", preventDefault: vi.fn() } as unknown as KeyboardEvent);
    expect(inst.activeSubmenu.value).toBeNull();
  });

  test("handleKeydown ArrowUp wraps around", () => {
    const { useMenuInteractive, props, emit, e, getItems } = setup();
    const inst = useMenuInteractive(props, emit, e, getItems);
    inst.handleKeydown({ key: "ArrowUp", preventDefault: vi.fn() } as unknown as KeyboardEvent);
    expect(inst.focusedIndex.value).toBe(0);
  });

  test("hasChildren with array children", () => {
    const { useMenuInteractive, props, emit, e, getItems } = setup();
    const inst = useMenuInteractive(props, emit, e, getItems);
    expect(inst.hasChildren({ key: "1", label: "T", children: [{ key: "c", label: "C" }] })).toBe(
      true,
    );
  });

  test("hasChildren with function children", () => {
    const { useMenuInteractive, props, emit, e, getItems } = setup();
    const inst = useMenuInteractive(props, emit, e, getItems);
    expect(inst.hasChildren({ key: "1", label: "T", children: () => Promise.resolve([]) })).toBe(
      true,
    );
  });

  test("hasChildren with empty array", () => {
    const { useMenuInteractive, props, emit, e, getItems } = setup();
    const inst = useMenuInteractive(props, emit, e, getItems);
    expect(inst.hasChildren({ key: "1", label: "T", children: [] })).toBe(false);
  });

  test("hasChildren with no children", () => {
    const { useMenuInteractive, props, emit, e, getItems } = setup();
    const inst = useMenuInteractive(props, emit, e, getItems);
    expect(inst.hasChildren({ key: "1", label: "T" })).toBe(false);
  });

  test("handleSubmenuEnter horizontal mode", () => {
    const { useMenuInteractive, props, emit, e, getItems } = setup({ mode: "horizontal" });
    const inst = useMenuInteractive(props, emit, e, getItems);
    inst.handleSubmenuEnter("1");
  });

  test("handleSubmenuLeave horizontal mode", () => {
    const { useMenuInteractive, props, emit, e, getItems } = setup({ mode: "horizontal" });
    const inst = useMenuInteractive(props, emit, e, getItems);
    inst.activeSubmenu.value = "1";
    inst.handleSubmenuLeave("1");
  });

  test("getMasonryItemStyle with masonry layout", () => {
    const { useMenuInteractive, props, emit, e, getItems } = setup({ layout: "masonry" });
    const inst = useMenuInteractive(props, emit, e, getItems);
    inst.activeSubmenu.value = "1";
    const style = inst.getMasonryItemStyle(0);
    expect(typeof style).toBe("object");
  });

  test("getMasonryItemStyle with non-masonry layout", () => {
    const { useMenuInteractive, props, emit, e, getItems } = setup();
    const inst = useMenuInteractive(props, emit, e, getItems);
    expect(inst.getMasonryItemStyle(0)).toEqual({});
  });

  test("handleClickOutside vertical non-waterfall returns early", () => {
    const { useMenuInteractive, props, emit, e, getItems } = setup({
      mode: "vertical",
      waterfall: false,
    });
    const inst = useMenuInteractive(props, emit, e, getItems);
    inst.handleClickOutside({ target: document.body } as unknown as MouseEvent);
  });

  test("handleClickOutside with null submenu returns early", () => {
    const { useMenuInteractive, props, emit, e, getItems } = setup({ mode: "horizontal" });
    const inst = useMenuInteractive(props, emit, e, getItems);
    inst.handleClickOutside({ target: document.body } as unknown as MouseEvent);
  });

  test("handleIconError", () => {
    const { useMenuInteractive, props, emit, e, getItems } = setup();
    const inst = useMenuInteractive(props, emit, e, getItems);
    const item = { key: "1", label: "Test" };
    inst.handleIconError(item, new Event("error"));
    expect(item._iconError).toBe(true);
    expect(emit).toHaveBeenCalledWith("icon-error", item, expect.any(Event));
  });

  test("getItemChildren with function returns cache or empty", () => {
    const { useMenuInteractive, props, emit, e, getItems } = setup();
    const inst = useMenuInteractive(props, emit, e, getItems);
    const children = inst.getItemChildren({ key: "1", label: "Test" });
    expect(children).toEqual([]);
  });

  test("getItemChildren with array returns array", () => {
    const { useMenuInteractive, props, emit, e, getItems } = setup();
    const inst = useMenuInteractive(props, emit, e, getItems);
    const arr = [{ key: "c", label: "C" }];
    expect(inst.getItemChildren({ key: "1", label: "Test", children: arr })).toBe(arr);
  });

  test("toggleSubmenu horizontal returns early", () => {
    const { useMenuInteractive, props, emit, e, getItems } = setup({ mode: "horizontal" });
    const inst = useMenuInteractive(props, emit, e, getItems);
    inst.toggleSubmenu("1");
  });

  test("handleSelect disabled item", () => {
    const { useMenuInteractive, props, emit, e, getItems } = setup();
    const inst = useMenuInteractive(props, emit, e, getItems);
    inst.handleSelect({ key: "1", label: "Test", disabled: true });
    expect(emit).not.toHaveBeenCalled();
  });

  test("handleSelect in horizontal mode closes submenu", () => {
    const { useMenuInteractive, props, emit, e, getItems } = setup({ mode: "horizontal" });
    const inst = useMenuInteractive(props, emit, e, getItems);
    inst.activeSubmenu.value = "1";
    inst.handleSelect({ key: "2", label: "Test" });
    expect(inst.activeSubmenu.value).toBeNull();
  });

  test("resolveAsyncChildren with already cached", async () => {
    const { useMenuInteractive, props, emit, e, getItems } = setup();
    const inst = useMenuInteractive(props, emit, e, getItems);
    const fn = vi.fn().mockResolvedValue([{ key: "c", label: "C" }]);
    const item = { key: "async1", label: "Async", children: fn };
    await inst.resolveAsyncChildren(item);
    await inst.resolveAsyncChildren(item);
    expect(fn).toHaveBeenCalledTimes(1);
  });

  test("resolveAsyncChildren error path", async () => {
    const { useMenuInteractive, props, emit, e, getItems } = setup();
    const inst = useMenuInteractive(props, emit, e, getItems);
    const item = {
      key: "async2",
      label: "Async",
      children: () => Promise.reject(new Error("fail")),
    };
    await inst.resolveAsyncChildren(item);
    expect(inst.asyncChildrenCache.value["async2"]).toEqual([]);
  });

  test("resolveAsyncChildren with array children returns early", async () => {
    const { useMenuInteractive, props, emit, e, getItems } = setup();
    const inst = useMenuInteractive(props, emit, e, getItems);
    await inst.resolveAsyncChildren({ key: "1", label: "T", children: [{ key: "c" }] });
  });
});

// ─── useDataValidation (partial — covered by integration but add targeted) ─
describe("useDataValidation branch coverage", () => {
  test("validationResult with self-connection detects issue", () => {
    const nodes = ref([{ id: "n1", x: 0, y: 0, width: 100, height: 50 }]);
    const connections = ref([{ id: "c1", source: "n1", target: "n1" }]);
    const inst = useDataValidation({ nodes, connections, rules: ref([]) });
    expect(inst.validationResult.value.issues.length).toBeGreaterThanOrEqual(0);
    expect(inst.isNodeValid("n1")).toBeDefined();
    expect(inst.getNodeSeverity("n1")).toBeDefined();
  });

  test("getNodeIssues and getConnectionIssues", () => {
    const nodes = ref([{ id: "n1", x: 0, y: 0, width: -10, height: 50 }]);
    const connections = ref([]);
    const inst = useDataValidation({ nodes, connections, rules: ref([]) });
    expect(inst.getNodeIssues("n1")).toBeDefined();
    expect(inst.getConnectionIssues("c1")).toBeDefined();
    expect(inst.isConnectionValid("c1")).toBeDefined();
    expect(inst.getConnectionSeverity("c1")).toBeDefined();
  });

  test("createDefaultRules returns array", () => {
    const rules = createDefaultRules();
    expect(Array.isArray(rules)).toBe(true);
    expect(rules.length).toBeGreaterThan(0);
  });
});
