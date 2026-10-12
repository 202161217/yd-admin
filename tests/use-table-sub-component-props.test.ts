/**
 * useTableSubComponentProps 测试 — headerProps/bodyProps 组装、响应式与单元格样式分发。
 */
import { describe, test, expect } from "vite-plus/test";
import { defineComponent, h, ref } from "vue";
import { mount } from "@vue/test-utils";
import { useTableSubComponentProps } from "../src/composables/use-table-sub-component-props";
import type { Column } from "../src/components/data-display/table/types";
import type { TableRow } from "../src/types";

const COLS: Column[] = [{ title: "name", key: "name" }];
const ROWS: TableRow[] = [{ id: 1, name: "A" }];

function baseOptions(overrides: { treeConfigValue?: Record<string, unknown> } = {}) {
  const allExpanded = ref(false);
  const isAllChecked = ref(false);
  const isIndeterminate = ref(false);
  const startIndex = ref(0);
  const visibleRows = ref<TableRow[]>(ROWS);

  return {
    options: {
      columns: COLS,
      getVirtualScroll: () => false,
      stickyHeader: false,
      expandable: false,
      hover: true,
      stripe: false,
      rowHeight: 48,
      showOverflowTooltip: false,
      globalFormatter: undefined,
      rowClassName: undefined,
      cellClassName: undefined,
      rowStyle: undefined,
      headerClassName: undefined,
      headerStyle: undefined,
      headerHeight: undefined,
      cellHeight: undefined,
      seqColumn: true,
      checkboxColumn: true,
      radioColumn: false,
      checkboxConfig: undefined,
      footerData: undefined,
      spanMethod: undefined,
      editConfig: undefined,
      editRules: undefined,
      treeConfig: overrides.treeConfigValue,
      customConfig: undefined,
      keyboardConfig: undefined,
      rowDrag: undefined,
      size: "default" as const,
      getLeafColumns: () => COLS,
      // 表头拿的是**有效列树**（已应用拖拽覆盖宽度、保留 `children`），不是叶子列
      getEffectiveColumns: () => COLS,
      getDisplayData: () => ROWS,
      getExpandedRows: () => new Set<string | number>(),
      getIsAllExpanded: () => allExpanded.value,
      getInsertedRows: () => new Set<string | number>(),
      getSortedKeys: () => ["name"],
      getSortOrders: () => ({ name: "asc" }),
      getSortPriorities: () => ({ name: 1 }),
      getSortStatesLength: () => 1,
      getFilterStates: () => ({}),
      getActiveFilterColumn: () => "name",
      getFilteredKeys: () => ["name"],
      getFilterOptions: () => ({}),
      getDraggedColumnIndex: () => null,
      getDraggedOverColumnIndex: () => null,
      getIsAllChecked: () => isAllChecked.value,
      getIsIndeterminate: () => isIndeterminate.value,
      getRadioValue: () => null,
      isRowSelected: () => false,
      isRowRadioSelected: () => false,
      isRowDisabled: () => false,
      isRowRadioDisabled: () => false,
      getStartIndex: () => startIndex.value,
      getTotalHeight: () => 0,
      getVisibleRows: () => visibleRows.value,
      treeToggleExpand: () => {},
      getCellErrors: () => [],
      hasCellError: () => false,
      getCellErrorMessage: () => "",
      isColumnVisible: () => true,
      getFocusedCell: () => null,
      getEditingCellState: () => null,
      handleEditSave: () => {},
      getModifiedCells: () => new Set<string>(),
      getEditingRow: () => null,
      handleRowDragEnd: () => {},
      getVirtualCellStyle: () => ({ width: "10px" }),
      getNormalCellStyle: () => ({ padding: "0px" }),
      getRowKey: (row: TableRow) => row.id as string | number,
    },
    refs: { allExpanded, isAllChecked, isIndeterminate, startIndex, visibleRows },
  };
}

function setup(overrides: { treeConfigValue?: Record<string, unknown> } = {}) {
  const { options, refs } = baseOptions(overrides);
  const slot = {} as Record<string, unknown>;
  const Comp = defineComponent({
    setup() {
      const api = useTableSubComponentProps(options);
      slot.api = api;
      return () => h("div");
    },
  });
  const wrapper = mount(Comp);
  return { wrapper, api: slot.api as ReturnType<typeof useTableSubComponentProps>, refs };
}

describe("useTableSubComponentProps — headerProps", () => {
  test("assembles static and getter-based fields", () => {
    const { api } = setup();
    const p = api.headerProps.value;
    expect(p.columns).toBe(COLS);
    expect(p.virtualScroll).toBe(false);
    expect(p.stickyHeader).toBe(false);
    expect(p.expandable).toBe(false);
    expect(p.seqColumn).toBe(true);
    expect(p.checkboxColumn).toBe(true);
    expect(p.radioColumn).toBe(false);
    // 表头要靠它判 `showAll` —— 不转发的话「关掉全选」就是个死开关
    expect(p.checkboxConfig).toBeUndefined();
    expect(p.sortedKeys).toEqual(["name"]);
    expect(p.sortOrders).toEqual({ name: "asc" });
    expect(p.sortPriorities).toEqual({ name: 1 });
    expect(p.sortStatesLength).toBe(1);
    expect(p.activeFilterKey).toBe("name");
    expect(p.filteredKeys).toEqual(["name"]);
    expect(p.draggedColIndex).toBeNull();
    expect(p.draggedOverColIndex).toBeNull();
    expect(p.isAllChecked).toBe(false);
    expect(p.isIndeterminate).toBe(false);
    expect(p.radioValue).toBeNull();
    expect(p.allExpanded).toBe(false);
  });

  test("recomputes when getter sources change", () => {
    const { api, refs } = setup();
    expect(api.headerProps.value.isAllChecked).toBe(false);
    refs.isAllChecked.value = true;
    expect(api.headerProps.value.isAllChecked).toBe(true);
    refs.allExpanded.value = true;
    expect(api.headerProps.value.allExpanded).toBe(true);
  });
});

describe("useTableSubComponentProps — bodyProps", () => {
  test("assembles data/selection/tree/validation fields", () => {
    const { api } = setup();
    const p = api.bodyProps.value;
    expect(p.columns).toBe(COLS);
    expect(p.data).toBe(ROWS);
    expect(p.hover).toBe(true);
    expect(p.stripe).toBe(false);
    expect(p.virtualScroll).toBe(false);
    expect(p.rowHeight).toBe(48);
    expect(p.startIndex).toBe(0);
    expect(p.visibleRows).toEqual(ROWS);
    expect(p.getRowKey({ id: 7 } as TableRow)).toBe(7);
    expect(p.size).toBe("default");
    expect(p.onEditSave).toBeTypeOf("function");
    expect(p.validationErrors).toBeTypeOf("function");
    expect(p.treeConfig).toBeUndefined();
  });

  test("treeConfig is passed through only in tree mode", () => {
    const { api } = setup({ treeConfigValue: { treeKey: "children" } });
    expect(api.bodyProps.value.treeConfig).toEqual({ treeKey: "children" });
    expect(api.bodyProps.value.treeToggleExpand).toBeTypeOf("function");
  });

  test("recomputes data and selection fields reactively", () => {
    const { api, refs } = setup();
    refs.visibleRows.value = [ROWS[0]!];
    expect(api.bodyProps.value.visibleRows).toEqual([ROWS[0]]);
  });

  test("getCellStyle dispatches to virtual or normal style getters", () => {
    const { api } = setup();
    expect(api.getCellStyle(COLS[0]!)).toEqual({ padding: "0px" });
    const { api: virtualApi } = (() => {
      const { options, refs } = baseOptions();
      const o = { ...options, getVirtualScroll: () => true };
      const slot = {} as Record<string, unknown>;
      const Comp = defineComponent({
        setup() {
          slot.api = useTableSubComponentProps(o);
          return () => h("div");
        },
      });
      mount(Comp);
      return { api: slot.api as ReturnType<typeof useTableSubComponentProps>, refs };
    })();
    expect(virtualApi.getCellStyle(COLS[0]!)).toEqual({ width: "10px" });
  });
});
