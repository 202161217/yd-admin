/**
 * branch-push-11.test.ts — Cover ~100 more uncovered branches in high-density areas:
 * flow-chart.vue, markdown.vue, table-body.vue, table-header.vue, tree.vue,
 * layout-sidebar.vue, layout-header.vue, crud-page.vue
 *
 * B4-5② 升级记录（2026-10-16，第四片）：
 * 原有 50 条用例的断言是 `.exists()`+`toBe(true)` / `toContain("yd-*")` 根类名 /
 * `>= 0` 恒真 ⇒ 空洞（判据见 REFERENCE.md#测试断言补充）。本片逐条升级为读值断言，
 * 全部契约先经只读探针实测（tests/probe-bp11*.test.ts，已删）：
 * - stub 属性名：HTML 上下文内 jsdom 把 setAttribute 的名字小写（`showjsonexport`），
 *   SVG 上下文内保序（`validationSeverity`）⇒ 断言属性名按上下文取。
 * - markdown 渲染是 150ms debounce + 动态 import ⇒ 断言渲染产物前必须轮询等待。
 * - table-body 非虚拟路径用真 `<td>`（`role="cell"` 只在虚拟路径）。
 * - 树行元素是 `.yd-tree-node` + `data-node-key`（无 `role="treeitem"`）。
 * - hover 默认 true、gridSnap 默认 true、showToolbar 默认 true ⇒ 这类用例改
 *   「成对断言」（true 有 / false 无）才有区分度。
 */
import { describe, test, expect, vi, afterEach, beforeEach } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";

// ⚠ mock 路径按**测试文件**相对解析：tests/ 下应为 ../src/...。
// 曾误写 ../../../src/（解析到仓库外）⇒ 静默失效，真 DOMPurify 在 jsdom 下
// **吃掉首节点的开标签**（<h1>Hello</h1> → 裸文本 Hello）⇒ 渲染断言全假红。
vi.mock("../src/utils/sanitize-html.js", () => ({
  sanitizeHtml: (s: string) => s,
}));

let wrapper: ReturnType<typeof mount> | null = null;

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
});

afterEach(() => {
  wrapper?.unmount();
  wrapper = null;
  document.body.innerHTML = "";
});

/** 按 `;` 切分 style 串，按属性名全等取值（禁 toContain 猜属性名）。 */
function styleMap(el: {
  attributes: (name: string) => string | undefined;
}): Record<string, string> {
  const out: Record<string, string> = {};
  const raw = el.attributes("style");
  if (!raw) return out;
  for (const part of raw.split(";")) {
    const idx = part.indexOf(":");
    if (idx === -1) continue;
    out[part.slice(0, idx).trim()] = part.slice(idx + 1).trim();
  }
  return out;
}

/**
 * 统计指定 stub 元素个数。stub 标签名 = `hyphenate(组件名)-stub`；
 * HTML 上下文里 tagName 全大写、SVG 上下文里保序 ⇒ 统一 toLowerCase 后比较。
 */
function stubCount(w: any, stubTag: string): number {
  return w.findAll("*").filter((el: any) => el.element.tagName.toLowerCase() === stubTag).length;
}

/** 轮询等待条件成立，超时抛错（不许静默 return —— 否则失败现场只剩「断言不符」）。 */
async function waitFor(pred: () => boolean, label: string, timeout = 15000): Promise<void> {
  const start = Date.now();
  for (;;) {
    if (pred()) return;
    if (Date.now() - start > timeout) {
      throw new Error(`等待超时（${timeout}ms）：${label} 未达成`);
    }
    await new Promise<void>((r) => setTimeout(r, 50));
    await nextTick();
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// Imports — lazy to avoid top-level resolution issues with heavy components
// ═══════════════════════════════════════════════════════════════════════════

const flowChartStubs = {
  teleport: true,
  FlowToolbar: true,
  StencilPanel: true,
  FlowLayoutSwitcher: true,
  FlowMinimap: true,
  FlowPropertyPanel: true,
  InlineEditOverlay: true,
  ShortcutHelpOverlay: true,
  FlowStatusBar: true,
  FlowNodeRenderer: true,
  FlowConnectionRenderer: true,
  FlowNodeTooltip: true,
  FlowToast: true,
  YdContextMenu: true,
  FlowGroup: true,
};

// ═══════════════════════════════════════════════════════════════════════════
// 1. flow-chart.vue — 15 tests targeting template branches
// ═══════════════════════════════════════════════════════════════════════════

function flowNodes(count: number) {
  return Array.from({ length: count }, (_, i) => ({
    id: `n${i}`,
    label: `Node ${i}`,
    type: "rect" as const,
    x: i * 200,
    y: 0,
    width: 120,
    height: 60,
  }));
}

function flowConns(nodes: ReturnType<typeof flowNodes>) {
  const conns: Array<{ id: string; from: string; to: string; label?: string }> = [];
  for (let i = 0; i < nodes.length - 1; i++) {
    conns.push({ id: `c${i}`, from: nodes[i]!.id, to: nodes[i + 1]!.id, label: `link-${i}` });
  }
  return conns;
}

async function mountFlow(props: Record<string, unknown> = {}) {
  const { default: YdFlowChart } =
    await import("../src/components/data-display/flow-chart/flow-chart.vue");
  const nodes = (props.nodes as ReturnType<typeof flowNodes>) ?? flowNodes(3);
  const conns = (props.connections as ReturnType<typeof flowConns>) ?? flowConns(nodes);
  wrapper = mount(YdFlowChart as any, {
    props: { nodes, connections: conns, width: 800, height: 600, ...props },
    global: { stubs: flowChartStubs },
  });
  await nextTick();
  return wrapper;
}

describe("flow-chart.vue template branches", () => {
  // 文件首个用例承担 flow-chart.vue 的编译/-transform 开销，并发全量下会顶破
  // 默认超时（与 demo-apps 同类装载抖动），显式放宽。
  test("renders empty state when 0 nodes", async () => {
    await mountFlow({ nodes: [], connections: [] });
    expect(wrapper!.find(".yd-flow-chart").exists()).toBe(true);
    // 空数据：画布（svg）仍在（defs/marker 无条件渲染），但节点/连线 stub 为 0
    expect(wrapper!.findAll("svg").length).toBe(1);
    expect(stubCount(wrapper, "flow-node-renderer-stub")).toBe(0);
    expect(stubCount(wrapper, "flow-connection-renderer-stub")).toBe(0);
  }, 30000);

  test("renders single node with no connections", async () => {
    await mountFlow({ nodes: flowNodes(1), connections: [] });
    expect(stubCount(wrapper, "flow-node-renderer-stub")).toBe(1);
    expect(stubCount(wrapper, "flow-connection-renderer-stub")).toBe(0);
  });

  test("renders with many nodes (5+)", async () => {
    await mountFlow({ nodes: flowNodes(6) });
    expect(stubCount(wrapper, "flow-node-renderer-stub")).toBe(6);
    expect(stubCount(wrapper, "flow-connection-renderer-stub")).toBe(5);
  });

  test("readonly prop applies readonly class", async () => {
    await mountFlow({ readonly: true });
    expect(wrapper!.find(".yd-flow-chart").attributes("class")).toContain(
      "yd-flow-chart--readonly",
    );
    // 默认（不传 readonly）走 --editable 分支：两者都钉住才证明 prop 真的驱动类名
    await mountFlow();
    expect(wrapper!.find(".yd-flow-chart").attributes("class")).toContain(
      "yd-flow-chart--editable",
    );
  });

  test("autoFit=true sets viewBox and 100% dimensions", async () => {
    await mountFlow({ autoFit: true });
    const svg = wrapper!.find("svg");
    expect(svg.attributes("width")).toBe("100%");
    expect(svg.attributes("height")).toBe("100%");
    expect(svg.attributes("preserveAspectRatio")).toBe("xMidYMid meet");
  });

  test("gridSnap=false hides grid rect, true shows it", async () => {
    await mountFlow({ gridSnap: false });
    expect(wrapper!.findAll(".yd-flow-chart__canvas-grid").length).toBe(0);
    // 默认 _gridSnap = props.gridSnap ?? true ⇒ 只钉 true 无区分度，成对断言
    await mountFlow({ gridSnap: true });
    expect(wrapper!.findAll(".yd-flow-chart__canvas-grid").length).toBe(1);
  });

  test("showMinimap=true renders minimap area", async () => {
    await mountFlow({ minimap: true, showToolbar: true });
    expect(stubCount(wrapper, "flow-minimap-stub")).toBe(1);
    // minimap 默认 false ⇒ 不传时 stub 缺席，成对断言
    await mountFlow({ minimap: false });
    expect(stubCount(wrapper, "flow-minimap-stub")).toBe(0);
  });

  test("enableGroups renders group container", async () => {
    await mountFlow({ groupable: true });
    expect(wrapper!.findAll(".yd-flow-chart__groups").length).toBe(1);
    await mountFlow({ groupable: false });
    expect(wrapper!.findAll(".yd-flow-chart__groups").length).toBe(0);
  });

  test("showStencil renders stencil panel", async () => {
    await mountFlow({
      showStencil: true,
      stencilGroups: [{ id: "g1", label: "Basic", nodes: [{ id: "t1", label: "T1" }] }],
    });
    expect(stubCount(wrapper, "stencil-panel-stub")).toBe(1);
    await mountFlow({ showStencil: false });
    expect(stubCount(wrapper, "stencil-panel-stub")).toBe(0);
  });

  test("autoLayout + editable shows layout switcher", async () => {
    await mountFlow({ autoLayout: true, editable: true });
    expect(stubCount(wrapper, "flow-layout-switcher-stub")).toBe(1);
    // autoLayout=false 时缺位（v-if="autoLayout && _editable"）
    await mountFlow({ autoLayout: false, editable: true });
    expect(stubCount(wrapper, "flow-layout-switcher-stub")).toBe(0);
  });

  test("animationConfig with particle enabled renders particles", async () => {
    // ⚠ 粒子不是挂载即生：watch(particleSignature) 无 immediate，连线到位才 reset
    // ⇒ 先空连线挂载，再 setProps 推入带 animated 的连线触发生成。
    await mountFlow({
      nodes: flowNodes(2),
      connections: [],
      animationConfig: { particle: true, particleSpeed: 2 },
    });
    expect(wrapper!.findAll(".yd-flow-chart__particles").length).toBe(0);
    await wrapper!.setProps({
      connections: [{ id: "c0", from: "n0", to: "n1", label: "l", animated: true }],
    });
    await waitFor(() => wrapper!.findAll(".yd-flow-chart__particle").length >= 1, "粒子沿连线生成");
    // spawnParticles：每条 animated 连线 2 颗
    expect(wrapper!.findAll(".yd-flow-chart__particles").length).toBe(1);
    expect(wrapper!.findAll(".yd-flow-chart__particle").length).toBe(2);
  });

  test("showToolbar=false hides toolbar and status bar", async () => {
    await mountFlow({ showToolbar: false });
    expect(stubCount(wrapper, "flow-toolbar-stub")).toBe(0);
    expect(stubCount(wrapper, "flow-status-bar-stub")).toBe(0);
    // 默认 showToolbar=true ⇒ 两者都在，成对断言
    await mountFlow({ showToolbar: true });
    expect(stubCount(wrapper, "flow-toolbar-stub")).toBe(1);
    expect(stubCount(wrapper, "flow-status-bar-stub")).toBe(1);
  });

  test("validationRules override defaults", async () => {
    // 自定义规则 severity=warning，默认规则 required-label 是 error；
    // 空标签节点 ⇒ 若自定义规则生效则 severity=warning（默认会得到 error）。
    // 节点 stub 在 SVG 内 ⇒ 属性名保序 camelCase。
    await mountFlow({
      nodes: [
        { id: "n0", label: "", type: "rect", x: 0, y: 0, width: 120, height: 60 },
        { id: "n1", label: "B", type: "rect", x: 200, y: 0, width: 120, height: 60 },
      ],
      connections: [],
      validationRules: [
        {
          id: "custom",
          name: "Custom",
          target: "node",
          ruleType: "required-label",
          severity: "warning",
          message: "custom",
        },
      ],
    });
    const nodeStubs = wrapper!
      .findAll("*")
      .filter((el) => el.element.tagName.toLowerCase().endsWith("node-renderer-stub"));
    expect(nodeStubs[0]!.attributes("validationSeverity")).toBe("warning");
    // 合法标签节点无 issue ⇒ 属性缺席（VTU 缺失属性返回 undefined）
    expect(nodeStubs[1]!.attributes("validationSeverity")).toBeUndefined();
    // 对照：不传 validationRules 时用默认规则 ⇒ 同节点得到 error
    await mountFlow({
      nodes: [{ id: "n0", label: "", type: "rect", x: 0, y: 0, width: 120, height: 60 }],
      connections: [],
    });
    const defaultStub = wrapper!
      .findAll("*")
      .filter((el) => el.element.tagName.toLowerCase().endsWith("node-renderer-stub"))[0]!;
    expect(defaultStub.attributes("validationSeverity")).toBe("error");
  });

  test("string width/height parsed to number", async () => {
    await mountFlow({ width: "1024px", height: "768px" });
    const style = styleMap(wrapper!.find(".yd-flow-chart"));
    expect(style.width).toBe("1024px");
    expect(style.height).toBe("768px");
  });

  test("showJsonExport prop passed through", async () => {
    await mountFlow({ showJsonExport: true, showToolbar: true });
    // 工具条 stub 在 HTML 上下文 ⇒ 属性名被 jsdom 小写成 showjsonexport
    const toolbar = wrapper!
      .findAll("*")
      .find((el) => el.element.tagName.toLowerCase().endsWith("toolbar-stub"))!;
    expect(toolbar.attributes("showjsonexport")).toBe("true");
    await mountFlow({ showJsonExport: false, showToolbar: true });
    const toolbar2 = wrapper!
      .findAll("*")
      .find((el) => el.element.tagName.toLowerCase().endsWith("toolbar-stub"))!;
    expect(toolbar2.attributes("showjsonexport")).toBe("false");
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// 2. markdown.vue — 15 tests targeting template branches
// ═══════════════════════════════════════════════════════════════════════════

async function mountMd(props: Record<string, unknown> = {}) {
  const { default: YdMarkdown } = await import("../src/components/base/markdown/markdown.vue");
  wrapper = mount(YdMarkdown as any, {
    props: { modelValue: "# Hello\n\nSome **bold** text", ...props },
    global: { stubs: { MarkdownToolbar: true, teleport: true } },
  });
  await nextTick();
  return wrapper;
}

describe("markdown.vue template branches", () => {
  test("non-editable renders preview div", async () => {
    await mountMd({ editable: false });
    await waitFor(() => wrapper!.find("h1").exists(), "预览渲染出标题");
    expect(wrapper!.find(".yd-markdown__preview-wrap").exists()).toBe(true);
    expect(wrapper!.find("h1").text()).toBe("Hello");
    expect(wrapper!.find("textarea").exists()).toBe(false);
  }, 30000);

  test("editable mode shows textarea", async () => {
    await mountMd({ editable: true, mode: "edit" });
    const textarea = wrapper!.find("textarea");
    expect(textarea.exists()).toBe(true);
    // 编辑态文本框绑定 modelValue（与「非编辑态无文本框」成对）
    expect((textarea.element as HTMLTextAreaElement).value).toBe("# Hello\n\nSome **bold** text");
  });

  test("showToolbar=false hides toolbar", async () => {
    await mountMd({ editable: true, showToolbar: false });
    expect(stubCount(wrapper, "markdown-toolbar-stub")).toBe(0);
    // 默认 showToolbar=true（editable 模式）⇒ 成对断言
    await mountMd({ editable: true, showToolbar: true });
    expect(stubCount(wrapper, "markdown-toolbar-stub")).toBe(1);
  });

  test("showStats=false hides stats bar", async () => {
    await mountMd({ editable: true, showToolbar: true, showStats: false });
    const html = wrapper!.html();
    expect(html).not.toContain("yd-markdown__stats-bar");
  });

  test("showStats=true renders stats bar", async () => {
    await mountMd({
      editable: true,
      showToolbar: true,
      showStats: true,
      modelValue: "Hello world",
    });
    await nextTick();
    expect(wrapper!.find(".yd-markdown__stats-bar").exists()).toBe(true);
    // 字数统计来自 modelValue 文本："Hello world" = 2 词 11 字符 1 行
    expect(wrapper!.find(".yd-markdown__stats-bar").text()).toContain("2");
    expect(wrapper!.find(".yd-markdown__stats-bar").text()).toContain("11");
  });

  test("showToc=true with headings renders TOC", async () => {
    await mountMd({
      editable: false,
      showToc: true,
      modelValue: "# Heading 1\n## Heading 2\n### Heading 3",
    });
    await waitFor(() => wrapper!.findAll(".yd-markdown__toc-item").length === 3, "目录渲染出 3 条");
    const tocTexts = wrapper!.findAll(".yd-markdown__toc-item").map((i) => i.text());
    expect(tocTexts).toEqual(["Heading 1", "Heading 2", "Heading 3"]);
    // 标题带 id（tocItems 正则依赖 <h1 id=...>）
    expect(wrapper!.find("h1").attributes("id")).toBe("heading-1");
  });

  test("theme=dark resolves to dark class", async () => {
    await mountMd({ theme: "dark" });
    expect(wrapper!.html()).toContain("yd-markdown--dark");
  });

  test("theme=light resolves to light class", async () => {
    await mountMd({ theme: "light" });
    expect(wrapper!.html()).toContain("yd-markdown--light");
  });

  test("size=small adds small class", async () => {
    await mountMd({ size: "small" });
    expect(wrapper!.html()).toContain("yd-markdown--small");
  });

  test("size=large adds large class", async () => {
    await mountMd({ size: "large" });
    expect(wrapper!.html()).toContain("yd-markdown--large");
  });

  test("markdown with task list items", async () => {
    await mountMd({ modelValue: "- [x] Done\n- [ ] Todo" });
    await waitFor(
      () => wrapper!.findAll('input[type="checkbox"]').length === 2,
      "任务列表渲染出 2 个复选框",
    );
    const items = wrapper!.findAll("li.task-list-item");
    expect(items.length).toBe(2);
    // 勾选状态：Vue 把 checked 写进 DOM property（不是 attribute）
    expect((items[0]!.find("input").element as HTMLInputElement).checked).toBe(true);
    expect((items[1]!.find("input").element as HTMLInputElement).checked).toBe(false);
  });

  test("markdown with code blocks", async () => {
    await mountMd({ modelValue: "```js\nconst x = 1;\n```" });
    await waitFor(() => wrapper!.findAll("pre").length === 1, "代码块渲染");
    expect(wrapper!.findAll("pre code").length).toBe(1);
    expect(wrapper!.find("code").text()).toContain("const x = 1;");
    // renderer.code 产出的复制按钮
    expect(wrapper!.findAll("[data-yd-copy]").length).toBe(1);
  });

  test("markdown with tables", async () => {
    await mountMd({ modelValue: "| A | B |\n|---|---|\n| 1 | 2 |" });
    await waitFor(() => wrapper!.findAll("table").length === 1, "GFM 表格渲染");
    expect(wrapper!.findAll("th").map((t) => t.text())).toEqual(["A", "B"]);
    const firstRowTds = wrapper!.findAll("tbody tr")[0]!.findAll("td");
    expect(firstRowTds.map((t) => t.text())).toEqual(["1", "2"]);
  });

  test("markdown with blockquotes", async () => {
    await mountMd({ modelValue: "> Quote\n> multi-line" });
    await waitFor(() => wrapper!.findAll("blockquote").length === 1, "引用块渲染");
    expect(wrapper!.find("blockquote").text()).toContain("Quote");
  });

  test("empty modelValue renders empty content", async () => {
    await mountMd({ modelValue: "" });
    await nextTick();
    expect(wrapper!.find(".yd-markdown__preview-wrap").exists()).toBe(true);
    // 空内容：预览容器在但没有任何渲染产物（不是「根类名存在」就算过）
    expect(wrapper!.findAll("h1, h2, h3, p, li, table, blockquote, pre").length).toBe(0);
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// 3. table-body.vue — 14 tests (via YdTable)
// ═══════════════════════════════════════════════════════════════════════════

async function mountTable(props: Record<string, unknown> = {}) {
  const { default: YdTable } = await import("../src/components/data-display/table/table.vue");
  const columns = (props.columns as any[]) ?? [
    { key: "name", title: "Name", width: "120px" },
    { key: "age", title: "Age", width: "80px" },
    { key: "score", title: "Score", width: "100px" },
  ];
  const data = (props.data as any[]) ?? [
    { name: "Alice", age: 25, score: 90 },
    { name: "Bob", age: 30, score: 85 },
    { name: "Charlie", age: 35, score: 95 },
  ];
  wrapper = mount(YdTable as any, {
    props: { columns, data, rowKey: "name", ...props },
    global: { stubs: { YdIcon: true, YdEmpty: true, YdSpin: true } },
  });
  await nextTick();
  return wrapper;
}

describe("table-body.vue template branches via YdTable", () => {
  test("renders basic table body", async () => {
    await mountTable();
    expect(wrapper!.find('[role="table"]').exists()).toBe(true);
    const rows = wrapper!.findAll(".yd-table__tr");
    expect(rows.length).toBe(3);
    // 每行三个单元格的取值
    const firstRowCells = rows[0]!.findAll(".yd-table__td").map((c) => c.text());
    expect(firstRowCells).toEqual(["Alice", "25", "90"]);
  });

  test("stripe prop adds striped rows", async () => {
    await mountTable({ stripe: true });
    const rows = wrapper!.findAll(".yd-table__tr");
    // 斑马纹按行号奇偶（0 基）：第 2 行（Bob）有条纹，其余没有
    expect(rows[0]!.classes()).not.toContain("yd-table__tr--stripe");
    expect(rows[1]!.classes()).toContain("yd-table__tr--stripe");
    expect(rows[2]!.classes()).not.toContain("yd-table__tr--stripe");
  });

  test("hover=true adds hover class to rows", async () => {
    // hover 默认 true ⇒ 只钉 true 无区分度，成对断言
    await mountTable({ hover: false });
    const rowsOff = wrapper!.findAll(".yd-table__tr");
    expect(rowsOff.every((r) => !r.classes().includes("yd-table__tr--hover"))).toBe(true);
    await mountTable({ hover: true });
    const rowsOn = wrapper!.findAll(".yd-table__tr");
    expect(rowsOn.every((r) => r.classes().includes("yd-table__tr--hover"))).toBe(true);
  });

  test("seqColumn shows row sequence numbers", async () => {
    await mountTable({ seqColumn: true });
    const rows = wrapper!.findAll(".yd-table__tr");
    // 非虚拟路径是 <td>：每行第一个单元格是序号（1 基）
    const seqTexts = rows.map((r) => r.findAll(".yd-table__td")[0]!.text());
    expect(seqTexts).toEqual(["1", "2", "3"]);
  });

  test("checkboxColumn shows checkbox inputs", async () => {
    await mountTable({ checkboxColumn: true });
    const checks = wrapper!.findAll('input[type="checkbox"]');
    // 3 行数据 + 表头「全选」复选框
    expect(checks.length).toBe(4);
    expect(wrapper!.findAll(".yd-table__select-all-checkbox").length).toBe(1);
    expect(wrapper!.findAll(".yd-table__tr input[type=checkbox]").length).toBe(3);
  });

  test("radioColumn shows radio inputs", async () => {
    await mountTable({ radioColumn: true });
    const radios = wrapper!.findAll('input[type="radio"]');
    expect(radios.length).toBe(3);
  });

  test("expandable renders expand icon", async () => {
    await mountTable({ expandable: true });
    // 每行一个展开图标（3 行 ⇒ 3 个）
    expect(wrapper!.findAll(".yd-table__expand-icon").length).toBe(3);
  });

  test("empty data renders empty state", async () => {
    await mountTable({ data: [] });
    expect(wrapper!.find('[role="table"]').exists()).toBe(true);
    // 空态：YdEmpty 占位出现、数据行为 0
    expect(stubCount(wrapper, "yd-empty-stub")).toBe(1);
    expect(wrapper!.findAll(".yd-table__tr").length).toBe(0);
  });

  test("size=small applies small size class", async () => {
    await mountTable({ size: "small" });
    expect(wrapper!.find('[role="table"]').attributes("class")).toContain(
      "yd-table-wrapper--small",
    );
  });

  test("size=mini applies mini size class", async () => {
    await mountTable({ size: "mini" });
    expect(wrapper!.find('[role="table"]').attributes("class")).toContain("yd-table-wrapper--mini");
  });

  test("cellHeight applies height style", async () => {
    await mountTable({ cellHeight: 48 });
    const style = styleMap(wrapper!.findAll(".yd-table__td")[0]!);
    expect(style.height).toBe("48px");
    expect(style["min-height"]).toBe("48px");
  });

  test("cellHeight as string", async () => {
    await mountTable({ cellHeight: "40px" });
    const style = styleMap(wrapper!.findAll(".yd-table__td")[0]!);
    expect(style.height).toBe("40px");
    expect(style["min-height"]).toBe("40px");
  });

  test("rowClassName as string", async () => {
    await mountTable({
      rowClassName: () => "custom-row",
    });
    const rowClasses = wrapper!.findAll(".yd-table__tr")[0]!.classes();
    expect(rowClasses).toContain("custom-row");
  });

  test("rowClassName as object", async () => {
    await mountTable({
      rowClassName: () => ({ "active-row": true, "disabled-row": false }),
    });
    const rowClasses = wrapper!.findAll(".yd-table__tr")[0]!.classes();
    expect(rowClasses).toContain("active-row");
    expect(rowClasses).not.toContain("disabled-row");
  });

  test("rowClassName as array", async () => {
    await mountTable({
      rowClassName: () => ["class-a", { "class-b": true }],
    });
    const rowClasses = wrapper!.findAll(".yd-table__tr")[0]!.classes();
    expect(rowClasses).toContain("class-a");
    expect(rowClasses).toContain("class-b");
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// 4. table-header.vue — 10 tests (via YdTable)
// ═══════════════════════════════════════════════════════════════════════════

describe("table-header.vue template branches via YdTable", () => {
  test("resizable column shows resize handle", async () => {
    await mountTable({
      columns: [{ key: "name", title: "Name", resizable: true }],
    });
    expect(wrapper!.findAll(".yd-table__resize-handle").length).toBe(1);
  });

  test("sortable column with active sort shows sort icon", async () => {
    await mountTable({
      columns: [{ key: "name", title: "Name", sortable: true }],
    });
    // 原断言 `>= 0` 恒真；sortable 列渲染排序按钮
    expect(wrapper!.findAll(".yd-table__sort-btn").length).toBe(1);
  });

  test("filterable column shows filter button", async () => {
    await mountTable({
      columns: [{ key: "name", title: "Name", filterable: true }],
    });
    expect(wrapper!.findAll(".yd-table__filter-btn").length).toBe(1);
  });

  test("column with fixed=left", async () => {
    await mountTable({
      columns: [
        { key: "name", title: "Name", fixed: "left", width: "100px" },
        { key: "age", title: "Age" },
      ],
    });
    const ths = wrapper!.findAll("th");
    expect(ths[0]!.classes()).toContain("yd-table__th--fixed-left");
    const style = styleMap(ths[0]!);
    // 逻辑 inset：fixed:"left" 是「钉在起始侧」的用户意图，RTL 下由浏览器镜像
    expect(style["inset-inline-start"]).toBe("0px");
  });

  test("column with fixed=right", async () => {
    await mountTable({
      columns: [
        { key: "name", title: "Name" },
        { key: "age", title: "Age", fixed: "right", width: "100px" },
      ],
    });
    const ths = wrapper!.findAll("th");
    expect(ths[1]!.classes()).toContain("yd-table__th--fixed-right");
    const style = styleMap(ths[1]!);
    expect(style["inset-inline-end"]).toBe("0px");
  });

  test("multi-level headers via children", async () => {
    await mountTable({
      columns: [
        {
          key: "info",
          title: "Info",
          children: [
            { key: "name", title: "Name", width: "100px" },
            { key: "age", title: "Age", width: "80px" },
          ],
        },
        { key: "score", title: "Score" },
      ],
    });
    const ths = wrapper!.findAll("th");
    // 表头分两行：Info(+rowspan)、Score 一行，Name、Age 一行
    expect(ths.map((t) => t.text())).toEqual(["Info", "Score", "Name", "Age"]);
  });

  test("headerAlign overrides align for th", async () => {
    await mountTable({
      columns: [{ key: "name", title: "Name", align: "left", headerAlign: "right" }],
    });
    // headerAlign 以类名体现（th--right），不是内联样式
    expect(wrapper!.findAll("th")[0]!.classes()).toContain("yd-table__th--right");
  });

  test("headerClassName function returns class", async () => {
    await mountTable({
      columns: [{ key: "name", title: "Name" }],
      headerClassName: (col: any) => (col.key === "name" ? "my-header" : ""),
    });
    expect(wrapper!.findAll("th")[0]!.classes()).toContain("my-header");
  });

  test("headerStyle function returns style", async () => {
    await mountTable({
      columns: [{ key: "name", title: "Name" }],
      headerStyle: () => ({ color: "red" }),
    });
    const style = styleMap(wrapper!.findAll("th")[0]!);
    expect(style.color).toBe("red");
  });

  test("expandable header with allExpanded toggle", async () => {
    await mountTable({
      columns: [{ key: "name", title: "Name" }],
      expandable: true,
    });
    expect(wrapper!.findAll(".yd-table__expand-all").length).toBe(1);
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// 5. tree.vue — 10 tests
// ═══════════════════════════════════════════════════════════════════════════

function treeData(depth: number, prefix = "n"): any[] {
  if (depth <= 0) return [];
  return Array.from({ length: 3 }, (_, i) => ({
    key: `${prefix}-${i}`,
    title: `${prefix} ${i}`,
    children: depth > 1 ? treeData(depth - 1, `${prefix}-${i}`) : undefined,
    isLeaf: depth <= 1 ? true : undefined,
  }));
}

async function mountTree(props: Record<string, unknown> = {}) {
  const { default: YdTree } = await import("../src/components/data-display/tree/tree.vue");
  wrapper = mount(YdTree as any, {
    props: { data: treeData(2), ...props },
    global: { stubs: { YdIcon: true, YdEmpty: true, YdContextMenu: true } },
  });
  await nextTick();
  return wrapper;
}

describe("tree.vue template branches", () => {
  test("empty data renders empty state", async () => {
    await mountTree({ data: [] });
    expect(wrapper!.find('[role="tree"]').exists()).toBe(true);
    expect(stubCount(wrapper, "yd-empty-stub")).toBe(1);
    expect(wrapper!.findAll(".yd-tree-node").length).toBe(0);
  });

  test("searchValue with match highlighting", async () => {
    const data = [
      { key: "a1", title: "Apple", isLeaf: true },
      { key: "a2", title: "Banana", isLeaf: true },
    ];
    await mountTree({ data, searchValue: "app" });
    expect(wrapper!.html()).toContain("highlight");
  });

  test("skeleton=true renders skeleton nodes", async () => {
    await mountTree({ skeleton: true, skeletonRows: 8 });
    expect(wrapper!.find(".yd-tree").exists()).toBe(true);
    // skeletonRows=8 ⇒ 8 个骨架节点
    expect(wrapper!.findAll(".yd-tree__skeleton-node").length).toBe(8);
  });

  test("size=small adds small class", async () => {
    await mountTree({ size: "small" });
    expect(wrapper!.html()).toContain("yd-tree--small");
  });

  test("size=large adds large class", async () => {
    await mountTree({ size: "large" });
    expect(wrapper!.html()).toContain("yd-tree--large");
  });

  test("striped prop adds striped class", async () => {
    await mountTree({ striped: true });
    expect(wrapper!.html()).toContain("yd-tree--striped");
  });

  test("bordered prop adds border class", async () => {
    await mountTree({ bordered: true });
    expect(wrapper!.html()).toContain("yd-tree--border");
  });

  test("emptyText renders custom empty text", async () => {
    await mountTree({ data: [], emptyText: "No items found" });
    expect(wrapper!.html()).toContain("No items found");
  });

  test("expandConfig defaultExpandedKeys", async () => {
    await mountTree({
      expandConfig: { defaultExpandedKeys: ["n-0"] },
    });
    // 行元素是 .yd-tree-node + data-node-key；默认折叠只有 3 个根，
    // n-0 展开后其 3 个子节点可见 ⇒ 共 6 个
    const keys = wrapper!.findAll("[data-node-key]").map((n) => n.attributes("data-node-key"));
    expect(keys).toEqual(["n-0", "n-0-0", "n-0-1", "n-0-2", "n-1", "n-2"]);
  });

  test("renderMode flat with virtual", async () => {
    const data = Array.from({ length: 50 }, (_, i) => ({
      key: `v${i}`,
      title: `Virtual ${i}`,
      isLeaf: true,
    }));
    await mountTree({
      data,
      virtualConfig: { enabled: true, height: 300, rowHeight: 32 },
      treeConfig: { renderMode: "flat" },
    });
    // 虚拟滚动：容器在，只渲染视口附近的节点（50 个不全会挂），
    // spacer 高度 = 50 × 32（总量不随视口变）
    expect(wrapper!.findAll(".yd-tree__virtual-wrapper").length).toBe(1);
    const rendered = wrapper!.findAll(".yd-tree-node").length;
    expect(rendered).toBeGreaterThan(0);
    expect(rendered).toBeLessThan(50);
    const spacer = styleMap(wrapper!.find(".yd-tree__virtual-spacer"));
    expect(spacer.height).toBe("1600px");
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// 6. layout-sidebar.vue — 4 tests
// ═══════════════════════════════════════════════════════════════════════════

async function mountSidebar(props: Record<string, unknown> = {}) {
  const { default: YdLayoutSidebar } =
    await import("../src/components/layout/layout/layout-sidebar.vue");
  wrapper = mount(YdLayoutSidebar as any, {
    props: {
      title: "Test Sidebar",
      menuItems: [
        { key: "home", label: "Home", icon: "home" },
        { key: "settings", label: "Settings", icon: "settings", disabled: false },
      ],
      ...props,
    },
    global: { stubs: { YdIcon: true, YdMenu: true, YdSkeleton: true, teleport: true } },
  });
  await nextTick();
  return wrapper;
}

describe("layout-sidebar.vue branches", () => {
  test("collapsed=true renders collapsed class", async () => {
    await mountSidebar({ collapsed: true });
    expect(wrapper!.html()).toContain("yd-layout-sidebar--collapsed");
  });

  test("collapsed=false with title renders title", async () => {
    await mountSidebar({ collapsed: false });
    expect(wrapper!.html()).toContain("Test Sidebar");
  });

  test("theme=dark renders dark theme class", async () => {
    await mountSidebar({ theme: "dark" });
    expect(wrapper!.html()).toContain("yd-layout-sidebar--dark");
  });

  test("searchable with search input", async () => {
    await mountSidebar({ searchable: true, collapsed: false });
    // searchable 才渲染搜索框（collapsed 时不渲染）
    const input = wrapper!.find(".yd-layout-sidebar__search-input");
    expect(input.exists()).toBe(true);
    expect(input.attributes("placeholder")).toContain("搜索");
    // 折叠态隐藏搜索框：成对断言
    await mountSidebar({ searchable: true, collapsed: true });
    expect(wrapper!.find(".yd-layout-sidebar__search-input").exists()).toBe(false);
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// 7. layout-header.vue — 4 tests
// ═══════════════════════════════════════════════════════════════════════════

async function mountHeader(props: Record<string, unknown> = {}) {
  const { default: YdLayoutHeader } =
    await import("../src/components/layout/layout/layout-header.vue");
  wrapper = mount(YdLayoutHeader as any, {
    props: {
      tabs: [
        { key: "tab1", label: "Tab 1" },
        { key: "tab2", label: "Tab 2" },
      ],
      activeTab: "tab1",
      ...props,
    },
    global: {
      stubs: {
        YdIcon: true,
        YdTabs: true,
        YdDropdown: true,
        YdBadge: true,
        YdAvatar: true,
        teleport: true,
      },
    },
  });
  await nextTick();
  return wrapper;
}

describe("layout-header.vue branches", () => {
  test("theme=dark renders dark class", async () => {
    await mountHeader({ theme: "dark" });
    expect(wrapper!.html()).toContain("yd-layout-header--dark");
  });

  test("fixed=true applies absolute positioning", async () => {
    await mountHeader({ fixed: true, siderWidth: 240 });
    // 精确到属性名+值（原断言只是 toContain("position")）
    const style = styleMap(wrapper!.find("header"));
    expect(style.position).toBe("absolute");
    expect(style.left).toBe("240px");
  });

  test("showSettings=false hides settings", async () => {
    await mountHeader({ showSettings: false });
    const html = wrapper!.html();
    expect(html).not.toContain("Settings");
  });

  test("tabs with editable flag", async () => {
    // tabsEditable 传给 YdTabs stub 的 editable 属性；默认 true
    await mountHeader({ tabsEditable: false });
    const tabsStub = wrapper!.find("yd-tabs-stub");
    expect(tabsStub.attributes("editable")).toBe("false");
    await mountHeader({ tabsEditable: true });
    const tabsStub2 = wrapper!.find("yd-tabs-stub");
    expect(tabsStub2.attributes("editable")).toBe("true");
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// 8. crud-page.vue — 3 tests
// ═══════════════════════════════════════════════════════════════════════════

async function mountCrud(props: Record<string, unknown> = {}) {
  const { default: YdCrudPage } = await import("../src/components/layout/crud-page/crud-page.vue");
  wrapper = mount(YdCrudPage as any, {
    props: {
      columns: [
        { key: "name", title: "Name" },
        { key: "age", title: "Age" },
      ],
      data: [
        { name: "Alice", age: 25 },
        { name: "Bob", age: 30 },
      ],
      total: 2,
      ...props,
    },
    global: {
      stubs: {
        YdButton: true,
        YdTable: true,
        YdPagination: true,
        YdIcon: true,
        YdInput: true,
        YdSelect: true,
        YdCheckbox: true,
        YdCheckboxGroup: true,
        YdRadioGroup: true,
        YdDatePicker: true,
        YdDateRangePicker: true,
        YdTimePicker: true,
        teleport: true,
      },
    },
  });
  await nextTick();
  return wrapper;
}

describe("crud-page.vue branches", () => {
  test("renders with basic columns and data", async () => {
    await mountCrud();
    expect(wrapper!.find(".yd-crud-page").exists()).toBe(true);
    // 主体三件套：表格 stub、分页区在；无筛选条件 ⇒ 筛选区缺席
    expect(stubCount(wrapper, "yd-table-stub")).toBe(1);
    expect(wrapper!.findAll(".yd-crud-page__pagination").length).toBe(1);
    expect(wrapper!.findAll(".yd-crud-page__filters").length).toBe(0);
  }, 30000);

  test("showPagination=false hides pagination", async () => {
    await mountCrud({ showPagination: false });
    expect(wrapper!.html()).not.toContain("yd-crud-page__pagination");
  });

  test("filter toggle button visible when hasFilters and showFilterToggle", async () => {
    await mountCrud({
      filters: [{ field: "status", label: "Status", type: "select" as const }],
      showFilterToggle: true,
    });
    const toggle = wrapper!
      .findAll("yd-button-stub")
      .filter((b) => b.attributes("aria-label")?.includes("filters"));
    expect(toggle.length).toBe(1);
    expect(toggle[0]!.attributes("aria-label")).toBe("Hide filters");
    expect(toggle[0]!.attributes("aria-expanded")).toBe("true");
    // 展开态：筛选区渲染，含「Status」标签
    expect(wrapper!.findAll(".yd-crud-page__filters").length).toBe(1);
    expect(wrapper!.findAll(".yd-crud-page__filter-label")[0]!.text()).toBe("Status：");
    // 折叠态（filtersCollapsed=true）：aria 翻转、筛选区消失
    await mountCrud({
      filters: [{ field: "status", label: "Status", type: "select" as const }],
      showFilterToggle: true,
      filtersCollapsed: true,
    });
    const toggle2 = wrapper!
      .findAll("yd-button-stub")
      .filter((b) => b.attributes("aria-label")?.includes("filters"));
    expect(toggle2[0]!.attributes("aria-label")).toBe("Show filters");
    expect(toggle2[0]!.attributes("aria-expanded")).toBe("false");
    expect(wrapper!.findAll(".yd-crud-page__filters").length).toBe(0);
  });
});
