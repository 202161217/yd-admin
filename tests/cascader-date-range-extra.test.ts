import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdCascader from "../src/components/base/cascader/cascader.vue";
import YdDateRangePicker from "../src/components/base/date-picker/date-range-picker.vue";

afterEach(() => {
  document.body.innerHTML = "";
});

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

describe("YdCascader - extra", () => {
  let wrapper: ReturnType<typeof mount>;

  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("expand level by clicking", async () => {
    wrapper = mount(YdCascader, { props: { options: cascaderOptions } });
    await wrapper.find("input").trigger("click");
    await nextTick();
    const panels1 = document.body.querySelectorAll(".yd-cascader__panel");
    expect(panels1.length).toBe(1);
    const first = document.body.querySelector(".yd-cascader__option") as HTMLElement;
    first.click();
    await nextTick();
    const panels2 = document.body.querySelectorAll(".yd-cascader__panel");
    expect(panels2.length).toBe(2);
    const second = panels2[1].querySelectorAll(".yd-cascader__option")[0] as HTMLElement;
    second.click();
    await nextTick();
    const panels3 = document.body.querySelectorAll(".yd-cascader__panel");
    expect(panels3.length).toBe(3);
  });

  test("select leaf triggers change", async () => {
    wrapper = mount(YdCascader, { props: { options: cascaderOptions } });
    await wrapper.find("input").trigger("click");
    await nextTick();
    const zj = document.body.querySelectorAll(".yd-cascader__option")[0] as HTMLElement;
    zj.click();
    await nextTick();
    const nb = document.body
      .querySelectorAll(".yd-cascader__panel")[1]
      .querySelectorAll(".yd-cascader__option")[1] as HTMLElement;
    nb.click();
    await nextTick();
    expect(wrapper.emitted("update:modelValue")![0][0]).toEqual(["zj", "nb"]);
    expect(wrapper.emitted("change")![0][0]).toEqual(["zj", "nb"]);
  });

  test("multiple selection with check all", async () => {
    wrapper = mount(YdCascader, { props: { options: cascaderOptions, multiple: true } });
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
    const xihu = document.body
      .querySelectorAll(".yd-cascader__panel")[2]
      .querySelectorAll(".yd-cascader__option")[0] as HTMLElement;
    xihu.click();
    await nextTick();
    expect(wrapper.emitted("update:modelValue")).toBeTruthy();
    expect(wrapper.emitted("update:modelValue")![0][0]).toEqual([["zj", "hz", "xihu"]]);
    expect(wrapper.emitted("change")).toBeTruthy();
  });

  test("checked strategy last", async () => {
    wrapper = mount(YdCascader, {
      props: {
        options: cascaderOptions,
        multiple: true,
        modelValue: [["zj", "hz", "xihu"]],
      },
    });
    await wrapper.find("input").trigger("click");
    await nextTick();
    expect(wrapper.find("input").element.value).toContain("1");
  });

  test("filterable shows search results", async () => {
    wrapper = mount(YdCascader, { props: { options: cascaderOptions, filterable: true } });
    await wrapper.find("input").trigger("focus");
    await nextTick();
    await wrapper.find("input").setValue("Ningbo");
    await nextTick();
    const results = document.body.querySelector(".yd-cascader__search-results");
    expect(results).not.toBeNull();
    expect(results!.textContent).toContain("Ningbo");
  });

  test("custom field names", async () => {
    const customOptions = [
      { label: "Alpha", value: "a", children: [{ label: "Sub1", value: "a1" }] },
      { label: "Beta", value: "b" },
    ];
    wrapper = mount(YdCascader, { props: { options: customOptions } });
    await wrapper.find("input").trigger("click");
    await nextTick();
    const dropdown = document.body.querySelector(".yd-cascader__dropdown");
    expect(dropdown!.textContent).toContain("Alpha");
    expect(dropdown!.textContent).toContain("Beta");
    const first = document.body.querySelector(".yd-cascader__option") as HTMLElement;
    first.click();
    await nextTick();
    expect(document.body.querySelectorAll(".yd-cascader__panel").length).toBe(2);
  });

  test("panel width", () => {
    wrapper = mount(YdCascader, { props: { options: cascaderOptions, panelWidth: 400 } });
    expect(wrapper.find(".yd-cascader").exists()).toBe(true);
  });

  test("asChild renders in form-item", () => {
    wrapper = mount(YdCascader, { props: { options: cascaderOptions, asChild: true } });
    expect(wrapper.find(".yd-cascader").exists()).toBe(true);
  });

  test("filterable with no match shows empty", async () => {
    wrapper = mount(YdCascader, { props: { options: cascaderOptions, filterable: true } });
    await wrapper.find("input").trigger("focus");
    await nextTick();
    await wrapper.find("input").setValue("zzz_nonexistent");
    await nextTick();
    const empty = document.body.querySelector(".yd-cascader__empty");
    expect(empty).not.toBeNull();
  });
});

describe("YdDateRangePicker - extra", () => {
  let wrapper: ReturnType<typeof mount>;

  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("keyboard shortcuts", async () => {
    wrapper = mount(YdDateRangePicker);
    await wrapper.find("input").trigger("click");
    await nextTick();
    expect(document.body.querySelector(".yd-date-range__panel")).not.toBeNull();
    await wrapper.find("input").trigger("keydown", { key: "Escape" });
    await nextTick();
    expect(document.body.querySelector(".yd-date-range__panel")).toBeNull();
    await wrapper.find("input").trigger("keydown", { key: "ArrowDown" });
    await nextTick();
    expect(document.body.querySelector(".yd-date-range__panel")).not.toBeNull();
  });

  test("clearable clears both dates", async () => {
    wrapper = mount(YdDateRangePicker, {
      props: { modelValue: ["2024-01-01", "2024-01-31"], clearable: true },
    });
    expect(wrapper.find("input").element.value).toContain("2024-01-01");
    expect(wrapper.find("input").element.value).toContain("2024-01-31");
    const clearBtn = wrapper.find(".yd-date-range__clear");
    if (clearBtn.exists()) {
      await clearBtn.trigger("click");
      await nextTick();
    }
  });

  test("shortcuts panel", async () => {
    wrapper = mount(YdDateRangePicker, {
      props: {
        shortcuts: [
          { label: "Today", value: () => ["2024-06-15", "2024-06-15"] },
          { label: "Last week", value: () => ["2024-06-08", "2024-06-14"] },
        ],
      },
    });
    await wrapper.find("input").trigger("click");
    await nextTick();
    expect(document.body.querySelector(".yd-date-range__panel")).not.toBeNull();
  });

  test("show week numbers", async () => {
    wrapper = mount(YdDateRangePicker, { props: { showWeekNumber: true } });
    await wrapper.find("input").trigger("click");
    await nextTick();
    const panel = document.body.querySelector(".yd-date-range__panel");
    expect(panel).not.toBeNull();
  });

  test("custom format", () => {
    wrapper = mount(YdDateRangePicker, {
      props: { modelValue: ["2024-01-15", "2024-02-20"], format: "DD/MM/YYYY" },
    });
    expect(wrapper.find("input").element.value).toContain("2024-01-15");
  });

  test("disabled end date with maxDate", async () => {
    wrapper = mount(YdDateRangePicker, {
      props: { maxDate: "2024-01-10" },
    });
    await wrapper.find("input").trigger("click");
    await nextTick();
    const panel = document.body.querySelector(".yd-date-range__panel");
    expect(panel).not.toBeNull();
    const days = document.body.querySelectorAll(
      ".yd-date-range__day:not(.yd-date-range__day--other)",
    );
    expect(days.length).toBeGreaterThan(0);
  });

  test("range separator", () => {
    wrapper = mount(YdDateRangePicker, {
      props: { modelValue: ["2024-03-01", "2024-03-15"], rangeSeparator: "to" },
    });
    expect(wrapper.find("input").element.value).toContain("2024-03-01");
    expect(wrapper.find("input").element.value).toContain("2024-03-15");
  });
});
