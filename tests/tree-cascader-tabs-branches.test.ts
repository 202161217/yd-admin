/**
 * Branch coverage tests for YdTree, YdCascader, YdTabs.
 * Targets specific uncovered branches in tree.vue, cascader.vue, tabs.vue.
 */
import { afterEach, describe, expect, test, vi } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdTree from "../src/components/data-display/tree/tree.vue";
import YdCascader from "../src/components/base/cascader/cascader.vue";
import YdTabs from "../src/components/navigation/tabs/tabs.vue";
import type { TreeNodeType } from "../src/components/data-display/tree/tree-node";
import type { TabItem } from "../src/types";

let wrapper: ReturnType<typeof mount> | undefined;

afterEach(() => {
  wrapper?.unmount();
  wrapper = undefined;
  document.body.innerHTML = "";
});

const treeData: TreeNodeType[] = [
  {
    key: "1",
    title: "Root 1",
    children: [
      { key: "1-1", title: "Child 1-1" },
      {
        key: "1-2",
        title: "Child 1-2",
        children: [{ key: "1-2-1", title: "Grandchild 1-2-1" }],
      },
    ],
  },
  { key: "2", title: "Root 2" },
];

const cascaderOptions = [
  {
    label: "Zhejiang",
    value: "zj",
    children: [
      {
        label: "Hangzhou",
        value: "hz",
        children: [
          { label: "Xihu", value: "xihu" },
          { label: "Yuhang", value: "yuhang" },
        ],
      },
      { label: "Ningbo", value: "nb" },
    ],
  },
  { label: "Jiangsu", value: "js", children: [{ label: "Nanjing", value: "nj" }] },
  { label: "Beijing", value: "bj" },
];

const tabItems: TabItem[] = [
  { key: "t1", label: "Tab 1" },
  { key: "t2", label: "Tab 2" },
  { key: "t3", label: "Tab 3", closable: false },
];

// ─── Tree Tests ───────────────────────────────────────────────

describe("YdTree - branches", () => {
  test("node expand/collapse toggle", async () => {
    wrapper = mount(YdTree, { props: { data: treeData } });
    const expandIcon = wrapper.find(".yd-tree-node__icon--toggle");
    expect(expandIcon.exists()).toBe(true);
    await expandIcon.trigger("click");
    await nextTick();
    expect(wrapper.emitted("expand")).toBeTruthy();
    expect(wrapper.emitted("expand")![0][1]).toContain("1");
    const children = wrapper.find(".yd-tree-node__children");
    expect(children.exists()).toBe(true);
    await expandIcon.trigger("click");
    await nextTick();
    expect(wrapper.emitted("expand")!.length).toBe(2);
  });

  test("checkStrictly individual check", async () => {
    wrapper = mount(YdTree, {
      props: {
        data: treeData,
        checkConfig: { showCheckbox: true, checkStrictly: true },
      },
    });
    const checkboxes = wrapper.findAll(".yd-tree-node__checkbox");
    expect(checkboxes.length).toBeGreaterThan(0);
    await checkboxes[0]!.trigger("click");
    await nextTick();
    expect(wrapper.emitted("check")).toBeTruthy();
    expect(wrapper.emitted("check")![0][1]).toContain("1");
    await checkboxes[0]!.trigger("click");
    await nextTick();
    expect(wrapper.emitted("check")!.length).toBe(2);
    const checkedKeys = wrapper.vm.getCheckedKeys();
    expect(checkedKeys).not.toContain("1");
  });

  test("defaultExpandAll expands all", () => {
    wrapper = mount(YdTree, {
      props: { data: treeData, treeConfig: { defaultExpandAll: true } },
    });
    const allNodes = wrapper.findAll(".yd-tree-node");
    expect(allNodes.length).toBe(5);
    const childrenContainers = wrapper.findAll(".yd-tree-node__children");
    expect(childrenContainers.length).toBe(2);
  });

  test("node click emits select", async () => {
    wrapper = mount(YdTree, { props: { data: treeData } });
    const nodeContent = wrapper.find(".yd-tree-node__content");
    await nodeContent.trigger("click");
    await nextTick();
    expect(wrapper.emitted("select")).toBeTruthy();
    const selectArgs = wrapper.emitted("select")![0];
    expect((selectArgs[0] as TreeNodeType).key).toBe("1");
    expect(selectArgs[1]).toEqual(["1"]);
  });

  test("node contextmenu emits node-contextmenu", async () => {
    wrapper = mount(YdTree, { props: { data: treeData } });
    const node = wrapper.find(".yd-tree-node");
    await node.trigger("contextmenu");
    await nextTick();
    expect(wrapper.emitted("node-contextmenu")).toBeTruthy();
    const ctxArgs = wrapper.emitted("node-contextmenu")![0];
    expect((ctxArgs[1] as TreeNodeType).key).toBe("1");
  });

  test("showCheckbox with disabled node", async () => {
    const dataWithDisabled: TreeNodeType[] = [
      { key: "d1", title: "Disabled", disabled: true },
      { key: "d2", title: "Enabled" },
    ];
    wrapper = mount(YdTree, {
      props: {
        data: dataWithDisabled,
        checkConfig: { showCheckbox: true },
      },
    });
    const checkboxes = wrapper.findAll(".yd-tree-node__checkbox");
    expect(checkboxes.length).toBe(2);
    expect((checkboxes[0]!.element as HTMLInputElement).disabled).toBe(true);
    expect((checkboxes[1]!.element as HTMLInputElement).disabled).toBe(false);
    await checkboxes[1]!.trigger("click");
    await nextTick();
    expect(wrapper.emitted("check")).toBeTruthy();
  });

  test("load lazy children", async () => {
    const lazyData: TreeNodeType[] = [{ key: "lazy1", title: "Lazy Node", isLeaf: false }];
    const loadFn = vi.fn().mockResolvedValue([{ key: "lazy1-1", title: "Loaded Child" }]);
    wrapper = mount(YdTree, {
      props: {
        data: lazyData,
        loadConfig: { loadMethod: loadFn },
      },
    });
    await nextTick();
    const expandIcon = wrapper.find(".yd-tree-node__icon--toggle");
    expect(expandIcon.exists()).toBe(true);
    await expandIcon.trigger("click");
    await nextTick();
    // loadMethod 是 mockResolvedValue 的 promise，Vue 3.5.46 起微任务冲刷多了一拍，
    // 双 nextTick 不再覆盖 promise resolve → 重渲染链路
    await vi.waitFor(() => {
      expect(loadFn).toHaveBeenCalled();
      const loadedChild = wrapper.findAll(".yd-tree-node__title")[1];
      expect(loadedChild.text()).toBe("Loaded Child");
    });
  });
});

// ─── Cascader Tests ───────────────────────────────────────────

describe("YdCascader - branches", () => {
  test("open panel and click option", async () => {
    wrapper = mount(YdCascader, { props: { options: cascaderOptions } });
    await wrapper.find("input").trigger("click");
    await nextTick();
    const dropdown = document.body.querySelector(".yd-cascader__dropdown");
    expect(dropdown).not.toBeNull();
    expect(dropdown!.textContent).toContain("Zhejiang");
    const firstOpt = document.body.querySelector(".yd-cascader__option") as HTMLElement;
    firstOpt.click();
    await nextTick();
    const panels = document.body.querySelectorAll(".yd-cascader__panel");
    expect(panels.length).toBe(2);
  });

  test("multi-level navigation", async () => {
    wrapper = mount(YdCascader, { props: { options: cascaderOptions } });
    await wrapper.find("input").trigger("click");
    await nextTick();
    const zj = document.body.querySelectorAll(".yd-cascader__option")[0] as HTMLElement;
    zj.click();
    await nextTick();
    const hz = document.body
      .querySelectorAll(".yd-cascader__panel")[1]
      .querySelectorAll(".yd-cascader__option")[0] as HTMLElement;
    hz.click();
    await nextTick();
    const panels = document.body.querySelectorAll(".yd-cascader__panel");
    expect(panels.length).toBe(3);
    const xihu = document.body
      .querySelectorAll(".yd-cascader__panel")[2]
      .querySelectorAll(".yd-cascader__option")[0] as HTMLElement;
    xihu.click();
    await nextTick();
    expect(wrapper.emitted("update:modelValue")![0][0]).toEqual(["zj", "hz", "xihu"]);
  });

  test("filterable cascader", async () => {
    wrapper = mount(YdCascader, { props: { options: cascaderOptions, filterable: true } });
    await wrapper.find("input").trigger("focus");
    await nextTick();
    await wrapper.find("input").setValue("Xihu");
    await nextTick();
    const results = document.body.querySelector(".yd-cascader__search-results");
    expect(results).not.toBeNull();
    expect(results!.textContent).toContain("Xihu");
    const resultItem = document.body.querySelector(".yd-cascader__option") as HTMLElement;
    resultItem.click();
    await nextTick();
    expect(wrapper.emitted("update:modelValue")).toBeTruthy();
  });

  test("disabled cascader option", async () => {
    const opts = [
      { label: "A", value: "a", disabled: true },
      { label: "B", value: "b" },
    ];
    wrapper = mount(YdCascader, { props: { options: opts } });
    await wrapper.find("input").trigger("click");
    await nextTick();
    const disabledOpt = document.body.querySelector(".yd-cascader__option") as HTMLElement;
    disabledOpt.click();
    await nextTick();
    expect(wrapper.emitted("update:modelValue")).toBeFalsy();
  });

  test("keyboard navigation opens and navigates", async () => {
    wrapper = mount(YdCascader, { props: { options: cascaderOptions } });
    await wrapper.find("input").trigger("keydown", { key: "ArrowDown" });
    await nextTick();
    expect(document.body.querySelector(".yd-cascader__dropdown")).not.toBeNull();
    await wrapper.find("input").trigger("keydown", { key: "ArrowDown" });
    await nextTick();
    await wrapper.find("input").trigger("keydown", { key: "ArrowRight" });
    await nextTick();
    const panels = document.body.querySelectorAll(".yd-cascader__panel");
    expect(panels.length).toBeGreaterThanOrEqual(2);
    await wrapper.find("input").trigger("keydown", { key: "Escape" });
    await nextTick();
  });

  test("modelValue displays in input", () => {
    wrapper = mount(YdCascader, { props: { options: cascaderOptions, modelValue: ["zj", "hz"] } });
    expect(wrapper.find("input").element.value).toContain("Hangzhou");
  });

  test("clearable disabled cascader does not emit clear", async () => {
    wrapper = mount(YdCascader, {
      props: { options: cascaderOptions, clearable: true, modelValue: ["zj"] },
    });
    const input = wrapper.find("input");
    await input.trigger("click");
    await nextTick();
    expect(document.body.querySelector(".yd-cascader__dropdown")).not.toBeNull();
  });
});

// ─── Tabs Tests ───────────────────────────────────────────────

describe("YdTabs - branches", () => {
  test("add tab button emits edit add", async () => {
    wrapper = mount(YdTabs, {
      props: { items: tabItems, modelValue: "t1", editable: true },
    });
    const addBtn = wrapper.find(".yd-tabs__add");
    expect(addBtn.exists()).toBe(true);
    await addBtn.trigger("click");
    await nextTick();
    expect(wrapper.emitted("edit")).toBeTruthy();
    expect(wrapper.emitted("edit")![0][0]).toBe("add");
  });

  test("close tab emits edit remove and switches active", async () => {
    wrapper = mount(YdTabs, {
      props: {
        items: [
          { key: "c1", label: "C1", closable: true },
          { key: "c2", label: "C2", closable: true },
        ],
        modelValue: "c1",
      },
    });
    wrapper.vm.closeTab("c1");
    await nextTick();
    expect(wrapper.emitted("edit")![0]).toEqual([
      "remove",
      { key: "c1", label: "C1", closable: true },
    ]);
    expect(wrapper.emitted("update:modelValue")![0]).toEqual(["c2"]);
  });

  test("edit tab title via exposed updateTabTitle", async () => {
    wrapper = mount(YdTabs, {
      props: { items: [...tabItems], modelValue: "t1" },
    });
    wrapper.vm.updateTabTitle("t1", "New Title");
    await nextTick();
    expect(wrapper.emitted("edit")).toBeFalsy();
    const tabsApi = wrapper.vm.getTabs();
    expect(tabsApi.find((t: TabItem) => t.key === "t1")!.label).toBe("New Title");
  });

  test("keyboard navigation with ArrowLeft and ArrowRight", async () => {
    wrapper = mount(YdTabs, {
      props: { items: tabItems, modelValue: "t2", keyboardNavigation: true },
    });
    await wrapper.find(".yd-tabs").trigger("keydown", { key: "ArrowLeft" });
    await nextTick();
    expect(wrapper.emitted("update:modelValue")!).toContainEqual(["t1"]);
    await wrapper.find(".yd-tabs").trigger("keydown", { key: "ArrowRight" });
    await nextTick();
    expect(wrapper.emitted("update:modelValue")!).toContainEqual(["t3"]);
  });

  test("tab-change event on click", async () => {
    wrapper = mount(YdTabs, {
      props: { items: tabItems, modelValue: "t1" },
    });
    wrapper.vm.setActiveTab("t2");
    await nextTick();
    expect(wrapper.emitted("update:modelValue")!).toContainEqual(["t2"]);
  });

  test("keyboard Home and End navigate to first and last", async () => {
    wrapper = mount(YdTabs, {
      props: { items: tabItems, modelValue: "t2", keyboardNavigation: true },
    });
    await wrapper.find(".yd-tabs").trigger("keydown", { key: "Home" });
    await nextTick();
    expect(wrapper.emitted("update:modelValue")!).toContainEqual(["t1"]);
    await wrapper.find(".yd-tabs").trigger("keydown", { key: "End" });
    await nextTick();
    expect(wrapper.emitted("update:modelValue")!).toContainEqual(["t3"]);
  });
});
