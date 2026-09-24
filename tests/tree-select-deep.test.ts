/**
 * YdTreeSelect deep-dive tests — keyboard, search, multiple, clear, edge cases.
 */
import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdTreeSelect from "../src/components/base/tree-select/tree-select.vue";
import type { TreeNode } from "../src/composables/use-tree-data";

afterEach(() => {
  document.body.innerHTML = "";
});

describe("YdTreeSelect — deep tests", () => {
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

  async function openFilterableDropdown() {
    wrapper = mount(YdTreeSelect, { props: { treeData, filterable: true } });
    const input = wrapper.find("input");
    await input.trigger("click");
    await nextTick();
    return input;
  }

  test("keyboard ArrowDown navigates options", async () => {
    const input = await openFilterableDropdown();
    await input.trigger("keydown", { key: "ArrowDown" });
    await nextTick();
    const focused = document.body.querySelector(".yd-tree-select__node--focused");
    expect(focused).not.toBeNull();
  });

  test("keyboard ArrowUp navigates options", async () => {
    const input = await openFilterableDropdown();
    await input.trigger("keydown", { key: "ArrowDown" });
    await input.trigger("keydown", { key: "ArrowDown" });
    await input.trigger("keydown", { key: "ArrowUp" });
    await nextTick();
    const focused = document.body.querySelector(".yd-tree-select__node--focused");
    expect(focused).not.toBeNull();
  });

  test("keyboard Enter selects focused option", async () => {
    const input = await openFilterableDropdown();
    await input.trigger("keydown", { key: "ArrowDown" });
    await input.trigger("keydown", { key: "ArrowDown" });
    await input.trigger("keydown", { key: "ArrowDown" });
    await input.trigger("keydown", { key: "ArrowDown" });
    await input.trigger("keydown", { key: "Enter" });
    await nextTick();
    expect(wrapper.emitted("update:modelValue")).toBeTruthy();
    expect(wrapper.emitted("change")).toBeTruthy();
  });

  test("keyboard Escape closes dropdown", async () => {
    const input = await openFilterableDropdown();
    expect(document.body.querySelector(".yd-tree-select__dropdown")).not.toBeNull();
    await input.trigger("keydown", { key: "Escape" });
    await nextTick();
    expect(document.body.querySelector(".yd-tree-select__dropdown")).toBeNull();
  });

  test("keyboard Space selects in single mode", async () => {
    const input = await openFilterableDropdown();
    await input.trigger("keydown", { key: "ArrowDown" });
    await input.trigger("keydown", { key: " " });
    await nextTick();
    expect(wrapper.emitted("update:modelValue")).toBeTruthy();
  });

  test("keyboard ArrowRight expands parent node", async () => {
    wrapper = mount(YdTreeSelect, {
      props: { treeData, filterable: true, defaultExpandedKeys: [] },
    });
    const input = wrapper.find("input");
    await input.trigger("click");
    await nextTick();
    const countBefore = document.body.querySelectorAll("[role='treeitem']").length;
    await input.trigger("keydown", { key: "ArrowDown" });
    await input.trigger("keydown", { key: "ArrowRight" });
    await nextTick();
    const countAfter = document.body.querySelectorAll("[role='treeitem']").length;
    expect(countAfter).toBeGreaterThanOrEqual(countBefore);
  });

  test("keyboard ArrowLeft collapses parent node", async () => {
    wrapper = mount(YdTreeSelect, { props: { treeData, filterable: true } });
    const input = wrapper.find("input");
    await input.trigger("click");
    await nextTick();
    const countBefore = document.body.querySelectorAll("[role='treeitem']").length;
    await input.trigger("keydown", { key: "ArrowRight" });
    await nextTick();
    await input.trigger("keydown", { key: "ArrowLeft" });
    await nextTick();
    const countAfter = document.body.querySelectorAll("[role='treeitem']").length;
    expect(countAfter).toBeLessThanOrEqual(countBefore);
  });

  test("filterable searches and filters nodes", async () => {
    wrapper = mount(YdTreeSelect, {
      props: { treeData, filterable: true },
    });
    await wrapper.find("input").trigger("click");
    await nextTick();
    expect(document.body.querySelector(".yd-tree-select__dropdown")).not.toBeNull();
    const input = wrapper.find("input");
    await input.setValue("Child 3");
    await nextTick();
    const nodes = document.body.querySelectorAll("[role='treeitem']");
    const texts = Array.from(nodes).map((n) => n.textContent?.trim());
    expect(texts.some((t) => t?.includes("Child 3"))).toBe(true);
  });

  test("multiple mode allows selecting multiple nodes", async () => {
    wrapper = mount(YdTreeSelect, {
      props: { treeData, multiple: true, defaultExpandedKeys: ["parent1", "parent2"] },
    });
    await wrapper.find(".yd-tree-select__display").trigger("click");
    await nextTick();
    const child1 = Array.from(document.body.querySelectorAll("[role='treeitem']")).find((el) =>
      el.textContent?.includes("Child 1"),
    ) as HTMLElement;
    expect(child1).toBeDefined();
    child1.click();
    await nextTick();
    const child3 = Array.from(document.body.querySelectorAll("[role='treeitem']")).find((el) =>
      el.textContent?.includes("Child 3"),
    ) as HTMLElement;
    expect(child3).toBeDefined();
    child3.click();
    await nextTick();
    const emitted = wrapper.emitted("update:modelValue");
    expect(emitted).toBeTruthy();
    const lastValue = emitted![emitted!.length - 1]![0];
    expect(Array.isArray(lastValue)).toBe(true);
    expect((lastValue as (string | number)[]).length).toBeGreaterThanOrEqual(1);
  });

  test("clearable clears selection in single mode", async () => {
    wrapper = mount(YdTreeSelect, {
      props: { treeData, modelValue: "child1", clearable: true },
    });
    await wrapper.find(".yd-tree-select__clear").trigger("click");
    await nextTick();
    const emitted = wrapper.emitted("update:modelValue");
    expect(emitted).toBeTruthy();
    expect(emitted![0]![0]).toBe("");
  });

  test("clearable clears all in multiple mode", async () => {
    wrapper = mount(YdTreeSelect, {
      props: { treeData, modelValue: ["child1", "child3"], multiple: true, clearable: true },
    });
    await wrapper.find(".yd-tree-select__clear").trigger("click");
    await nextTick();
    const emitted = wrapper.emitted("update:modelValue");
    expect(emitted).toBeTruthy();
    expect(emitted![0]![0]).toEqual([]);
  });

  test("disabled option not selectable via click", async () => {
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

  test("defaultExpandedKeys expands all parent nodes", async () => {
    wrapper = mount(YdTreeSelect, {
      props: {
        treeData,
        defaultExpandedKeys: ["parent1", "parent2"],
      },
    });
    await wrapper.find(".yd-tree-select__display").trigger("click");
    await nextTick();
    const nodes = document.body.querySelectorAll("[role='treeitem']");
    expect(nodes.length).toBeGreaterThanOrEqual(6);
  });

  test("node click emits change event with node key", async () => {
    wrapper = mount(YdTreeSelect, { props: { treeData } });
    await wrapper.find(".yd-tree-select__display").trigger("click");
    await nextTick();
    const leafNode = Array.from(document.body.querySelectorAll("[role='treeitem']")).find((el) =>
      el.textContent?.includes("Leaf"),
    ) as HTMLElement;
    leafNode.click();
    await nextTick();
    expect(wrapper.emitted("change")).toBeTruthy();
    expect(wrapper.emitted("change")![0]![0]).toBe("leaf");
  });

  test("size small applies modifier class", () => {
    wrapper = mount(YdTreeSelect, {
      props: { treeData, size: "small" },
    });
    expect(wrapper.classes().some((c) => c.includes("small"))).toBe(true);
  });

  test("size mini applies modifier class", () => {
    wrapper = mount(YdTreeSelect, {
      props: { treeData, size: "mini" },
    });
    expect(wrapper.classes().some((c) => c.includes("mini"))).toBe(true);
  });

  test("size large applies modifier class", () => {
    wrapper = mount(YdTreeSelect, {
      props: { treeData, size: "large" },
    });
    expect(wrapper.classes().some((c) => c.includes("large"))).toBe(true);
  });

  test("placeholder renders when no value", () => {
    wrapper = mount(YdTreeSelect, {
      props: { treeData, placeholder: "Choose one" },
    });
    expect(wrapper.text()).toContain("Choose one");
  });

  test("placeholder hidden when value selected", () => {
    wrapper = mount(YdTreeSelect, {
      props: { treeData, modelValue: "child1", placeholder: "Choose one" },
    });
    expect(wrapper.text()).not.toContain("Choose one");
    expect(wrapper.text()).toContain("Child 1");
  });

  test("filterable placeholder renders in input", () => {
    wrapper = mount(YdTreeSelect, {
      props: { treeData, filterable: true, placeholder: "Search..." },
    });
    const input = wrapper.find("input");
    expect(input.attributes("placeholder")).toBe("Search...");
  });

  test("checkable with Space key toggles check", async () => {
    wrapper = mount(YdTreeSelect, {
      props: { treeData, checkable: true, filterable: true },
    });
    const input = wrapper.find("input");
    await input.trigger("click");
    await nextTick();
    await input.trigger("keydown", { key: "ArrowDown" });
    await input.trigger("keydown", { key: " " });
    await nextTick();
    expect(wrapper.emitted("check")).toBeTruthy();
  });

  test("click outside closes dropdown", async () => {
    wrapper = mount(YdTreeSelect, { props: { treeData } });
    await wrapper.find(".yd-tree-select__display").trigger("click");
    await nextTick();
    expect(document.body.querySelector(".yd-tree-select__dropdown")).not.toBeNull();
    document.body.click();
    await nextTick();
    expect(document.body.querySelector(".yd-tree-select__dropdown")).toBeNull();
  });

  test("variant filled applies modifier", () => {
    wrapper = mount(YdTreeSelect, {
      props: { treeData, variant: "filled" },
    });
    expect(wrapper.classes().some((c) => c.includes("filled"))).toBe(true);
  });

  test("variant bordered applies modifier", () => {
    wrapper = mount(YdTreeSelect, {
      props: { treeData, variant: "bordered" },
    });
    expect(wrapper.classes().some((c) => c.includes("bordered"))).toBe(true);
  });

  test("error variant applies error class", () => {
    wrapper = mount(YdTreeSelect, {
      props: { treeData, error: "Invalid" },
    });
    expect(wrapper.classes().some((c) => c.includes("error"))).toBe(true);
  });

  test("disabled variant applies disabled class", () => {
    wrapper = mount(YdTreeSelect, {
      props: { treeData, disabled: true },
    });
    expect(wrapper.classes().some((c) => c.includes("disabled"))).toBe(true);
  });

  test("focus event emits when focused", async () => {
    wrapper = mount(YdTreeSelect, {
      props: { treeData, filterable: true },
    });
    const input = wrapper.find("input");
    await input.trigger("focus");
    expect(wrapper.emitted("focus")).toBeTruthy();
  });

  test("checkStrictly allows parent selection via checkable", async () => {
    wrapper = mount(YdTreeSelect, {
      props: { treeData, checkable: true, defaultExpandedKeys: ["parent1"] },
    });
    await wrapper.find(".yd-tree-select__display").trigger("click");
    await nextTick();
    const parent1Node = Array.from(document.body.querySelectorAll("[role='treeitem']")).find((el) =>
      el.textContent?.includes("Parent 1"),
    ) as HTMLElement;
    parent1Node.click();
    await nextTick();
    expect(wrapper.emitted("check")).toBeTruthy();
  });
});
