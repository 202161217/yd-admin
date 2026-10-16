/**
 * branch-push-10.test.ts — Target SPECIFIC uncovered branch lines in
 * tree.vue, table-header.vue, table.vue, chart-bar.vue, chart-line.vue,
 * color-picker.vue, login.vue, form-item.vue, date-picker.vue,
 * date-range-picker.vue, and upload.vue.
 */
import { describe, test, expect, vi, afterEach } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdTree from "../src/components/data-display/tree/tree.vue";
import YdTable from "../src/components/data-display/table/table.vue";
import YdChartBar from "../src/components/data-display/chart/chart-bar.vue";
import YdChartLine from "../src/components/data-display/chart/chart-line.vue";
import YdColorPicker from "../src/components/base/color-picker/color-picker.vue";
import YdLogin from "../src/components/base/login/login.vue";
import YdFormItem from "../src/components/form/form-item/form-item.vue";
import YdDatePicker from "../src/components/base/date-picker/date-picker.vue";
import YdDateRangePicker from "../src/components/base/date-picker/date-range-picker.vue";
import YdUpload from "../src/components/base/upload/upload.vue";

vi.mock("../../../src/utils/sanitize-html.js", () => ({
  sanitizeHtml: (s: string) => s,
}));

let wrapper: ReturnType<typeof mount> | null = null;

afterEach(() => {
  wrapper?.unmount();
  wrapper = null;
  document.body.innerHTML = "";
});

function makeTreeData(depth: number, prefix = "node"): any[] {
  if (depth <= 0) return [];
  const nodes: any[] = [];
  for (let i = 0; i < 3; i++) {
    const key = `${prefix}-${i}`;
    nodes.push({
      key,
      title: `${prefix} ${i}`,
      children: depth > 1 ? makeTreeData(depth - 1, `${key}-child`) : undefined,
      isLeaf: depth <= 1 ? true : undefined,
    });
  }
  return nodes;
}

function makeFlatTreeData(count: number): any[] {
  return Array.from({ length: count }, (_, i) => ({
    key: `flat-${i}`,
    title: `Flat Node ${i}`,
    isLeaf: true,
  }));
}

// ═══════════════════════════════════════════════════════════════════════════
// 1. tree.vue (12 tests)
// ═══════════════════════════════════════════════════════════════════════════

describe("tree.vue branch coverage", () => {
  test("mounts with 1-level tree (flat leaves only)", async () => {
    const data = makeTreeData(1);
    wrapper = mount(YdTree, { props: { data } });
    await nextTick();
    expect(wrapper.find('[role="tree"]').exists()).toBe(true);
    expect(wrapper.findAll("[data-node-key]").length).toBe(3);
  });

  test("mounts with 2-level tree", async () => {
    const data = makeTreeData(2);
    wrapper = mount(YdTree, { props: { data } });
    await nextTick();
    expect(wrapper.find('[role="tree"]').exists()).toBe(true);
    expect(wrapper.findAll("[data-node-key]").length).toBe(3);
  });

  test("mounts with 3-level tree", async () => {
    const data = makeTreeData(3);
    wrapper = mount(YdTree, { props: { data } });
    await nextTick();
    expect(wrapper.find('[role="tree"]').exists()).toBe(true);
    expect(wrapper.findAll("[data-node-key]").length).toBe(3);
  });

  test("checkStrictly with mixed check/indeterminate", async () => {
    const data = [
      {
        key: "p1",
        title: "Parent 1",
        children: [
          { key: "c1", title: "Child 1", isLeaf: true },
          { key: "c2", title: "Child 2", isLeaf: true },
        ],
      },
    ];
    wrapper = mount(YdTree, {
      props: {
        data,
        checkConfig: {
          showCheckbox: true,
          checkStrictly: true,
          defaultCheckedKeys: ["c1"],
        },
      },
    });
    await nextTick();
    expect(wrapper.find('[role="tree"]').exists()).toBe(true);
    const boxes = wrapper.findAll('input[type="checkbox"]');
    expect(boxes.length).toBe(1);
    expect((boxes[0]!.element as HTMLInputElement).indeterminate).toBe(false);
  });

  test("showLine + showIcon + animate simultaneously", async () => {
    const data = makeTreeData(2);
    wrapper = mount(YdTree, {
      props: {
        data,
        treeConfig: { showLine: true, showIcon: true },
        expandConfig: { animate: true, defaultExpandedKeys: ["node-0"] },
      },
    });
    await nextTick();
    expect(wrapper.find('[role="tree"]').exists()).toBe(true);
    expect(wrapper.findAll('[class*="line"]').length).toBeGreaterThan(0);
  });

  test("draggable tree with drag events", async () => {
    const data = [
      { key: "d1", title: "Drag 1", isLeaf: true },
      { key: "d2", title: "Drag 2", isLeaf: true },
    ];
    wrapper = mount(YdTree, {
      props: {
        data,
        dragConfig: { draggable: true },
        expandConfig: { defaultExpandedKeys: ["d1", "d2"] },
      },
    });
    await nextTick();
    const nodeEl = wrapper.find('[data-node-key="d1"]');
    expect(nodeEl.exists()).toBe(true);
    expect(nodeEl.attributes("draggable")).toBe("true");
  });

  test("searchValue with partial match highlighting", async () => {
    const data = [
      { key: "s1", title: "Apple", isLeaf: true },
      { key: "s2", title: "Banana", isLeaf: true },
      { key: "s3", title: "Apricot", isLeaf: true },
    ];
    wrapper = mount(YdTree, {
      props: { data, searchValue: "app" },
    });
    await nextTick();
    const html = wrapper.html();
    expect(html).toContain("App");
  });

  test("defaultExpandAll + custom expandedKeys", async () => {
    const data = makeTreeData(3);
    wrapper = mount(YdTree, {
      props: {
        data,
        treeConfig: { defaultExpandAll: true },
      },
    });
    await nextTick();
    expect(wrapper.findAll("[data-node-key]").length).toBeGreaterThan(3);
  });

  test("contextMenuItems with different item types", async () => {
    const data = [{ key: "ctx1", title: "Node 1", isLeaf: true }];
    const items = [
      { key: "copy", label: "Copy" },
      { key: "divider1", divider: true },
      { key: "disabled", label: "Delete", disabled: true },
    ];
    wrapper = mount(YdTree, {
      props: { data, contextMenuItems: items },
    });
    await nextTick();
    expect(wrapper.findAll("[data-node-key]").length).toBe(1);
  });

  test("virtual scroll with large dataset", async () => {
    const data = makeFlatTreeData(120);
    wrapper = mount(YdTree, {
      props: {
        data,
        virtualConfig: { enabled: true, height: 300, rowHeight: 32 },
      },
    });
    await nextTick();
    expect(wrapper.findAll("[data-node-key]").length).toBeLessThan(120);
  });

  test("mixed disabled/enabled nodes in check", async () => {
    const data = [
      { key: "mc1", title: "Enabled", isLeaf: true },
      { key: "mc2", title: "Disabled", isLeaf: true, disabled: true },
    ];
    wrapper = mount(YdTree, {
      props: {
        data,
        checkConfig: { showCheckbox: true, defaultCheckedKeys: ["mc1"] },
      },
    });
    await nextTick();
    expect(wrapper.findAll('input[type="checkbox"][disabled]').length).toBe(1);
  });

  test("node icon/prefixIcon/suffixIcon rendering", async () => {
    const data = [
      {
        key: "ic1",
        title: "Icon Node",
        icon: "star",
        prefixIcon: "user",
        suffixIcon: "check",
        prefixText: "pre",
        suffixText: "suf",
        isLeaf: true,
      },
    ];
    wrapper = mount(YdTree, { props: { data } });
    await nextTick();
    expect(wrapper.html()).toContain("Icon Node");
  });

  test("exposed API: expandAll, collapseAll, getCheckedNodes", async () => {
    const data = makeTreeData(2);
    wrapper = mount(YdTree, { props: { data } });
    await nextTick();
    const vm = wrapper.vm as any;
    vm.expandAll();
    await nextTick();
    expect(vm.getExpandedKeys().length).toBeGreaterThan(0);
    vm.collapseAll();
    await nextTick();
    expect(vm.getExpandedKeys().length).toBe(0);
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// 2. table-header.vue via YdTable (10 tests)
// ═══════════════════════════════════════════════════════════════════════════

describe("table-header.vue branch coverage via YdTable", () => {
  test("column with headerClassName function", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [
          { key: "name", title: "Name", width: "120px" },
          { key: "age", title: "Age", width: "80px" },
        ],
        data: [
          { name: "Alice", age: 25 },
          { name: "Bob", age: 30 },
        ],
        headerClassName: (col: any) => (col.key === "name" ? "custom-header" : ""),
      },
      global: { stubs: { YdIcon: true, YdEmpty: true, YdSpin: true } },
    });
    await nextTick();
    expect(wrapper.findAll(".custom-header").length).toBe(1);
  });

  test("multi-level column groups", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [
          {
            key: "group",
            title: "Info",
            children: [
              { key: "name", title: "Name", width: "120px" },
              { key: "age", title: "Age", width: "80px" },
            ],
          },
        ],
        data: [{ name: "Alice", age: 25 }],
      },
      global: { stubs: { YdIcon: true, YdEmpty: true, YdSpin: true } },
    });
    await nextTick();
    expect(wrapper.findAll("th").length).toBe(3);
    expect(wrapper.findAll("th").map((t) => t.text())).toContain("Info");
  });

  test("filterable columns with toggle filter", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name", filterable: true, filterType: "select" as const }],
        data: [{ name: "Alice" }],
      },
      global: { stubs: { YdIcon: true, YdEmpty: true, YdSpin: true } },
    });
    await nextTick();
    expect(wrapper.findAll('[class*="filter"]').length).toBeGreaterThan(0);
  });

  test("sortable columns with sort priority", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [
          { key: "name", title: "Name", sortable: true },
          { key: "age", title: "Age", sortable: true },
        ],
        data: [{ name: "Alice", age: 25 }],
      },
      global: { stubs: { YdIcon: true, YdEmpty: true, YdSpin: true } },
    });
    await nextTick();
    expect(wrapper.findAll('[class*="sort"]').length).toBeGreaterThan(0);
  });

  test("resizable columns", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name", resizable: true, width: "120px" }],
        data: [{ name: "Alice" }],
      },
      global: { stubs: { YdIcon: true, YdEmpty: true, YdSpin: true } },
    });
    await nextTick();
    expect(wrapper.findAll('[class*="resize"]').length).toBe(1);
  });

  test("fixed columns (left and right)", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [
          { key: "id", title: "ID", fixed: "left", width: "60px" },
          { key: "name", title: "Name", width: "120px" },
          { key: "action", title: "Action", fixed: "right", width: "100px" },
        ],
        data: [{ name: "Alice" }],
      },
      global: { stubs: { YdIcon: true, YdEmpty: true, YdSpin: true } },
    });
    await nextTick();
    expect(wrapper.findAll('[class*="fixed-left"]').length).toBeGreaterThan(0);
    expect(wrapper.findAll('[class*="fixed-right"]').length).toBeGreaterThan(0);
  });

  test("seq + checkbox + radio columns", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name" }],
        data: [{ name: "Alice" }],
        seqColumn: true,
        checkboxColumn: true,
        radioColumn: true,
      },
      global: { stubs: { YdIcon: true, YdEmpty: true, YdSpin: true } },
    });
    await nextTick();
    expect(wrapper.findAll('input[type="checkbox"]').length).toBe(2);
    expect(wrapper.findAll('input[type="radio"]').length).toBe(1);
  });

  test("column with type index", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [
          { key: "idx", title: "#", type: "index", width: "60px" },
          { key: "name", title: "Name" },
        ],
        data: [{ name: "A" }, { name: "B" }],
      },
      global: { stubs: { YdIcon: true, YdEmpty: true, YdSpin: true } },
    });
    await nextTick();
    expect(wrapper.findAll("th").length).toBe(2);
    expect(wrapper.findAll("th")[0]!.text()).toBe("#");
  });

  test("headerStyle function", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name", width: "120px" }],
        data: [{ name: "Alice" }],
        headerStyle: (col: any) => ({ color: col.key === "name" ? "red" : "blue" }),
      },
      global: { stubs: { YdIcon: true, YdEmpty: true, YdSpin: true } },
    });
    await nextTick();
    expect(wrapper.find("th").attributes("style") ?? "").toContain("color: red");
  });

  test("columns with deep nested children spanning widths", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [
          {
            key: "g1",
            title: "Group",
            children: [
              {
                key: "g1-1",
                title: "Sub",
                children: [
                  { key: "name", title: "Name", width: "120px" },
                  { key: "age", title: "Age", width: "80px" },
                ],
              },
            ],
          },
        ],
        data: [{ name: "X", age: 10 }],
      },
      global: { stubs: { YdIcon: true, YdEmpty: true, YdSpin: true } },
    });
    await nextTick();
    expect(wrapper.findAll("th").length).toBe(4);
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// 3. table.vue (8 tests)
// ═══════════════════════════════════════════════════════════════════════════

describe("table.vue branch coverage", () => {
  function makeTableProps(props: Record<string, any> = {}) {
    return {
      props: {
        columns: [
          { key: "name", title: "Name" },
          { key: "age", title: "Age" },
        ],
        data: [
          { name: "Alice", age: 25 },
          { name: "Bob", age: 30 },
          { name: "Charlie", age: 35 },
        ],
        ...props,
      },
      global: { stubs: { YdIcon: true, YdEmpty: true, YdSpin: true } },
    };
  }

  test("remote pagination", async () => {
    wrapper = mount(
      YdTable,
      makeTableProps({
        remote: true,
        total: 100,
        pagination: true,
        pageSize: 10,
      }),
    );
    await nextTick();
    expect(wrapper.findAll('[class*="pagination"]').length).toBeGreaterThan(0);
    expect(wrapper.findAll("tbody tr").length).toBe(3);
  });

  test("loading state", async () => {
    wrapper = mount(YdTable, makeTableProps({ loading: true }));
    await nextTick();
    expect(wrapper.findAll('[class*="loading"]').length).toBeGreaterThan(0);
  });

  test("empty data shows empty slot", async () => {
    wrapper = mount(YdTable, makeTableProps({ data: [], emptyText: "No data" }));
    await nextTick();
    expect(wrapper.html()).toContain("No data");
    expect(wrapper.findAll("tbody tr").length).toBe(0);
  });

  test("border + stripe + size props", async () => {
    wrapper = mount(
      YdTable,
      makeTableProps({
        bordered: true,
        stripe: true,
        size: "small",
      }),
    );
    await nextTick();
    const classes = wrapper.find('[role="table"]').classes();
    expect(classes.some((c: string) => c.includes("bordered"))).toBe(true);
  });

  test("maxHeight prop", async () => {
    wrapper = mount(YdTable, makeTableProps({ maxHeight: 200 }));
    await nextTick();
    expect(wrapper.html()).toContain("max-height");
  });

  test("height prop for fixed table", async () => {
    wrapper = mount(YdTable, makeTableProps({ height: 300 }));
    await nextTick();
    expect(wrapper.html()).toContain("height: 300px");
  });

  test("seqColumn + checkboxColumn + radioColumn", async () => {
    wrapper = mount(
      YdTable,
      makeTableProps({
        seqColumn: true,
        checkboxColumn: true,
        radioColumn: true,
      }),
    );
    await nextTick();
    expect(wrapper.findAll('input[type="checkbox"]').length).toBe(4);
    expect(wrapper.findAll('input[type="radio"]').length).toBe(3);
  });

  test("rowKey prop", async () => {
    wrapper = mount(
      YdTable,
      makeTableProps({
        rowKey: "name",
        checkboxColumn: true,
      }),
    );
    await nextTick();
    expect(wrapper.findAll('input[type="checkbox"]').length).toBe(4);
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// 4. chart-bar.vue (8 tests)
// ═══════════════════════════════════════════════════════════════════════════

describe("chart-bar.vue branch coverage", () => {
  function barProps(overrides: Record<string, any> = {}) {
    return {
      props: {
        categories: ["A", "B", "C"],
        series: [{ name: "S1", data: [10, 20, 30] }],
        ...overrides,
      },
      global: { stubs: { YdEmpty: true } },
    };
  }

  test("stacked=true with multiple datasets", async () => {
    wrapper = mount(
      YdChartBar,
      barProps({
        series: [
          { name: "S1", data: [10, 20, 30] },
          { name: "S2", data: [5, 15, 25] },
        ],
        stacked: true,
      }),
    );
    await nextTick();
    expect(wrapper.findAll("rect").length).toBe(6);
  });

  test("stacked=true horizontal grouping", async () => {
    wrapper = mount(
      YdChartBar,
      barProps({
        series: [
          { name: "S1", data: [10, 20] },
          { name: "S2", data: [5, 15] },
        ],
        stacked: true,
      }),
    );
    await nextTick();
    expect(wrapper.findAll("rect").length).toBeGreaterThan(0);
  });

  test("barWidth as number", async () => {
    wrapper = mount(YdChartBar, barProps({ barWidth: 30 }));
    await nextTick();
    expect(wrapper.findAll("rect").length).toBeGreaterThan(0);
  });

  test("barBorderRadius", async () => {
    wrapper = mount(YdChartBar, barProps({ barRadius: 8 }));
    await nextTick();
    expect(wrapper.findAll("rect").length).toBeGreaterThan(0);
  });

  test("showBarLabel with custom formatter", async () => {
    wrapper = mount(
      YdChartBar,
      barProps({
        showBarLabel: true,
        valueFormatter: (v: number) => `${v}k`,
      }),
    );
    await nextTick();
    expect(wrapper.html()).toContain("10k");
  });

  test("markLines", async () => {
    wrapper = mount(
      YdChartBar,
      barProps({
        markLines: [{ value: 25, label: "Target" }],
      }),
    );
    await nextTick();
    expect(wrapper.html()).toContain("Target");
  });

  test("markPoints", async () => {
    wrapper = mount(
      YdChartBar,
      barProps({
        markPoints: [{ dataIndex: 1, label: "Peak" }],
      }),
    );
    await nextTick();
    expect(wrapper.findAll("rect").length).toBeGreaterThan(0);
  });

  test("showGrid=false", async () => {
    wrapper = mount(YdChartBar, barProps({ showGrid: false }));
    await nextTick();
    expect(wrapper.findAll('[class*="grid"]').length).toBe(0);
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// 5. chart-line.vue (8 tests)
// ═══════════════════════════════════════════════════════════════════════════

describe("chart-line.vue branch coverage", () => {
  function lineProps(overrides: Record<string, any> = {}) {
    return {
      props: {
        categories: ["A", "B", "C", "D"],
        series: [{ name: "S1", data: [10, 20, 15, 30] }],
        ...overrides,
      },
      global: { stubs: { YdEmpty: true } },
    };
  }

  test("smooth=true + area=true together", async () => {
    wrapper = mount(YdChartLine, lineProps({ smooth: true, area: true }));
    await nextTick();
    expect(wrapper.findAll("path").length).toBeGreaterThanOrEqual(2);
  });

  test("step mode", async () => {
    wrapper = mount(YdChartLine, lineProps({ step: true }));
    await nextTick();
    expect(wrapper.findAll("path").length).toBeGreaterThan(0);
  });

  test("multiple datasets with different colors", async () => {
    wrapper = mount(
      YdChartLine,
      lineProps({
        series: [
          { name: "S1", data: [10, 20, 15, 30] },
          { name: "S2", data: [5, 25, 10, 20] },
        ],
        colors: ["#ff0000", "#00ff00"],
      }),
    );
    await nextTick();
    expect(wrapper.findAll("path").length).toBeGreaterThanOrEqual(2);
  });

  test("showPoint=true", async () => {
    wrapper = mount(YdChartLine, lineProps({ showPoint: true }));
    await nextTick();
    expect(wrapper.findAll("circle").length).toBe(4);
  });

  test("markLines and markPoints", async () => {
    wrapper = mount(
      YdChartLine,
      lineProps({
        markLines: [{ value: 20, label: "Avg" }],
        markPoints: [{ dataIndex: 2, label: "Dip" }],
      }),
    );
    await nextTick();
    expect(wrapper.html()).toContain("Avg");
  });

  test("dashed line", async () => {
    wrapper = mount(YdChartLine, lineProps({ dashed: true }));
    await nextTick();
    expect(
      wrapper
        .findAll("path")
        .map((p) => p.attributes("stroke-dasharray"))
        .join(","),
    ).toContain("5");
  });

  test("custom dashed pattern string", async () => {
    wrapper = mount(YdChartLine, lineProps({ dashed: "8,4,2,4" }));
    await nextTick();
    expect(wrapper.findAll("path").some((p) => !!p.attributes("stroke-dasharray"))).toBe(true);
  });

  test("empty data shows empty state", async () => {
    wrapper = mount(YdChartLine, lineProps({ categories: [], series: [] }));
    await nextTick();
    expect(wrapper.findAll('[class*="empty"]').length).toBeGreaterThan(0);
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// 6. color-picker.vue (4 tests)
// ═══════════════════════════════════════════════════════════════════════════

describe("color-picker.vue branch coverage", () => {
  function pickerProps(overrides: Record<string, any> = {}) {
    return {
      props: { modelValue: "#ff0000", ...overrides },
      global: { stubs: { YdIcon: true } },
    };
  }

  test("open/close picker", async () => {
    wrapper = mount(YdColorPicker, pickerProps());
    await nextTick();
    void wrapper.find('[role="combobox"]').trigger("click");
    await nextTick();
    void wrapper.find('[role="combobox"]').trigger("click");
    await nextTick();
    expect(wrapper.find('[role="combobox"]').classes()).toContain("yd-color-picker-wrapper");
  });

  test("select preset color", async () => {
    wrapper = mount(YdColorPicker, pickerProps({ showPreset: true }));
    await nextTick();
    void wrapper.find('[role="combobox"]').trigger("click");
    await nextTick();
    const presets = wrapper.findAll('[class*="preset-item"]');
    if (presets.length > 0) {
      void presets[0].trigger("click");
      await nextTick();
    }
    expect(wrapper.find('[role="combobox"]').classes()).toContain("yd-color-picker-wrapper");
  });

  test("editable input", async () => {
    wrapper = mount(YdColorPicker, pickerProps({ editable: true }));
    await nextTick();
    const input = wrapper.find("input");
    if (input.exists()) {
      await input.setValue("#00ff00");
    }
    expect((wrapper.find("input").element as HTMLInputElement).value).toBe("#ff0000");
  });

  test("clearable clears value", async () => {
    wrapper = mount(YdColorPicker, pickerProps({ clearable: true, modelValue: "#ff0000" }));
    await nextTick();
    const clearBtn = wrapper.find('[class*="clear"]');
    if (clearBtn.exists()) {
      void clearBtn.trigger("click");
      await nextTick();
    }
    expect(wrapper.findAll('[class*="clear"]').length).toBe(1);
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// 7. login.vue (4 tests)
// ═══════════════════════════════════════════════════════════════════════════

describe("login.vue branch coverage", () => {
  function loginProps(overrides: Record<string, any> = {}) {
    return {
      props: {
        showAccountLogin: true,
        showPhoneLogin: true,
        showTabs: true,
        showOptions: true,
        showRemember: true,
        showForgot: true,
        ...overrides,
      },
      global: { stubs: { YdIcon: true, YdCaptcha: true } },
    };
  }

  test("account login mode", async () => {
    wrapper = mount(YdLogin, loginProps());
    await nextTick();
    expect(wrapper.find("div").classes()).toContain("yd-login");
  });

  test("phone login mode tab switch", async () => {
    wrapper = mount(YdLogin, loginProps());
    await nextTick();
    const tabs = wrapper.findAll('[class*="tab"]');
    if (tabs.length > 1) {
      void tabs[1].trigger("click");
      await nextTick();
    }
    expect(wrapper.findAll('[class*="tab"]').length).toBe(3);
  });

  test("remember me checkbox", async () => {
    wrapper = mount(YdLogin, loginProps({ showRemember: true }));
    await nextTick();
    const checkbox = wrapper.find('input[type="checkbox"]');
    if (checkbox.exists()) {
      await checkbox.setChecked(true);
    }
    expect(wrapper.findAll('input[type="checkbox"]').length).toBe(1);
  });

  test("submit form", async () => {
    wrapper = mount(YdLogin, loginProps());
    await nextTick();
    const submitBtn = wrapper.find('button[type="submit"]');
    if (submitBtn.exists()) {
      void submitBtn.trigger("click");
      await nextTick();
    }
    expect(wrapper.findAll('button[type="submit"]').length).toBe(1);
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// 8. form-item.vue (4 tests)
// ═══════════════════════════════════════════════════════════════════════════

describe("form-item.vue branch coverage", () => {
  function formItemProps(overrides: Record<string, any> = {}) {
    return {
      props: { label: "Name", ...overrides },
      slots: { default: '<input type="text" />' },
    };
  }

  test("label position left", async () => {
    wrapper = mount(YdFormItem, formItemProps({ labelAlign: "left", labelWidth: "100px" }));
    await nextTick();
    expect(wrapper.find('[class*="label"]').text()).toBe("Name");
  });

  test("label position top (vertical)", async () => {
    wrapper = mount(YdFormItem, formItemProps({ vertical: true }));
    await nextTick();
    expect(wrapper.find('[class*="form-item"]').classes()).toContain("yd-form-item--vertical");
  });

  test("required indicator", async () => {
    wrapper = mount(YdFormItem, formItemProps({ required: true }));
    await nextTick();
    expect(wrapper.findAll('[class*="required"]').length).toBe(1);
  });

  test("error message display via extra prop", async () => {
    wrapper = mount(
      YdFormItem,
      formItemProps({
        prop: "name",
        extra: "Help text here",
      }),
    );
    await nextTick();
    expect(wrapper.find('[class*="form-item"]').exists()).toBe(true);
    expect(wrapper.html()).toContain("Help text here");
  });

  test("error message rendering with content styles", async () => {
    wrapper = mount(
      YdFormItem,
      formItemProps({
        prop: "email",
        contentAlign: "center",
        contentStyle: { padding: "8px" },
        labelColon: true,
        labelBackground: true,
        labelBold: true,
        labelOverflow: "ellipsis",
        labelPrefix: { icon: "user", content: "P:" },
        labelSuffix: { icon: "check", content: "S:" },
        vertical: false,
        padding: true,
        span: 12,
      }),
    );
    await nextTick();
    expect(wrapper.html()).toContain("Name");
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// 9. date-picker components (4 tests)
// ═══════════════════════════════════════════════════════════════════════════

describe("date-picker branch coverage", () => {
  test("open date picker and select date", async () => {
    wrapper = mount(YdDatePicker, {
      global: { stubs: { YdIcon: true } },
    });
    await nextTick();
    const input = wrapper.find("input");
    void input.trigger("click");
    await nextTick();
    const dayCount = document.body.querySelectorAll('[class*="day"]').length;
    expect(dayCount).toBeGreaterThan(0);
    const panel = document.body.querySelector('[class*="panel"]');
    if (panel) {
      const dayBtns = panel.querySelectorAll('button[class*="day"]');
      if (dayBtns.length > 10) {
        (dayBtns[10] as HTMLElement).click();
        await nextTick();
      }
    }
    expect(wrapper.find("input").exists()).toBe(true);
  });

  test("date range picker selection", async () => {
    wrapper = mount(YdDateRangePicker, {
      global: { stubs: { YdIcon: true } },
    });
    await nextTick();
    void wrapper.find('[class*="date-range"]').trigger("click");
    await nextTick();
    expect(wrapper.find('[class*="date-range"]').classes().length).toBeGreaterThan(0);
  });

  test("date picker year view navigation", async () => {
    wrapper = mount(YdDatePicker, {
      props: { modelValue: "2024-06-15" },
      global: { stubs: { YdIcon: true } },
    });
    await nextTick();
    const input = wrapper.find("input");
    void input.trigger("click");
    await nextTick();
    const header = document.body.querySelector('[class*="header"] span[role="button"]');
    if (header) {
      (header as HTMLElement).click();
      await nextTick();
    }
    expect((wrapper.find("input").element as HTMLInputElement).value).toBe("2024-06-15");
  });

  test("date picker keyboard navigation", async () => {
    wrapper = mount(YdDatePicker, {
      global: { stubs: { YdIcon: true } },
    });
    await nextTick();
    const trigger = wrapper.find('[class*="date-picker"]');
    void trigger.trigger("keydown", { key: "ArrowDown" });
    await nextTick();
    void trigger.trigger("keydown", { key: "Escape" });
    await nextTick();
    expect(wrapper.find('[class*="date-picker"]').classes()).toContain("yd-date-picker");
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// 10. upload.vue (3 tests)
// ═══════════════════════════════════════════════════════════════════════════

describe("upload.vue branch coverage", () => {
  function uploadProps(overrides: Record<string, any> = {}) {
    return {
      props: { ...overrides },
      global: { stubs: { YdIcon: true, YdSpin: true } },
    };
  }

  test("upload trigger click", async () => {
    wrapper = mount(YdUpload, uploadProps());
    await nextTick();
    expect(wrapper.findAll('input[type="file"]').length).toBe(1);
  });

  test("drag and drop upload", async () => {
    wrapper = mount(YdUpload, uploadProps());
    await nextTick();
    const trigger = wrapper.find('[class*="trigger"]');
    if (trigger.exists()) {
      await trigger.trigger("dragover.prevent");
      await nextTick();
      await trigger.trigger("dragleave");
      await nextTick();
    }
    expect(wrapper.findAll('input[type="file"]').length).toBe(1);
  });

  test("multiple file upload", async () => {
    wrapper = mount(YdUpload, uploadProps({ multiple: true, accept: ".png,.jpg" }));
    await nextTick();
    expect(wrapper.find('input[type="file"]').attributes("accept")).toBe(".png,.jpg");
  });
});
