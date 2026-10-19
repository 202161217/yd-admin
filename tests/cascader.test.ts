/**
 * YdCascader cascader component tests.
 */
import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdCascader from "../src/components/base/cascader/cascader.vue";

afterEach(() => {
  document.body.innerHTML = "";
});

describe("YdCascader", () => {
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

  test("renders input", () => {
    wrapper = mount(YdCascader, { props: { options } });
    expect(wrapper.find("input").exists()).toBe(true);
  });

  test("placeholder applies", () => {
    wrapper = mount(YdCascader, { props: { options, placeholder: "Select area" } });
    expect(wrapper.find("input").attributes("placeholder")).toBe("Select area");
  });

  test("disabled prevents opening", async () => {
    wrapper = mount(YdCascader, { props: { options, disabled: true } });
    await wrapper.find("input").trigger("click");
    await nextTick();
    expect(document.body.querySelector(".yd-cascader__dropdown")).toBeNull();
  });

  test("click opens dropdown with root options", async () => {
    wrapper = mount(YdCascader, { props: { options } });
    await wrapper.find("input").trigger("click");
    await nextTick();
    const dropdown = document.body.querySelector(".yd-cascader__dropdown");
    expect(dropdown).not.toBeNull();
    expect(dropdown!.textContent).toContain("Zhejiang");
    expect(dropdown!.textContent).toContain("Jiangsu");
    expect(dropdown!.textContent).toContain("Beijing");
  });

  test("clicking option with children opens next panel", async () => {
    wrapper = mount(YdCascader, { props: { options } });
    await wrapper.find("input").trigger("click");
    await nextTick();
    const panels = document.body.querySelectorAll(".yd-cascader__panel");
    expect(panels.length).toBe(1);
    const firstOpt = document.body.querySelector(".yd-cascader__option") as HTMLElement;
    firstOpt.click();
    await nextTick();
    const panelsAfter = document.body.querySelectorAll(".yd-cascader__panel");
    expect(panelsAfter.length).toBe(2);
  });

  test("selecting leaf emits value and closes", async () => {
    wrapper = mount(YdCascader, { props: { options } });
    await wrapper.find("input").trigger("click");
    await nextTick();
    const zjOpt = document.body.querySelectorAll(".yd-cascader__option")[0] as HTMLElement;
    zjOpt.click();
    await nextTick();
    const hzOpt = document.body
      .querySelectorAll(".yd-cascader__panel")[1]
      .querySelectorAll(".yd-cascader__option")[0] as HTMLElement;
    hzOpt.click();
    await nextTick();
    const xihuOpt = document.body
      .querySelectorAll(".yd-cascader__panel")[2]
      .querySelectorAll(".yd-cascader__option")[0] as HTMLElement;
    xihuOpt.click();
    await nextTick();
    expect(wrapper.emitted("update:modelValue")![0][0]).toEqual(["zj", "hz", "xihu"]);
    expect(wrapper.emitted("change")![0][0]).toEqual(["zj", "hz", "xihu"]);
  });

  test("modelValue displays in input", () => {
    wrapper = mount(YdCascader, { props: { options, modelValue: ["zj", "hz"] } });
    expect(wrapper.find("input").element.value).toContain("Hangzhou");
  });

  test("disabled option cannot be selected", async () => {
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

  test("size prop applies", () => {
    wrapper = mount(YdCascader, { props: { options, size: "large" } });
    expect(wrapper.classes()).toContain("yd-cascader--large");
  });

  test("variant prop applies", () => {
    wrapper = mount(YdCascader, { props: { options, variant: "filled" } });
    expect(wrapper.classes()).toContain("yd-cascader--filled");
  });

  test("aria attributes", () => {
    wrapper = mount(YdCascader, { props: { options } });
    const input = wrapper.find("input");
    expect(input.attributes("role")).toBe("combobox");
    expect(input.attributes("aria-haspopup")).toBe("listbox");
  });

  test("keyboard Enter opens dropdown", async () => {
    wrapper = mount(YdCascader, { props: { options } });
    await wrapper.find("input").trigger("keydown", { key: "Enter" });
    await nextTick();
    expect(document.body.querySelector(".yd-cascader__dropdown")).not.toBeNull();
  });

  test("keyboard Escape closes dropdown", async () => {
    wrapper = mount(YdCascader, { props: { options } });
    await wrapper.find("input").trigger("click");
    await nextTick();
    await wrapper.find("input").trigger("keydown", { key: "Escape" });
    await nextTick();
    await new Promise((r) => setTimeout(r, 250));
    expect(document.body.querySelector(".yd-cascader__dropdown")).toBeNull();
  });

  test("filterable with search", async () => {
    wrapper = mount(YdCascader, { props: { options, filterable: true } });
    await wrapper.find("input").trigger("focus");
    await nextTick();
    const input = wrapper.find("input");
    await input.setValue("Xihu");
    await nextTick();
    const results = document.body.querySelector(".yd-cascader__search-results");
    expect(results).not.toBeNull();
    expect(results!.textContent).toContain("Xihu");
  });

  test("empty options shows empty", async () => {
    wrapper = mount(YdCascader, { props: { options: [] } });
    await wrapper.find("input").trigger("click");
    await nextTick();
    expect(document.body.querySelector(".yd-cascader__dropdown")).not.toBeNull();
  });

  test("click arrow indicator on option", async () => {
    wrapper = mount(YdCascader, { props: { options } });
    await wrapper.find("input").trigger("click");
    await nextTick();
    const arrow = document.body.querySelector(".yd-cascader__arrow");
    expect(arrow).not.toBeNull();
  });

  test("clearable button appears when clearable and has value", () => {
    wrapper = mount(YdCascader, { props: { options, clearable: true, modelValue: ["zj", "hz"] } });
    expect(wrapper.find(".yd-cascader__clear").exists()).toBe(true);
  });

  test("clearable button hidden when no value", () => {
    wrapper = mount(YdCascader, { props: { options, clearable: true } });
    expect(wrapper.find(".yd-cascader__clear").exists()).toBe(false);
  });

  test("clearable button hidden when clearable not set", () => {
    wrapper = mount(YdCascader, { props: { options, modelValue: ["zj"] } });
    expect(wrapper.find(".yd-cascader__clear").exists()).toBe(false);
  });

  test("clicking clear emits empty value and clear event", async () => {
    wrapper = mount(YdCascader, { props: { options, clearable: true, modelValue: ["zj", "hz"] } });
    const clearBtn = wrapper.find(".yd-cascader__clear");
    expect(clearBtn.exists()).toBe(true);
    await clearBtn.trigger("click");
    await nextTick();
    expect(wrapper.emitted("update:modelValue")![0][0]).toEqual([]);
    expect(wrapper.emitted("change")![0][0]).toEqual([]);
    expect(wrapper.emitted("clear")).toBeTruthy();
    // 受控组件：父级回写 emit 出的值后按钮才消失
    await wrapper.setProps({ modelValue: [] });
    await nextTick();
    expect(wrapper.find(".yd-cascader__clear").exists()).toBe(false);
  });

  test("clear works in multiple mode", async () => {
    wrapper = mount(YdCascader, {
      props: { options, clearable: true, multiple: true, modelValue: [["zj", "hz"]] },
    });
    const clearBtn = wrapper.find(".yd-cascader__clear");
    expect(clearBtn.exists()).toBe(true);
    await clearBtn.trigger("click");
    await nextTick();
    expect(wrapper.emitted("update:modelValue")![0][0]).toEqual([]);
  });
});
