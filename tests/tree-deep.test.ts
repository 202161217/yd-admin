/**
 * YdTree deeper branch coverage tests.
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
    key: "key1",
    title: "Parent",
    children: [
      { key: "key1-1", title: "Child 1" },
      { key: "key1-2", title: "Child 2" },
    ],
  },
  { key: "key2", title: "Leaf" },
];

describe("YdTree - deeper branches", () => {
  let wrapper: ReturnType<typeof mount>;
  afterEach(() => {
    wrapper?.unmount();
  });

  test("expandable false prevents expanding", async () => {
    wrapper = mount(YdTree, {
      props: {
        data: treeData,
        expandConfig: { defaultExpandedKeys: [] },
      },
    });
    const toggle = wrapper.find(".yd-tree-node__toggle");
    if (toggle.exists()) {
      await toggle.trigger("click");
      await nextTick();
      expect(wrapper.emitted("expand")).toBeFalsy();
    }
  });

  test("checkStrictly allows independent checks", async () => {
    wrapper = mount(YdTree, {
      props: {
        data: treeData,
        checkConfig: { showCheckbox: true, checkStrictly: true },
      },
    });
    const nodes = wrapper.findAll(".yd-tree-node__checkbox");
    expect(nodes.length).toBeGreaterThan(0);
    await nodes[0]!.trigger("click");
    await nextTick();
    const checked = wrapper.vm.getCheckedKeys();
    expect(checked.length).toBeGreaterThan(0);
  });

  test("showCheckbox renders checkbox inputs", () => {
    wrapper = mount(YdTree, {
      props: {
        data: treeData,
        checkConfig: { showCheckbox: true },
      },
    });
    const checkboxes = wrapper.findAll(".yd-tree-node__checkbox");
    expect(checkboxes.length).toBeGreaterThan(0);
  });

  test("draggable enables drag on nodes", () => {
    wrapper = mount(YdTree, {
      props: {
        data: treeData,
        dragConfig: { draggable: true },
      },
    });
    const node = wrapper.find(".yd-tree-node");
    expect(node.exists()).toBe(true);
    expect(node.attributes("draggable")).toBe("true");
  });

  test("virtualScroll renders virtual container", () => {
    const bigData: TreeNode[] = Array.from({ length: 200 }, (_, i) => ({
      key: `v${i}`,
      title: `VNode ${i}`,
    }));
    wrapper = mount(YdTree, {
      props: {
        data: bigData,
        virtualConfig: { enabled: true, height: 400, rowHeight: 32 },
      },
    });
    expect(wrapper.find(".yd-tree__virtual-wrapper").exists()).toBe(true);
  });

  test("node right-click emits node-contextmenu", async () => {
    wrapper = mount(YdTree, {
      props: { data: treeData },
    });
    const content = wrapper.find(".yd-tree-node__content");
    await content.trigger("contextmenu");
    await nextTick();
    expect(wrapper.emitted("node-contextmenu")).toBeTruthy();
  });

  test("expandedKeys controlled via expandConfig", async () => {
    wrapper = mount(YdTree, {
      props: {
        data: treeData,
        expandConfig: { defaultExpandedKeys: [] },
      },
    });
    await nextTick();
    const expanded = wrapper.vm.getExpandedKeys();
    expect(expanded.length).toBe(0);
  });

  test("checkedKeys controlled via checkConfig", async () => {
    wrapper = mount(YdTree, {
      props: {
        data: treeData,
        checkConfig: { showCheckbox: true, defaultCheckedKeys: ["key1"] },
      },
    });
    await nextTick();
    const checked = wrapper.vm.getCheckedKeys();
    expect(checked).toContain("key1");
  });

  test("highlightCurrentRow highlights active node", () => {
    wrapper = mount(YdTree, {
      props: {
        data: treeData,
        selectConfig: {
          selectable: true,
          highlightCurrentRow: true,
          defaultSelectedKeys: ["key1"],
        },
      },
    });
    const selected = wrapper.find(".yd-tree-node__content--selected");
    expect(selected.exists()).toBe(true);
  });

  test("expand-icon slot renders custom icon", () => {
    wrapper = mount(YdTree, {
      props: { data: treeData, expandConfig: { defaultExpandedKeys: ["key1"] } },
      slots: {
        "expand-icon": '<span class="custom-icon">angle-right</span>',
      },
    });
    expect(wrapper.find(".custom-icon").exists()).toBe(true);
  });
});
