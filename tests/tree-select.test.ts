/**
 * YdTreeSelect tree-select component tests.
 */
import { afterEach, beforeEach, describe, expect, test, vi } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdTreeSelect from "../src/components/base/tree-select/tree-select.vue";
import type { TreeNode } from "../src/composables/use-tree-data";

afterEach(() => {
  document.body.innerHTML = "";
});

describe("YdTreeSelect", () => {
  let wrapper: ReturnType<typeof mount>;

  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  const treeData: TreeNode[] = [
    {
      key: "parent1",
      title: "Parent 1",
      children: [
        { key: "child1", title: "Child 1" },
        { key: "child2", title: "Child 2", disabled: true },
      ],
    },
    {
      key: "parent2",
      title: "Parent 2",
      children: [{ key: "child3", title: "Child 3" }],
    },
    { key: "leaf", title: "Leaf" },
  ];

  test("renders display with placeholder", () => {
    wrapper = mount(YdTreeSelect, {
      props: { treeData, placeholder: "Select..." },
    });
    expect(wrapper.text()).toContain("Select...");
  });

  test("disabled prevents opening", async () => {
    wrapper = mount(YdTreeSelect, {
      props: { treeData, disabled: true },
    });
    await wrapper.find(".yd-tree-select__display").trigger("click");
    await nextTick();
    expect(document.body.querySelector(".yd-tree-select__dropdown")).toBeNull();
  });

  test("click opens dropdown with tree", async () => {
    wrapper = mount(YdTreeSelect, { props: { treeData } });
    await wrapper.find(".yd-tree-select__display").trigger("click");
    await nextTick();
    expect(document.body.querySelector(".yd-tree-select__dropdown")).not.toBeNull();
    expect(document.body.querySelector("[role='tree']")).not.toBeNull();
  });

  test("tree nodes render", async () => {
    wrapper = mount(YdTreeSelect, { props: { treeData } });
    await wrapper.find(".yd-tree-select__display").trigger("click");
    await nextTick();
    const nodes = document.body.querySelectorAll("[role='treeitem']");
    expect(nodes.length).toBeGreaterThanOrEqual(5);
  });

  test("clicking leaf node selects and closes", async () => {
    wrapper = mount(YdTreeSelect, { props: { treeData } });
    await wrapper.find(".yd-tree-select__display").trigger("click");
    await nextTick();
    const leafNode = Array.from(document.body.querySelectorAll("[role='treeitem']")).find((el) =>
      el.textContent?.includes("Child 1"),
    ) as HTMLElement;
    leafNode.click();
    await nextTick();
    expect(wrapper.emitted("update:modelValue")).toBeTruthy();
    expect(wrapper.emitted("change")).toBeTruthy();
  });

  test("clicking node-toggle changes expansion", async () => {
    wrapper = mount(YdTreeSelect, { props: { treeData } });
    await wrapper.find(".yd-tree-select__display").trigger("click");
    await nextTick();
    const toggle = document.body.querySelector(".yd-tree-select__node-toggle") as HTMLElement;
    expect(toggle).not.toBeNull();
    const countBefore = document.body.querySelectorAll("[role='treeitem']").length;
    toggle.click();
    await nextTick();
    const countAfter = document.body.querySelectorAll("[role='treeitem']").length;
    expect(countAfter).not.toBe(countBefore);
  });

  test("label renders", () => {
    wrapper = mount(YdTreeSelect, {
      props: { treeData, label: "Category" },
    });
    expect(wrapper.find("label").text()).toBe("Category");
  });

  test("required shows asterisk", () => {
    wrapper = mount(YdTreeSelect, {
      props: { treeData, label: "Category", required: true },
    });
    expect(wrapper.find(".yd-tree-select__required").text()).toBe("*");
  });

  test("error message renders", () => {
    wrapper = mount(YdTreeSelect, {
      props: { treeData, error: "Required" },
    });
    expect(wrapper.find(".yd-tree-select__message--error").text()).toBe("Required");
  });

  test("hint message renders", () => {
    wrapper = mount(YdTreeSelect, {
      props: { treeData, hint: "Help text" },
    });
    expect(wrapper.find(".yd-tree-select__message").text()).toBe("Help text");
  });

  test("size prop applies", () => {
    wrapper = mount(YdTreeSelect, {
      props: { treeData, size: "large" },
    });
    expect(wrapper.classes().some((c) => c.includes("large"))).toBe(true);
  });

  test("aria attributes", () => {
    wrapper = mount(YdTreeSelect, { props: { treeData } });
    const display = wrapper.find("[role='combobox']");
    expect(display.exists()).toBe(true);
    expect(display.attributes("aria-haspopup")).toBe("tree");
  });

  test("modelValue shows selected title", () => {
    wrapper = mount(YdTreeSelect, {
      props: { treeData, modelValue: "child1" },
    });
    expect(wrapper.text()).toContain("Child 1");
  });

  test("checkable renders checkboxes", async () => {
    wrapper = mount(YdTreeSelect, {
      props: { treeData, checkable: true },
    });
    await wrapper.find(".yd-tree-select__display").trigger("click");
    await nextTick();
    expect(document.body.querySelector(".yd-tree-select__node-checkbox")).not.toBeNull();
  });

  test("checkable: programmatic modelValue change syncs checkbox UI (controlled)", async () => {
    wrapper = mount(YdTreeSelect, {
      props: {
        treeData,
        checkable: true,
        "onUpdate:modelValue": (v: unknown) => wrapper.setProps({ modelValue: v as string }),
      },
    });
    await wrapper.find(".yd-tree-select__display").trigger("click");
    await nextTick();

    // 父组件程序化改 modelValue：勾选框必须跟上（回显文字本来就读 prop）
    await wrapper.setProps({ modelValue: ["child1", "child3"] });
    await nextTick();
    const checkedBoxes = document.body.querySelectorAll(
      ".yd-tree-select__node-checkbox input:checked",
    );
    expect(checkedBoxes.length).toBe(2);

    // 单键 → 父节点呈半选
    await wrapper.setProps({ modelValue: ["child1"] });
    await nextTick();
    const parentInput = Array.from(
      document.body.querySelectorAll(".yd-tree-select__node-checkbox input"),
    ).find((el) => (el as HTMLInputElement).indeterminate) as HTMLInputElement | undefined;
    expect(parentInput).toBeDefined();
    expect(
      document.body.querySelectorAll(".yd-tree-select__node-checkbox input:checked").length,
    ).toBe(1);

    // 清空：勾选框全部回落
    await wrapper.setProps({ modelValue: [] });
    await nextTick();
    expect(
      document.body.querySelectorAll(".yd-tree-select__node-checkbox input:checked").length,
    ).toBe(0);
  });

  test("clearable shows clear button when has value", () => {
    wrapper = mount(YdTreeSelect, {
      props: { treeData, modelValue: "child1", clearable: true },
    });
    expect(wrapper.find(".yd-tree-select__clear").exists()).toBe(true);
  });

  test("clear resets value", async () => {
    wrapper = mount(YdTreeSelect, {
      props: { treeData, modelValue: "child1", clearable: true },
    });
    await wrapper.find(".yd-tree-select__clear").trigger("click");
    expect(wrapper.emitted("update:modelValue")![0][0]).toBe("");
    expect(wrapper.emitted("change")![0][0]).toBe("");
  });

  test("no clear button when not clearable", () => {
    wrapper = mount(YdTreeSelect, {
      props: { treeData, modelValue: "child1", clearable: false },
    });
    expect(wrapper.find(".yd-tree-select__clear").exists()).toBe(false);
  });

  test("disabled node cannot be selected", async () => {
    wrapper = mount(YdTreeSelect, { props: { treeData } });
    await wrapper.find(".yd-tree-select__display").trigger("click");
    await nextTick();
    const disabledNode = Array.from(document.body.querySelectorAll("[role='treeitem']")).find(
      (el) => el.textContent?.includes("Child 2"),
    ) as HTMLElement;
    disabledNode.click();
    await nextTick();
    expect(wrapper.emitted("update:modelValue")).toBeFalsy();
  });

  test("filterable renders input", async () => {
    wrapper = mount(YdTreeSelect, {
      props: { treeData, filterable: true },
    });
    expect(wrapper.find("input").exists()).toBe(true);
  });

  test("empty treeData shows empty state", async () => {
    wrapper = mount(YdTreeSelect, { props: { treeData: [] } });
    await wrapper.find(".yd-tree-select__display").trigger("click");
    await nextTick();
    expect(document.body.querySelector(".yd-empty")).not.toBeNull();
  });

  test("defaultExpandedKeys expands nodes", async () => {
    wrapper = mount(YdTreeSelect, {
      props: { treeData, defaultExpandedKeys: ["parent1"] },
    });
    await wrapper.find(".yd-tree-select__display").trigger("click");
    await nextTick();
    expect(document.body.querySelectorAll("[role='treeitem']").length).toBeGreaterThanOrEqual(5);
  });

  test("multiple mode", () => {
    wrapper = mount(YdTreeSelect, {
      props: { treeData, multiple: true, modelValue: ["child1", "child3"] },
    });
    expect(wrapper.find(".yd-tree-select").exists()).toBe(true);
  });
});

describe("YdTreeSelect keyboard cursor after activeList rebuild", () => {
  // 游标是 activeList 的纯索引，列表被筛/折叠/替换后必须清零；
  // 否则越界的索引会让方向键与 Enter 全部静默失效（与 select / auto-complete 同口径）
  const flatData: TreeNode[] = ["n1", "n2", "n3", "n4", "n5", "n6"].map((key) => ({
    key,
    title: `Node ${key.slice(1)}`,
  }));

  const nestedData: TreeNode[] = [
    {
      key: "parent1",
      title: "Parent 1",
      children: [
        { key: "child1", title: "Child 1" },
        { key: "child2", title: "Child 2" },
      ],
    },
    { key: "leaf", title: "Leaf" },
  ];

  let wrapper: ReturnType<typeof mount>;

  beforeEach(() => {
    document.body.innerHTML = "";
    vi.useFakeTimers();
  });

  afterEach(() => {
    wrapper?.unmount();
    vi.useRealTimers();
    document.body.innerHTML = "";
  });

  async function openPanel() {
    wrapper = mount(YdTreeSelect, {
      props: { treeData: flatData, filterable: true },
      attachTo: document.body,
    });
    await wrapper.find("input").trigger("click");
    await nextTick();
    await nextTick();
  }

  function activeDescendant(): string | null {
    return (
      document.body
        .querySelector("[role='combobox'][aria-activedescendant]")
        ?.getAttribute("aria-activedescendant") ?? null
    );
  }

  function nodeId(key: string): string {
    const el = document.body.querySelector(`[data-node-key="${key}"]`);
    expect(el, `node ${key} must be rendered`).not.toBeNull();
    return el!.id;
  }

  async function typeQuery(query: string) {
    await wrapper.find("input").setValue(query);
    // debouncedFilter 是 150ms 防抖
    vi.advanceTimersByTime(200);
    await nextTick();
    await nextTick();
  }

  test("positive control: ArrowDown moves aria-activedescendant along the list", async () => {
    await openPanel();
    expect(document.body.querySelectorAll("[role='treeitem']").length).toBe(6);
    for (let i = 0; i < 3; i++) {
      await wrapper.find("input").trigger("keydown", { key: "ArrowDown" });
    }
    await nextTick();
    expect(activeDescendant()).toBe(nodeId("n3"));
  });

  test("filtering below the cursor keeps ArrowDown usable", async () => {
    await openPanel();
    for (let i = 0; i < 4; i++) {
      await wrapper.find("input").trigger("keydown", { key: "ArrowDown" });
    }
    await nextTick();
    expect(activeDescendant()).toBe(nodeId("n4"));

    await typeQuery("Node 6");
    expect(document.body.querySelectorAll("[role='treeitem']").length).toBe(1);

    await wrapper.find("input").trigger("keydown", { key: "ArrowDown" });
    await nextTick();
    expect(activeDescendant()).toBe(nodeId("n6"));
  });

  test("clearing the query does not re-point the cursor at a different node", async () => {
    await openPanel();
    for (let i = 0; i < 4; i++) {
      await wrapper.find("input").trigger("keydown", { key: "ArrowDown" });
    }
    await nextTick();
    expect(activeDescendant()).toBe(nodeId("n4"));

    await typeQuery("Node 6");
    await wrapper.find("input").trigger("keydown", { key: "ArrowDown" });
    await nextTick();
    expect(activeDescendant()).toBe(nodeId("n6"));

    await typeQuery("");
    expect(document.body.querySelectorAll("[role='treeitem']").length).toBe(6);
    expect(activeDescendant()).toBeNull();
  });

  test("Enter after filtering selects the filtered node", async () => {
    await openPanel();
    for (let i = 0; i < 3; i++) {
      await wrapper.find("input").trigger("keydown", { key: "ArrowDown" });
    }
    await nextTick();

    await typeQuery("Node 6");
    await wrapper.find("input").trigger("keydown", { key: "ArrowDown" });
    await wrapper.find("input").trigger("keydown", { key: "Enter" });
    await nextTick();

    expect(wrapper.emitted("update:modelValue")).toEqual([["n6"]]);
  });

  test("collapsing a branch above the cursor keeps keyboard selection working", async () => {
    // 折叠会重建 activeList（长度变化），游标同样必须清零；
    // 先把游标推到折叠后必然越界的位置，否则 -1 起点的 ArrowDown 在缺陷版上也能落到首项
    wrapper = mount(YdTreeSelect, {
      props: { treeData: nestedData, defaultExpandedKeys: ["parent1"] },
      attachTo: document.body,
    });
    await wrapper.find(".yd-tree-select__display").trigger("click");
    await nextTick();
    await nextTick();

    const before = document.body.querySelectorAll("[role='treeitem']").length;
    expect(before).toBe(4);

    for (let i = 0; i < 4; i++) {
      await wrapper.find(".yd-tree-select__display").trigger("keydown", { key: "ArrowDown" });
      await nextTick();
    }
    expect(activeDescendant()).toBe(nodeId("leaf"));

    const toggles = document.body.querySelectorAll(".yd-tree-select__node-toggle");
    (toggles[0] as HTMLElement).click();
    await nextTick();
    expect(document.body.querySelectorAll("[role='treeitem']").length).toBe(2);

    // 折叠后方向键仍能落到一个真实节点上（缺陷版里索引 3 已越界，ArrowDown 是空操作）
    await wrapper.find(".yd-tree-select__display").trigger("keydown", { key: "ArrowDown" });
    await nextTick();
    const desc = activeDescendant();
    expect(desc).not.toBeNull();
    const target = document.body.querySelector(`[id='${desc}']`);
    expect(target?.getAttribute("role")).toBe("treeitem");
  });
});
