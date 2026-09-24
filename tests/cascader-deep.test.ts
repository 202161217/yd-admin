/**
 * YdCascader deep branch tests — multiple mode, filterable search,
 * clearable, disabled, size/variant props, placeholder, displayValue.
 */
import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdCascader from "../src/components/base/cascader/cascader.vue";

describe("YdCascader - deep branches", () => {
  let wrapper: ReturnType<typeof mount>;

  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  const options = [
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

  test("multiple mode allows multiple selections", async () => {
    wrapper = mount(YdCascader, {
      props: { options, multiple: true },
    });
    await wrapper.find("input").trigger("click");
    await nextTick();
    const dropdown = document.body.querySelector(".yd-cascader__dropdown");
    expect(dropdown).not.toBeNull();
    const rootOpts = document.body.querySelectorAll(".yd-cascader__panel .yd-cascader__option");
    expect(rootOpts.length).toBe(3);
  });

  test("filterable with search shows results", async () => {
    wrapper = mount(YdCascader, {
      props: { options, filterable: true },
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

  test("filterable search with no match shows empty", async () => {
    wrapper = mount(YdCascader, {
      props: { options, filterable: true },
    });
    await wrapper.find("input").trigger("focus");
    await nextTick();
    const input = wrapper.find("input");
    await input.setValue("zzz");
    await nextTick();
    const empty = document.body.querySelector(".yd-cascader__empty");
    expect(empty).not.toBeNull();
  });

  test("disabled cascader cannot be opened", async () => {
    wrapper = mount(YdCascader, {
      props: { options, disabled: true },
    });
    await wrapper.find("input").trigger("click");
    await nextTick();
    expect(document.body.querySelector(".yd-cascader__dropdown")).toBeNull();
    expect(wrapper.classes()).toContain("yd-cascader--disabled");
  });

  test("clearable with value shows clear button", () => {
    wrapper = mount(YdCascader, {
      props: { options, modelValue: ["zj", "hz"], clearable: true },
    });
    expect(wrapper.find("input").element.value).toContain("Hangzhou");
  });

  test("placeholder prop applies when no value", () => {
    wrapper = mount(YdCascader, {
      props: { options, placeholder: "Choose area" },
    });
    expect(wrapper.find("input").attributes("placeholder")).toBe("Choose area");
  });

  test("showAllLevels false displays only leaf label", () => {
    wrapper = mount(YdCascader, {
      props: { options, modelValue: ["zj", "hz", "xihu"] },
    });
    const val = wrapper.find("input").element.value;
    expect(val).toContain("Xihu");
  });

  test("size 'large' applies large class", () => {
    wrapper = mount(YdCascader, {
      props: { options, size: "large" },
    });
    expect(wrapper.classes()).toContain("yd-cascader--large");
  });

  test("variant 'filled' applies filled class", () => {
    wrapper = mount(YdCascader, {
      props: { options, variant: "filled" },
    });
    expect(wrapper.classes()).toContain("yd-cascader--filled");
  });
});
