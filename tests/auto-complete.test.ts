/**
 * YdAutoComplete auto-complete component tests.
 */
import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdAutoComplete from "../src/components/base/auto-complete/auto-complete.vue";

afterEach(() => {
  document.body.innerHTML = "";
});

describe("YdAutoComplete", () => {
  const options = [
    { label: "Apple", value: "apple" },
    { label: "Banana", value: "banana" },
    { label: "Cherry", value: "cherry" },
  ];

  let wrapper: ReturnType<typeof mount>;

  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("renders input", () => {
    wrapper = mount(YdAutoComplete, { props: { options } });
    expect(wrapper.find("input").exists()).toBe(true);
  });

  test("placeholder applies", () => {
    wrapper = mount(YdAutoComplete, {
      props: { options, placeholder: "Search..." },
    });
    expect(wrapper.find("input").attributes("placeholder")).toBe("Search...");
  });

  test("disabled applies", () => {
    wrapper = mount(YdAutoComplete, {
      props: { options, disabled: true },
    });
    expect(wrapper.find("input").attributes("disabled")).toBeDefined();
  });

  test("focus opens dropdown with all options", async () => {
    wrapper = mount(YdAutoComplete, { props: { options } });
    await wrapper.find("input").trigger("focus");
    await nextTick();
    const dropdown = document.body.querySelector("[role='listbox']");
    expect(dropdown).not.toBeNull();
    expect(dropdown!.querySelectorAll("[role='option']").length).toBe(3);
  });

  test("input filters options", async () => {
    wrapper = mount(YdAutoComplete, { props: { options } });
    await wrapper.find("input").trigger("focus");
    await nextTick();
    const input = wrapper.find("input");
    await input.setValue("app");
    await nextTick();
    const dropdown = document.body.querySelector("[role='listbox']");
    expect(dropdown!.querySelectorAll("[role='option']").length).toBe(1);
    expect(dropdown!.textContent).toContain("Apple");
  });

  test("selecting option emits update:modelValue and select", async () => {
    wrapper = mount(YdAutoComplete, { props: { options } });
    await wrapper.find("input").trigger("focus");
    await nextTick();
    const dropdown = document.body.querySelector("[role='listbox']");
    const firstOpt = dropdown!.querySelector("[role='option']")!;
    (firstOpt as HTMLElement).click();
    await nextTick();
    expect(wrapper.emitted("select")![0]).toEqual([{ label: "Apple", value: "apple" }]);
    expect(wrapper.emitted("update:modelValue")![0]).toEqual(["Apple"]);
  });

  test("no options when empty input and no options", async () => {
    wrapper = mount(YdAutoComplete, { props: { options: [] } });
    await wrapper.find("input").trigger("focus");
    await nextTick();
    expect(document.body.querySelector("[role='listbox']")).toBeNull();
  });

  test("modelValue syncs to input", () => {
    wrapper = mount(YdAutoComplete, {
      props: { options, modelValue: "Banana" },
    });
    expect((wrapper.find("input").element as HTMLInputElement).value).toBe("Banana");
  });
});
