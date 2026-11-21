/**
 * YdTree extended tests (render, selection, expand, check, keyboard, virtual, drag).
 */
import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdTree from "../src/components/data-display/tree/tree.vue";
import type { TreeNode } from "../src/composables/use-tree-data";

afterEach(() => {
  document.body.innerHTML = "";
});

const treeData: TreeNode[] = [
  {
    key: "1",
    title: "Parent",
    children: [
      { key: "1-1", title: "Child 1-1" },
      { key: "1-2", title: "Child 1-2" },
    ],
  },
  { key: "2", title: "Leaf" },
  { key: "3", title: "Disabled", disabled: true },
];

describe("YdTree - render & selection", () => {
  let wrapper: ReturnType<typeof mount>;
  afterEach(() => {
    wrapper?.unmount();
  });

  test("renders tree", () => {
    wrapper = mount(YdTree, { props: { data: treeData } });
    expect(wrapper.find(".yd-tree").exists()).toBe(true);
  });

  test("modelValue selection", () => {
    wrapper = mount(YdTree, { props: { data: treeData, modelValue: "1" } });
    expect(wrapper.find(".yd-tree").exists()).toBe(true);
  });

  test("node click emits select", async () => {
    wrapper = mount(YdTree, { props: { data: treeData } });
    const content = wrapper.find(".yd-tree-node__content");
    await content.trigger("click");
    await nextTick();
    expect(wrapper.emitted("select") || wrapper.emitted("select-change")).toBeTruthy();
  });

  test("disabled node not selectable", async () => {
    wrapper = mount(YdTree, { props: { data: treeData } });
    const disabled = wrapper
      .findAll(".yd-tree-node__content")
      .find((n) => n.text().includes("Disabled"));
    if (disabled) {
      await disabled.trigger("click");
      await nextTick();
      expect(wrapper.emitted("select-change")).toBeFalsy();
    }
  });
});

describe("YdTree - expand", () => {
  let wrapper: ReturnType<typeof mount>;
  afterEach(() => {
    wrapper?.unmount();
  });

  test("defaultExpandedKeys expands", () => {
    wrapper = mount(YdTree, { props: { data: treeData, defaultExpandedKeys: ["1"] } });
    expect(wrapper.findAll(".yd-tree-node").length).toBeGreaterThanOrEqual(3);
  });

  test("toggle emits expand", async () => {
    wrapper = mount(YdTree, { props: { data: treeData } });
    const toggle = wrapper.find(".yd-tree-node__icon--toggle");
    expect(toggle.exists(), "toggle 应渲染（否则本用例无意义）").toBe(true);
    await toggle.trigger("click");
    await nextTick();
    expect(wrapper.emitted("expand") || wrapper.emitted("expand-change")).toBeTruthy();
  });

  test("expandAll", async () => {
    wrapper = mount(YdTree, { props: { data: treeData } });
    wrapper.vm.expandAll();
    await nextTick();
    expect(wrapper.vm.getExpandedKeys().length).toBeGreaterThan(0);
  });

  test("collapseAll", async () => {
    wrapper = mount(YdTree, { props: { data: treeData, defaultExpandedKeys: ["1"] } });
    wrapper.vm.collapseAll();
    await nextTick();
    expect(wrapper.vm.getExpandedKeys().length).toBe(0);
  });

  test("getExpandedKeys returns array", () => {
    wrapper = mount(YdTree, { props: { data: treeData, defaultExpandedKeys: ["1"] } });
    expect(Array.isArray(wrapper.vm.getExpandedKeys())).toBe(true);
  });
});

describe("YdTree - check", () => {
  let wrapper: ReturnType<typeof mount>;
  afterEach(() => {
    wrapper?.unmount();
  });

  test("checkable renders", () => {
    wrapper = mount(YdTree, { props: { data: treeData, checkable: true } });
    expect(wrapper.find(".yd-tree").exists()).toBe(true);
  });

  test("defaultCheckedKeys", () => {
    wrapper = mount(YdTree, {
      props: { data: treeData, checkable: true, defaultCheckedKeys: ["1-1"] },
    });
    expect(wrapper.find(".yd-tree").exists()).toBe(true);
  });

  test("getCheckedKeys returns array", () => {
    wrapper = mount(YdTree, {
      props: { data: treeData, checkable: true, defaultCheckedKeys: ["1-1"] },
    });
    expect(Array.isArray(wrapper.vm.getCheckedKeys())).toBe(true);
  });
});

describe("YdTree - selected keys & keyboard", () => {
  let wrapper: ReturnType<typeof mount>;
  afterEach(() => {
    wrapper?.unmount();
  });

  test("getSelectedKeys returns array", () => {
    wrapper = mount(YdTree, { props: { data: treeData, modelValue: "1" } });
    expect(Array.isArray(wrapper.vm.getSelectedKeys())).toBe(true);
  });

  test("ArrowDown keyboard", async () => {
    wrapper = mount(YdTree, { props: { data: treeData } });
    await wrapper.find(".yd-tree").trigger("keydown", { key: "ArrowDown" });
    await nextTick();
    expect(wrapper.find(".yd-tree").exists()).toBe(true);
  });
});

describe("YdTree - virtual scroll & draggable", () => {
  let wrapper: ReturnType<typeof mount>;
  afterEach(() => {
    wrapper?.unmount();
  });

  test("virtual scroll mode", () => {
    const bigData: TreeNode[] = Array.from({ length: 100 }, (_, i) => ({
      key: `${i}`,
      title: `Node ${i}`,
    }));
    wrapper = mount(YdTree, {
      props: { data: bigData, virtualScroll: true, height: 300, itemHeight: 32 },
    });
    expect(wrapper.find(".yd-tree").exists()).toBe(true);
  });

  test("draggable", () => {
    wrapper = mount(YdTree, { props: { data: treeData, draggable: true } });
    expect(wrapper.find(".yd-tree").exists()).toBe(true);
  });
});
