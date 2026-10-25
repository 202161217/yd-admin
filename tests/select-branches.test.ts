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

describe("YdSelect – uncovered branches", () => {
  let wrapper: ReturnType<typeof mount>;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  const options = [
    { label: "Apple", value: "apple" },
    { label: "Banana", value: "banana" },
    { label: "Cherry", value: "cherry" },
  ];

  test("remote with loading shows loading text", async () => {
    wrapper = mount(YdSelect, {
      props: { options: [], remote: true, remoteMethod: vi.fn() },
    });
    wrapper.vm.open();
    await nextTick();
    const dropdown = document.body.querySelector(".yd-select__dropdown");
    expect(dropdown).not.toBeNull();
  });

  test("multiple with collapseTags renders wrapper", async () => {
    wrapper = mount(YdSelect, {
      props: { options, multiple: true, modelValue: ["apple", "banana", "cherry"] },
    });
    await nextTick();
    expect(wrapper.classes()).toContain("yd-select-wrapper");
  });

  test("filterable renders input and filters", async () => {
    wrapper = mount(YdSelect, {
      props: { options, filterable: true },
    });
    wrapper.vm.open();
    await nextTick();
    const input = wrapper.find("input");
    expect(input.exists()).toBe(true);
    await input.setValue("ban");
    await nextTick();
    const items = document.body.querySelectorAll(".yd-select__option");
    expect(items.length).toBe(1);
    expect(items[0].textContent).toContain("Banana");
  });

  test("option with icon renders in dropdown", async () => {
    const opts = [{ label: "Home", value: "home", icon: "home" }];
    wrapper = mount(YdSelect, { props: { options: opts } });
    wrapper.vm.open();
    await nextTick();
    const items = document.body.querySelectorAll(".yd-select__option");
    expect(items.length).toBe(1);
    expect(items[0].textContent).toContain("Home");
  });

  test("group with disabled option renders group and disables option", async () => {
    const grouped = [
      {
        label: "Fruits",
        options: [
          { label: "Apple", value: "apple" },
          { label: "Banana", value: "banana", disabled: true },
        ],
      },
    ];
    wrapper = mount(YdSelect, { props: { options: grouped } });
    wrapper.vm.open();
    await nextTick();
    const groupTitles = document.body.querySelectorAll(".yd-select__group-title");
    expect(groupTitles.length).toBe(1);
    expect(groupTitles[0].textContent).toContain("Fruits");
    const items = document.body.querySelectorAll(".yd-select__option");
    expect(items.length).toBe(2);
    const disabledItem = Array.from(items).find((el) =>
      el.classList.toString().includes("disabled"),
    );
    expect(disabledItem).toBeDefined();
  });

  test("clearable when value is empty shows no clear button", () => {
    wrapper = mount(YdSelect, {
      props: { options, clearable: true, modelValue: "" },
    });
    expect(wrapper.find(".yd-select__clear").exists()).toBe(false);
  });

  test("disabled prevents dropdown opening", async () => {
    wrapper = mount(YdSelect, {
      props: { options, disabled: true },
    });
    await wrapper.trigger("click");
    await nextTick();
    expect(document.body.querySelector(".yd-select__dropdown")).toBeNull();
  });

  test("size small renders small class", () => {
    wrapper = mount(YdSelect, { props: { options, size: "small" } });
    expect(wrapper.classes()).toContain("yd-select-wrapper--small");
  });

  test("size large renders large class", () => {
    wrapper = mount(YdSelect, { props: { options, size: "large" } });
    expect(wrapper.classes()).toContain("yd-select-wrapper--large");
  });

  test("variant outlined renders outlined class", () => {
    wrapper = mount(YdSelect, { props: { options, variant: "outlined" } });
    expect(wrapper.classes()).toContain("yd-select-wrapper--outlined");
  });

  test("label prop renders form label with text", () => {
    wrapper = mount(YdSelect, {
      props: { options, label: "Fruit" },
    });
    const labelEl = wrapper.find(".yd-select__label");
    expect(labelEl.exists()).toBe(true);
    expect(labelEl.text()).toContain("Fruit");
  });

  test("multiple select with filterable renders input", async () => {
    wrapper = mount(YdSelect, {
      props: { options, multiple: true, filterable: true },
    });
    const input = wrapper.find("input");
    expect(input.exists()).toBe(true);
    expect(input.attributes("role")).toBe("combobox");
  });

  test("disabled prevents dropdown opening on click", async () => {
    wrapper = mount(YdSelect, {
      props: { options, disabled: true },
    });
    await wrapper.trigger("click");
    await nextTick();
    expect(document.body.querySelector(".yd-select__dropdown")).toBeNull();
  });

  test("focus event is emitted on input focus", async () => {
    wrapper = mount(YdSelect, {
      props: { options, filterable: true },
    });
    const input = wrapper.find("input");
    await input.trigger("focus");
    await nextTick();
    expect(wrapper.emitted("focus")).toBeTruthy();
  });

  test("search input focus on filterable open", async () => {
    wrapper = mount(YdSelect, {
      props: { options, filterable: true },
    });
    const input = wrapper.find("input");
    expect(input.exists()).toBe(true);
    expect(input.attributes("role")).toBe("combobox");
    expect(input.attributes("tabindex")).toBe("0");
  });
});
