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

  test("disabled node expands but does not select", async () => {
    wrapper = mount(YdTree, {
      props: {
        data: [
          {
            key: "key1",
            title: "Parent",
            disabled: true,
            children: [{ key: "key1-1", title: "Child 1" }],
          },
        ],
        expandConfig: { defaultExpandedKeys: [] },
      },
    });
    const toggle = wrapper.find(".yd-tree-node__icon--toggle");
    expect(toggle.exists(), "toggle 应渲染（否则本用例无意义）").toBe(true);
    await toggle.trigger("click");
    await nextTick();
    expect(wrapper.emitted("expand")).toBeTruthy();
    expect(wrapper.emitted("select")).toBeFalsy();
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

  test("checkConfig.showIndeterminate 默认开、可关（0.5.0 接线）", async () => {
    /** 父节点 checkbox 的半选态（DOM 顺序：父行在前，展开后才是子行） */
    const parentIndeterminate = () => {
      const el = wrapper.find('input[type="checkbox"]').element as HTMLInputElement;
      // ⚠️ 先证明 `indeterminate` 是真 DOM 属性而不是被写成了 expando，
      //    否则「读回自己刚写的值」会让断言恒真（假绿）。
      expect("indeterminate" in el).toBe(true);
      return el.indeterminate;
    };
    const setup = (checkConfig: Record<string, unknown>) =>
      mount(YdTree, {
        props: {
          data: treeData,
          expandConfig: { defaultExpandedKeys: ["key1"] },
          checkConfig: { showCheckbox: true, ...checkConfig },
        },
      });

    // 正对照：默认（不写 showIndeterminate）时，只勾一个子节点 → 父节点半选
    wrapper = setup({});
    await nextTick();
    const boxes = wrapper.findAll('input[type="checkbox"]');
    expect(boxes.length).toBeGreaterThan(1);
    await boxes[1]!.trigger("click"); // 勾选第一个子节点
    await nextTick();
    await nextTick();
    expect(parentIndeterminate()).toBe(true);
    wrapper.unmount();

    // showIndeterminate: false → 半选态不再渲染
    wrapper = setup({ showIndeterminate: false });
    await nextTick();
    const boxes2 = wrapper.findAll('input[type="checkbox"]');
    await boxes2[1]!.trigger("click");
    await nextTick();
    await nextTick();
    expect(parentIndeterminate()).toBe(false);
  });

  // ⚠️ 原用例名是「highlightCurrentRow highlights active node」，但断言的是
  //    `defaultSelectedKeys` 带来的选中高亮 —— 与 `highlightCurrentRow` 无关
  //    （该字段已于 0.5.0 删除：声明了但整条链路零读取，树里也没有任何 current-row 样式）。
  //    改名为真实语义，避免「用死配置当标题的假测试」。
  test("defaultSelectedKeys 让选中节点带 --selected 类", () => {
    wrapper = mount(YdTree, {
      props: {
        data: treeData,
        selectConfig: {
          selectable: true,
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
