/**
 * Branch coverage tests for medium-sized Vue components.
 * Covers uncovered branches in: transfer, list, chart-heatmap, FlowNode,
 * FlowMinimap, tree-select, FlowPropertyPanel, tab-bar.
 */
import { describe, test, expect, vi, afterEach } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";

vi.mock("../../../src/utils/sanitize-html.js", () => ({
  sanitizeHtml: (s: string) => s,
}));

let wrapper: ReturnType<typeof mount> | undefined;

afterEach(() => {
  wrapper?.unmount();
  wrapper = undefined;
  document.body.innerHTML = "";
});

/** 读内联 style 里的某个属性值（happy-dom 不做布局，只能读声明） */
function styleProp(style: string | undefined, prop: string): string {
  const m = new RegExp(`(?:^|;)\\s*${prop}\\s*:\\s*([^;]+)`).exec(style ?? "");
  return m ? m[1]!.trim() : "";
}

// ---------------------------------------------------------------------------
// 1. transfer.vue
// ---------------------------------------------------------------------------
import YdTransfer from "../src/components/base/transfer/transfer.vue";
import type { TransferOption } from "../src/components/base/transfer/transfer.types";

function makeTransferData(): TransferOption[] {
  return [
    { label: "Alpha", value: "a" },
    { label: "Bravo", value: "b" },
    { label: "Charlie", value: "c" },
    { label: "Delta", value: "d", disabled: true },
    { label: "Echo", value: "e" },
  ];
}

describe("transfer.vue branch coverage", () => {
  test("basic rendering with source/target data", () => {
    wrapper = mount(YdTransfer, {
      props: { data: makeTransferData(), modelValue: ["a", "c"] },
    });
    const panels = wrapper.findAll(".yd-transfer__panel");
    expect(panels.length).toBe(2);
    expect(panels[0].text()).toContain("Bravo");
    expect(panels[1].text()).toContain("Alpha");
  });

  test("search/filter on source side", async () => {
    vi.useFakeTimers();
    try {
      wrapper = mount(YdTransfer, {
        props: { data: makeTransferData(), searchable: true },
      });
      const inputs = wrapper.findAll(".yd-transfer__search-input");
      await inputs[0].setValue("ech");
      await nextTick();
      vi.advanceTimersByTime(400);
      await nextTick();
      const sourceItems = wrapper.findAll(".yd-transfer__panel")[0].findAll(".yd-transfer__item");
      const visibleLabels = sourceItems.map((i) => i.text());
      expect(visibleLabels.some((t) => t.includes("Echo"))).toBe(true);
      expect(visibleLabels.some((t) => t.includes("Alpha"))).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });

  test("search/filter on target side", async () => {
    vi.useFakeTimers();
    try {
      wrapper = mount(YdTransfer, {
        props: { data: makeTransferData(), modelValue: ["a", "b", "e"], searchable: true },
      });
      const inputs = wrapper.findAll(".yd-transfer__search-input");
      await inputs[1].setValue("b");
      await nextTick();
      vi.advanceTimersByTime(400);
      await nextTick();
      const targetItems = wrapper.findAll(".yd-transfer__panel")[1].findAll(".yd-transfer__item");
      const visibleLabels = targetItems.map((i) => i.text());
      expect(visibleLabels.some((t) => t.includes("Bravo"))).toBe(true);
      expect(visibleLabels.some((t) => t.includes("Alpha"))).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });

  test("move all right then move all left", async () => {
    wrapper = mount(YdTransfer, { props: { data: makeTransferData() } });
    const moveAllRight = wrapper.findAll(".yd-transfer__actions button")[2];
    await moveAllRight.trigger("click");
    await nextTick();
    let emitted = wrapper.emitted("update:modelValue")!;
    const afterRight = emitted[emitted.length - 1][0] as string[];
    expect(afterRight).toContain("a");
    expect(afterRight).toContain("b");
    expect(afterRight).toContain("e");

    await wrapper.setProps({ modelValue: afterRight });
    await nextTick();

    const moveAllLeft = wrapper.findAll(".yd-transfer__actions button")[3];
    await moveAllLeft.trigger("click");
    await nextTick();
    emitted = wrapper.emitted("update:modelValue")!;
    const afterLeft = emitted[emitted.length - 1][0] as string[];
    expect(afterLeft).not.toContain("a");
  });

  test("move selected right then move selected left", async () => {
    wrapper = mount(YdTransfer, { props: { data: makeTransferData() } });
    const sourceItems = wrapper.findAll(".yd-transfer__panel")[0].findAll(".yd-transfer__item");
    await sourceItems[0].trigger("click");
    await nextTick();
    const moveRight = wrapper.findAll(".yd-transfer__actions button")[0];
    await moveRight.trigger("click");
    await nextTick();
    let emitted = wrapper.emitted("update:modelValue")!;
    const movedRight = emitted[emitted.length - 1][0] as string[];
    expect(movedRight).toContain("a");

    await wrapper.setProps({ modelValue: movedRight });
    await nextTick();

    const targetItems = wrapper.findAll(".yd-transfer__panel")[1].findAll(".yd-transfer__item");
    expect(targetItems.length).toBeGreaterThan(0);
    await targetItems[0].trigger("click");
    await nextTick();
    const moveLeft = wrapper.findAll(".yd-transfer__actions button")[1];
    await moveLeft.trigger("click");
    await nextTick();
    emitted = wrapper.emitted("update:modelValue")!;
    expect(emitted[emitted.length - 1][0]).not.toContain("a");
  });

  test("custom item slot renders custom content", () => {
    wrapper = mount(YdTransfer, {
      props: { data: makeTransferData() },
      slots: {
        item: ({ option }: { option: TransferOption }) =>
          `<span class="custom-slot">CUSTOM-${option.label}</span>`,
      },
    });
    expect(wrapper.html()).toContain("CUSTOM-Alpha");
  });

  test("disabled items are not selectable", async () => {
    wrapper = mount(YdTransfer, { props: { data: makeTransferData() } });
    const sourceItems = wrapper.findAll(".yd-transfer__panel")[0].findAll(".yd-transfer__item");
    const deltaItem = sourceItems.find((i) => i.text().includes("Delta"));
    expect(deltaItem).toBeTruthy();
    await deltaItem!.trigger("click");
    await nextTick();
    const moveRight = wrapper.findAll(".yd-transfer__actions button")[0];
    expect(moveRight.attributes("disabled")).toBeDefined();
  });
});

// ---------------------------------------------------------------------------
// 2. list.vue
// ---------------------------------------------------------------------------
import YdList from "../src/components/data-display/list/list.vue";

describe("list.vue branch coverage", () => {
  test("renders items and emits click", async () => {
    const dataSource = [{ title: "Item A" }, { title: "Item B" }];
    wrapper = mount(YdList, { props: { dataSource } });
    const items = wrapper.findAll(".yd-list__item");
    expect(items.length).toBe(2);
    await items[0].trigger("click");
    expect(wrapper.emitted("click")).toBeTruthy();
    expect(wrapper.emitted("click")![0]).toEqual([dataSource[0], 0]);
  });

  test("empty state shows when showEmpty is true and dataSource is empty", async () => {
    wrapper = mount(YdList, {
      props: { dataSource: [], showEmpty: true, emptyText: "Nothing here" },
    });
    // 断言真正下发到 YdEmpty 的文案，而不是「某个组件存在」。
    const empty = wrapper.findComponent({ name: "YdEmpty" });
    expect(empty.props("description")).toBe("Nothing here");
    expect(wrapper.findAll('[role="listitem"]').length).toBe(0);

    // showEmpty=false 时不应再渲染空态（负向断言用 count，避免 .exists() 链）。
    await wrapper.setProps({ showEmpty: false });
    expect(wrapper.findAllComponents({ name: "YdEmpty" }).length).toBe(0);
  });

  test("virtual scroll windows items and emits scroll-end once at bottom", async () => {
    const dataSource = Array.from({ length: 50 }, (_, i) => ({ id: i }));
    wrapper = mount(YdList, {
      props: { dataSource, virtual: true, rowHeight: 40, height: 200 },
    });
    await nextTick();

    // 占位高度 = 50 行 × 40px；真正渲染的只有可视窗口
    // （happy-dom 无布局 ⇒ clientHeight 兜底 400 ⇒ ceil(400/40) + overscan(5)×2 = 20 行），
    // 而不是全部 50 行 —— 这才是「虚拟滚动」的判据。
    const spacer = wrapper.find(".yd-list__virtual-spacer");
    expect(styleProp(spacer.attributes("style"), "height")).toBe("2000px");
    expect(wrapper.findAll('[role="listitem"]').length).toBe(20);

    // happy-dom 无布局：scrollHeight/clientHeight 均为 0 ⇒ 首次 scroll 即判定触底。
    const body = wrapper.find(".yd-list__body");
    await body.trigger("scroll");
    expect(wrapper.emitted("scroll-end")?.length).toBe(1);
    // 触底去重：重复 scroll 不再重复派发。
    await body.trigger("scroll");
    expect(wrapper.emitted("scroll-end")?.length).toBe(1);
  });

  test("item-click event fires for each item", async () => {
    const dataSource = [{ title: "X" }, { title: "Y" }];
    wrapper = mount(YdList, { props: { dataSource } });
    const items = wrapper.findAll(".yd-list__item");
    await items[1].trigger("click");
    expect(wrapper.emitted("item-click")).toBeTruthy();
    expect(wrapper.emitted("item-click")![0]).toEqual([dataSource[1], 1]);
  });

  test("header and footer render", () => {
    wrapper = mount(YdList, { props: { header: "HDR", footer: "FTR" } });
    expect(wrapper.find(".yd-list__header").text()).toBe("HDR");
    expect(wrapper.find(".yd-list__footer").text()).toBe("FTR");
  });

  test("loading overlay shows when loading prop is true", () => {
    wrapper = mount(YdList, { props: { loading: true, loadingText: "Please wait" } });
    // 覆盖层语义 + 真正下发给 YdSpin 的 tip。
    expect(wrapper.find(".yd-list__loading").attributes("role")).toBe("status");
    expect(wrapper.findComponent({ name: "YdSpin" }).props("tip")).toBe("Please wait");
    // loading 优先于空态：不应同时渲染 YdEmpty。
    expect(wrapper.findAllComponents({ name: "YdEmpty" }).length).toBe(0);
  });
});

// ---------------------------------------------------------------------------
// 3. chart-heatmap.vue
// ---------------------------------------------------------------------------
import YdChartHeatmap from "../src/components/data-display/chart/chart-heatmap.vue";

describe("chart-heatmap.vue branch coverage", () => {
  test("basic heatmap with rows/columns data", async () => {
    wrapper = mount(YdChartHeatmap, {
      props: {
        columns: ["Mon", "Tue", "Wed"],
        rows: [
          { name: "Week 1", data: [10, 20, 30] },
          { name: "Week 2", data: [5, 15, 25] },
        ],
      },
    });
    await nextTick();
    expect(wrapper.find(".yd-chart-heatmap").exists()).toBe(true);
    const cells = wrapper.findAll(".yd-chart-heatmap__cell");
    expect(cells.length).toBe(6);
  });

  test("color range sequential scale", async () => {
    wrapper = mount(YdChartHeatmap, {
      props: {
        columns: ["A"],
        rows: [{ name: "R1", data: [5] }],
        colorScale: "sequential",
        colors: ["#fee", "#f00"],
      },
    });
    await nextTick();
    // 唯一值 5 ⇒ min=0/max=5 ⇒ ratio=1 ⇒ 取到调色板末端色。同时钉死 3 位简写 hex
    // 的展开：`#fee`/`#f00` 必须插值出 `#ff0000`，而非 `#f000NaN`。
    const cell = wrapper.find(".yd-chart-heatmap__cell");
    expect(cell.attributes("fill")).toBe("#ff0000");
    // 单元格几何：viewBox 600×350、padding [20,20,40,60] ⇒ 520×290，各减 2 得 w/h。
    expect(cell.attributes("x")).toBe("1");
    expect(cell.attributes("y")).toBe("1");
    expect(cell.attributes("width")).toBe("518");
    expect(cell.attributes("height")).toBe("288");
    expect(cell.attributes("rx")).toBe("2");
  });

  test("diverging color scale", async () => {
    wrapper = mount(YdChartHeatmap, {
      props: {
        columns: ["A", "B"],
        rows: [{ name: "R1", data: [-5, 5] }],
        colorScale: "diverging",
      },
    });
    await nextTick();
    const cells = wrapper.findAll(".yd-chart-heatmap__cell");
    expect(cells.length).toBe(2);
  });

  test("custom color scale", async () => {
    wrapper = mount(YdChartHeatmap, {
      props: {
        columns: ["X"],
        rows: [{ name: "Y", data: [42] }],
        colorScale: "custom",
        colors: ["#ff0000", "#ff0000"],
        customColors: ["#000", "#fff"],
      },
    });
    await nextTick();
    // 单值 42 ⇒ ratio=1 ⇒ 取 customColors 末端 `#fff`（同样覆盖 3 位简写展开）。
    // 同时证明 customColors 优先于 colors：若误走 colors 会得到 `#ff0000`。
    expect(wrapper.find(".yd-chart-heatmap__cell").attributes("fill")).toBe("#ffffff");
  });

  test("shorthand data array format", async () => {
    wrapper = mount(YdChartHeatmap, {
      props: {
        columns: ["C1", "C2"],
        data: [
          { x: "C1", y: "R1", value: 1 },
          { x: "C2", y: "R1", value: 2 },
        ],
      },
    });
    await nextTick();
    expect(wrapper.findAll(".yd-chart-heatmap__cell").length).toBe(2);
  });

  test("empty data shows empty state", async () => {
    wrapper = mount(YdChartHeatmap, { props: { emptyText: "无数据" } });
    await nextTick();
    // 断言真正下发到 YdEmpty 的文案，且无任何热力格。
    expect(wrapper.findComponent({ name: "YdEmpty" }).props("description")).toBe("无数据");
    expect(wrapper.findAll(".yd-chart-heatmap__cell").length).toBe(0);
    expect(wrapper.findAll(".yd-chart-heatmap__empty").length).toBe(1);
  });
});

// ---------------------------------------------------------------------------
// 4. flow-node.vue
// ---------------------------------------------------------------------------
import FlowNode from "../src/components/data-display/flow-chart/components/flow-node.vue";
import type { FlowNode as FlowNodeType } from "../src/components/data-display/flow-chart/types";

function makeNode(overrides: Partial<FlowNodeType> = {}): FlowNodeType {
  return {
    id: "n1",
    label: "Test",
    x: 0,
    y: 0,
    width: 120,
    height: 60,
    ...overrides,
  };
}

const defaultNodeProps = {
  isSelected: false,
  isConnectionTarget: false,
  isSearchMatch: false,
  isSearchActive: false,
  editable: false,
  connectable: false,
  singleSelected: false,
  searchQuery: "",
  diamondPointsMap: {} as Record<string, string>,
  validationSeverity: null as "error" | "warning" | "info" | null | undefined,
};

describe("flow-node.vue branch coverage", () => {
  test("rect node type renders rect shape", () => {
    const node = makeNode({ type: "rect" });
    wrapper = mount(FlowNode, { props: { ...defaultNodeProps, node } });
    expect(wrapper.find(".yd-flow-chart__node--rect").exists()).toBe(true);
    expect(wrapper.find("rect").exists()).toBe(true);
    expect(wrapper.find(".yd-flow-chart__node-text").text()).toBe("Test");
  });

  test("diamond node type renders polygon", () => {
    const node = makeNode({ type: "diamond", width: 80, height: 80 });
    const dpm = { n1: "40,0 80,40 40,80 0,40" };
    wrapper = mount(FlowNode, { props: { ...defaultNodeProps, node, diamondPointsMap: dpm } });
    // 菱形用 polygon，且 points 直接来自 diamondPointsMap（而非内置几何）。
    const root = wrapper.find("g");
    expect(root.classes()).toContain("yd-flow-chart__node--diamond");
    expect(root.attributes("data-node-id")).toBe("n1");
    expect(root.attributes("transform")).toBe("translate(0, 0)");
    const polygon = wrapper.find("polygon");
    expect(polygon.attributes("points")).toBe("40,0 80,40 40,80 0,40");
    expect(polygon.classes()).toContain("yd-flow-chart__node-shape");
    expect(wrapper.find(".yd-flow-chart__node-text").text()).toBe("Test");
  });

  test("circle node type renders circle element", async () => {
    // 用非默认半径：证明 r 真的取自 node.radius，而非硬编码 30。
    const node = makeNode({ type: "circle", radius: 25 });
    wrapper = mount(FlowNode, { props: { ...defaultNodeProps, node } });
    expect(wrapper.find("g").classes()).toContain("yd-flow-chart__node--circle");
    const circle = wrapper.find("circle");
    expect(circle.attributes("r")).toBe("25");
    expect(circle.classes()).toContain("yd-flow-chart__node-shape");
    expect(wrapper.find(".yd-flow-chart__node-text").text()).toBe("Test");

    // 缺省半径 ⇒ 回落 30（成对断言，避免只钉一侧）。
    await wrapper.setProps({ node: makeNode({ type: "circle" }) });
    expect(wrapper.find("circle").attributes("r")).toBe("30");
  });

  test("gateway node type renders gateway symbol", () => {
    const node = makeNode({ type: "gateway", width: 60, height: 60 });
    const dpm = { n1: "30,0 60,30 30,60 0,30" };
    wrapper = mount(FlowNode, {
      props: { ...defaultNodeProps, node, diamondPointsMap: dpm },
    });
    expect(wrapper.find("g").classes()).toContain("yd-flow-chart__node--gateway");
    // 默认 xor 符号 = 两条对角交叉线：cx=cy=30、r=min(60,60)/4=15、0.7r=10.5。
    const symbol = wrapper.find(".yd-flow-chart__gateway-symbol");
    expect(symbol.attributes("d")).toBe("M 19.5 19.5 L 40.5 40.5 M 40.5 19.5 L 19.5 40.5");
    expect(symbol.attributes("fill")).toBe("none");
    expect(symbol.attributes("stroke-width")).toBe("2");
    expect(wrapper.find("polygon").attributes("points")).toBe("30,0 60,30 30,60 0,30");
  });

  test("selected state adds selected class", async () => {
    const node = makeNode({ type: "rect" });
    wrapper = mount(FlowNode, { props: { ...defaultNodeProps, node, isSelected: true } });
    expect(wrapper.find("g").classes()).toContain("yd-flow-chart__node--selected");
    // 取消选中后必须移除，避免「恒真」的假绿。
    await wrapper.setProps({ isSelected: false });
    expect(wrapper.find("g").classes()).not.toContain("yd-flow-chart__node--selected");
  });

  test("ports render when editable and connection creation enabled", () => {
    const node = makeNode({
      type: "rect",
      ports: [
        { id: "p1", position: "top" },
        { id: "p2", position: "bottom" },
      ],
    });
    wrapper = mount(FlowNode, {
      props: {
        ...defaultNodeProps,
        node,
        editable: true,
        connectable: true,
        isSelected: true,
        singleSelected: true,
      },
    });
    expect(wrapper.find(".yd-flow-chart__node-ports").exists()).toBe(true);
    expect(wrapper.findAll(".yd-flow-chart__port").length).toBeGreaterThanOrEqual(2);
  });

  test("validation indicator reflects severity", async () => {
    const node = makeNode({ type: "rect" });
    wrapper = mount(FlowNode, {
      props: { ...defaultNodeProps, node, validationSeverity: "error" },
    });
    // 指示器挂在右上角：translate(width-8, -8) = (112, -8)。
    const indicator = wrapper.find(".yd-flow-chart__node-validation-indicator");
    expect(indicator.attributes("transform")).toBe("translate(112, -8)");
    expect(indicator.find("circle").attributes("fill")).toBe("var(--yd-color-danger-500, #f53f3f)");
    expect(indicator.find("text").text()).toBe("!");
    expect(wrapper.find("g").classes()).toContain("yd-flow-chart__node--validation-error");

    // warning 分支：换色换符号。
    await wrapper.setProps({ validationSeverity: "warning" });
    const warn = wrapper.find(".yd-flow-chart__node-validation-indicator");
    expect(warn.find("circle").attributes("fill")).toBe("var(--yd-color-warning-500, #ff7d00)");
    expect(warn.find("text").text()).toBe("?");
    expect(wrapper.find("g").classes()).toContain("yd-flow-chart__node--validation-warning");

    // info 分支：默认蓝 + "i"。
    await wrapper.setProps({ validationSeverity: "info" });
    const info = wrapper.find(".yd-flow-chart__node-validation-indicator");
    expect(info.find("circle").attributes("fill")).toBe("var(--yd-color-info-500, #3b82f6)");
    expect(info.find("text").text()).toBe("i");

    // 清除 severity ⇒ 指示器整体移除。
    await wrapper.setProps({ validationSeverity: null });
    expect(wrapper.findAll(".yd-flow-chart__node-validation-indicator").length).toBe(0);
  });

  test("node with icon prepends icon text", () => {
    const node = makeNode({ type: "rect", icon: "★" });
    wrapper = mount(FlowNode, { props: { ...defaultNodeProps, node } });
    const text = wrapper.find(".yd-flow-chart__node-text").text();
    expect(text).toContain("★");
    expect(text).toContain("Test");
  });
});

// ---------------------------------------------------------------------------
// 5. flow-minimap.vue
// ---------------------------------------------------------------------------
import FlowMinimap from "../src/components/data-display/flow-chart/components/flow-minimap.vue";
import type { MinimapResult } from "../src/components/data-display/flow-chart/use-minimap";
import type { FlowNode as FMNodeType } from "../src/components/data-display/flow-chart/types";

function makeMinimapNodes(): FMNodeType[] {
  return [
    { id: "n1", label: "Start", x: 100, y: 100, type: "terminal", width: 100, height: 40 },
    { id: "n2", label: "Process", x: 300, y: 100, type: "rect", width: 120, height: 60 },
    { id: "n3", label: "Decision", x: 500, y: 100, type: "diamond", width: 80, height: 80 },
    {
      id: "n4",
      label: "Circle",
      x: 700,
      y: 100,
      type: "circle",
      radius: 30,
      width: 60,
      height: 60,
    },
  ];
}

function makeMinimapResult(nodes: FMNodeType[]): MinimapResult {
  const scale = 0.2;
  return {
    nodes: nodes.map((n) => ({
      id: n.id,
      x: n.x * scale,
      y: n.y * scale,
      width: (n.width || 60) * scale,
      height: (n.height || 60) * scale,
      color: n.color || "#e8f3ff",
      borderColor: n.borderColor,
      type: n.type,
      radius: n.radius ? n.radius * scale : undefined,
      label: n.label,
    })),
    connections: [{ path: "M20,20 L60,20", color: "#ccc" }],
    viewport: { x: 10, y: 10, width: 160, height: 120 },
    scale,
    offsetX: 0,
    offsetY: 0,
  };
}

describe("flow-minimap.vue branch coverage", () => {
  test("renders minimap with nodes, connections and viewport", () => {
    const nodes = makeMinimapNodes();
    wrapper = mount(FlowMinimap, {
      props: {
        nodes,
        result: makeMinimapResult(nodes),
        config: { width: 200, height: 150 },
      },
    });
    // 尺寸来自 config。
    const svg = wrapper.find("svg");
    expect(svg.attributes("width")).toBe("200");
    expect(svg.attributes("height")).toBe("150");
    // 4 个节点 ⇒ 1 terminal(rect) + 1 rect + 1 polygon + 1 circle；
    // 另加背景 rect 与 viewport rect ⇒ rect 共 4 个。
    expect(wrapper.findAll("rect").length).toBe(4);
    expect(wrapper.findAll("polygon").length).toBe(1);
    expect(wrapper.findAll("circle").length).toBe(1);
    // 连线 path 来自 result.connections。
    const path = wrapper.find("path");
    expect(path.attributes("d")).toBe("M20,20 L60,20");
    expect(path.attributes("stroke")).toBe("#ccc");
    // 视口框尺寸来自 result.viewport。
    const viewport = wrapper.find(".yd-flow-chart__minimap-viewport");
    expect(viewport.attributes("width")).toBe("160");
    expect(viewport.attributes("height")).toBe("120");
  });

  test("renders diamond node type in minimap", () => {
    const nodes = [makeMinimapNodes()[2]!]; // diamond
    wrapper = mount(FlowMinimap, {
      props: {
        nodes,
        result: makeMinimapResult(nodes),
        config: { width: 200, height: 150 },
      },
    });
    // n3: x=500,y=100,w=80,h=80 × scale 0.2 ⇒ (100,20,16,16)
    // 菱形 points = cx,y  x+w,cy  cx,y+h  x,cy = 108,20 116,28 108,36 100,28
    const polygon = wrapper.find("polygon");
    expect(polygon.attributes("points")).toBe("108,20 116,28 108,36 100,28");
    expect(polygon.attributes("fill")).toBe("#e8f3ff");
    // 该节点不产生 circle。
    expect(wrapper.findAll("circle").length).toBe(0);
  });

  test("renders circle node type in minimap", () => {
    const nodes = [makeMinimapNodes()[3]!]; // circle
    wrapper = mount(FlowMinimap, {
      props: {
        nodes,
        result: makeMinimapResult(nodes),
        config: { width: 200, height: 150 },
      },
    });
    // n4: x=700,y=100,w=60,h=60,radius=30 × 0.2 ⇒ (140,20,12,12,r=6)
    // cx = x + w/2 = 146，cy = y + h/2 = 26
    const circle = wrapper.find("circle");
    expect(circle.attributes("cx")).toBe("146");
    expect(circle.attributes("cy")).toBe("26");
    expect(circle.attributes("r")).toBe("6");
    expect(circle.attributes("fill")).toBe("#e8f3ff");
  });

  test("renders terminal node type in minimap", () => {
    const nodes = [makeMinimapNodes()[0]!]; // terminal
    wrapper = mount(FlowMinimap, {
      props: {
        nodes,
        result: makeMinimapResult(nodes),
        config: { width: 200, height: 150 },
      },
    });
    // n1: x=100,y=100,w=100,h=40 × 0.2 ⇒ (20,20,20,8)，rx = height/2 = 4
    // terminal 走的是「rect + 大 rx」的胶囊形状（区别于默认 rect 的 rx=2）。
    const shape = wrapper.findAll("rect")[1]!; // [0] 是背景
    expect(shape.attributes("x")).toBe("20");
    expect(shape.attributes("y")).toBe("20");
    expect(shape.attributes("width")).toBe("20");
    expect(shape.attributes("height")).toBe("8");
    expect(shape.attributes("rx")).toBe("4");
    expect(shape.attributes("fill")).toBe("#e8f3ff");
  });

  test("mousedown on minimap wrapper emits mousedown event", async () => {
    const nodes = makeMinimapNodes();
    wrapper = mount(FlowMinimap, {
      props: {
        nodes,
        result: makeMinimapResult(nodes),
        config: { width: 200, height: 150 },
      },
    });
    const minimap = wrapper.find(".yd-flow-chart__minimap");
    await minimap.trigger("mousedown");
    await nextTick();
    expect(wrapper.emitted("mousedown")).toBeTruthy();
  });

  test("viewport indicator honours config.viewportColor and sits inside the SVG", () => {
    const nodes = makeMinimapNodes();
    wrapper = mount(FlowMinimap, {
      props: {
        nodes,
        result: makeMinimapResult(nodes),
        config: { width: 200, height: 150, viewportColor: "#abcdef" },
      },
    });
    // 必须真的是 svg 的后代（而非游离节点），且只有一个。
    const inSvg = wrapper.find("svg").findAll(".yd-flow-chart__minimap-viewport");
    expect(inSvg.length).toBe(1);
    expect(inSvg[0]!.attributes("fill")).toBe("#abcdef");
    expect(inSvg[0]!.attributes("stroke")).toBe("var(--yd-color-primary-500, #3b82f6)");
  });
});

// ---------------------------------------------------------------------------
// 6. tree-select.vue
// ---------------------------------------------------------------------------
import YdTreeSelect from "../src/components/base/tree-select/tree-select.vue";
import type { TreeNode } from "../src/composables/use-tree-data";

const treeData: TreeNode[] = [
  {
    key: "fruits",
    title: "Fruits",
    children: [
      { key: "apple", title: "Apple" },
      { key: "banana", title: "Banana" },
      { key: "cherry", title: "Cherry", disabled: true },
    ],
  },
  {
    key: "vegs",
    title: "Vegetables",
    children: [
      { key: "carrot", title: "Carrot" },
      { key: "potato", title: "Potato" },
    ],
  },
  { key: "water", title: "Water" },
];

describe("tree-select.vue branch coverage", () => {
  test("basic tree rendering in dropdown", async () => {
    wrapper = mount(YdTreeSelect, { props: { treeData } });
    await wrapper.find(".yd-tree-select__display").trigger("click");
    await nextTick();
    const treeItems = document.body.querySelectorAll("[role='treeitem']");
    expect(treeItems.length).toBeGreaterThanOrEqual(5);
  });

  test("single select emits modelValue on click", async () => {
    wrapper = mount(YdTreeSelect, { props: { treeData } });
    await wrapper.find(".yd-tree-select__display").trigger("click");
    await nextTick();
    const appleNode = Array.from(document.body.querySelectorAll("[role='treeitem']")).find((el) =>
      el.textContent?.includes("Apple"),
    ) as HTMLElement;
    appleNode.click();
    await nextTick();
    expect(wrapper.emitted("update:modelValue")).toBeTruthy();
    expect(wrapper.emitted("update:modelValue")![0]).toEqual(["apple"]);
  });

  test("expand/collapse toggle", async () => {
    wrapper = mount(YdTreeSelect, { props: { treeData } });
    await wrapper.find(".yd-tree-select__display").trigger("click");
    await nextTick();
    const toggle = document.body.querySelector(".yd-tree-select__node-toggle") as HTMLElement;
    expect(toggle).toBeTruthy();
    toggle.click();
    await nextTick();
    const treeItems = document.body.querySelectorAll("[role='treeitem']");
    expect(treeItems.length).toBeLessThan(6);
  });

  test("search/filter reduces visible nodes", async () => {
    vi.useFakeTimers();
    try {
      wrapper = mount(YdTreeSelect, {
        props: { treeData, filterable: true },
      });
      const control = wrapper.find(".yd-tree-select__control");
      await control.trigger("click");
      await nextTick();
      const input = wrapper.find(".yd-tree-select__input");
      (input.element as HTMLInputElement).value = "car";
      await input.trigger("input");
      await nextTick();
      vi.advanceTimersByTime(200);
      await nextTick();
      const treeItems = document.body.querySelectorAll("[role='treeitem']");
      expect(treeItems.length).toBeGreaterThanOrEqual(1);
      expect(treeItems.length).toBeLessThanOrEqual(2);
    } finally {
      vi.useRealTimers();
    }
  });

  test("multiple selection toggles values", async () => {
    wrapper = mount(YdTreeSelect, {
      props: {
        treeData,
        multiple: true,
        modelValue: ["apple"],
        defaultExpandedKeys: ["fruits"],
      },
    });
    await wrapper.find(".yd-tree-select__display").trigger("click");
    await nextTick();
    const bananaNode = Array.from(document.body.querySelectorAll("[role='treeitem']")).find((el) =>
      el.textContent?.includes("Banana"),
    ) as HTMLElement;
    expect(bananaNode).toBeTruthy();
    bananaNode.click();
    await nextTick();
    const emitted = wrapper.emitted("update:modelValue")!;
    const lastVal = emitted[emitted.length - 1][0] as string[];
    expect(lastVal).toContain("apple");
    expect(lastVal).toContain("banana");
  });

  test("clearable clears the selection", async () => {
    wrapper = mount(YdTreeSelect, {
      props: { treeData, modelValue: "apple", clearable: true },
    });
    const clearBtn = wrapper.find(".yd-tree-select__clear");
    expect(clearBtn.exists()).toBe(true);
    await clearBtn.trigger("click");
    await nextTick();
    expect(wrapper.emitted("update:modelValue")).toBeTruthy();
    expect(wrapper.emitted("update:modelValue")![0]).toEqual([""]);
  });

  test("disabled prop prevents opening", async () => {
    wrapper = mount(YdTreeSelect, {
      props: { treeData, disabled: true },
    });
    await wrapper.find(".yd-tree-select__display").trigger("click");
    await nextTick();
    expect(document.body.querySelector(".yd-tree-select__dropdown")).toBeNull();
  });

  test("value display shows selected title", async () => {
    wrapper = mount(YdTreeSelect, { props: { treeData, modelValue: "apple" } });
    const display = wrapper.find(".yd-tree-select__display");
    expect(display.text()).toContain("Apple");
  });
});

// ---------------------------------------------------------------------------
// 7. flow-property-panel.vue
// ---------------------------------------------------------------------------
import FlowPropertyPanel from "../src/components/data-display/flow-chart/components/flow-property-panel.vue";
import type {
  FlowNode as FPNodeType,
  FlowConnection,
} from "../src/components/data-display/flow-chart/types";

describe("flow-property-panel.vue branch coverage", () => {
  const baseNode: FPNodeType = {
    id: "n1",
    label: "Start",
    type: "rect",
    x: 100,
    y: 100,
    width: 120,
    height: 60,
    color: "#ff0000",
    borderColor: "#00ff00",
  };

  const baseConnection: FlowConnection = {
    id: "c1",
    from: "n1",
    to: "n2",
    label: "Yes",
    color: "#123456",
    style: "bezier",
    branchType: "true",
    dashed: false,
    animated: true,
  };

  test("node editor renders label, fill color, border color inputs", () => {
    wrapper = mount(FlowPropertyPanel, {
      props: { selectedNode: baseNode, selectedConnection: null },
    });
    const colorInputs = wrapper.findAll(".yd-flow-chart__property-color-input");
    expect(colorInputs.length).toBeGreaterThanOrEqual(2);
    const labelInput = wrapper.find(".yd-flow-chart__property-input");
    expect(labelInput.exists()).toBe(true);
  });

  test("connection editor renders label, color, routing style", () => {
    wrapper = mount(FlowPropertyPanel, {
      props: { selectedNode: null, selectedConnection: baseConnection },
    });
    const inputs = wrapper.findAll(".yd-flow-chart__property-input");
    expect(inputs.length).toBeGreaterThanOrEqual(1);
    const selects = wrapper.findAll(".yd-flow-chart__property-select");
    expect(selects.length).toBeGreaterThanOrEqual(2);
  });

  test("port group editing: add and remove port group", async () => {
    const nodeWithPorts: FPNodeType = {
      ...baseNode,
      portGroups: [{ id: "g1", position: "right", count: 2, shape: "circle" }],
    };
    wrapper = mount(FlowPropertyPanel, {
      props: { selectedNode: nodeWithPorts, selectedConnection: null },
    });
    const addBtn = wrapper.find(".yd-flow-chart__property-add-btn");
    expect(addBtn.exists()).toBe(true);
    await addBtn.trigger("click");
    await nextTick();
    expect(wrapper.emitted("update:selectedNode")).toBeTruthy();
  });

  test("connection label editing emits update:selectedConnection", async () => {
    wrapper = mount(FlowPropertyPanel, {
      props: { selectedNode: null, selectedConnection: baseConnection },
    });
    const labelInput = wrapper.findAll(".yd-flow-chart__property-input")[0];
    await labelInput.setValue("No");
    await nextTick();
    expect(wrapper.emitted("update:selectedConnection")).toBeTruthy();
  });

  test("validation issues display", () => {
    const issues = [
      {
        ruleId: "r1",
        severity: "error" as const,
        message: "Missing label",
        target: "node" as const,
      },
      { ruleId: "r2", severity: "warning" as const, message: "Too wide", target: "node" as const },
    ];
    wrapper = mount(FlowPropertyPanel, {
      props: {
        selectedNode: baseNode,
        selectedConnection: null,
        validationIssues: issues,
      },
    });
    expect(wrapper.find(".yd-flow-chart__property-validation").exists()).toBe(true);
    const items = wrapper.findAll(".yd-flow-chart__property-validation-item");
    expect(items.length).toBe(2);
  });
});

// ---------------------------------------------------------------------------
// 8. tab-bar.vue
// ---------------------------------------------------------------------------
import YdTabBar from "../src/components/navigation/tabs/tab-bar.vue";
import type { TabItem } from "../src/types";

function makeTabs(count = 5): TabItem[] {
  return Array.from({ length: count }, (_, i) => ({
    key: `tab-${i}`,
    label: `Tab ${i}`,
    closable: i > 0,
  }));
}

describe("tab-bar.vue branch coverage", () => {
  test("tab with icon and closable", () => {
    const tabs: TabItem[] = [{ key: "t1", label: "With Icon", icon: "★", closable: true }];
    wrapper = mount(YdTabBar, {
      props: { tabs, modelValue: "t1" },
      global: { stubs: { teleport: true } },
    });
    const tabEl = wrapper.find(".yd-tabs__tab");
    expect(tabEl.find(".yd-tabs__icon").text()).toBe("★");
    expect(tabEl.find(".yd-tabs__label").text()).toBe("With Icon");
    // closable ⇒ 关闭按钮 + 可访问名。
    expect(tabEl.find(".yd-tabs__close").attributes("aria-label")).toBe("Close With Icon");
    // modelValue 命中 ⇒ 激活态 + aria-selected。
    expect(tabEl.classes()).toContain("yd-tabs__tab--active");
    expect(tabEl.attributes("aria-selected")).toBe("true");
  });

  test("tab click emits tab-click", async () => {
    const tabs = makeTabs(3);
    wrapper = mount(YdTabBar, {
      props: { tabs, modelValue: "tab-0" },
      global: { stubs: { teleport: true } },
    });
    const tabEls = wrapper.findAll(".yd-tabs__tab");
    await tabEls[1].trigger("click");
    expect(wrapper.emitted("tab-click")).toBeTruthy();
    expect(wrapper.emitted("tab-click")![0]).toEqual([tabs[1]]);
  });

  test("tab close emits tab-close", async () => {
    const tabs = makeTabs(3);
    wrapper = mount(YdTabBar, {
      props: { tabs, modelValue: "tab-0" },
      global: { stubs: { teleport: true } },
    });
    const closeBtn = wrapper.findAll(".yd-tabs__close")[0];
    expect(closeBtn.exists()).toBe(true);
    await closeBtn.trigger("click");
    expect(wrapper.emitted("tab-close")).toBeTruthy();
  });

  test("disabled tab cannot be clicked", async () => {
    const tabs: TabItem[] = [
      { key: "t1", label: "Active", closable: false },
      { key: "t2", label: "Disabled", disabled: true },
    ];
    wrapper = mount(YdTabBar, {
      props: { tabs, modelValue: "t1" },
      global: { stubs: { teleport: true } },
    });
    const tabEls = wrapper.findAll(".yd-tabs__tab");
    await tabEls[1].trigger("click");
    expect(wrapper.emitted("tab-click")).toBeUndefined();
  });

  test("add button emits add when editable", async () => {
    const tabs = makeTabs(3);
    wrapper = mount(YdTabBar, {
      props: { tabs, modelValue: "tab-0", editable: true },
      global: { stubs: { teleport: true } },
    });
    // 无右侧箭头时（happy-dom 无布局 ⇒ canScroll=false）新增按钮必渲染，故断言不再
    // 包在 if 里 —— 否则「按钮没渲染」会让用例静默通过。
    const addBtn = wrapper.find(".yd-tabs__add");
    expect((addBtn.attributes("aria-label") ?? "").length).toBeGreaterThan(0);
    await addBtn.trigger("click");
    expect(wrapper.emitted("add")?.length).toBe(1);
  });

  test("context menu emits context-menu event", async () => {
    const tabs = makeTabs(3);
    wrapper = mount(YdTabBar, {
      props: { tabs, modelValue: "tab-0" },
      global: { stubs: { teleport: true } },
    });
    const tabEl = wrapper.findAll(".yd-tabs__tab")[1];
    await tabEl.trigger("contextmenu");
    expect(wrapper.emitted("context-menu")).toBeTruthy();
  });

  test("empty state renders when tabs is empty", () => {
    wrapper = mount(YdTabBar, {
      props: { tabs: [], modelValue: "" },
      global: { stubs: { teleport: true } },
    });
    const empty = wrapper.findComponent({ name: "YdEmpty" });
    expect(empty.props("size")).toBe("large");
    expect((empty.props("description") ?? "").length).toBeGreaterThan(0);
    // 空态时整个 tab 条不渲染。
    expect(wrapper.findAll(".yd-tabs__bar").length).toBe(0);
  });

  test("virtual scroll windows tabs and pads spacers", () => {
    const tabs = makeTabs(40);
    wrapper = mount(YdTabBar, {
      props: { tabs, modelValue: "tab-0", virtualScroll: true },
      global: { stubs: { teleport: true } },
    });
    // 容器宽取兜底 800、itemHeight 32 ⇒ 窗口 = ceil(800/32)+4 = 29 个 tab。
    // 首尾 spacer 宽度 = start×32 / (len-end)×32 = 0px / (40-29)×32 = 352px。
    const spacers = wrapper.findAll(".yd-tabs__virtual-spacer");
    expect(spacers.length).toBe(2);
    expect(styleProp(spacers[0]!.attributes("style"), "width")).toBe("0px");
    expect(styleProp(spacers[1]!.attributes("style"), "width")).toBe("352px");

    const tabEls = wrapper.findAll(".yd-tabs__tab");
    expect(tabEls.length).toBe(29);
    expect(tabEls.map((t) => t.attributes("data-index"))).toEqual(
      Array.from({ length: 29 }, (_, i) => String(i)),
    );
  });
});
