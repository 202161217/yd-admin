/**
 * 弹层角色与 idref 接线守卫（第四十三轮）。
 *
 * 四个 picker 都写了 `aria-haspopup`，但弹层自身**没有任何 role**，
 * 触发器也没有 `aria-controls`。读屏于是知道「有个弹层会开」，却找不到它、
 * 也不知道它叫什么 —— 属「声明了能力但没接通」。
 *
 * ⚠️ 所有弹层都走 `Teleport to="body"`，必须 `attachTo: document.body`（或直接查
 * `document.body`），否则 `getElementById` 在脱离的容器里返回 null。
 */
import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdDatePicker from "../src/components/base/date-picker/date-picker.vue";
import YdDateRangePicker from "../src/components/base/date-picker/date-range-picker.vue";
import YdTimePicker from "../src/components/base/time-picker/time-picker.vue";
import YdColorPicker from "../src/components/base/color-picker/color-picker.vue";

let wrapper: ReturnType<typeof mount> | undefined;

afterEach(() => {
  wrapper?.unmount();
  wrapper = undefined;
  document.body.innerHTML = "";
});

/** 弹层 div 的选择器（各自 BEM 块名不同） */
const PANEL_SELECTOR: Record<string, string> = {
  date: ".yd-date-picker__panel",
  range: ".yd-date-range__panel",
  time: ".yd-time-picker__panel",
  color: ".yd-color-picker__dropdown",
};

async function openPanel(
  comp: unknown,
  props: Record<string, unknown>,
  triggerSelector = "input",
): Promise<{ trigger: HTMLElement; panel: HTMLElement }> {
  wrapper = mount(comp as never, { props, attachTo: document.body });
  const trigger = wrapper.find(triggerSelector);
  await trigger.trigger("click");
  await nextTick();
  const key = Object.keys(PANEL_SELECTOR).find((k) =>
    document.body.querySelector(PANEL_SELECTOR[k]!),
  );
  const panel = key ? document.body.querySelector(PANEL_SELECTOR[key]!) : null;
  return {
    trigger: trigger.element as HTMLElement,
    panel: panel as HTMLElement,
  };
}

describe("picker popups carry a role, a name and a resolvable aria-controls", () => {
  test("date-picker", async () => {
    const { trigger, panel } = await openPanel(YdDatePicker, {});
    expect(panel).not.toBeNull();
    expect(panel.getAttribute("role")).toBe("dialog");
    expect(panel.getAttribute("aria-label")).toBeTruthy();

    const controls = trigger.getAttribute("aria-controls");
    expect(controls).toBeTruthy();
    expect(document.getElementById(controls!)).toBe(panel);
    expect(trigger.getAttribute("aria-expanded")).toBe("true");
  });

  test("date-range-picker", async () => {
    const { trigger, panel } = await openPanel(YdDateRangePicker, {});
    expect(panel).not.toBeNull();
    expect(panel.getAttribute("role")).toBe("dialog");
    expect(panel.getAttribute("aria-label")).toBeTruthy();
    expect(document.getElementById(trigger.getAttribute("aria-controls")!)).toBe(panel);
    // 两个翻页按钮此前是裸 `‹` / `›`，读屏只能读出符号
    const named = Array.from(panel.querySelectorAll("button")).filter(
      (b) => b.getAttribute("aria-label") || b.textContent!.trim().length > 2,
    );
    expect(named.length).toBeGreaterThanOrEqual(2);
  });

  test("time-picker columns are real listboxes with named options", async () => {
    const { trigger, panel } = await openPanel(YdTimePicker, { modelValue: "10:30:00" });
    expect(panel).not.toBeNull();
    expect(panel.getAttribute("role")).toBe("dialog");
    expect(document.getElementById(trigger.getAttribute("aria-controls")!)).toBe(panel);

    const listboxes = panel.querySelectorAll("[role='listbox']");
    expect(listboxes.length).toBe(3);
    for (const lb of Array.from(listboxes)) {
      expect(lb.getAttribute("aria-label")).toBeTruthy();
      const opts = lb.querySelectorAll("[role='option']");
      expect(opts.length).toBeGreaterThan(0);
    }
    // 时/分/秒各 24 / 60 / 60 项
    expect(listboxes[0]!.querySelectorAll("[role='option']").length).toBe(24);
    expect(listboxes[1]!.querySelectorAll("[role='option']").length).toBe(60);

    // 选中态必须落到 aria-selected，而不是只加 CSS 类
    const hourSelected = listboxes[0]!.querySelectorAll("[aria-selected='true']");
    expect(hourSelected.length).toBe(1);
    expect(hourSelected[0]!.textContent!.trim()).toBe("10");
  });

  test("time-picker hides the seconds listbox when showSeconds is false", async () => {
    const { panel } = await openPanel(YdTimePicker, { showSeconds: false });
    expect(panel.querySelectorAll("[role='listbox']").length).toBe(2);
  });

  test("color-picker dropdown is a dialog with its own id", async () => {
    const { trigger, panel } = await openPanel(
      YdColorPicker,
      { modelValue: "#ff0000" },
      "div[role='combobox']",
    );
    expect(panel).not.toBeNull();
    expect(panel.getAttribute("role")).toBe("dialog");
    expect(panel.getAttribute("aria-label")).toBeTruthy();
    expect(document.getElementById(trigger.getAttribute("aria-controls")!)).toBe(panel);
  });

  test("closing the panel removes the aria-controls reference", async () => {
    const { trigger } = await openPanel(YdDatePicker, {});
    await (wrapper!.find("input").element as HTMLElement).click();
    await nextTick();
    expect(trigger.getAttribute("aria-controls")).toBeNull();
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
  });
});
