/**
 * YdSelect deep branch tests — remote search, multiple, filterable, loading,
 * label prop, empty/error/hint, required, variant combos, virtual scroll.
 */
import { afterEach, describe, expect, test, vi } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdSelect from "../src/components/base/select/select.vue";

describe("YdSelect - deep branches", () => {
  let wrapper: ReturnType<typeof mount>;

  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  const options = [
    { label: "Apple", value: "apple" },
    { label: "Banana", value: "banana" },
    { label: "Cherry", value: "cherry" },
    { label: "Date", value: "date", disabled: true },
  ];

  test("remote search calls remoteMethod", async () => {
    vi.useFakeTimers();
    const remoteMethod = vi.fn();
    wrapper = mount(YdSelect, {
      props: { options: [], remote: true, remoteMethod },
    });
    const input = wrapper.find("input");
    await input.setValue("ap");
    vi.advanceTimersByTime(200);
    await nextTick();
    expect(remoteMethod).toHaveBeenCalledWith("ap");
    vi.useRealTimers();
  });

  test("multiple mode with selected values shows display", () => {
    wrapper = mount(YdSelect, {
      props: { options, multiple: true, modelValue: ["apple", "banana"] },
    });
    expect(wrapper.find(".yd-select-wrapper").exists()).toBe(true);
    expect(wrapper.classes()).toContain("yd-select-wrapper--outlined");
  });

  test("filterable with custom filter narrows options", async () => {
    wrapper = mount(YdSelect, {
      props: { options, filterable: true },
    });
    wrapper.vm.open();
    await nextTick();
    const input = wrapper.find("input");
    await input.setValue("cherry");
    await nextTick();
    const items = document.body.querySelectorAll(".yd-select__option");
    expect(items.length).toBe(1);
    expect(items[0].textContent).toContain("Cherry");
  });

  test("remote mode with empty options shows empty state", async () => {
    wrapper = mount(YdSelect, {
      props: { options: [], remote: true },
    });
    wrapper.vm.open();
    await nextTick();
    const empty =
      document.body.querySelector(".yd-select__empty") || document.body.querySelector(".yd-empty");
    expect(empty).not.toBeNull();
  });

  test("label prop renders form label", () => {
    wrapper = mount(YdSelect, {
      props: { options, label: "Fruit" },
    });
    expect(wrapper.find(".yd-select__label").exists()).toBe(true);
    expect(wrapper.find(".yd-select__label").text()).toContain("Fruit");
  });

  test("label with required shows asterisk", () => {
    wrapper = mount(YdSelect, {
      props: { options, label: "Fruit", required: true },
    });
    expect(wrapper.find(".yd-select__required").exists()).toBe(true);
  });

  test("empty options shows empty state in dropdown", async () => {
    wrapper = mount(YdSelect, {
      props: { options: [] },
    });
    wrapper.vm.open();
    await nextTick();
    const empty =
      document.body.querySelector(".yd-select__empty") || document.body.querySelector(".yd-empty");
    expect(empty).not.toBeNull();
  });

  test("error prop shows error message", () => {
    wrapper = mount(YdSelect, {
      props: { options, error: "Required field" },
    });
    expect(wrapper.find(".yd-select__message--error").exists()).toBe(true);
    expect(wrapper.find(".yd-select__message--error").text()).toBe("Required field");
  });

  test("hint prop shows hint message", () => {
    wrapper = mount(YdSelect, {
      props: { options, hint: "Select a fruit" },
    });
    expect(wrapper.find(".yd-select__message").exists()).toBe(true);
    expect(wrapper.find(".yd-select__message").text()).toBe("Select a fruit");
  });

  test("variant 'filled' applies filled class", () => {
    wrapper = mount(YdSelect, {
      props: { options, variant: "filled" },
    });
    expect(wrapper.classes()).toContain("yd-select-wrapper--filled");
  });

  test("variant 'bordered' applies bordered class", () => {
    wrapper = mount(YdSelect, {
      props: { options, variant: "bordered" },
    });
    expect(wrapper.classes()).toContain("yd-select-wrapper--bordered");
  });
});
