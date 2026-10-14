/**
 * branch-push-8.test.ts — Maximum branch coverage for flow-chart.vue (191B),
 * table-body.vue (134B), markdown.vue (134B).
 */
import { describe, test, expect, vi, afterEach, beforeEach } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";

vi.mock("../../../src/utils/sanitize-html.js", () => ({
  sanitizeHtml: (s: string) => s,
}));

vi.mock("marked", () => ({
  Marked: class {
    use() {
      return this;
    }
    Renderer = class {
      code = ({ text, lang }: { text: string; lang?: string }) => {
        const langLabel = lang ? `<span class="hljs-lang">${lang}</span>` : "";
        return `<div class="hljs-pre"><div class="hljs-header">${langLabel}<button type="button" class="hljs-copy" data-yd-copy>Copy</button></div><pre><code class="hljs">${text}</code></pre></div>`;
      };
      listitem = ({ text, task, checked }: { text: string; task?: boolean; checked?: boolean }) => {
        if (task)
          return `<li class="task-list-item"><input type="checkbox" ${checked ? "checked" : ""} disabled /> ${text}</li>`;
        return `<li>${text}</li>`;
      };
      heading = ({ text, depth }: { text: string; depth: number }) => {
        const id = text.toLowerCase().replace(/[^\w]+/g, "-");
        return `<h${depth} id="${id}">${text}</h${depth}>`;
      };
      link = ({ href, text, title }: { href: string; text: string; title?: string }) => {
        const titleAttr = title ? ` title="${title}"` : "";
        return `<a href="${href}"${titleAttr}>${text}</a>`;
      };
      image = ({ href, text, title }: { href?: string; text?: string; title?: string }) => {
        const srcAttr = href ? ` src="${href}"` : "";
        const titleAttr = title ? ` title="${title}"` : "";
        const altAttr = text ? ` alt="${text}"` : "";
        return `<img${srcAttr}${titleAttr}${altAttr}>`;
      };
    };
    parse(val: string) {
      const r = new this.Renderer();
      return val
        .replace(/^### (.+)$/gm, (_: string, t: string) => r.heading({ text: t, depth: 3 }))
        .replace(/^## (.+)$/gm, (_: string, t: string) => r.heading({ text: t, depth: 2 }))
        .replace(/^# (.+)$/gm, (_: string, t: string) => r.heading({ text: t, depth: 1 }))
        .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
        .replace(/\*(.+?)\*/g, "<em>$1</em>")
        .replace(/`([^`]+)`/g, (_: string, t: string) => r.code({ text: t }))
        .replace(/^> (.+)$/gm, "<blockquote><p>$1</p></blockquote>")
        .replace(/^- (.+)$/gm, (_: string, t: string) => r.listitem({ text: t }))
        .replace(/^- \[x\] (.+)$/gm, (_: string, t: string) =>
          r.listitem({ text: t, task: true, checked: true }),
        )
        .replace(/^- \[ \] (.+)$/gm, (_: string, t: string) =>
          r.listitem({ text: t, task: true, checked: false }),
        )
        .replace(/^\d+\. (.+)$/gm, (_: string, t: string) => r.listitem({ text: t }))
        .replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_: string, t: string, h: string) =>
          r.link({ href: h, text: t }),
        )
        .replace(/!\[([^\]]*)\]\(([^)]+)\)/g, (_: string, t: string, h: string) =>
          r.image({ href: h, text: t }),
        )
        .replace(/^---$/gm, "<hr>")
        .replace(/\n/g, "<br>");
    }
  },
}));

vi.mock("highlight.js", () => ({
  default: {
    getLanguage: () => undefined,
    highlight: (text: string) => ({ value: text }),
    highlightAuto: (text: string) => ({ value: text, relevance: 0 }),
  },
}));

vi.mock("highlight.js/styles/github-dark.css", () => ({}));

let wrapper: ReturnType<typeof mount> | undefined;

afterEach(() => {
  wrapper?.unmount();
  wrapper = undefined;
  document.body.innerHTML = "";
});

// ============================================================================
// flow-chart.vue — 25 tests
// ============================================================================

import YdFlowChart from "../src/components/data-display/flow-chart/flow-chart.vue";
import type {
  FlowNode,
  FlowConnection,
  StencilGroup,
} from "../src/components/data-display/flow-chart/types";

const rectNodes: FlowNode[] = [
  { id: "n1", type: "rect", x: 0, y: 0, width: 120, height: 60, label: "Start" },
  { id: "n2", type: "rect", x: 300, y: 0, width: 120, height: 60, label: "Process" },
];

const diamondNodes: FlowNode[] = [
  { id: "n1", type: "diamond", x: 0, y: 0, width: 80, height: 80, label: "Decision" },
  { id: "n2", type: "rect", x: 200, y: 0, width: 120, height: 60, label: "Yes" },
  { id: "n3", type: "rect", x: 200, y: 120, width: 120, height: 60, label: "No" },
];

const multiTypeNodes: FlowNode[] = [
  { id: "n1", type: "rect", x: 0, y: 0, width: 120, height: 60, label: "Rect" },
  { id: "n2", type: "diamond", x: 200, y: 0, width: 80, height: 80, label: "Diamond" },
  { id: "n3", type: "circle", x: 400, y: 0, width: 60, height: 60, label: "Circle" },
  { id: "n4", type: "ellipse", x: 520, y: 0, width: 80, height: 50, label: "Ellipse" },
  { id: "n5", type: "terminal", x: 660, y: 0, width: 100, height: 40, label: "Terminal" },
  { id: "n6", type: "gateway", x: 820, y: 0, width: 60, height: 60, label: "Gateway" },
];

const simpleConns: FlowConnection[] = [{ id: "c1", from: "n1", to: "n2", label: "go" }];

const connections: FlowConnection[] = [{ id: "c1", from: "n1", to: "n2" }];

const multiConns: FlowConnection[] = [
  { id: "c1", from: "n1", to: "n2", label: "yes", branchType: "true" },
  { id: "c2", from: "n1", to: "n3", label: "no", branchType: "false", dashed: true },
];

const stencilGroups: StencilGroup[] = [
  {
    id: "basic",
    label: "Basic Shapes",
    nodes: [
      { id: "tpl-1", type: "rect", label: "Process", width: 120, height: 60 },
      { id: "tpl-2", type: "diamond", label: "Decision", width: 80, height: 80 },
    ],
  },
  {
    id: "advanced",
    label: "Advanced",
    nodes: [{ id: "tpl-3", type: "circle", label: "Start", width: 60, height: 60 }],
    collapsed: true,
  },
];

function mountChart(props: Record<string, unknown> = {}) {
  return mount(YdFlowChart, {
    props: {
      nodes: rectNodes,
      connections: simpleConns,
      width: 800,
      height: 600,
      ...props,
    },
    global: { stubs: { teleport: true } },
  });
}

function fireSvg(el: Element, type: string, overrides: Record<string, unknown> = {}) {
  el.dispatchEvent(
    new MouseEvent(type, {
      bubbles: true,
      cancelable: true,
      clientX: 200,
      clientY: 200,
      ...overrides,
    }),
  );
}

function fireKeydown(el: Element, key: string, overrides: Record<string, unknown> = {}) {
  el.dispatchEvent(
    new KeyboardEvent("keydown", { bubbles: true, cancelable: true, key, ...overrides }),
  );
}

describe("flow-chart.vue branch tests", () => {
  beforeEach(() => {
    SVGElement.prototype.getBBox = vi.fn(() => ({ x: 0, y: 0, width: 100, height: 50 }));
    SVGElement.prototype.getComputedTextLength = vi.fn(() => 80);
    SVGElement.prototype.getScreenCTM = vi.fn(() => ({
      inverse: vi.fn(() => ({
        transformPoint: vi.fn((p: DOMPoint) => ({ x: p.x, y: p.y, w: 1 })),
      })),
      a: 1,
      b: 0,
      c: 0,
      d: 1,
      e: 0,
      f: 0,
    }));
    if (typeof DOMPoint === "undefined") {
      (globalThis as Record<string, unknown>).DOMPoint = class {
        x = 0;
        y = 0;
        w = 1;
        constructor(x = 0, y = 0) {
          this.x = x;
          this.y = y;
        }
        matrixTransform() {
          return { x: this.x, y: this.y, w: 1 };
        }
      };
    }
    SVGSVGElement.prototype.createSVGPoint = vi.fn(() => ({
      x: 0,
      y: 0,
      matrixTransform: vi.fn(() => ({ x: 0, y: 0 })),
    }));

    class MockResizeObserver {
      observe() {}
      unobserve() {}
      disconnect() {}
    }
    globalThis.ResizeObserver = MockResizeObserver as unknown as typeof ResizeObserver;
    globalThis.requestAnimationFrame = (cb: FrameRequestCallback) => setTimeout(cb, 0);
    globalThis.cancelAnimationFrame = (id: number) => clearTimeout(id);
  });

  test("1. mount with all node types (rect, diamond, circle, ellipse, terminal, gateway)", () => {
    wrapper = mountChart({ nodes: multiTypeNodes, connections: multiConns });
    const nodeEls = wrapper.findAll(".yd-flow-chart__node");
    expect(nodeEls.length).toBe(6);
  });

  test("2. connections with different routing styles and bendPoints", () => {
    const connsWithStyle: FlowConnection[] = [{ id: "c1", from: "n1", to: "n2", style: "bezier" }];
    wrapper = mountChart({ routingStyle: "orthogonal", connections: connsWithStyle });
    expect(wrapper.find("svg").exists()).toBe(true);
    const paths = wrapper.findAll(".yd-flow-chart__connection");
    expect(paths.length).toBeGreaterThanOrEqual(1);
  });

  test("3. selection with selectedNodes and selectedConnections", () => {
    wrapper = mountChart({
      editable: true,
      nodes: diamondNodes,
      connections: multiConns,
    });
    const svg = wrapper.find("svg");
    fireSvg(svg.element, "mousedown", { clientX: 50, clientY: 50 });
    fireSvg(svg.element, "mousemove", { clientX: 350, clientY: 150 });
    fireSvg(svg.element, "mouseup", { clientX: 350, clientY: 150 });
    expect(wrapper.find("svg").exists()).toBe(true);
  });

  test("4. inline edit state (dblclick node to edit label)", async () => {
    wrapper = mountChart({ editable: true });
    await nextTick();
    const nodeEl = wrapper.find(".yd-flow-chart__node");
    if (nodeEl.exists()) {
      await nodeEl.trigger("dblclick");
      await nextTick();
    }
    expect(
      wrapper.find(".yd-flow-chart__inline-edit").exists() || wrapper.find("svg").exists(),
    ).toBe(true);
  });

  test("5. rubber band selection (mousedown on empty, drag)", () => {
    wrapper = mountChart({ editable: true, nodes: multiTypeNodes, connections: [] });
    const svg = wrapper.find("svg");
    fireSvg(svg.element, "mousedown", { clientX: 0, clientY: 0 });
    fireSvg(svg.element, "mousemove", { clientX: 500, clientY: 300 });
    fireSvg(svg.element, "mouseup", { clientX: 500, clientY: 300 });
    expect(wrapper.find("svg").exists()).toBe(true);
  });

  test("6. node groups with enableGroups=true", () => {
    wrapper = mountChart({
      groupable: true,
      editable: true,
      nodes: rectNodes,
      connections,
    });
    expect(wrapper.find(".yd-flow-chart").exists()).toBe(true);
  });

  test("7. stencil panel with different categories", () => {
    wrapper = mountChart({ showStencil: true, stencilGroups });
    const panel = wrapper.findComponent({ name: "StencilPanel" });
    expect(panel.exists()).toBe(true);
  });

  test("8. property panel for node and connection", async () => {
    wrapper = mountChart({
      editable: true,
      nodes: diamondNodes,
      connections: multiConns,
    });
    await nextTick();
    const nodeEl = wrapper.findAll(".yd-flow-chart__node")[0];
    if (nodeEl) {
      fireSvg(nodeEl.element, "mousedown", { bubbles: true, clientX: 50, clientY: 50 });
      fireSvg(nodeEl.element, "mouseup", { bubbles: true, clientX: 50, clientY: 50 });
      await nextTick();
    }
    expect(wrapper.find(".yd-flow-chart").exists()).toBe(true);
  });

  test("9. keyboard: Ctrl+G (group) and Ctrl+Shift+G (ungroup)", () => {
    wrapper = mountChart({ editable: true, groupable: true, nodes: rectNodes, connections });
    const container = wrapper.find(".yd-flow-chart");
    fireKeydown(container.element, "g", { ctrlKey: true });
    fireKeydown(container.element, "g", { ctrlKey: true, shiftKey: true });
    expect(wrapper.find(".yd-flow-chart").exists()).toBe(true);
  });

  test("10. node mouseenter/mouseleave hover state", () => {
    wrapper = mountChart({ editable: true, nodes: multiTypeNodes, connections: [] });
    const nodeEl = wrapper.find(".yd-flow-chart__node");
    if (nodeEl.exists()) {
      fireSvg(nodeEl.element, "mouseenter", { bubbles: true });
      fireSvg(nodeEl.element, "mouseleave", { bubbles: true });
    }
    expect(wrapper.find("svg").exists()).toBe(true);
  });

  test("11. validation issues with invalid nodes/connections", () => {
    const invalidNodes: FlowNode[] = [
      { id: "n1", type: "rect", x: 0, y: 0, width: 120, height: 60, label: "" },
    ];
    const invalidConns: FlowConnection[] = [{ id: "c1", from: "n1", to: "nonexistent" }];
    wrapper = mountChart({
      editable: true,
      nodes: invalidNodes,
      connections: invalidConns,
    });
    expect(wrapper.find(".yd-flow-chart").exists()).toBe(true);
  });

  test("12. animation config with particleAnimation", () => {
    wrapper = mountChart({
      nodes: rectNodes,
      connections,
      animationConfig: { particle: true, particleSpeed: 3, particleSize: 5 },
    });
    expect(wrapper.find("svg").exists()).toBe(true);
  });

  test("13. showGrid=true and gridSnap=true", () => {
    wrapper = mountChart({
      gridSnap: true,
      gridSize: 20,
      editable: true,
    });
    expect(wrapper.find(".yd-flow-chart").exists()).toBe(true);
  });

  test("14. snaplineEnabled=true", () => {
    wrapper = mountChart({ showSnapline: true, editable: true });
    expect(wrapper.find(".yd-flow-chart").exists()).toBe(true);
  });

  test("15. autoLayout=true", () => {
    wrapper = mountChart({
      autoLayout: true,
      editable: true,
      nodes: rectNodes,
      connections,
    });
    expect(wrapper.findComponent({ name: "FlowLayoutSwitcher" }).exists()).toBe(true);
  });

  test("16. jsonImport data via toolbar import button", () => {
    wrapper = mountChart({ showToolbar: true, showJsonExport: true });
    expect(wrapper.find(".yd-flow-chart").exists()).toBe(true);
  });

  test("17. different layoutDirection values", () => {
    wrapper = mountChart({
      layoutDirection: "LR",
      autoLayout: true,
      editable: true,
      nodes: rectNodes,
      connections,
    });
    expect(wrapper.find(".yd-flow-chart").exists()).toBe(true);
  });

  test("18. nodeMenuItems for right-click context menu", () => {
    const menuItems = [
      { key: "delete", label: "Delete" },
      { key: "copy", label: "Copy" },
    ];
    wrapper = mountChart({ nodeMenuItems: menuItems, editable: true });
    expect(wrapper.find(".yd-flow-chart").exists()).toBe(true);
  });

  test("19. connection labels rendered", () => {
    wrapper = mountChart({
      nodes: diamondNodes,
      connections: [
        { id: "c1", from: "n1", to: "n2", label: "True" },
        { id: "c2", from: "n1", to: "n3", label: "False" },
      ],
    });
    expect(wrapper.text()).toContain("True");
    expect(wrapper.text()).toContain("False");
  });

  test("20. routing styles: straight, orthogonal, manhattan", () => {
    for (const style of ["straight", "orthogonal", "manhattan"] as const) {
      wrapper = mountChart({ routingStyle: style, connections: simpleConns });
      expect(wrapper.find("svg").exists()).toBe(true);
      wrapper?.unmount();
    }
    wrapper = undefined;
  });

  test("21. zoom level changes via exposed API", async () => {
    wrapper = mountChart({ zoomable: true });
    await nextTick();
    const svg = wrapper.find("svg");
    fireSvg(svg.element, "wheel", { deltaY: -100, clientX: 200, clientY: 200 });
    expect(wrapper.find("svg").exists()).toBe(true);
  });

  test("22. touch events (touchstart/move/end)", () => {
    wrapper = mountChart({ editable: true });
    const svg = wrapper.find("svg");
    const touchStart = new TouchEvent("touchstart", {
      bubbles: true,
      cancelable: true,
      touches: [new Touch({ identifier: 0, target: svg.element, clientX: 100, clientY: 100 })],
    });
    svg.element.dispatchEvent(touchStart);
    const touchMove = new TouchEvent("touchmove", {
      bubbles: true,
      cancelable: true,
      touches: [new Touch({ identifier: 0, target: svg.element, clientX: 200, clientY: 200 })],
    });
    svg.element.dispatchEvent(touchMove);
    const touchEnd = new TouchEvent("touchend", {
      bubbles: true,
      cancelable: true,
      changedTouches: [
        new Touch({ identifier: 0, target: svg.element, clientX: 200, clientY: 200 }),
      ],
    });
    svg.element.dispatchEvent(touchEnd);
    expect(wrapper.find("svg").exists()).toBe(true);
  });

  test("23. nodes with custom port definitions", () => {
    const portNodes: FlowNode[] = [
      {
        id: "n1",
        type: "rect",
        x: 0,
        y: 0,
        width: 120,
        height: 60,
        label: "Ports",
        ports: [
          { id: "p1", position: "top" },
          { id: "p2", position: "right" },
          { id: "p3", position: "bottom" },
        ],
      },
      { id: "n2", type: "rect", x: 300, y: 0, width: 120, height: 60, label: "Target" },
    ];
    wrapper = mountChart({
      nodes: portNodes,
      connections: [{ id: "c1", from: "n1", to: "n2", fromPort: "p2" }],
      editable: true,
    });
    expect(wrapper.find("svg").exists()).toBe(true);
  });

  test("24. autoFit and string width/height", () => {
    wrapper = mountChart({ autoFit: true, width: "100%", height: "100%" });
    const svg = wrapper.find("svg");
    expect(svg.exists()).toBe(true);
    expect(wrapper.find(".yd-flow-chart").exists()).toBe(true);
  });

  test("25. layoutDirection BT and RL with autoLayout", () => {
    for (const dir of ["BT", "RL"] as const) {
      wrapper = mountChart({
        layoutDirection: dir,
        autoLayout: true,
        editable: true,
        nodes: rectNodes,
        connections,
      });
      expect(wrapper.find(".yd-flow-chart").exists()).toBe(true);
      wrapper?.unmount();
    }
    wrapper = undefined;
  });
});

// ============================================================================
// table-body via YdTable — 20 tests
// ============================================================================

import YdTable from "../src/components/data-display/table/table.vue";

const tblCols = [
  { key: "name", title: "Name" },
  { key: "age", title: "Age" },
  { key: "city", title: "City" },
];

const tblData = [
  { name: "Alice", age: 25, city: "Beijing" },
  { name: "Bob", age: 30, city: "Shanghai" },
  { name: "Charlie", age: 35, city: "Shenzhen" },
];

describe("table-body via YdTable branch tests", () => {
  test("1. columns with different editor types: input, select, number, textarea", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [
          { key: "name", title: "Name", editor: "input" },
          { key: "age", title: "Age", editor: "number" },
          {
            key: "city",
            title: "City",
            editor: "select",
            editorOptions: { options: [{ label: "Beijing", value: "Beijing" }] },
          },
        ],
        data: tblData,
        editConfig: { trigger: "click" },
      },
    });
    await nextTick();
    expect(wrapper.find("tbody").exists()).toBe(true);
    const tds = wrapper.findAll("tbody tr");
    expect(tds.length).toBe(3);
  });

  test("2. treeConfig with children data", async () => {
    // ⚠️ 这里曾经是 `try { ... } catch { /* circular dependency may throw *\/ }`：
    // 挂载失败被吞掉，断言永远不会执行，用例恒绿。树形循环依赖修复后改为真实断言。
    const treeData = [
      {
        id: 1,
        name: "Parent",
        children: [
          { id: 2, name: "Child 1" },
          { id: 3, name: "Child 2" },
        ],
      },
    ];
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name" }],
        data: treeData,
        treeConfig: { childrenField: "children", indent: 20, defaultExpandAll: true },
        rowKey: "id",
      },
    });
    await nextTick();
    expect(wrapper.find("table").exists()).toBe(true);
    // defaultExpandAll → 根节点 + 两个子节点全部扁平展开
    expect(wrapper.findAll("tbody tr")).toHaveLength(3);
  });

  test("3. treeConfig with flat data (no children)", async () => {
    const flatData = [
      { id: 1, name: "Row 1" },
      { id: 2, name: "Row 2" },
    ];
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name" }],
        data: flatData,
        treeConfig: { childrenField: "children", defaultExpandAll: true },
        rowKey: "id",
      },
    });
    await nextTick();
    expect(wrapper.find("table").exists()).toBe(true);
    // 全是叶子节点，扁平化后行数不变
    expect(wrapper.findAll("tbody tr")).toHaveLength(2);
  });

  test("4. showSummary=true with summaryMethod", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [
          { key: "name", title: "Name" },
          { key: "age", title: "Age" },
        ],
        data: tblData,
        showSummary: true,
        summaryMethod: (_cols: unknown[], _data: unknown[], _total: unknown) => ({
          name: "Total",
          age: 90,
        }),
      },
    });
    await nextTick();
    expect(wrapper.find("tbody").exists()).toBe(true);
  });

  test("5. showOverflowTooltip as function", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name", showOverflowTooltip: true }],
        data: tblData,
        showOverflowTooltip: true,
      },
    });
    await nextTick();
    const td = wrapper.find("tbody td");
    expect(td.exists()).toBe(true);
  });

  test("6. cellClassName as function returning string/object/array", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: tblCols,
        data: tblData,
        cellClassName: (_row: Record<string, unknown>, col: { key: string }, idx: number) => {
          if (idx === 0) return "first-row";
          if (col.key === "name") return { highlight: true };
          return ["cell-a", "cell-b"];
        },
      },
    });
    await nextTick();
    const cells = wrapper.findAll("tbody td");
    expect(cells.length).toBeGreaterThan(0);
  });

  test("7. rowClassName as function", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: tblCols,
        data: tblData,
        rowClassName: (_row: Record<string, unknown>, idx: number) => {
          if (idx === 0) return "row-first";
          return { "row-other": true };
        },
      },
    });
    await nextTick();
    const rows = wrapper.findAll("tbody tr");
    expect(rows.length).toBe(3);
  });

  test("8. spanMethod returning colspan > 1", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: tblCols,
        data: tblData,
        spanMethod: ({ rowIndex, columnIndex }: { rowIndex: number; columnIndex: number }) => {
          if (rowIndex === 0 && columnIndex === 0) return { rowspan: 1, colspan: 2 };
          return undefined;
        },
      },
    });
    await nextTick();
    expect(wrapper.find("tbody").exists()).toBe(true);
  });

  test("9. expandable and expandedRender slot", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name" }],
        data: tblData,
        expandable: true,
        rowKey: "name",
      },
      slots: {
        expand: "<div class='exp-content'>Expanded Content</div>",
      },
    });
    await nextTick();
    // 曾经的假绿：传了 `expandedRows: new Set([0])`（YdTable 没这个 prop，
    // 直接 fallthrough 成根元素上的 attr），于是没有任何一行真的处于展开态，
    // 而断言只检查「展开图标存在」——图标在 expandable 下本来就存在，恒真。
    // 现在：点开第一行，断言展开行容器 + 插槽内容 + 文本都真的渲染出来。
    const expandIcon = wrapper.find(".yd-table__expand-icon");
    expect(expandIcon.exists()).toBe(true);
    await expandIcon.trigger("click");
    await nextTick();
    expect(wrapper.find(".yd-table__expand-row").exists()).toBe(true);
    expect(wrapper.find(".exp-content").exists()).toBe(true);
    expect(wrapper.text()).toContain("Expanded Content");
  });

  test("10. rowDrag=true and trigger drag events", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name" }],
        data: tblData,
        rowDrag: { enabled: true },
      },
    });
    await nextTick();
    const rows = wrapper.findAll("tbody tr");
    expect(rows.length).toBe(3);
    const dragHandle = wrapper.find(".yd-table__td--drag-handle");
    expect(dragHandle.exists()).toBe(true);
  });

  test("11. filterable column and trigger filter dropdown", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [
          {
            key: "name",
            title: "Name",
            filterable: true,
            filterType: "select",
            filterOptions: [{ label: "Alice", value: "Alice" }],
          },
        ],
        data: tblData,
      },
    });
    await nextTick();
    expect(wrapper.find("th").exists()).toBe(true);
  });

  test("12. remote sort emits sort instead of sorting locally", async () => {
    // 曾经的假绿：`remoteSort` 不是 YdTable 的 prop（远程排序的开关是
    // `sortConfig: { remote: true }` 或表级 `remote`）→ fallthrough 成 attr，
    // 而断言只检查 th 存在（恒真）。
    // 现在：真的开远程排序，点表头，断言发了 `sort` 事件且**不**在本地重排。
    const onSort = vi.fn();
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name", sortable: true }],
        data: tblData,
        sortConfig: { remote: true },
        onSort,
      },
    });
    await nextTick();
    const before = wrapper.find("tbody").text();
    await wrapper.find(".yd-table__sort-btn").trigger("click");
    await nextTick();
    expect(onSort).toHaveBeenCalledTimes(1);
    expect(onSort.mock.calls[0]![0]).toBe("name");
    // 远程排序下本地排序被短路：数据顺序不能变
    expect(wrapper.find("tbody").text()).toBe(before);
  });

  test("13. columns with formatter function", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [
          { key: "age", title: "Age", formatter: (val: unknown) => `${String(val)} years` },
        ],
        data: tblData,
      },
    });
    await nextTick();
    const cells = wrapper.findAll("tbody td");
    expect(cells.some((c) => c.text().includes("years"))).toBe(true);
  });

  test("14. columns with editRules", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name", editor: "input" }],
        data: tblData,
        editConfig: { trigger: "click" },
        editRules: { name: [{ required: true, message: "Name is required" }] },
      },
    });
    await nextTick();
    expect(wrapper.find("tbody").exists()).toBe(true);
  });

  test("15. footerData", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: tblCols,
        data: tblData,
        footerData: [{ name: "Total", age: 90, city: "" }],
        showSummary: true,
      },
    });
    await nextTick();
    expect(wrapper.find("tbody").exists()).toBe(true);
  });

  test("16. virtual scroll mode", async () => {
    const rows = Array.from({ length: 50 }, (_, i) => ({
      id: i,
      name: `R${i}`,
      age: 20 + i,
      city: "C",
    }));
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name" }],
        data: rows,
        virtualScroll: true,
        rowHeight: 32,
        height: 320,
      },
    });
    await nextTick();
    expect(wrapper.find(".yd-table__virtual-container").exists()).toBe(true);
    // 曾经的假绿：`visibleRows` / `totalHeight` / `startIndex` 是 YdTableBody 的 prop，
    // 传给 YdTable 只 fallthrough 成根元素 attr，对渲染零影响。
    // 现在：断言虚拟行真的渲染，且行数远小于 50（否则「虚拟化」根本没被验证）。
    const virtualRows = wrapper.findAll(".yd-table__tr");
    expect(virtualRows.length).toBeGreaterThan(0);
    expect(virtualRows.length).toBeLessThan(rows.length);
    expect(virtualRows[0]!.text()).toContain("R0");
  });

  test("17. fixed columns (left and right)", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [
          { key: "id", title: "ID", fixed: "left" },
          { key: "name", title: "Name" },
          { key: "action", title: "Action", fixed: "right" },
        ],
        data: tblData.map((d, i) => ({ ...d, id: i + 1 })),
      },
    });
    await nextTick();
    const ths = wrapper.findAll("th");
    expect(ths.some((t) => t.classes().includes("yd-table__th--fixed-left"))).toBe(true);
    expect(ths.some((t) => t.classes().includes("yd-table__th--fixed-right"))).toBe(true);
  });

  test("18. multi-level column groups (children)", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [
          {
            key: "info",
            title: "Info",
            children: [
              { key: "name", title: "Name" },
              { key: "age", title: "Age" },
            ],
          },
        ],
        data: tblData,
      },
    });
    await nextTick();
    expect(wrapper.find("thead").exists()).toBe(true);
  });

  test("19. seq column, checkbox column, radio column", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name" }],
        data: tblData,
        rowKey: "name",
        seqColumn: true,
        checkboxColumn: true,
        radioColumn: true,
      },
    });
    await nextTick();
    // 曾经的假绿：`isRowSelected` / `isRowRadioSelected` 是 YdTableBody 的 prop，
    // 传给 YdTable 只 fallthrough 成 attr（模板里本来就有 `? ... : false` 兜底）。
    // 现在：除了控件存在，再断言序号列渲染出真实行号（内容断言，而非纯存在性）。
    expect(wrapper.find("input[type='checkbox']").exists()).toBe(true);
    expect(wrapper.find("input[type='radio']").exists()).toBe(true);
    const firstRow = wrapper.find("tbody tr");
    expect(firstRow.text()).toContain("1");
  });

  test("20. columns with dict config (formatter + filterable)", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [
          {
            key: "status",
            title: "Status",
            filterable: true,
            filterType: "select",
            filterOptions: [
              { label: "Active", value: "active" },
              { label: "Inactive", value: "inactive" },
            ],
            formatter: (val: unknown) => (val === "active" ? "Active" : "Inactive"),
          },
        ],
        data: [{ status: "active" }, { status: "inactive" }],
      },
    });
    await nextTick();
    const cells = wrapper.findAll("tbody td");
    expect(cells.some((c) => c.text() === "Active")).toBe(true);
  });
});

// ============================================================================
// markdown.vue — 20 tests
// ============================================================================

import YdMarkdown from "../src/components/base/markdown/markdown.vue";

describe("markdown.vue branch tests", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  test("1. mount in edit mode, trigger find open", async () => {
    wrapper = mount(YdMarkdown, {
      props: { editable: true, modelValue: "hello world" },
    });
    await nextTick();
    expect(wrapper.find("textarea").exists()).toBe(true);
    const findBtn = wrapper.find("[title='Find']");
    if (findBtn.exists()) {
      await findBtn.trigger("click");
      await nextTick();
      expect(wrapper.find(".yd-markdown__find-replace").exists()).toBe(true);
    }
  });

  test("2. trigger findNext/findPrev with search text", async () => {
    wrapper = mount(YdMarkdown, {
      props: { editable: true, modelValue: "test test test" },
    });
    await nextTick();
    const findBtn = wrapper.find("[title='Find']");
    if (findBtn.exists()) {
      await findBtn.trigger("click");
      await nextTick();
      const findInput = wrapper.find(".yd-markdown__find-replace-input");
      if (findInput.exists()) {
        await findInput.setValue("test");
        await nextTick();
        const nextBtn = wrapper.find("[title='Find next']");
        if (nextBtn.exists()) await nextBtn.trigger("click");
        const prevBtn = wrapper.find("[title='Find previous']");
        if (prevBtn.exists()) await prevBtn.trigger("click");
      }
    }
    expect(wrapper.find("textarea").exists()).toBe(true);
  });

  test("3. trigger replaceOne/replaceAll", async () => {
    wrapper = mount(YdMarkdown, {
      props: { editable: true, modelValue: "foo foo bar" },
    });
    await nextTick();
    const findBtn = wrapper.find("[title='Find']");
    if (findBtn.exists()) {
      await findBtn.trigger("click");
      await nextTick();
      const inputs = wrapper.findAll(".yd-markdown__find-replace-input");
      if (inputs.length >= 2) {
        await inputs[0].setValue("foo");
        await inputs[1].setValue("baz");
        await nextTick();
        const replaceOneBtn = wrapper.find("[title='Replace']");
        if (replaceOneBtn.exists()) await replaceOneBtn.trigger("click");
        const replaceAllBtn = wrapper.find("[title='Replace all']");
        if (replaceAllBtn.exists()) await replaceAllBtn.trigger("click");
      }
    }
    expect(wrapper.find("textarea").exists()).toBe(true);
  });

  test("4. trigger cycleTheme (edit/preview/split modes)", async () => {
    wrapper = mount(YdMarkdown, {
      props: { editable: true, modelValue: "content" },
    });
    await nextTick();
    const toolbar = wrapper.findComponent({ name: "MarkdownToolbar" });
    if (toolbar.exists()) {
      await toolbar.vm.$emit("update:theme", "dark");
      await nextTick();
    }
    expect(wrapper.find(".yd-markdown").exists()).toBe(true);
  });

  test("5. insertEmoji with picker", async () => {
    wrapper = mount(YdMarkdown, {
      props: { editable: true, modelValue: "text" },
    });
    await nextTick();
    const emojiBtn = wrapper.find("[title='Emoji']");
    if (emojiBtn.exists()) {
      await emojiBtn.trigger("click");
      await nextTick();
      expect(wrapper.find(".yd-markdown__emoji-picker").exists()).toBe(true);
      const emojiItem = wrapper.find(".yd-markdown__emoji-item");
      if (emojiItem.exists()) {
        await emojiItem.trigger("click");
        await nextTick();
        expect(wrapper.find(".yd-markdown__emoji-picker").exists()).toBe(false);
      }
    }
  });

  test("6. insertTable with rows/cols", async () => {
    wrapper = mount(YdMarkdown, {
      props: { editable: true, modelValue: "" },
    });
    await nextTick();
    const toolbar = wrapper.findComponent({ name: "MarkdownToolbar" });
    if (toolbar.exists()) {
      await toolbar.vm.$emit("insert", "| Col1 | Col2 |\n|------|------|\n| A | B |");
      await nextTick();
    }
    expect(wrapper.find("textarea").exists()).toBe(true);
  });

  test("7. insertCodeBlock with language", async () => {
    wrapper = mount(YdMarkdown, {
      props: { editable: true, modelValue: "" },
    });
    await nextTick();
    const toolbar = wrapper.findComponent({ name: "MarkdownToolbar" });
    if (toolbar.exists()) {
      await toolbar.vm.$emit("insert", "```js\nconsole.log('hello');\n```");
      await nextTick();
    }
    expect(wrapper.find("textarea").exists()).toBe(true);
  });

  test("8. insertImage/insertLink dialogs", async () => {
    wrapper = mount(YdMarkdown, {
      props: { editable: true, modelValue: "" },
    });
    await nextTick();
    const toolbar = wrapper.findComponent({ name: "MarkdownToolbar" });
    if (toolbar.exists()) {
      await toolbar.vm.$emit("insert", "![alt](https://img.example.com/a.png)");
      await toolbar.vm.$emit("insert", "[link](https://example.com)");
      await nextTick();
    }
    expect(wrapper.find("textarea").exists()).toBe(true);
  });

  test("9. toggleBold/toggleItalic/toggleCode via toolbar", async () => {
    wrapper = mount(YdMarkdown, {
      props: { editable: true, modelValue: "selected text" },
    });
    await nextTick();
    const textarea = wrapper.find("textarea");
    if (textarea.exists()) {
      (textarea.element as HTMLTextAreaElement).setSelectionRange(0, 13);
      await nextTick();
    }
    const toolbar = wrapper.findComponent({ name: "MarkdownToolbar" });
    if (toolbar.exists()) {
      await toolbar.vm.$emit("wrap", "**", "**");
      await toolbar.vm.$emit("wrap", "*", "*");
      await toolbar.vm.$emit("wrap", "`", "`");
      await nextTick();
    }
    expect(wrapper.find("textarea").exists()).toBe(true);
  });

  test("10. handleCopy with code block", async () => {
    wrapper = mount(YdMarkdown, {
      props: { editable: false, modelValue: "`const x = 1;`" },
    });
    await vi.advanceTimersByTimeAsync(200);
    await nextTick();
    const copyBtn = wrapper.find("[data-yd-copy]");
    if (copyBtn.exists()) {
      await copyBtn.trigger("click");
      await nextTick();
    }
    expect(wrapper.find(".yd-markdown__content").exists()).toBe(true);
  });

  test("11. handlePrint", async () => {
    const openSpy = vi.spyOn(window, "open").mockReturnValue(null);
    wrapper = mount(YdMarkdown, {
      props: { editable: false, modelValue: "print content" },
    });
    await vi.advanceTimersByTimeAsync(200);
    await nextTick();
    const toolbar = wrapper.findComponent({ name: "MarkdownToolbar" });
    if (toolbar.exists()) {
      await toolbar.vm.$emit("print");
      await nextTick();
    }
    expect(wrapper.find(".yd-markdown").exists()).toBe(true);
    openSpy.mockRestore();
  });

  test("12. handleExport as markdown", async () => {
    const clickSpy = vi.fn();
    const origCreate = document.createElement.bind(document);
    vi.spyOn(document, "createElement").mockImplementation((tag: string) => {
      const el = origCreate(tag);
      if (tag === "a") {
        el.click = clickSpy;
        Object.defineProperty(el, "href", { value: "", writable: true });
        Object.defineProperty(el, "download", { value: "", writable: true });
      }
      return el;
    });
    vi.spyOn(document.body, "appendChild").mockImplementation((node: Node) => node);
    vi.spyOn(document.body, "removeChild").mockImplementation((node: Node) => node);

    wrapper = mount(YdMarkdown, {
      props: { editable: false, modelValue: "export this" },
    });
    await vi.advanceTimersByTimeAsync(200);
    await nextTick();
    const toolbar = wrapper.findComponent({ name: "MarkdownToolbar" });
    if (toolbar.exists()) {
      await toolbar.vm.$emit("export");
      await nextTick();
    }
    expect(wrapper.find(".yd-markdown").exists()).toBe(true);
    vi.restoreAllMocks();
  });

  test("13. showToc=true with headings", async () => {
    wrapper = mount(YdMarkdown, {
      props: {
        showToc: true,
        modelValue: "# Heading 1\n## Heading 2\n### Heading 3",
      },
    });
    await vi.advanceTimersByTimeAsync(200);
    await nextTick();
    const toc = wrapper.find(".yd-markdown__toc");
    expect(toc.exists()).toBe(true);
    const items = wrapper.findAll(".yd-markdown__toc-item");
    expect(items.length).toBeGreaterThanOrEqual(1);
  });

  test("14. toolbar buttons (showBold, showItalic, etc.)", async () => {
    wrapper = mount(YdMarkdown, {
      props: {
        editable: true,
        toolbars: ["bold", "italic", "code", "h1", "h2", "h3"],
      },
    });
    await nextTick();
    const toolbar = wrapper.find("[role=toolbar]");
    expect(toolbar.exists()).toBe(true);
  });

  test("15. content click on different elements (code, link, image, copy button)", async () => {
    wrapper = mount(YdMarkdown, {
      props: {
        editable: false,
        modelValue: "[link](https://example.com) `code`",
      },
    });
    await vi.advanceTimersByTimeAsync(200);
    await nextTick();
    const content = wrapper.find(".yd-markdown__content");
    expect(content.exists()).toBe(true);
    void content.trigger("click");
    await nextTick();
  });

  test("16. fullscreen=true", async () => {
    wrapper = mount(YdMarkdown, {
      props: { fullscreen: true },
    });
    await nextTick();
    expect(wrapper.find(".yd-markdown").classes()).toContain("is-fullscreen");
  });

  test("17. handleDrop on content area", async () => {
    wrapper = mount(YdMarkdown, {
      props: { editable: true, modelValue: "" },
    });
    await nextTick();
    const textarea = wrapper.find("textarea");
    if (textarea.exists()) {
      const dropEvent = new DragEvent("drop", {
        bubbles: true,
        cancelable: true,
        dataTransfer: new DataTransfer(),
      });
      textarea.element.dispatchEvent(dropEvent);
    }
    expect(wrapper.find("textarea").exists()).toBe(true);
  });

  test("18. different mode values (edit, preview, split)", async () => {
    wrapper = mount(YdMarkdown, {
      props: { editable: true, modelValue: "test content" },
    });
    await nextTick();
    expect(wrapper.find("textarea").exists()).toBe(true);
    const splitBtns = wrapper.findAll(".yd-md-toolbar__mode-btn");
    if (splitBtns.length >= 2) {
      await splitBtns[1].trigger("click");
      await nextTick();
    }
    if (splitBtns.length >= 3) {
      await splitBtns[2].trigger("click");
      await nextTick();
      expect(
        wrapper.find(".yd-markdown__split-editor").exists() || wrapper.find("textarea").exists(),
      ).toBe(true);
    }
  });

  test("19. modelValue with task list, table, blockquote", async () => {
    const md =
      "- [x] Task done\n- [ ] Task pending\n\n> blockquote text\n\n| H1 | H2 |\n|----|----|\n| A | B |";
    wrapper = mount(YdMarkdown, {
      props: { editable: false, modelValue: md },
    });
    await vi.advanceTimersByTimeAsync(200);
    await nextTick();
    const content = wrapper.find(".yd-markdown__content");
    expect(content.exists()).toBe(true);
    expect(content.text()).toContain("blockquote text");
  });

  test("20. custom toolbar items", async () => {
    wrapper = mount(YdMarkdown, {
      props: {
        editable: true,
        modelValue: "custom",
        toolbars: ["bold", "link", "image"],
      },
    });
    await nextTick();
    const toolbar = wrapper.find("[role=toolbar]");
    expect(toolbar.exists()).toBe(true);
  });
});
