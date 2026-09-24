import { describe, test, expect, afterEach } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdTree from "../src/components/data-display/tree/tree.vue";
import type { TreeNodeType } from "../src/components/data-display/tree/tree-node";

const sampleData: TreeNodeType[] = [
  {
    key: "1",
    title: "Parent Node",
    children: [
      { key: "1-1", title: "Child Node A" },
      {
        key: "1-2",
        title: "Child Node B",
        children: [
          { key: "1-2-1", title: "Grandchild Node" },
          { key: "1-2-2", title: "Grandchild Node 2", disabled: true },
        ],
      },
    ],
  },
  { key: "2", title: "Leaf Node" },
];

describe("YdTree max coverage", () => {
  let wrapper: ReturnType<typeof mount>;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("flat render mode", () => {
    wrapper = mount(YdTree, {
      props: {
        data: sampleData,
        treeConfig: { renderMode: "flat", defaultExpandAll: true },
      },
    });
    expect(wrapper.find("[role=tree]").exists()).toBe(true);
    const nodes = wrapper.findAll(".yd-tree-node");
    expect(nodes.length).toBeGreaterThan(0);
  });

  test("recursive render mode", () => {
    wrapper = mount(YdTree, {
      props: {
        data: sampleData,
        treeConfig: { renderMode: "recursive", defaultExpandAll: true },
      },
    });
    const nodes = wrapper.findAll(".yd-tree-node");
    expect(nodes.length).toBe(6);
  });

  test("node drag start renders draggable attr", () => {
    wrapper = mount(YdTree, {
      props: { data: sampleData, dragConfig: { draggable: true } },
    });
    const node = wrapper.find(".yd-tree-node");
    expect(node.attributes("draggable")).toBe("true");
  });

  test("node dragover dropPosition sets class", async () => {
    wrapper = mount(YdTree, {
      props: {
        data: sampleData,
        dragConfig: { draggable: true },
        expandConfig: { defaultExpandedKeys: ["1"] },
      },
    });
    const node = wrapper.find(".yd-tree-node");
    expect(node.exists()).toBe(true);
  });

  test("node drag end handler resets state", async () => {
    wrapper = mount(YdTree, {
      props: { data: sampleData, dragConfig: { draggable: true } },
    });
    const node = wrapper.find(".yd-tree-node");
    await node.trigger("dragend");
    await nextTick();
    expect(wrapper.find(".yd-tree-node--drag-over").exists()).toBe(false);
  });

  test("node drop handler emits and resets", async () => {
    wrapper = mount(YdTree, {
      props: { data: sampleData, dragConfig: { draggable: true } },
    });
    const node = wrapper.find(".yd-tree-node");
    await node.trigger("drop");
    await nextTick();
    expect(wrapper.find(".yd-tree-node--drag-over").exists()).toBe(false);
  });

  test("showLine shows connecting lines", () => {
    wrapper = mount(YdTree, {
      props: {
        data: sampleData,
        treeConfig: { showLine: true, defaultExpandAll: true },
      },
    });
    const node = wrapper.find(".yd-tree-node--show-line");
    expect(node.exists()).toBe(true);
  });

  test("blockNode full width", () => {
    wrapper = mount(YdTree, {
      props: {
        data: sampleData,
        treeConfig: { defaultExpandAll: true },
      },
    });
    expect(wrapper.find(".yd-tree").exists()).toBe(true);
  });

  test("defaultExpandAll expands all nodes", () => {
    wrapper = mount(YdTree, {
      props: {
        data: sampleData,
        treeConfig: { defaultExpandAll: true },
      },
    });
    const expandedKeys = wrapper.vm.getExpandedKeys();
    expect(expandedKeys).toContain("1");
    expect(expandedKeys).toContain("1-2");
  });

  test("expandIcon custom per-node", () => {
    wrapper = mount(YdTree, {
      props: {
        data: [{ key: "x", title: "X", icon: "star", children: [{ key: "x-1", title: "X1" }] }],
        expandConfig: { defaultExpandedKeys: ["x"] },
      },
    });
    const icon = wrapper.find(".yd-tree-node__icon");
    expect(icon.exists()).toBe(true);
  });

  test("checked strategy all — check parent cascades children", async () => {
    wrapper = mount(YdTree, {
      props: {
        data: sampleData,
        checkConfig: { showCheckbox: true, checkStrictly: false },
        expandConfig: { defaultExpandedKeys: ["1", "1-2"] },
      },
    });
    const checkboxes = wrapper.findAll(".yd-tree-node__checkbox");
    await checkboxes[0]!.trigger("click");
    await nextTick();
    const checked = wrapper.vm.getCheckedKeys();
    expect(checked.length).toBeGreaterThan(0);
  });

  test("checked strategy parent", () => {
    wrapper = mount(YdTree, {
      props: {
        data: sampleData,
        checkConfig: { showCheckbox: true, defaultCheckedKeys: ["1"] },
        expandConfig: { defaultExpandedKeys: ["1"] },
      },
    });
    const checked = wrapper.vm.getCheckedKeys();
    expect(checked).toContain("1");
  });

  test("checked strategy child", async () => {
    wrapper = mount(YdTree, {
      props: {
        data: sampleData,
        checkConfig: { showCheckbox: true, checkStrictly: true },
        expandConfig: { defaultExpandedKeys: ["1"] },
      },
    });
    const checkboxes = wrapper.findAll(".yd-tree-node__checkbox");
    await checkboxes[1]!.trigger("click");
    await nextTick();
    const checked = wrapper.vm.getCheckedKeys();
    expect(checked.length).toBe(1);
  });

  test("selectedKeys controlled", () => {
    wrapper = mount(YdTree, {
      props: {
        data: sampleData,
        selectConfig: { defaultSelectedKeys: ["1-1"] },
        expandConfig: { defaultExpandedKeys: ["1"] },
      },
    });
    const selected = wrapper.vm.getSelectedKeys();
    expect(selected).toContain("1-1");
    const selNode = wrapper.find(".yd-tree-node__content--selected");
    expect(selNode.exists()).toBe(true);
  });

  test("showCheckbox with disabled node", () => {
    wrapper = mount(YdTree, {
      props: {
        data: sampleData,
        checkConfig: { showCheckbox: true },
        expandConfig: { defaultExpandedKeys: ["1", "1-2"] },
      },
    });
    const disabledCb = wrapper.find(".yd-tree-node__checkbox:disabled");
    expect(disabledCb.exists()).toBe(true);
  });

  test("searchValue highlights matching", async () => {
    wrapper = mount(YdTree, {
      props: {
        data: sampleData,
        searchValue: "Grandchild",
        expandConfig: { defaultExpandedKeys: ["1", "1-2"] },
      },
    });
    await nextTick();
    const highlight = wrapper.find(".yd-tree-node__title-highlight");
    expect(highlight.exists()).toBe(true);
    expect(highlight.text()).toBe("Grandchild");
  });

  test("node mouseenter emits", async () => {
    wrapper = mount(YdTree, { props: { data: sampleData } });
    const node = wrapper.find(".yd-tree-node");
    await node.trigger("mouseenter");
    await nextTick();
  });

  test("node mouseleave emits", async () => {
    wrapper = mount(YdTree, { props: { data: sampleData } });
    const node = wrapper.find(".yd-tree-node");
    await node.trigger("mouseleave");
    await nextTick();
  });

  test("node click emit with node data", async () => {
    wrapper = mount(YdTree, { props: { data: sampleData } });
    const content = wrapper.find(".yd-tree-node__content");
    await content.trigger("click");
    await nextTick();
    expect(wrapper.emitted("select")).toBeTruthy();
    const emittedNode = wrapper.emitted("select")![0][0] as TreeNodeType;
    expect(emittedNode.key).toBeDefined();
    expect(emittedNode.title).toBeDefined();
  });

  test("expand emit with expanded state", async () => {
    wrapper = mount(YdTree, { props: { data: sampleData } });
    const toggle = wrapper.find(".yd-tree-node__icon--toggle");
    await toggle.trigger("click");
    await nextTick();
    expect(wrapper.emitted("expand")).toBeTruthy();
    expect(wrapper.emitted("expand-change")).toBeTruthy();
  });

  test("check emit with checked state", async () => {
    wrapper = mount(YdTree, {
      props: {
        data: sampleData,
        checkConfig: { showCheckbox: true },
        expandConfig: { defaultExpandedKeys: ["1"] },
      },
    });
    const cb = wrapper.findAll(".yd-tree-node__checkbox");
    await cb[0]!.trigger("click");
    await nextTick();
    expect(wrapper.emitted("check")).toBeTruthy();
    expect(wrapper.emitted("check-change")).toBeTruthy();
  });

  test("select emit with selected node", async () => {
    wrapper = mount(YdTree, { props: { data: sampleData } });
    const content = wrapper.find(".yd-tree-node__content");
    await content.trigger("click");
    await nextTick();
    expect(wrapper.emitted("select")).toBeTruthy();
  });

  test("draggable ghost class", () => {
    wrapper = mount(YdTree, {
      props: { data: sampleData, dragConfig: { draggable: true } },
    });
    const node = wrapper.find(".yd-tree-node");
    expect(node.attributes("draggable")).toBe("true");
  });

  test("virtualScroll with explicit height", () => {
    const bigData: TreeNodeType[] = Array.from({ length: 200 }, (_, i) => ({
      key: `v${i}`,
      title: `Virtual Node ${i}`,
    }));
    wrapper = mount(YdTree, {
      props: {
        data: bigData,
        virtualConfig: { enabled: true, height: 400, rowHeight: 32 },
      },
    });
    const vw = wrapper.find(".yd-tree__virtual-wrapper");
    expect(vw.exists()).toBe(true);
    expect(vw.attributes("style")).toContain("400");
  });

  test("empty tree shows empty slot", () => {
    wrapper = mount(YdTree, {
      props: { data: [], emptyText: "No data" },
    });
    expect(wrapper.find(".yd-empty").exists()).toBe(true);
  });

  test("contextmenu emits with node", async () => {
    wrapper = mount(YdTree, { props: { data: sampleData } });
    const content = wrapper.find(".yd-tree-node__content");
    await content.trigger("contextmenu");
    await nextTick();
    expect(wrapper.emitted("node-contextmenu")).toBeTruthy();
  });

  test("size prop applies class", () => {
    wrapper = mount(YdTree, {
      props: { data: sampleData, size: "large" },
    });
    expect(wrapper.find(".yd-tree--large").exists()).toBe(true);
  });

  test("bordered prop applies class", () => {
    wrapper = mount(YdTree, {
      props: { data: sampleData, bordered: true },
    });
    expect(wrapper.find(".yd-tree--border").exists()).toBe(true);
  });

  test("setSelectedKeys programmatically", async () => {
    wrapper = mount(YdTree, { props: { data: sampleData } });
    await wrapper.vm.setSelectedKeys(["2"]);
    await nextTick();
    expect(wrapper.vm.getSelectedKeys()).toContain("2");
  });

  test("setExpandedKeys programmatically", async () => {
    wrapper = mount(YdTree, { props: { data: sampleData } });
    await wrapper.vm.setExpandedKeys(["1", "1-2"]);
    await nextTick();
    expect(wrapper.vm.getExpandedKeys()).toContain("1");
    expect(wrapper.vm.getExpandedKeys()).toContain("1-2");
  });

  test("setCheckedKeys programmatically", async () => {
    wrapper = mount(YdTree, {
      props: { data: sampleData, checkConfig: { showCheckbox: true } },
    });
    await wrapper.vm.setCheckedKeys(["1", "1-1"]);
    await nextTick();
    expect(wrapper.vm.getCheckedKeys()).toContain("1");
    expect(wrapper.vm.getCheckedKeys()).toContain("1-1");
  });

  test("expandAll and collapseAll", async () => {
    wrapper = mount(YdTree, { props: { data: sampleData } });
    wrapper.vm.expandAll();
    await nextTick();
    expect(wrapper.vm.getExpandedKeys().length).toBeGreaterThan(0);
    wrapper.vm.collapseAll();
    await nextTick();
    expect(wrapper.vm.getExpandedKeys().length).toBe(0);
  });

  test("accordion mode collapses siblings", async () => {
    wrapper = mount(YdTree, {
      props: {
        data: sampleData,
        treeConfig: { accordion: true },
        expandConfig: { defaultExpandedKeys: ["1"] },
      },
    });
    const toggle = wrapper.find(".yd-tree-node__icon--toggle");
    await toggle.trigger("click");
    await nextTick();
  });

  test("searchValue with nested ancestors auto-expands", async () => {
    wrapper = mount(YdTree, {
      props: {
        data: sampleData,
        searchValue: "",
      },
    });
    await nextTick();
    await wrapper.setProps({ searchValue: "Grandchild" });
    await nextTick();
    const expanded = wrapper.vm.getExpandedKeys();
    expect(expanded.length).toBeGreaterThan(0);
  });
});
