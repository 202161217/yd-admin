/**
 * YdTreeSelect tree-select component tests.
 */
import { afterEach, describe, expect, test } from "vite-plus/test";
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
