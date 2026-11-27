import { describe, test, expect, beforeEach, afterEach } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import type { VueWrapper } from "@vue/test-utils";
import { nextTick } from "vue";
import YdDatePicker from "../src/components/base/date-picker/date-picker.vue";

/**
 * 切月后游标必须仍落在可聚焦格上。
 *
 * `focusedDate` 是 42 格下标，网格随年月整体重建，旧下标会指向填充格
 * （`:disabled` + `tabindex="-1"`）。修复前实测（2026-11-26，modelValue 2024-09-01）：
 *   打开 → 点「上个月」：tabindex0=0 / focused=0，Enter 不 emit；
 *   打开 → 年视图选 2024 → 月视图选 6 月：tabindex0=0 / focused=0，Enter 不 emit。
 * 零个 tabbable 时整块网格键盘不可达，且控制台无任何输出。
 */
describe("date-picker cursor after month change", () => {
  let wrapper: VueWrapper | undefined;

  beforeEach(() => {
    document.body.innerHTML = "";
  });

  afterEach(() => {
    wrapper?.unmount();
    wrapper = undefined;
    document.body.innerHTML = "";
  });

  const days = () =>
    Array.from(document.body.querySelectorAll<HTMLElement>(".yd-date-picker__day"));
  const tabbable = () => days().filter((d) => d.getAttribute("tabindex") === "0");
  const focusedDays = () => document.body.querySelectorAll(".yd-date-picker__day--focused");
  const headerText = () =>
    document.body.querySelector(".yd-date-picker__header span")?.textContent?.trim();

  const open = async (modelValue: string) => {
    wrapper = mount(YdDatePicker, { props: { modelValue }, attachTo: document.body });
    await wrapper.find("input").trigger("click");
    await nextTick();
  };

  const pressEnter = async () => {
    await wrapper!.find("input").trigger("keydown", { key: "Enter" });
    await nextTick();
  };

  const expectSingleCursor = () => {
    const cells = tabbable();
    expect(cells).toHaveLength(1);
    expect(cells[0]!.hasAttribute("disabled")).toBe(false);
    expect(focusedDays()).toHaveLength(1);
  };

  test("header prev-month button keeps a tabbable cursor", async () => {
    await open("2024-09-01");
    expectSingleCursor();

    (document.body.querySelector(".yd-date-picker__header button") as HTMLElement).click();
    await nextTick();

    expect(headerText()).toBe("2024年8月");
    expectSingleCursor();

    await pressEnter();
    expect(wrapper!.emitted("update:modelValue")).toEqual([["2024-08-01"]]);
  });

  test("header next-month button keeps a tabbable cursor", async () => {
    await open("2024-09-01");
    const buttons = document.body.querySelectorAll<HTMLElement>(".yd-date-picker__header button");
    buttons[1]!.click();
    await nextTick();

    expect(headerText()).toBe("2024年10月");
    expectSingleCursor();

    await pressEnter();
    expect(wrapper!.emitted("update:modelValue")).toEqual([["2024-10-01"]]);
  });

  test("month view selection keeps a tabbable cursor", async () => {
    await open("2024-09-01");

    (document.body.querySelector(".yd-date-picker__header span") as HTMLElement).click();
    await nextTick();
    const yearOption = Array.from(
      document.body.querySelectorAll<HTMLElement>('[role="option"]'),
    ).find((y) => y.textContent?.trim() === "2024");
    yearOption!.click();
    await nextTick();
    Array.from(document.body.querySelectorAll<HTMLElement>('[role="option"]'))[5]!.click();
    await nextTick();

    expect(headerText()).toBe("2024年6月");
    expectSingleCursor();

    await pressEnter();
    expect(wrapper!.emitted("update:modelValue")).toEqual([["2024-06-01"]]);
  });

  test("arrow keys keep the exact cursor across a month boundary", async () => {
    await open("2024-03-01");
    for (let i = 0; i < 6; i++) {
      await wrapper!.find("input").trigger("keydown", { key: "ArrowLeft" });
      await nextTick();
    }

    expect(headerText()).toBe("2024年2月");
    expectSingleCursor();
    // 不能退化成「复位到当月 1 日」：跨月应由移动本身精确定位到 2 月 24 日
    expect(tabbable()[0]!.textContent?.trim()).toBe("24");

    await pressEnter();
    expect(wrapper!.emitted("update:modelValue")).toEqual([["2024-02-24"]]);
  });
});
