import { describe, test, expect, vi, afterEach } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdSelect from "../src/components/base/select/select.vue";

const flatOptions = [
  { label: "Apple", value: "apple" },
  { label: "Banana", value: "banana" },
  { label: "Cherry", value: "cherry" },
  { label: "Date", value: "date" },
  { label: "Elderberry", value: "elderberry" },
];

const groupedOptions = [
  {
    label: "Citrus",
    options: [
      { label: "Orange", value: "orange" },
      { label: "Lemon", value: "lemon" },
    ],
  },
  {
    label: "Berries",
    options: [
      { label: "Strawberry", value: "strawberry" },
      { label: "Blueberry", value: "blueberry" },
    ],
  },
];

describe("YdSelect component deep branches", () => {
  let wrapper: ReturnType<typeof mount>;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("option group rendering shows group titles", async () => {
    wrapper = mount(YdSelect, { props: { options: groupedOptions } });
    wrapper.vm.open();
    await nextTick();
    const groupTitles = document.body.querySelectorAll(".yd-select__group-title");
    expect(groupTitles.length).toBe(2);
    expect(groupTitles[0].textContent).toContain("Citrus");
    expect(groupTitles[1].textContent).toContain("Berries");
    const options = document.body.querySelectorAll(".yd-select__option");
    expect(options.length).toBe(4);
  });

  test("remote search empty state", async () => {
    wrapper = mount(YdSelect, {
      props: { options: [], remote: true },
    });
    wrapper.vm.open();
    await nextTick();
    const empty = document.body.querySelector(".yd-select__empty");
    expect(empty).not.toBeNull();
  });

  test("empty 插槽：选项为空时渲染自定义内容（文档承诺）", async () => {
    wrapper = mount(YdSelect, {
      props: { options: [], remote: true },
      slots: { empty: '<span class="custom-empty">没有数据</span>' },
    });
    wrapper.vm.open();
    await nextTick();
    const custom = document.body.querySelector(".yd-select__empty .custom-empty");
    expect(custom).not.toBeNull();
    expect(custom!.textContent).toBe("没有数据");
  });

  test("默认插槽：自定义选项内容；不传时回落 item.label（正对照）", async () => {
    wrapper = mount(YdSelect, {
      props: { options: flatOptions },
      slots: {
        default: '<span class="opt-slot">#{{ params.option.value }}</span>',
      },
    });
    wrapper.vm.open();
    await nextTick();
    const rendered = document.body.querySelectorAll(".yd-select__option .opt-slot");
    expect(rendered.length).toBe(flatOptions.length);
    expect(rendered[0]!.textContent).toBe("#apple");

    // 正对照：不带插槽时选项文案仍是 label（历史行为不变）
    wrapper.unmount();
    document.body.innerHTML = "";
    wrapper = mount(YdSelect, { props: { options: flatOptions } });
    wrapper.vm.open();
    await nextTick();
    const plain = document.body.querySelectorAll(".yd-select__option");
    expect(plain.length).toBe(flatOptions.length);
    expect(plain[0]!.textContent).toContain("Apple");
    expect(document.body.querySelector(".opt-slot")).toBeNull();
  });

  test("remote search debounce calls remoteMethod once", async () => {
    vi.useFakeTimers();
    const remoteMethod = vi.fn();
    wrapper = mount(YdSelect, {
      props: { options: [], remote: true, remoteMethod },
    });
    const input = wrapper.find("input");
    await input.setValue("a");
    await input.setValue("ab");
    await input.setValue("app");
    vi.advanceTimersByTime(150);
    await nextTick();
    expect(remoteMethod).toHaveBeenCalledTimes(1);
    expect(remoteMethod).toHaveBeenCalledWith("app");
    vi.useRealTimers();
  });

  test("multiple mode renders with placeholder when no values", async () => {
    wrapper = mount(YdSelect, {
      props: { options: flatOptions, multiple: true, placeholder: "Select fruits" },
    });
    await nextTick();
    expect(wrapper.find(".yd-select-wrapper").exists()).toBe(true);
    const display = wrapper.find(".yd-select__display");
    expect(display.exists()).toBe(true);
    expect(display.text()).toContain("Select fruits");
  });

  test("multiple mode clear resets to empty array", async () => {
    wrapper = mount(YdSelect, {
      props: { options: flatOptions, multiple: true, modelValue: ["apple", "banana"] },
    });
    await nextTick();
    wrapper.vm.open();
    await nextTick();
    wrapper.vm.close();
    await nextTick();
    await wrapper.setProps({ modelValue: [] });
    await nextTick();
    expect(wrapper.emitted("update:modelValue")).toBeFalsy();
  });

  test("filterable input exists with role combobox", async () => {
    wrapper = mount(YdSelect, {
      props: { options: flatOptions, filterable: true },
    });
    const input = wrapper.find("input");
    expect(input.exists()).toBe(true);
    expect(input.attributes("role")).toBe("combobox");
    expect(input.attributes("tabindex")).toBe("0");
  });

  test("filterable input shows aria-expanded when open", async () => {
    wrapper = mount(YdSelect, {
      props: { options: flatOptions, filterable: true },
    });
    const input = wrapper.find("input");
    expect(input.attributes("aria-expanded")).toBe("false");
    wrapper.vm.open();
    await nextTick();
    expect(input.attributes("aria-expanded")).toBe("true");
  });

  test("custom label in options renders correctly", async () => {
    const customOptions = [
      { label: "Custom Label A", value: "a" },
      { label: "Custom Label B", value: "b" },
    ];
    wrapper = mount(YdSelect, { props: { options: customOptions, modelValue: "a" } });
    wrapper.vm.open();
    await nextTick();
    const items = document.body.querySelectorAll(".yd-select__option");
    expect(items[0].textContent).toContain("Custom Label A");
    expect(items[1].textContent).toContain("Custom Label B");
  });

  test("selected option shows check mark and active class", async () => {
    wrapper = mount(YdSelect, {
      props: { options: flatOptions, modelValue: "cherry" },
    });
    wrapper.vm.open();
    await nextTick();
    const items = document.body.querySelectorAll(".yd-select__option");
    const cherryItem = Array.from(items).find((el) => el.textContent?.includes("Cherry"));
    expect(cherryItem).toBeDefined();
    const check = cherryItem!.querySelector(".yd-select__check");
    expect(check).not.toBeNull();
    expect(check!.textContent).toBe("\u2713");
    expect(cherryItem!.classList.toString()).toContain("active");
  });

  test("keyboard navigation with filterable arrow keys", async () => {
    wrapper = mount(YdSelect, {
      props: { options: flatOptions, filterable: true },
    });
    const input = wrapper.find("input");
    await input.trigger("keydown", { key: "ArrowDown" });
    await nextTick();
    expect(document.body.querySelector(".yd-select__dropdown")).not.toBeNull();
    await input.trigger("keydown", { key: "ArrowDown" });
    await nextTick();
    const focused = document.body.querySelector(".yd-select__option--focused");
    expect(focused).not.toBeNull();
    expect(focused!.textContent).toContain("Apple");
  });

  test("keyboard Enter selects focused option", async () => {
    wrapper = mount(YdSelect, {
      props: { options: flatOptions, filterable: true },
    });
    const input = wrapper.find("input");
    await input.trigger("keydown", { key: "ArrowDown" });
    await nextTick();
    await input.trigger("keydown", { key: "ArrowDown" });
    await nextTick();
    await input.trigger("keydown", { key: "Enter" });
    await nextTick();
    expect(wrapper.emitted("update:modelValue")).toBeTruthy();
    expect(wrapper.emitted("update:modelValue")![0][0]).toBe("apple");
  });

  test("keyboard Escape closes dropdown", async () => {
    wrapper = mount(YdSelect, {
      props: { options: flatOptions, filterable: true },
    });
    const input = wrapper.find("input");
    wrapper.vm.open();
    await nextTick();
    expect(document.body.querySelector(".yd-select__dropdown")).not.toBeNull();
    await input.trigger("keydown", { key: "Escape" });
    await nextTick();
    expect(document.body.querySelector(".yd-select__dropdown")).toBeNull();
  });

  test("keyboard Tab closes dropdown", async () => {
    wrapper = mount(YdSelect, {
      props: { options: flatOptions, filterable: true },
    });
    const input = wrapper.find("input");
    wrapper.vm.open();
    await nextTick();
    expect(document.body.querySelector(".yd-select__dropdown")).not.toBeNull();
    await input.trigger("keydown", { key: "Tab" });
    await nextTick();
    expect(document.body.querySelector(".yd-select__dropdown")).toBeNull();
  });

  test("no matching filter results shows empty state", async () => {
    wrapper = mount(YdSelect, {
      props: { options: flatOptions, filterable: true },
    });
    wrapper.vm.open();
    await nextTick();
    const input = wrapper.find("input");
    await input.setValue("zzzzz");
    await nextTick();
    const empty = document.body.querySelector(".yd-select__empty");
    expect(empty).not.toBeNull();
  });

  test("size prop small applies small class", () => {
    wrapper = mount(YdSelect, {
      props: { options: flatOptions, size: "small" },
    });
    expect(wrapper.classes()).toContain("yd-select-wrapper--small");
  });

  test("size prop large applies large class", () => {
    wrapper = mount(YdSelect, {
      props: { options: flatOptions, size: "large" },
    });
    expect(wrapper.classes()).toContain("yd-select-wrapper--large");
  });

  test("variant bordered applies bordered class", () => {
    wrapper = mount(YdSelect, {
      props: { options: flatOptions, variant: "bordered" },
    });
    expect(wrapper.classes()).toContain("yd-select-wrapper--bordered");
  });

  test("variant filled applies filled class", () => {
    wrapper = mount(YdSelect, {
      props: { options: flatOptions, variant: "filled" },
    });
    expect(wrapper.classes()).toContain("yd-select-wrapper--filled");
  });

  test("loading state in dropdown when remote fetching", async () => {
    wrapper = mount(YdSelect, {
      props: {
        options: [],
        remote: true,
        remoteMethod: vi.fn(),
      },
    });
    wrapper.vm.open();
    await nextTick();
    const dropdown = document.body.querySelector(".yd-select__dropdown");
    expect(dropdown).not.toBeNull();
  });

  test("disabled select prevents opening", async () => {
    wrapper = mount(YdSelect, {
      props: { options: flatOptions, disabled: true },
    });
    await wrapper.trigger("click");
    await nextTick();
    expect(document.body.querySelector(".yd-select__dropdown")).toBeNull();
  });

  test("placeholder renders when no value selected", () => {
    wrapper = mount(YdSelect, {
      props: { options: flatOptions, placeholder: "Pick a fruit" },
    });
    const display = wrapper.find(".yd-select__display");
    expect(display.exists()).toBe(true);
    expect(display.text()).toContain("Pick a fruit");
  });

  test("filterable filters grouped options correctly", async () => {
    wrapper = mount(YdSelect, {
      props: { options: groupedOptions, filterable: true },
    });
    wrapper.vm.open();
    await nextTick();
    const input = wrapper.find("input");
    await input.setValue("Straw");
    await nextTick();
    const options = document.body.querySelectorAll(".yd-select__option");
    expect(options.length).toBe(1);
    expect(options[0].textContent).toContain("Strawberry");
  });

  test("filterable search emits search event with query", async () => {
    wrapper = mount(YdSelect, {
      props: { options: flatOptions, filterable: true },
    });
    wrapper.vm.open();
    await nextTick();
    const input = wrapper.find("input");
    await input.setValue("Apple");
    await nextTick();
    expect(wrapper.emitted("search")).toBeTruthy();
    expect(wrapper.emitted("search")![0][0]).toBe("Apple");
  });

  test("selected value renders in display when not multiple", async () => {
    wrapper = mount(YdSelect, {
      props: { options: flatOptions, modelValue: "cherry" },
    });
    await nextTick();
    expect(wrapper.vm.getValue()).toBe("cherry");
    expect(wrapper.vm.getLabel()).toBe("Cherry");
  });

  test("getLabel joins labels in multiple mode", async () => {
    wrapper = mount(YdSelect, {
      props: { options: flatOptions, modelValue: ["apple", "cherry"], multiple: true },
    });
    await nextTick();
    expect(wrapper.vm.getValue()).toEqual(["apple", "cherry"]);
    expect(wrapper.vm.getLabel()).toBe("Apple, Cherry");
  });

  test("dropdown renders in document body when open", async () => {
    wrapper = mount(YdSelect, {
      props: { options: flatOptions },
    });
    wrapper.vm.open();
    await nextTick();
    await nextTick();
    const dropdown = document.body.querySelector(".yd-select__dropdown");
    expect(dropdown).not.toBeNull();
  });

  test("list has role listbox and max-height", async () => {
    wrapper = mount(YdSelect, {
      props: { options: flatOptions, dropdownHeight: 200 },
    });
    wrapper.vm.open();
    await nextTick();
    const list = document.body.querySelector(".yd-select__list");
    expect(list).not.toBeNull();
    expect(list!.getAttribute("role")).toBe("listbox");
    expect(list!.getAttribute("style")).toContain("200");
  });

  test("option has role option and aria-selected", async () => {
    wrapper = mount(YdSelect, {
      props: { options: flatOptions, modelValue: "banana" },
    });
    wrapper.vm.open();
    await nextTick();
    const items = document.body.querySelectorAll(".yd-select__option");
    expect(items[0].getAttribute("role")).toBe("option");
    expect(items[0].getAttribute("aria-selected")).toBe("false");
    expect(items[1].getAttribute("aria-selected")).toBe("true");
  });

  test("remote mode with search emits search event", async () => {
    wrapper = mount(YdSelect, {
      props: { options: flatOptions, remote: true },
    });
    wrapper.vm.open();
    await nextTick();
    const input = wrapper.find("input");
    await input.setValue("test");
    await nextTick();
    expect(wrapper.emitted("search")).toBeTruthy();
  });
});
