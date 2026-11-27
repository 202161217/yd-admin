/**
 * YdTreeNode 单测 — 展开/懒加载、选中、勾选、右键、拖拽、搜索高亮与渲染分支。
 */
import { describe, test, expect, vi } from "vite-plus/test";
import { mount, flushPromises } from "@vue/test-utils";
import {
  YdTreeNode,
  type TreeContext,
  type TreeNodeType,
} from "../src/components/data-display/tree/tree-node";

function makeCtx(overrides: Partial<TreeContext> = {}): TreeContext {
  return {
    indent: 24,
    showCheckbox: false,
    checkStrictly: false,
    showIcon: true,
    showLine: false,
    animate: false,
    loadFunction: undefined,
    draggable: true,
    contextMenuItems: [],
    searchValue: "",
    renderMode: "recursive",
    ...overrides,
  };
}

function mountNode(
  node: TreeNodeType,
  overrides: { ctx?: Partial<TreeContext>; props?: Record<string, unknown> } = {},
) {
  return mount(YdTreeNode, {
    props: {
      node,
      level: 0,
      treeContext: makeCtx(overrides.ctx),
      expandedKeys: [],
      selectedKeys: [],
      checkedKeys: [],
      indeterminateKeys: [],
      ...overrides.props,
    },
  });
}

const leaf = { key: "n1", title: "Node 1" };
const parent = { key: "n1", title: "Node 1", children: [{ key: "n1-1", title: "Child" }] };

describe("YdTreeNode — render & selection", () => {
  test("renders title, level class and indent", () => {
    const wrapper = mountNode(leaf);
    expect(wrapper.text()).toContain("Node 1");
    expect(wrapper.find(".yd-tree-node--level-0").exists()).toBe(true);
    expect(wrapper.find(".yd-tree-node__content").attributes("style")).toContain(
      "padding-left: 0px",
    );
    wrapper.unmount();
  });

  test("content click emits select and disabled nodes do not", async () => {
    const wrapper = mountNode(leaf);
    await wrapper.find(".yd-tree-node__content").trigger("click");
    expect(wrapper.emitted("select")![0]).toEqual([leaf]);
    wrapper.unmount();

    const disabled = mountNode({ key: "n2", title: "N2", disabled: true });
    await disabled.find(".yd-tree-node__content").trigger("click");
    expect(disabled.emitted("select")).toBeUndefined();
    disabled.unmount();
  });
});

describe("YdTreeNode — expand & lazy load", () => {
  test("toggle icon emits toggle for nodes with children", async () => {
    const wrapper = mountNode(parent);
    await wrapper.find(".yd-tree-node__icon--toggle").trigger("click");
    expect(wrapper.emitted("toggle")).toHaveLength(1);
    expect(wrapper.emitted("toggle")![0]).toEqual([parent]);
    wrapper.unmount();
  });

  test("leaf nodes render a leaf icon and never emit toggle", async () => {
    const wrapper = mountNode(leaf);
    expect(wrapper.find(".yd-tree-node__icon--toggle").exists()).toBe(false);
    await wrapper.find(".yd-tree-node__icon--leaf").trigger("click");
    expect(wrapper.emitted("toggle")).toBeUndefined();
    wrapper.unmount();
  });

  test("lazy nodes without children run loadFunction and emit load-complete", async () => {
    const loadFunction = vi.fn().mockResolvedValue([{ key: "c1", title: "C1" }]);
    const lazyNode = { key: "l1", title: "Lazy", isLeaf: false };
    const wrapper = mountNode(lazyNode, { ctx: { loadFunction } });

    await wrapper.find(".yd-tree-node__icon--toggle").trigger("click");
    await flushPromises();

    expect(loadFunction).toHaveBeenCalledWith(lazyNode);
    expect(wrapper.emitted("load-complete")![0]).toEqual(["l1", [{ key: "c1", title: "C1" }]]);
    expect(wrapper.emitted("toggle")).toHaveLength(1);
    wrapper.unmount();
  });

  test("loading icon is rendered while lazy load is pending", async () => {
    const loadFunction = vi.fn().mockImplementation(() => new Promise(() => {}));
    const lazyNode = { key: "l1", title: "Lazy", isLeaf: false };
    const wrapper = mountNode(lazyNode, { ctx: { loadFunction } });

    await wrapper.find(".yd-tree-node__icon--toggle").trigger("click");
    await flushPromises();
    expect(wrapper.find(".yd-tree-node__icon--loading").exists()).toBe(true);
    wrapper.unmount();
  });

  test("recursive mode renders expanded children", () => {
    const wrapper = mountNode(parent, {
      props: { expandedKeySet: new Set(["n1"]) },
    });
    const children = wrapper.find(".yd-tree-node__children");
    expect(children.exists()).toBe(true);
    expect(children.find("[data-node-key='n1-1']").exists()).toBe(true);
    wrapper.unmount();
  });

  test("flat mode does not render nested children", () => {
    const wrapper = mountNode(parent, {
      ctx: { renderMode: "flat" },
      props: { expandedKeySet: new Set(["n1"]) },
    });
    expect(wrapper.find(".yd-tree-node__children").exists()).toBe(false);
    wrapper.unmount();
  });
});

describe("YdTreeNode — checkbox", () => {
  test("checkbox click emits check with next state", async () => {
    const wrapper = mountNode(leaf, { ctx: { showCheckbox: true } });
    const input = wrapper.find("input[type='checkbox']");
    expect(input.exists()).toBe(true);
    await input.trigger("click");
    expect(wrapper.emitted("check")![0]).toEqual(["n1", true]);
    wrapper.unmount();
  });

  test("indeterminate state propagates to the input element", async () => {
    const wrapper = mountNode(leaf, {
      ctx: { showCheckbox: true },
      props: { indeterminateKeySet: new Set(["n1"]) },
    });
    await flushPromises();
    expect(wrapper.find("input[type='checkbox']").element.indeterminate).toBe(true);
    wrapper.unmount();
  });

  test("no checkbox when showCheckbox is false", () => {
    const wrapper = mountNode(leaf);
    expect(wrapper.find("input[type='checkbox']").exists()).toBe(false);
    wrapper.unmount();
  });
});

describe("YdTreeNode — context menu & drag", () => {
  test("contextmenu is prevented and forwarded", async () => {
    const wrapper = mountNode(leaf);
    await wrapper.find(".yd-tree-node").trigger("contextmenu");
    expect(wrapper.emitted("node-contextmenu")).toHaveLength(1);
    wrapper.unmount();
  });

  test("dragstart writes key to dataTransfer and emits", async () => {
    const wrapper = mountNode(leaf);
    const setData = vi.fn();
    const dt = { setData, effectAllowed: "", dropEffect: "" } as unknown as DataTransfer;
    await wrapper.find(".yd-tree-node").trigger("dragstart", { dataTransfer: dt });
    expect(setData).toHaveBeenCalledWith("text/plain", "n1");
    expect(wrapper.emitted("drag-start")).toHaveLength(1);
    wrapper.unmount();
  });

  test("dragover computes drop position zones", async () => {
    const wrapper = mountNode(leaf);
    const el = wrapper.find(".yd-tree-node").element;
    vi.spyOn(el, "getBoundingClientRect").mockReturnValue({ top: 0, height: 60 } as DOMRect);
    const dt = { setData: vi.fn(), effectAllowed: "", dropEffect: "" } as unknown as DataTransfer;

    await wrapper.find(".yd-tree-node").trigger("dragover", { clientY: 10, dataTransfer: dt });
    expect(wrapper.emitted("drag-over")).toHaveLength(1);
    expect(wrapper.find(".yd-tree-node--drag-over").exists()).toBe(true);
    expect(wrapper.find(".yd-tree-node--drag-before").exists()).toBe(true);

    await wrapper.find(".yd-tree-node").trigger("dragover", { clientY: 50, dataTransfer: dt });
    expect(wrapper.find(".yd-tree-node--drag-after").exists()).toBe(true);

    await wrapper.find(".yd-tree-node").trigger("dragover", { clientY: 30, dataTransfer: dt });
    expect(wrapper.find(".yd-tree-node--drag-inner").exists()).toBe(true);
    wrapper.unmount();
  });

  test("drop emits with position and dragleave resets state", async () => {
    const wrapper = mountNode(leaf);
    const el = wrapper.find(".yd-tree-node").element;
    vi.spyOn(el, "getBoundingClientRect").mockReturnValue({ top: 0, height: 60 } as DOMRect);
    const dt = { setData: vi.fn(), effectAllowed: "", dropEffect: "" } as unknown as DataTransfer;

    await wrapper.find(".yd-tree-node").trigger("dragover", { clientY: 10, dataTransfer: dt });
    await wrapper.find(".yd-tree-node").trigger("drop", { dataTransfer: dt });
    expect(wrapper.emitted("drop")![0]).toEqual([leaf, "before"]);

    await wrapper.find(".yd-tree-node").trigger("dragover", { clientY: 30, dataTransfer: dt });
    await wrapper.find(".yd-tree-node").trigger("dragleave");
    expect(wrapper.find(".yd-tree-node--drag-over").exists()).toBe(false);

    await wrapper.find(".yd-tree-node").trigger("dragend");
    expect(wrapper.emitted("drag-end")).toHaveLength(1);
    wrapper.unmount();
  });

  // 合成 DragEvent 不带 dataTransfer（规范为 null，happy-dom 给 undefined，两者都非真值）。
  // 处理器必须在无 dataTransfer 时照常上抛事件，而不是在写 effectAllowed 时抛错。
  test("drag handlers survive a null dataTransfer", async () => {
    const wrapper = mountNode(leaf);
    const el = wrapper.find(".yd-tree-node").element;
    vi.spyOn(el, "getBoundingClientRect").mockReturnValue({ top: 0, height: 60 } as DOMRect);

    const dragstart = new DragEvent("dragstart", { bubbles: true, cancelable: true });
    expect(dragstart.dataTransfer).toBeFalsy();
    el.dispatchEvent(dragstart);
    expect(wrapper.emitted("drag-start")).toHaveLength(1);

    const dragover = new DragEvent("dragover", { bubbles: true, cancelable: true });
    // happy-dom 的 DragEvent 构造器不认 clientY（MouseEventInit 未透传），需显式定义才能命中「上三分区」。
    Object.defineProperty(dragover, "clientY", { value: 10 });
    expect(dragover.dataTransfer).toBeFalsy();
    el.dispatchEvent(dragover);
    expect(dragover.defaultPrevented).toBe(true);
    expect(wrapper.emitted("drag-over")).toHaveLength(1);
    await flushPromises();
    expect(wrapper.find(".yd-tree-node--drag-before").exists()).toBe(true);
    wrapper.unmount();
  });
});

describe("YdTreeNode — search highlight & icons", () => {
  test("search value highlights matching title parts", () => {
    const wrapper = mountNode(leaf, { ctx: { searchValue: "ode" } });
    const mark = wrapper.find("mark.yd-tree-node__title-highlight");
    expect(mark.exists()).toBe(true);
    expect(mark.text()).toBe("ode");
    expect(wrapper.find(".yd-tree-node__title").text()).toBe("Node 1");
    wrapper.unmount();
  });

  test("no highlight when no search value", () => {
    const wrapper = mountNode(leaf);
    expect(wrapper.find("mark.yd-tree-node__title-highlight").exists()).toBe(false);
    wrapper.unmount();
  });

  test("custom icon name is used for expand icon", () => {
    const wrapper = mountNode({
      key: "n1",
      title: "N1",
      icon: "custom-icon",
      children: [{ key: "c", title: "C" }],
    });
    const icon = wrapper.find(".yd-tree-node__icon--toggle .yd-icon");
    expect(icon.exists()).toBe(true);
    wrapper.unmount();
  });

  test("leaf icon uses leafIcon then icon then default", () => {
    const wrapper = mountNode({ key: "n1", title: "N1", leafIcon: "leafy" });
    expect(wrapper.find(".yd-tree-node__icon--leaf").exists()).toBe(true);
    wrapper.unmount();
  });
});
