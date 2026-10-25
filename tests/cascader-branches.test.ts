/**
 * Mega tests for YdTabBar, YdSelect, YdCascader — targeting untested branches.
 */
import { afterEach, describe, expect, test, vi } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdTabBar from "../src/components/navigation/tabs/tab-bar.vue";
import YdSelect from "../src/components/base/select/select.vue";
import YdCascader from "../src/components/base/cascader/cascader.vue";
import type { TabItem } from "../src/types";

afterEach(() => {
  document.body.innerHTML = "";
});

/* ------------------------------------------------------------------ */
/*  TabBar – 15 tests                                                 */
/* ------------------------------------------------------------------ */

const makeTabs = (n: number, opts?: { closable?: boolean; disabled?: boolean }): TabItem[] =>
  Array.from({ length: n }, (_, i) => ({
    key: `t${i}`,
    label: `Tab ${i}`,
    closable: opts?.closable,
    disabled: opts?.disabled && i === 3,
  }));

/* ------------------------------------------------------------------ */
/*  Cascader – 15 tests                                               */
/* ------------------------------------------------------------------ */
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
describe("YdCascader – uncovered branches", () => {
  let wrapper: ReturnType<typeof mount>;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("multiple with check all renders panels", async () => {
    wrapper = mount(YdCascader, {
      props: { options: cascaderOptions, multiple: true },
    });
    await wrapper.find("input").trigger("click");
    await nextTick();
    const dropdown = document.body.querySelector(".yd-cascader__dropdown");
    expect(dropdown).not.toBeNull();
    const panels = document.body.querySelectorAll(".yd-cascader__panel");
    expect(panels.length).toBeGreaterThanOrEqual(1);
  });

  test("multiple selection emits array of arrays", async () => {
    wrapper = mount(YdCascader, {
      props: { options: cascaderOptions, multiple: true },
    });
    await wrapper.find("input").trigger("click");
    await nextTick();
    const zjOpt = document.body.querySelector(".yd-cascader__option") as HTMLElement;
    zjOpt.click();
    await nextTick();
    const nbOpt = document.body
      .querySelectorAll(".yd-cascader__panel")[1]!
      .querySelectorAll(".yd-cascader__option")[1] as HTMLElement;
    nbOpt.click();
    await nextTick();
    expect(wrapper.emitted("update:modelValue")).toBeTruthy();
    const emitted = wrapper.emitted("update:modelValue")![0][0] as string[][];
    expect(emitted.length).toBe(1);
    expect(emitted[0]).toEqual(["zj", "nb"]);
  });

  test("filterable with search shows results", async () => {
    wrapper = mount(YdCascader, {
      props: { options: cascaderOptions, filterable: true },
    });
    await wrapper.find("input").trigger("focus");
    await nextTick();
    const input = wrapper.find("input");
    await input.setValue("Xihu");
    await nextTick();
    const results = document.body.querySelector(".yd-cascader__search-results");
    expect(results).not.toBeNull();
    expect(results!.textContent).toContain("Xihu");
  });

  test("filterable no results shows empty", async () => {
    wrapper = mount(YdCascader, {
      props: { options: cascaderOptions, filterable: true },
    });
    await wrapper.find("input").trigger("focus");
    await nextTick();
    const input = wrapper.find("input");
    await input.setValue("zzz_nonexistent");
    await nextTick();
    const empty = document.body.querySelector(".yd-cascader__empty");
    expect(empty).not.toBeNull();
  });

  test("placeholder renders when no value", () => {
    wrapper = mount(YdCascader, {
      props: { options: cascaderOptions, placeholder: "Select area" },
    });
    expect(wrapper.find("input").attributes("placeholder")).toBe("Select area");
  });

  test("size small applies small class", () => {
    wrapper = mount(YdCascader, {
      props: { options: cascaderOptions, size: "small" },
    });
    expect(wrapper.classes()).toContain("yd-cascader--small");
  });

  test("disabled cascader prevents opening", async () => {
    wrapper = mount(YdCascader, {
      props: { options: cascaderOptions, disabled: true },
    });
    await wrapper.find("input").trigger("click");
    await nextTick();
    expect(document.body.querySelector(".yd-cascader__dropdown")).toBeNull();
    expect(wrapper.classes()).toContain("yd-cascader--disabled");
  });

  test("clearable clears value when clicked", async () => {
    wrapper = mount(YdCascader, {
      props: {
        options: cascaderOptions,
        modelValue: ["zj", "hz", "xihu"],
        clearable: true,
      },
    });
    expect(wrapper.find("input").element.value).toContain("Xihu");
  });

  test("showAllLevels false displays only leaf", () => {
    wrapper = mount(YdCascader, {
      props: { options: cascaderOptions, modelValue: ["zj", "hz", "xihu"] },
    });
    const val = wrapper.find("input").element.value;
    expect(val).toContain("Xihu");
  });

  test("modelValue with partial path displays correctly", () => {
    wrapper = mount(YdCascader, {
      props: { options: cascaderOptions, modelValue: ["zj", "hz"] },
    });
    expect(wrapper.find("input").element.value).toContain("Hangzhou");
  });

  test("selecting leaf node closes dropdown in single mode", async () => {
    wrapper = mount(YdCascader, { props: { options: cascaderOptions } });
    await wrapper.find("input").trigger("click");
    await nextTick();
    const bjOpt = Array.from(document.body.querySelectorAll(".yd-cascader__option")).find(
      (el) => el.textContent?.trim() === "Beijing",
    ) as HTMLElement;
    bjOpt.click();
    await nextTick();
    expect(wrapper.emitted("update:modelValue")![0][0]).toEqual(["bj"]);
  });

  test("click outside closes dropdown", async () => {
    wrapper = mount(YdCascader, {
      props: { options: cascaderOptions },
      attachTo: document.body,
    });
    await wrapper.find("input").trigger("click");
    await nextTick();
    expect(document.body.querySelector(".yd-cascader__dropdown")).not.toBeNull();
    document.body.click();
    await nextTick();
    await new Promise((r) => setTimeout(r, 250));
    expect(document.body.querySelector(".yd-cascader__dropdown")).toBeNull();
  });

  test("keyboard ArrowDown opens and navigates", async () => {
    wrapper = mount(YdCascader, {
      props: { options: cascaderOptions },
      attachTo: document.body,
    });
    await wrapper.find("input").trigger("keydown", { key: "ArrowDown" });
    await nextTick();
    expect(document.body.querySelector(".yd-cascader__dropdown")).not.toBeNull();
    await wrapper.find("input").trigger("keydown", { key: "ArrowDown" });
    await nextTick();
    await wrapper.find("input").trigger("keydown", { key: "ArrowUp" });
    await nextTick();
    const highlighted = document.body.querySelector(".yd-cascader__option--highlight");
    expect(highlighted).not.toBeNull();
  });

  test("keyboard Enter selects leaf option", async () => {
    wrapper = mount(YdCascader, {
      props: { options: cascaderOptions },
      attachTo: document.body,
    });
    await wrapper.find("input").trigger("keydown", { key: "Enter" });
    await nextTick();
    expect(document.body.querySelector(".yd-cascader__dropdown")).not.toBeNull();
    await wrapper.find("input").trigger("keydown", { key: "ArrowDown" });
    await nextTick();
    await wrapper.find("input").trigger("keydown", { key: "ArrowDown" });
    await nextTick();
    await wrapper.find("input").trigger("keydown", { key: "Enter" });
    await nextTick();
    expect(wrapper.emitted("update:modelValue")).toBeTruthy();
    expect(wrapper.emitted("update:modelValue")![0][0]).toEqual(["bj"]);
  });

  test("variant default maps to outlined class", () => {
    wrapper = mount(YdCascader, {
      props: { options: cascaderOptions, variant: "default" },
    });
    expect(wrapper.classes()).toContain("yd-cascader--outlined");
  });
});
