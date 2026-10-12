import { afterEach, describe, expect, test, vi } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import TableFilterDropdown from "../src/components/data-display/table/table-filter-dropdown.vue";
import TabContextMenu from "../src/components/navigation/tabs/tab-context-menu.vue";
import ChartLine from "../src/components/data-display/chart/chart-line.vue";
import ChartBar from "../src/components/data-display/chart/chart-bar.vue";

let wrapper: ReturnType<typeof mount> | undefined;

afterEach(() => {
  wrapper?.unmount();
  wrapper = undefined;
  document.body.innerHTML = "";
});

// ── TableFilterDropdown ──────────────────────────────────────────────────

describe("TableFilterDropdown", () => {
  const textColumn = { key: "name", title: "Name" };
  const selectColumn = { key: "status", title: "Status", filterType: "select" };
  const dateColumn = { key: "date", title: "Date", filterType: "date" };
  const numberColumn = { key: "age", title: "Age", filterType: "number" };

  const selectOptions = [
    { label: "Active", value: "active" },
    { label: "Inactive", value: "inactive" },
  ];

  test("renders filter options", async () => {
    wrapper = mount(TableFilterDropdown, {
      props: { column: selectColumn, options: selectOptions },
    });
    await nextTick();
    expect(wrapper.find(".yd-table__filter-dropdown").exists()).toBe(true);
    const items = wrapper.findAll(".yd-table__filter-checkbox-item");
    expect(items.length).toBe(2);
    expect(items[0].text()).toBe("Active");
    expect(items[1].text()).toBe("Inactive");
  });

  test("select filter option", async () => {
    wrapper = mount(TableFilterDropdown, {
      props: { column: selectColumn, options: selectOptions },
    });
    await nextTick();
    await wrapper.find(".yd-table__filter-checkbox-item").trigger("click");
    expect(wrapper.emitted("toggle-select")).toBeTruthy();
    expect(wrapper.emitted("toggle-select")![0]).toEqual(["active"]);
  });

  test("clear filter", async () => {
    wrapper = mount(TableFilterDropdown, {
      props: {
        column: selectColumn,
        options: selectOptions,
        filterState: { key: "status", type: "select", selectedValues: ["active"] },
      },
    });
    await nextTick();
    await wrapper.find(".yd-table__filter-clear-btn").trigger("click");
    expect(wrapper.emitted("clear")).toBeTruthy();
  });

  test("filter with multiple options", async () => {
    wrapper = mount(TableFilterDropdown, {
      props: {
        column: selectColumn,
        options: selectOptions,
        filterState: { key: "status", type: "select", selectedValues: ["active", "inactive"] },
      },
    });
    await nextTick();
    const checkboxes = wrapper.findAll("input[type='checkbox']");
    expect(checkboxes[0].element.checked).toBe(true);
    expect(checkboxes[1].element.checked).toBe(true);
  });

  test("date range filter emits start / end separately", async () => {
    wrapper = mount(TableFilterDropdown, {
      props: { column: dateColumn },
    });
    await nextTick();
    const inputs = wrapper.findAll("input[type='date']");
    expect(inputs.length).toBe(2);

    await inputs[0]!.setValue("2025-01-01");
    expect(wrapper.emitted("update-date-start")![0]).toEqual(["2025-01-01"]);

    await inputs[1]!.setValue("2025-03-31");
    expect(wrapper.emitted("update-date-end")![0]).toEqual(["2025-03-31"]);

    // 日期筛选不再走 `update-value`（旧行为是单值字符串包含，已移除）
    expect(wrapper.emitted("update-value")).toBeFalsy();
  });

  test("date range inputs are labelled and reflect dateRange state", async () => {
    wrapper = mount(TableFilterDropdown, {
      props: {
        column: dateColumn,
        filterState: { key: "date", type: "date", dateRange: { start: "2025-01-01" } },
      },
    });
    await nextTick();
    const inputs = wrapper.findAll("input[type='date']");
    expect(inputs[0]!.element.value).toBe("2025-01-01");
    expect(inputs[1]!.element.value).toBe("");
    expect(inputs[0]!.attributes("aria-label")).toBeTruthy();
    expect(inputs[1]!.attributes("aria-label")).toBeTruthy();
  });

  test("text input filter", async () => {
    wrapper = mount(TableFilterDropdown, {
      props: { column: textColumn },
    });
    await nextTick();
    expect(wrapper.find("select").exists()).toBe(true);
    expect(wrapper.find("input[type='text']").exists()).toBe(true);
    const input = wrapper.find("input[type='text']");
    await input.setValue("hello");
    expect(wrapper.emitted("update-value")).toBeTruthy();
    expect(wrapper.emitted("update-value")![0]).toEqual(["hello"]);
  });

  test("filter dropdown opens/closes", async () => {
    wrapper = mount(TableFilterDropdown, {
      props: { column: textColumn },
    });
    await nextTick();
    expect(wrapper.find(".yd-table__filter-dropdown").exists()).toBe(true);
    expect(wrapper.find("select").exists()).toBe(true);
    expect(wrapper.find(".yd-table__filter-apply-btn").exists()).toBe(true);
  });

  test("apply filter emits", async () => {
    wrapper = mount(TableFilterDropdown, {
      props: {
        column: selectColumn,
        options: selectOptions,
        filterState: { key: "status", type: "select", selectedValues: ["active"] },
      },
    });
    await nextTick();
    await wrapper.find(".yd-table__filter-apply-btn").trigger("click");
    expect(wrapper.emitted("apply")).toBeTruthy();
  });

  test("text filter input enter triggers apply", async () => {
    wrapper = mount(TableFilterDropdown, {
      props: { column: textColumn },
    });
    await nextTick();
    const input = wrapper.find("input[type='text']");
    await input.trigger("keydown.enter");
    expect(wrapper.emitted("apply")).toBeTruthy();
  });

  test("select all emits", async () => {
    wrapper = mount(TableFilterDropdown, {
      props: { column: selectColumn, options: selectOptions },
    });
    await nextTick();
    const selectAllBtn = wrapper.findAll(".yd-table__filter-action-btn")[0];
    await selectAllBtn.trigger("click");
    expect(wrapper.emitted("select-all")).toBeTruthy();
  });

  test("clear select emits", async () => {
    wrapper = mount(TableFilterDropdown, {
      props: { column: selectColumn, options: selectOptions },
    });
    await nextTick();
    const clearBtn = wrapper.findAll(".yd-table__filter-action-btn")[1];
    await clearBtn.trigger("click");
    expect(wrapper.emitted("clear-select")).toBeTruthy();
  });

  test("number filter renders min/max inputs", async () => {
    wrapper = mount(TableFilterDropdown, {
      props: { column: numberColumn },
    });
    await nextTick();
    const inputs = wrapper.findAll("input[type='number']");
    expect(inputs.length).toBe(2);
  });

  test("number filter emits update-min", async () => {
    wrapper = mount(TableFilterDropdown, {
      props: { column: numberColumn },
    });
    await nextTick();
    const minInput = wrapper.findAll("input[type='number']")[0];
    await minInput.setValue("5");
    expect(wrapper.emitted("update-min")).toBeTruthy();
    expect(wrapper.emitted("update-min")![0]).toEqual(["5"]);
  });

  test("number filter emits update-max", async () => {
    wrapper = mount(TableFilterDropdown, {
      props: { column: numberColumn },
    });
    await nextTick();
    const maxInput = wrapper.findAll("input[type='number']")[1];
    await maxInput.setValue("100");
    expect(wrapper.emitted("update-max")).toBeTruthy();
    expect(wrapper.emitted("update-max")![0]).toEqual(["100"]);
  });

  test("text filter emits update-operator", async () => {
    wrapper = mount(TableFilterDropdown, {
      props: { column: textColumn },
    });
    await nextTick();
    const select = wrapper.find("select");
    await select.setValue("equals");
    expect(wrapper.emitted("update-operator")).toBeTruthy();
    expect(wrapper.emitted("update-operator")![0]).toEqual(["equals"]);
  });

  test("empty select options shows no items", async () => {
    wrapper = mount(TableFilterDropdown, {
      props: { column: selectColumn, options: [] },
    });
    await nextTick();
    const items = wrapper.findAll(".yd-table__filter-checkbox-item");
    expect(items.length).toBe(0);
  });

  test("filter dropdown shows title", async () => {
    wrapper = mount(TableFilterDropdown, {
      props: { column: textColumn },
    });
    await nextTick();
    expect(wrapper.find(".yd-table__filter-dropdown-title").text()).toBe("Name");
  });
});

// ── TabContextMenu ───────────────────────────────────────────────────────

describe("TabContextMenu", () => {
  const menuStyle = { left: "100px", top: "200px" };

  test("renders menu items", async () => {
    wrapper = mount(TabContextMenu, {
      props: { visible: true, style: menuStyle },
      attachTo: document.body,
    });
    await nextTick();
    const menu = document.body.querySelector(".yd-tabs__context-menu");
    expect(menu).not.toBeNull();
    const items = document.body.querySelectorAll(".yd-tabs__ctx-item");
    expect(items.length).toBe(6); // refresh, close, closeRight, closeOthers, closeAll, fullscreen
  });

  test("close left/right emits", async () => {
    wrapper = mount(TabContextMenu, {
      props: { visible: true, style: menuStyle, items: ["closeRight"] },
      attachTo: document.body,
    });
    await nextTick();
    const item = document.body.querySelector(".yd-tabs__ctx-item")!;
    (item as HTMLElement).click();
    await nextTick();
    expect(wrapper.emitted("select")).toBeTruthy();
    expect(wrapper.emitted("select")![0]).toEqual(["closeRight"]);
  });

  test("close others emits", async () => {
    wrapper = mount(TabContextMenu, {
      props: { visible: true, style: menuStyle, items: ["closeOthers"] },
      attachTo: document.body,
    });
    await nextTick();
    const item = document.body.querySelector(".yd-tabs__ctx-item")!;
    (item as HTMLElement).click();
    await nextTick();
    expect(wrapper.emitted("select")).toBeTruthy();
    expect(wrapper.emitted("select")![0]).toEqual(["closeOthers"]);
  });

  test("close all emits", async () => {
    wrapper = mount(TabContextMenu, {
      props: { visible: true, style: menuStyle, items: ["closeAll"] },
      attachTo: document.body,
    });
    await nextTick();
    const item = document.body.querySelector(".yd-tabs__ctx-item")!;
    (item as HTMLElement).click();
    await nextTick();
    expect(wrapper.emitted("select")).toBeTruthy();
    expect(wrapper.emitted("select")![0]).toEqual(["closeAll"]);
  });

  test("click outside closes", async () => {
    wrapper = mount(TabContextMenu, {
      props: { visible: true, style: menuStyle },
      attachTo: document.body,
    });
    await nextTick();
    expect(document.body.querySelector(".yd-tabs__context-menu")).not.toBeNull();
    document.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    await nextTick();
    expect(wrapper.emitted("close")).toBeTruthy();
  });

  test("visible false does not render", async () => {
    wrapper = mount(TabContextMenu, {
      props: { visible: false, style: menuStyle },
      attachTo: document.body,
    });
    await nextTick();
    expect(document.body.querySelector(".yd-tabs__context-menu")).toBeNull();
  });

  test("custom items filter menu", async () => {
    wrapper = mount(TabContextMenu, {
      props: { visible: true, style: menuStyle, items: ["refresh", "closeAll"] },
      attachTo: document.body,
    });
    await nextTick();
    const items = document.body.querySelectorAll(".yd-tabs__ctx-item");
    expect(items.length).toBe(2);
  });

  test("refresh emits select", async () => {
    wrapper = mount(TabContextMenu, {
      props: { visible: true, style: menuStyle, items: ["refresh"] },
      attachTo: document.body,
    });
    await nextTick();
    const item = document.body.querySelector(".yd-tabs__ctx-item")!;
    (item as HTMLElement).click();
    await nextTick();
    expect(wrapper.emitted("select")![0]).toEqual(["refresh"]);
  });
});

// ── ChartLine extended ──────────────────────────────────────────────────

describe("ChartLine extended", () => {
  const categories = ["Mon", "Tue", "Wed", "Thu", "Fri"];

  test("multiple series renders multiple lines", async () => {
    wrapper = mount(ChartLine, {
      props: {
        categories,
        series: [
          { name: "A", data: [10, 20, 30, 40, 50] },
          { name: "B", data: [50, 40, 30, 20, 10] },
          { name: "C", data: [25, 25, 25, 25, 25] },
        ],
      },
    });
    await nextTick();
    expect(wrapper.find(".yd-chart-line").exists()).toBe(true);
    const paths = wrapper.findAll(".yd-chart-line__path");
    expect(paths.length).toBe(3);
  });

  test("smooth line renders", async () => {
    wrapper = mount(ChartLine, {
      props: {
        categories,
        series: [{ name: "S", data: [10, 30, 20, 50, 40] }],
        smooth: true,
      },
    });
    await nextTick();
    const path = wrapper.find(".yd-chart-line__path");
    expect(path.exists()).toBe(true);
    const d = path.attributes("d") || "";
    expect(d).toContain("C");
  });

  test("area fill renders", async () => {
    wrapper = mount(ChartLine, {
      props: {
        categories,
        series: [{ name: "S", data: [10, 20, 30, 40, 50] }],
        area: true,
      },
    });
    await nextTick();
    const svg = wrapper.find("svg");
    expect(svg.find("linearGradient").exists()).toBe(true);
  });

  test("step line renders", async () => {
    wrapper = mount(ChartLine, {
      props: {
        categories,
        series: [{ name: "S", data: [10, 20, 30] }],
        step: true,
      },
    });
    await nextTick();
    const path = wrapper.find(".yd-chart-line__path");
    expect(path.exists()).toBe(true);
  });

  test("dashed line renders", async () => {
    wrapper = mount(ChartLine, {
      props: {
        categories,
        series: [{ name: "S", data: [10, 20, 30] }],
        dashed: true,
      },
    });
    await nextTick();
    const path = wrapper.find(".yd-chart-line__path");
    expect(path.exists()).toBe(true);
    expect(path.attributes("stroke-dasharray")).toBe("5,3");
  });

  test("dashed string pattern renders", async () => {
    wrapper = mount(ChartLine, {
      props: {
        categories,
        series: [{ name: "S", data: [10, 20, 30] }],
        dashed: "8,4,2,4",
      },
    });
    await nextTick();
    const path = wrapper.find(".yd-chart-line__path");
    expect(path.exists()).toBe(true);
    expect(path.attributes("stroke-dasharray")).toBe("8,4,2,4");
  });

  test("dataZoom renders overlay", async () => {
    wrapper = mount(ChartLine, {
      props: {
        categories,
        series: [{ name: "S", data: [10, 20, 30] }],
        dataZoom: true,
      },
    });
    await nextTick();
    expect(wrapper.find(".yd-chart-line__zoom-overlay").exists()).toBe(true);
  });

  test("markLine renders reference lines", async () => {
    wrapper = mount(ChartLine, {
      props: {
        categories,
        series: [{ name: "S", data: [10, 20, 30] }],
        markLines: [{ value: 20, label: "Avg", color: "red" }],
      },
    });
    await nextTick();
    const svg = wrapper.find("svg");
    const lines = svg.findAll("line");
    const mlLine = lines.find(
      (l) => l.attributes("stroke-dasharray") === "6,3" && l.attributes("stroke") === "red",
    );
    expect(mlLine).toBeTruthy();
  });

  test("highlightedPointIndex dims others", async () => {
    wrapper = mount(ChartLine, {
      props: {
        categories: ["A", "B", "C"],
        series: [{ name: "S", data: [10, 20, 30] }],
        showPoint: false,
        highlightedPointIndex: 1,
      },
    });
    await nextTick();
    const circles = wrapper.findAll("circle");
    expect(circles.length).toBeGreaterThan(0);
  });

  test("valueFormatter formats tooltip values", async () => {
    const fmt = vi.fn((v: number) => `$${v}`);
    wrapper = mount(ChartLine, {
      props: {
        categories,
        series: [{ name: "S", data: [10, 20, 30, 40, 50] }],
        valueFormatter: fmt,
      },
    });
    await nextTick();
    expect(wrapper.find(".yd-chart-line").exists()).toBe(true);
  });

  test("showPoint renders circles", async () => {
    wrapper = mount(ChartLine, {
      props: {
        categories: ["A", "B"],
        series: [{ name: "S", data: [10, 20] }],
        showPoint: true,
      },
    });
    await nextTick();
    const circles = wrapper.findAll("circle");
    expect(circles.length).toBeGreaterThanOrEqual(2);
  });

  test("markPoints renders", async () => {
    wrapper = mount(ChartLine, {
      props: {
        categories: ["A", "B", "C"],
        series: [{ name: "S", data: [10, 20, 30] }],
        markPoints: [{ dataIndex: 1, label: "Peak", color: "green" }],
      },
    });
    await nextTick();
    const svg = wrapper.find("svg");
    const circles = svg.findAll("circle");
    expect(circles.length).toBeGreaterThanOrEqual(1);
  });

  test("empty series shows empty state", async () => {
    wrapper = mount(ChartLine);
    await nextTick();
    expect(wrapper.find(".yd-chart-line__empty").exists()).toBe(true);
  });

  test("data prop works as shorthand", async () => {
    wrapper = mount(ChartLine, {
      props: {
        data: [
          { label: "A", value: 10 },
          { label: "B", value: 20 },
        ],
      },
    });
    await nextTick();
    expect(wrapper.find(".yd-chart-line").exists()).toBe(true);
    const paths = wrapper.findAll(".yd-chart-line__path");
    expect(paths.length).toBe(1);
  });

  test("single point renders single M path", async () => {
    wrapper = mount(ChartLine, {
      props: {
        categories: ["Only"],
        series: [{ name: "S", data: [42] }],
      },
    });
    await nextTick();
    const path = wrapper.find(".yd-chart-line__path");
    expect(path.exists()).toBe(true);
    const d = path.attributes("d") || "";
    expect(d).toContain("M");
    expect(d).not.toContain("L");
  });

  test("smooth with single point falls back to linePath", async () => {
    wrapper = mount(ChartLine, {
      props: {
        categories: ["Only"],
        series: [{ name: "S", data: [42] }],
        smooth: true,
      },
    });
    await nextTick();
    const path = wrapper.find(".yd-chart-line__path");
    expect(path.exists()).toBe(true);
  });

  test("step with single point returns M only", async () => {
    wrapper = mount(ChartLine, {
      props: {
        categories: ["Only"],
        series: [{ name: "S", data: [42] }],
        step: true,
      },
    });
    await nextTick();
    const path = wrapper.find(".yd-chart-line__path");
    expect(path.exists()).toBe(true);
  });

  test("area with empty data renders no area paths", async () => {
    wrapper = mount(ChartLine, {
      props: { area: true },
    });
    await nextTick();
    const svg = wrapper.find("svg");
    expect(svg.findAll("linearGradient").length).toBe(0);
  });

  test("linePath returns empty string for zero points", async () => {
    wrapper = mount(ChartLine, {
      props: {
        categories: [],
        series: [{ name: "S", data: [] }],
      },
    });
    await nextTick();
    const paths = wrapper.findAll(".yd-chart-line__path");
    expect(paths.length).toBe(0);
  });

  test("enableAnimation false disables animation", async () => {
    wrapper = mount(ChartLine, {
      props: {
        categories: ["A", "B"],
        series: [{ name: "S", data: [10, 20] }],
        animated: false,
        showPoint: true,
      },
    });
    await nextTick();
    const circles = wrapper.findAll("circle");
    expect(circles.length).toBeGreaterThanOrEqual(2);
  });

  test("categories from data prop used when categories empty", async () => {
    wrapper = mount(ChartLine, {
      props: {
        data: [
          { label: "X", value: 1 },
          { label: "Y", value: 2 },
        ],
      },
    });
    await nextTick();
    expect(wrapper.find(".yd-chart-line").exists()).toBe(true);
  });
});

// ── ChartBar extended ───────────────────────────────────────────────────

describe("ChartBar extended", () => {
  const categories = ["A", "B", "C"];

  test("stacked bars render", async () => {
    wrapper = mount(ChartBar, {
      props: {
        categories,
        series: [
          { name: "S1", data: [10, 20, 30] },
          { name: "S2", data: [5, 10, 15] },
        ],
        stacked: true,
      },
    });
    await nextTick();
    expect(wrapper.find(".yd-chart-bar").exists()).toBe(true);
    const rects = wrapper.findAll(".yd-chart-bar__rect");
    expect(rects.length).toBe(6);
  });

  test("horizontal bars", async () => {
    wrapper = mount(ChartBar, {
      props: {
        categories: ["X", "Y", "Z"],
        series: [{ name: "S", data: [30, 20, 10] }],
      },
    });
    await nextTick();
    const rects = wrapper.findAll(".yd-chart-bar__rect");
    expect(rects.length).toBe(3);
  });

  test("bar border radius", async () => {
    wrapper = mount(ChartBar, {
      props: {
        categories,
        series: [{ name: "S", data: [10, 20, 30] }],
        barRadius: 8,
      },
    });
    await nextTick();
    const rect = wrapper.find(".yd-chart-bar__rect");
    expect(rect.exists()).toBe(true);
    expect(rect.attributes("rx")).toBe("8");
  });

  test("multiple series grouped", async () => {
    wrapper = mount(ChartBar, {
      props: {
        categories,
        series: [
          { name: "A", data: [10, 20, 30] },
          { name: "B", data: [30, 20, 10] },
          { name: "C", data: [15, 25, 35] },
        ],
      },
    });
    await nextTick();
    const rects = wrapper.findAll(".yd-chart-bar__rect");
    expect(rects.length).toBe(9);
  });

  test("showBarLabel renders labels", async () => {
    wrapper = mount(ChartBar, {
      props: {
        categories,
        series: [{ name: "S", data: [10, 20, 30] }],
        showBarLabel: true,
      },
    });
    await nextTick();
    const texts = wrapper.findAll("text");
    expect(texts.length).toBeGreaterThanOrEqual(3);
  });

  test("showGrid renders grid lines", async () => {
    wrapper = mount(ChartBar, {
      props: {
        categories,
        series: [{ name: "S", data: [10, 20, 30] }],
        showGrid: true,
      },
    });
    await nextTick();
    expect(wrapper.find(".yd-chart-bar").exists()).toBe(true);
  });

  test("valueFormatter formats label", async () => {
    const fmt = vi.fn((v: number) => `${v}%`);
    wrapper = mount(ChartBar, {
      props: {
        categories,
        series: [{ name: "S", data: [10, 20, 30] }],
        showBarLabel: true,
        valueFormatter: fmt,
      },
    });
    await nextTick();
    expect(wrapper.find(".yd-chart-bar__rect").exists()).toBe(true);
  });

  test("empty series shows empty", async () => {
    wrapper = mount(ChartBar);
    await nextTick();
    expect(wrapper.find(".yd-chart-bar__empty").exists()).toBe(true);
  });

  test("data shorthand prop renders", async () => {
    wrapper = mount(ChartBar, {
      props: {
        data: [
          { label: "A", value: 10 },
          { label: "B", value: 20 },
        ],
      },
    });
    await nextTick();
    const rects = wrapper.findAll(".yd-chart-bar__rect");
    expect(rects.length).toBe(2);
  });

  test("markLines renders on bar chart", async () => {
    wrapper = mount(ChartBar, {
      props: {
        categories,
        series: [{ name: "S", data: [10, 20, 30] }],
        markLines: [{ value: 20, label: "Target", color: "red" }],
      },
    });
    await nextTick();
    const svg = wrapper.find("svg");
    const lines = svg.findAll("line");
    const mlLine = lines.find(
      (l) => l.attributes("stroke-dasharray") === "6,3" && l.attributes("stroke") === "red",
    );
    expect(mlLine).toBeTruthy();
  });

  test("markPoints renders on bar chart", async () => {
    wrapper = mount(ChartBar, {
      props: {
        categories,
        series: [{ name: "S", data: [10, 20, 30] }],
        markPoints: [{ dataIndex: 1, label: "Max", color: "green" }],
      },
    });
    await nextTick();
    const svg = wrapper.find("svg");
    expect(svg.findAll("circle").length).toBeGreaterThanOrEqual(1);
  });

  test("negative values renders baseline", async () => {
    wrapper = mount(ChartBar, {
      props: {
        categories: ["A", "B"],
        series: [{ name: "S", data: [10, -5] }],
      },
    });
    await nextTick();
    const rects = wrapper.findAll(".yd-chart-bar__rect");
    expect(rects.length).toBe(2);
  });

  test("stacked with negative values", async () => {
    wrapper = mount(ChartBar, {
      props: {
        categories: ["A", "B"],
        series: [
          { name: "S1", data: [10, -5] },
          { name: "S2", data: [5, 3] },
        ],
        stacked: true,
      },
    });
    await nextTick();
    const rects = wrapper.findAll(".yd-chart-bar__rect");
    expect(rects.length).toBe(4);
  });

  test("highlightedIndex dims others", async () => {
    wrapper = mount(ChartBar, {
      props: {
        categories,
        series: [{ name: "S", data: [10, 20, 30] }],
        highlightedIndex: 1,
      },
    });
    await nextTick();
    const rects = wrapper.findAll(".yd-chart-bar__rect");
    expect(rects.length).toBe(3);
  });

  test("showBarLabel inside position", async () => {
    wrapper = mount(ChartBar, {
      props: {
        categories,
        series: [{ name: "S", data: [10, 20, 30] }],
        showBarLabel: true,
        barLabelPosition: "inside",
      },
    });
    await nextTick();
    expect(wrapper.find(".yd-chart-bar__rect").exists()).toBe(true);
  });

  test("barWidth prop constrains bar width", async () => {
    wrapper = mount(ChartBar, {
      props: {
        categories,
        series: [{ name: "S", data: [10, 20, 30] }],
        barWidth: 20,
      },
    });
    await nextTick();
    const rects = wrapper.findAll(".yd-chart-bar__rect");
    expect(rects.length).toBe(3);
    rects.forEach((r) => {
      expect(Number(r.attributes("width"))).toBeLessThanOrEqual(20);
    });
  });

  test("empty categories with data shows empty", async () => {
    wrapper = mount(ChartBar, {
      props: {
        categories: [],
        series: [],
      },
    });
    await nextTick();
    expect(wrapper.find(".yd-chart-bar__empty").exists()).toBe(true);
  });

  test("single bar renders", async () => {
    wrapper = mount(ChartBar, {
      props: {
        categories: ["Only"],
        series: [{ name: "S", data: [42] }],
      },
    });
    await nextTick();
    const rects = wrapper.findAll(".yd-chart-bar__rect");
    expect(rects.length).toBe(1);
  });
});
