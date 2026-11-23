/**
 * 三个选择器共享同一套「单 Tab 停靠点」契约（第四十八轮）。
 *
 * 触发器只应有一个 Tab 停靠点。`date-range-picker` 的根 `<div>` 曾同时带
 * `tabindex="0"` 与 `@keydown`，而它内部的 `<input role="combobox">` 本身
 * 也可聚焦 —— Tab 键要在同一个控件上按两次才能过去，且第一次停在的
 * 是一个**无角色、无名称**的 div 上（读屏念不出任何东西）。
 *
 * 同族的 `date-picker` / `time-picker` 根 div 都没有 tabindex，这就是漂移。
 */
import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdDatePicker from "../src/components/base/date-picker/date-picker.vue";
import YdDateRangePicker from "../src/components/base/date-picker/date-range-picker.vue";
import YdTimePicker from "../src/components/base/time-picker/time-picker.vue";

let wrapper: ReturnType<typeof mount> | undefined;

afterEach(() => {
  wrapper?.unmount();
  wrapper = undefined;
  document.body.innerHTML = "";
});

/** 与 useFocusTrap 同源的判定口径 */
const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

function tabStopsIn(rootSelector: string): HTMLElement[] {
  return Array.from(document.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) =>
    el.closest(rootSelector),
  );
}

describe.each([
  ["date-picker", YdDatePicker, ".yd-date-picker", { modelValue: "" }],
  ["time-picker", YdTimePicker, ".yd-time-picker", { modelValue: "" }],
  ["date-range-picker", YdDateRangePicker, ".yd-date-range", { modelValue: ["", ""] }],
] as const)("%s 只有一个 Tab 停靠点", (name, component, rootClass, props) => {
  test("触发器内只有 input 可 Tab 到达", async () => {
    wrapper = mount(component as never, { props: props as never, attachTo: document.body });
    await nextTick();

    const stops = tabStopsIn(rootClass);
    expect(stops.length, `${name} 应当只有一个停靠点`).toBe(1);
    expect(stops[0]!.tagName).toBe("INPUT");
    expect(stops[0]!.getAttribute("role")).toBe("combobox");
  });

  test("根容器没有裸 tabindex（不产生无角色停靠点）", async () => {
    wrapper = mount(component as never, { props: props as never, attachTo: document.body });
    await nextTick();

    const root = document.querySelector<HTMLElement>(rootClass);
    expect(root, "root must render").not.toBeNull();
    expect(root!.hasAttribute("tabindex"), "触发器的根 div 不应可聚焦 —— 焦点属于 combobox").toBe(
      false,
    );
  });
});

describe("date-range-picker 的交互在 input 上仍然可用", () => {
  test("点击 input 打开面板，再点关闭", async () => {
    wrapper = mount(YdDateRangePicker, {
      props: { modelValue: ["", ""] },
      attachTo: document.body,
    });
    await nextTick();

    const input = document.querySelector<HTMLInputElement>(".yd-date-range__input")!;
    input.click();
    await nextTick();
    expect(document.body.querySelector(".yd-date-range__panel"), "点击应打开面板").not.toBeNull();

    input.click();
    await nextTick();
    expect(document.body.querySelector(".yd-date-range__panel"), "再点应关闭").toBeNull();
  });

  test("ArrowDown 打开面板、Escape 关闭（键盘挂在 input 上）", async () => {
    wrapper = mount(YdDateRangePicker, {
      props: { modelValue: ["", ""] },
      attachTo: document.body,
    });
    await nextTick();

    const input = document.querySelector<HTMLInputElement>(".yd-date-range__input")!;
    input.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }));
    await nextTick();
    expect(document.body.querySelector(".yd-date-range__panel"), "ArrowDown 应打开").not.toBeNull();

    input.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    await nextTick();
    expect(document.body.querySelector(".yd-date-range__panel"), "Escape 应关闭").toBeNull();
  });

  test("点击日历图标也能打开", async () => {
    wrapper = mount(YdDateRangePicker, {
      props: { modelValue: ["", ""] },
      attachTo: document.body,
    });
    await nextTick();

    const icon = document.querySelector<HTMLElement>(".yd-date-range .yd-icon");
    expect(icon, "icon must render").not.toBeNull();
    icon!.click();
    await nextTick();
    expect(document.body.querySelector(".yd-date-range__panel")).not.toBeNull();
  });

  test("禁用时点击不打开", async () => {
    wrapper = mount(YdDateRangePicker, {
      props: { modelValue: ["", ""], disabled: true },
      attachTo: document.body,
    });
    await nextTick();

    const root = document.querySelector<HTMLElement>(".yd-date-range")!;
    root.click();
    await nextTick();
    expect(document.body.querySelector(".yd-date-range__panel")).toBeNull();
  });
});
