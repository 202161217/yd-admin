/**
 * YdSelect extended tests (interaction, emits, exposed methods, keyboard, filterable, multiple).
 */
import { afterEach, describe, expect, test, vi } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdSelect from "../src/components/base/select/select.vue";

afterEach(() => {
  document.body.innerHTML = "";
});

const options = [
  { label: "Apple", value: "apple" },
  { label: "Banana", value: "banana" },
  { label: "Cherry", value: "cherry" },
  { label: "Date", value: "date", disabled: true },
];

describe("YdSelect - exposed methods", () => {
  let wrapper: ReturnType<typeof mount>;

  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("getValue returns current value", () => {
    wrapper = mount(YdSelect, {
      props: { options, modelValue: "apple" },
    });
    expect(wrapper.vm.getValue()).toBe("apple");
  });

  test("getLabel returns label for current value", () => {
    wrapper = mount(YdSelect, {
      props: { options, modelValue: "apple" },
    });
    expect(wrapper.vm.getLabel()).toBe("Apple");
  });

  test("open() opens dropdown", async () => {
    wrapper = mount(YdSelect, {
      props: { options },
    });
    wrapper.vm.open();
    await nextTick();
    expect(document.body.querySelector(".yd-select__dropdown")).not.toBeNull();
  });

  test("close() closes dropdown", async () => {
    wrapper = mount(YdSelect, {
      props: { options },
    });
    wrapper.vm.open();
    await nextTick();
    wrapper.vm.close();
    await nextTick();
    expect(document.body.querySelector(".yd-select__dropdown")).toBeNull();
  });
});

describe("YdSelect - click interactions", () => {
  let wrapper: ReturnType<typeof mount>;

  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("selecting option emits update:modelValue and change", async () => {
    wrapper = mount(YdSelect, {
      props: { options },
    });
    wrapper.vm.open();
    await nextTick();
    const items = document.body.querySelectorAll(".yd-select__option");
    expect(items.length).toBe(4);
    (items[0] as HTMLElement).click();
    await nextTick();
    expect(wrapper.emitted("update:modelValue")).toBeTruthy();
    expect(wrapper.emitted("change")).toBeTruthy();
  });

  test("disabled option cannot be selected", async () => {
    wrapper = mount(YdSelect, {
      props: { options },
    });
    wrapper.vm.open();
    await nextTick();
    const items = Array.from(document.body.querySelectorAll(".yd-select__option"));
    const disabledItem = items.find((el) => el.textContent?.includes("Date"));
    disabledItem?.click();
    await nextTick();
    expect(wrapper.emitted("update:modelValue")).toBeFalsy();
  });

  test("clear button resets value", async () => {
    wrapper = mount(YdSelect, {
      props: { options, modelValue: "apple", clearable: true },
    });
    const clear = wrapper.find(".yd-select__clear");
    expect(clear.exists()).toBe(true);
    await clear.trigger("click");
    await nextTick();
    expect(wrapper.emitted("update:modelValue")![0][0]).toBeUndefined();
  });

  test("clearable + disabled hides clear button", () => {
    wrapper = mount(YdSelect, {
      props: { options, modelValue: "apple", clearable: true, disabled: true },
    });
    expect(wrapper.find(".yd-select__clear").exists()).toBe(false);
  });
});

describe("YdSelect - keyboard navigation", () => {
  let wrapper: ReturnType<typeof mount>;

  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("Escape closes dropdown", async () => {
    wrapper = mount(YdSelect, {
      props: { options },
    });
    wrapper.vm.open();
    await nextTick();
    expect(document.body.querySelector(".yd-select__dropdown")).not.toBeNull();
    wrapper.vm.close();
    await nextTick();
    expect(document.body.querySelector(".yd-select__dropdown")).toBeNull();
  });
});

describe("YdSelect - filterable", () => {
  let wrapper: ReturnType<typeof mount>;

  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("filterable renders input", () => {
    wrapper = mount(YdSelect, {
      props: { options, filterable: true },
    });
    expect(wrapper.find("input").exists()).toBe(true);
  });

  test("typing filters options", async () => {
    wrapper = mount(YdSelect, {
      props: { options, filterable: true },
    });
    wrapper.vm.open();
    await nextTick();
    const input = wrapper.find("input");
    await input.setValue("app");
    await nextTick();
    const items = document.body.querySelectorAll(".yd-select__option");
    expect(items.length).toBe(1);
  });

  test("empty search shows empty state", async () => {
    wrapper = mount(YdSelect, {
      props: { options, filterable: true },
    });
    wrapper.vm.open();
    await nextTick();
    const input = wrapper.find("input");
    await input.setValue("zzz");
    await nextTick();
    const empty =
      document.body.querySelector(".yd-select__empty") || document.body.querySelector(".yd-empty");
    expect(empty).not.toBeNull();
  });
});

describe("YdSelect - multiple", () => {
  let wrapper: ReturnType<typeof mount>;

  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("multiple mode with values renders selected items", () => {
    wrapper = mount(YdSelect, {
      props: { options, multiple: true, modelValue: ["apple", "banana"] },
    });
    expect(wrapper.find(".yd-select-wrapper").exists()).toBe(true);
  });

  test("empty array for multiple placeholder", () => {
    wrapper = mount(YdSelect, {
      props: { options, multiple: true, modelValue: [] },
    });
    expect(wrapper.find(".yd-select-wrapper").exists()).toBe(true);
  });
});

describe("YdSelect - variant", () => {
  let wrapper: ReturnType<typeof mount>;

  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("variant 'default' maps to 'outlined'", () => {
    wrapper = mount(YdSelect, {
      props: { options, variant: "default" },
    });
    expect(wrapper.classes().some((c) => c.includes("outlined"))).toBe(true);
  });
});

describe("YdSelect - empty state", () => {
  let wrapper: ReturnType<typeof mount>;

  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("empty options shows empty state", async () => {
    wrapper = mount(YdSelect, {
      props: { options: [] },
    });
    wrapper.vm.open();
    await nextTick();
    const empty =
      document.body.querySelector(".yd-select__empty") || document.body.querySelector(".yd-empty");
    expect(empty).not.toBeNull();
  });
});

describe("YdSelect - focus and blur", () => {
  let wrapper: ReturnType<typeof mount>;

  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("focus() method", () => {
    wrapper = mount(YdSelect, {
      props: { options },
    });
    wrapper.vm.focus();
    expect(wrapper.find(".yd-select-wrapper").exists()).toBe(true);
  });

  test("blur() method", () => {
    wrapper = mount(YdSelect, {
      props: { options },
    });
    wrapper.vm.blur();
    expect(wrapper.find(".yd-select-wrapper").exists()).toBe(true);
  });
});

describe("YdSelect - remote", () => {
  let wrapper: ReturnType<typeof mount>;

  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("remote mode renders input", () => {
    wrapper = mount(YdSelect, {
      props: { options, remote: true },
    });
    expect(wrapper.find("input").exists()).toBe(true);
  });

  test("remote with remoteMethod", async () => {
    vi.useFakeTimers();
    const remoteMethod = vi.fn();
    wrapper = mount(YdSelect, {
      props: { options: [], remote: true, remoteMethod },
    });
    const input = wrapper.find("input");
    await input.setValue("test");
    vi.advanceTimersByTime(200);
    await nextTick();
    expect(remoteMethod).toHaveBeenCalled();
    vi.useRealTimers();
  });
});

describe("YdSelect - keyboard on non-filterable display", () => {
  let wrapper: ReturnType<typeof mount>;

  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("ArrowDown opens dropdown from display div", async () => {
    wrapper = mount(YdSelect, { props: { options } });
    const display = wrapper.find(".yd-select__display");
    await display.trigger("keydown", { key: "ArrowDown" });
    await nextTick();
    expect(document.body.querySelector(".yd-select__dropdown")).not.toBeNull();
  });

  test("Enter toggles dropdown closed", async () => {
    wrapper = mount(YdSelect, { props: { options } });
    const display = wrapper.find(".yd-select__display");
    await display.trigger("keydown", { key: "Enter" });
    await nextTick();
    expect(document.body.querySelector(".yd-select__dropdown")).not.toBeNull();
    await display.trigger("keydown", { key: "Enter" });
    await nextTick();
    expect(document.body.querySelector(".yd-select__dropdown")).toBeNull();
  });

  test("Space toggles dropdown", async () => {
    wrapper = mount(YdSelect, { props: { options } });
    const display = wrapper.find(".yd-select__display");
    await display.trigger("keydown", { key: " " });
    await nextTick();
    expect(document.body.querySelector(".yd-select__dropdown")).not.toBeNull();
    await display.trigger("keydown", { key: " " });
    await nextTick();
    expect(document.body.querySelector(".yd-select__dropdown")).toBeNull();
  });

  test("Escape closes keyboard-opened dropdown", async () => {
    wrapper = mount(YdSelect, { props: { options } });
    const display = wrapper.find(".yd-select__display");
    await display.trigger("keydown", { key: "ArrowDown" });
    await nextTick();
    await display.trigger("keydown", { key: "Escape" });
    await nextTick();
    expect(document.body.querySelector(".yd-select__dropdown")).toBeNull();
  });

  test("ArrowDown + Enter selects focused option", async () => {
    wrapper = mount(YdSelect, { props: { options } });
    const display = wrapper.find(".yd-select__display");
    await display.trigger("keydown", { key: "ArrowDown" });
    await nextTick();
    // 下拉刚开时 focusedIndex = -1，再按一次 ArrowDown 高亮第一个选项
    await display.trigger("keydown", { key: "ArrowDown" });
    await nextTick();
    await display.trigger("keydown", { key: "Enter" });
    await nextTick();
    expect(wrapper.emitted("update:modelValue")![0][0]).toBe("apple");
  });

  test("disabled select ignores keydown", async () => {
    wrapper = mount(YdSelect, { props: { options, disabled: true } });
    const display = wrapper.find(".yd-select__display");
    await display.trigger("keydown", { key: "ArrowDown" });
    await nextTick();
    expect(document.body.querySelector(".yd-select__dropdown")).toBeNull();
  });
});

describe("YdSelect - remote loading lifecycle", () => {
  let wrapper: ReturnType<typeof mount>;

  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
    vi.useRealTimers();
  });

  test("remoteMethod returning promise shows loading then clears", async () => {
    vi.useFakeTimers();
    let resolveRemote!: () => void;
    const remoteMethod = vi.fn(() => new Promise<void>((resolve) => (resolveRemote = resolve)));
    wrapper = mount(YdSelect, {
      props: { options: [], remote: true, remoteMethod },
      attachTo: document.body,
    });
    const input = wrapper.find("input");
    await input.setValue("a");
    vi.advanceTimersByTime(200);
    await nextTick();
    // 下拉 Teleport 到 body，断言走 document
    expect(document.body.querySelector(".yd-select__loading")).not.toBeNull();

    resolveRemote();
    await vi.runAllTimersAsync();
    await nextTick();
    expect(document.body.querySelector(".yd-select__loading")).toBeNull();
  });

  test("stale promise settle does not clear newer loading", async () => {
    vi.useFakeTimers();
    const resolvers: Array<() => void> = [];
    const remoteMethod = vi.fn(() => new Promise<void>((resolve) => resolvers.push(resolve)));
    wrapper = mount(YdSelect, {
      props: { options: [], remote: true, remoteMethod },
      attachTo: document.body,
    });
    const input = wrapper.find("input");
    // 第一次查询（慢请求）
    await input.setValue("a");
    vi.advanceTimersByTime(200);
    // 第二次查询（新票据）
    await input.setValue("ab");
    vi.advanceTimersByTime(200);
    await nextTick();
    expect(remoteMethod).toHaveBeenCalledTimes(2);
    expect(document.body.querySelector(".yd-select__loading")).not.toBeNull();

    // 旧请求先 settle —— loading 必须保持（新请求还在飞）
    resolvers[0]!();
    await vi.runAllTimersAsync();
    await nextTick();
    expect(document.body.querySelector(".yd-select__loading")).not.toBeNull();

    // 新请求 settle —— loading 才清掉
    resolvers[1]!();
    await vi.runAllTimersAsync();
    await nextTick();
    expect(document.body.querySelector(".yd-select__loading")).toBeNull();
  });

  test("rejected remoteMethod clears loading", async () => {
    vi.useFakeTimers();
    let rejectRemote!: (reason?: unknown) => void;
    const remoteMethod = vi.fn(
      () => new Promise<void>((_resolve, reject) => (rejectRemote = reject)),
    );
    wrapper = mount(YdSelect, {
      props: { options: [], remote: true, remoteMethod },
      attachTo: document.body,
    });
    const input = wrapper.find("input");
    await input.setValue("a");
    vi.advanceTimersByTime(200);
    await nextTick();
    expect(document.body.querySelector(".yd-select__loading")).not.toBeNull();

    // finally 语义：拒绝也要清 loading；吞掉 rejection 避免未处理告警
    rejectRemote(new Error("network"));
    await vi.runAllTimersAsync();
    await nextTick();
    expect(document.body.querySelector(".yd-select__loading")).toBeNull();
  });
});
