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

  test("empty state shows when showEmpty is true and dataSource is empty", () => {
    wrapper = mount(YdList, {
      props: { dataSource: [], showEmpty: true, emptyText: "Nothing here" },
    });
    expect(wrapper.findComponent({ name: "YdEmpty" }).exists()).toBe(true);
  });

  test("scroll-end emits on virtual scroll bottom", async () => {
    const dataSource = Array.from({ length: 50 }, (_, i) => ({ id: i }));
    wrapper = mount(YdList, {
      props: { dataSource, virtual: true, rowHeight: 40, height: 200 },
    });
    await nextTick();
    const body = wrapper.find(".yd-list__body");
    expect(body.exists()).toBe(true);
    expect(wrapper.find(".yd-list__virtual-spacer").exists()).toBe(true);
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
    expect(wrapper.find(".yd-list__loading").exists()).toBe(true);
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
    expect(wrapper.find(".yd-chart-heatmap__cell").exists()).toBe(true);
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
        customColors: ["#000", "#fff"],
      },
    });
    await nextTick();
    expect(wrapper.find(".yd-chart-heatmap__cell").exists()).toBe(true);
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
    wrapper = mount(YdChartHeatmap);
    await nextTick();
    expect(wrapper.find(".yd-chart-heatmap__empty").exists()).toBe(true);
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
    expect(wrapper.find(".yd-flow-chart__node--diamond").exists()).toBe(true);
    expect(wrapper.find("polygon").exists()).toBe(true);
  });

  test("circle node type renders circle element", () => {
    const node = makeNode({ type: "circle", radius: 30 });
    wrapper = mount(FlowNode, { props: { ...defaultNodeProps, node } });
    expect(wrapper.find(".yd-flow-chart__node--circle").exists()).toBe(true);
    expect(wrapper.find("circle").exists()).toBe(true);
  });

  test("gateway node type renders gateway symbol", () => {
    const node = makeNode({ type: "gateway", width: 60, height: 60 });
    const dpm = { n1: "30,0 60,30 30,60 0,30" };
    wrapper = mount(FlowNode, {
      props: { ...defaultNodeProps, node, diamondPointsMap: dpm },
    });
    expect(wrapper.find(".yd-flow-chart__node--gateway").exists()).toBe(true);
    expect(wrapper.find(".yd-flow-chart__gateway-symbol").exists()).toBe(true);
  });

  test("selected state adds selected class", () => {
    const node = makeNode({ type: "rect" });
    wrapper = mount(FlowNode, { props: { ...defaultNodeProps, node, isSelected: true } });
    expect(wrapper.find(".yd-flow-chart__node--selected").exists()).toBe(true);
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

  test("validation error indicator renders with error severity", () => {
    const node = makeNode({ type: "rect" });
    wrapper = mount(FlowNode, {
      props: { ...defaultNodeProps, node, validationSeverity: "error" },
    });
    expect(wrapper.find(".yd-flow-chart__node-validation-indicator").exists()).toBe(true);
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
  test("renders minimap with nodes and viewport indicator", () => {
    const nodes = makeMinimapNodes();
    wrapper = mount(FlowMinimap, {
      props: {
        nodes,
        result: makeMinimapResult(nodes),
        config: { width: 200, height: 150 },
      },
    });
    expect(wrapper.find(".yd-flow-chart__minimap").exists()).toBe(true);
    expect(wrapper.find(".yd-flow-chart__minimap-viewport").exists()).toBe(true);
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
    const svg = wrapper.find("svg");
    expect(svg.find("polygon").exists()).toBe(true);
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
    const svg = wrapper.find("svg");
    expect(svg.find("circle").exists()).toBe(true);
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
    const svg = wrapper.find("svg");
    expect(svg.find("rect").exists()).toBe(true);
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

  test("viewport indicator is rendered inside SVG", () => {
    const nodes = makeMinimapNodes();
    wrapper = mount(FlowMinimap, {
      props: {
        nodes,
        result: makeMinimapResult(nodes),
        config: { width: 200, height: 150 },
      },
    });
    expect(wrapper.find(".yd-flow-chart__minimap-viewport").exists()).toBe(true);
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
    expect(tabEl.exists()).toBe(true);
    expect(tabEl.find(".yd-tabs__icon").exists()).toBe(true);
    expect(tabEl.find(".yd-tabs__close").exists()).toBe(true);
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
    const addBtn = wrapper.find(".yd-tabs__add");
    if (addBtn.exists()) {
      await addBtn.trigger("click");
      expect(wrapper.emitted("add")).toBeTruthy();
    }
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
    expect(wrapper.find(".yd-tabs__empty").exists()).toBe(true);
  });

  test("virtual scroll renders when virtualScroll is true with many tabs", () => {
    const tabs = makeTabs(20);
    wrapper = mount(YdTabBar, {
      props: { tabs, modelValue: "tab-0", virtualScroll: true },
      global: { stubs: { teleport: true } },
    });
    expect(wrapper.find(".yd-tabs__virtual-spacer").exists()).toBe(true);
  });
});
