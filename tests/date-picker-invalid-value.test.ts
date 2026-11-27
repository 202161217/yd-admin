/**
 * 非法 `modelValue` 的归一化必须与 `utils/date.parseDate` 同口径。
 *
 * 两个 date 组件曾各自手写 `split("-")` + `new Date(y, m-1, d)`：越界日期被 `Date`
 * **静默归一**（`"2024-02-31"` → 3 月 2 日），面板高亮落到「2 月的 2 号」，而输入框
 * 仍显示 `2024-02-31` —— 同一组件内两处对同一字符串的解释不一致，零报错。
 * `utils/date.parseDate` 用「回读年月日」校验归一化是否发生，非法即返回 `null`，
 * `calendar.vue` 与 `use-calendar-grid` 早就在用它。
 */
import { describe, test, expect, afterEach } from "vite-plus/test";
import { mount, type VueWrapper } from "@vue/test-utils";
import { nextTick } from "vue";
import YdDatePicker from "../src/components/base/date-picker/date-picker.vue";
import YdDateRangePicker from "../src/components/base/date-picker/date-range-picker.vue";
import { parseDate } from "../src/utils/date";

let wrapper: VueWrapper | null = null;

afterEach(() => {
  wrapper?.unmount();
  wrapper = null;
  document.body.replaceChildren();
});

/** 面板走 `<Teleport to="body">`，只能从 document 取；两个组件的命名空间不同 */
function panel(ns = "yd-date-picker"): HTMLElement | null {
  return document.body.querySelector<HTMLElement>(`.${ns}__panel`);
}

function selectedDayTexts(ns = "yd-date-picker"): string[] {
  const p = panel(ns);
  if (!p) return [];
  return Array.from(p.querySelectorAll<HTMLElement>("[class*='__day']"))
    .filter((el) => (el.className || "").includes("selected"))
    .map((el) => (el.textContent || "").trim());
}

/**
 * 面板里属于**左侧当月**的日期按钮。
 *
 * range-picker 同时渲染左/右两个 `__panel-side`，同一天号会出现两次；`day--other`
 * 是补位的上/下月日期。两者都过滤掉，否则「10 日是否被禁用」会命中另一个月的 10 号。
 */
function currentMonthDays(ns: string): HTMLButtonElement[] {
  const p = panel(ns);
  if (!p) return [];
  const side = p.querySelector<HTMLElement>("[class*='__panel-side']") ?? p;
  return Array.from(side.querySelectorAll<HTMLButtonElement>("button")).filter(
    (b) => !(b.className || "").includes("--other"),
  );
}

function dayNumbers(btns: HTMLButtonElement[]): number[] {
  return btns.map((b) => Number((b.textContent || "").trim()));
}

describe("date-picker 非法 modelValue", () => {
  test("越界日期不高亮任何格子（2024-02-31）", async () => {
    wrapper = mount(YdDatePicker, {
      props: { modelValue: "2024-02-31" },
      attachTo: document.body,
    });
    await wrapper.find("input").trigger("click");
    await nextTick();
    await nextTick();

    expect(panel()).not.toBeNull();
    expect(selectedDayTexts()).toEqual([]);
  });

  test("正向对照：合法日期仍高亮对应格子（2024-02-29）", async () => {
    wrapper = mount(YdDatePicker, {
      props: { modelValue: "2024-02-29" },
      attachTo: document.body,
    });
    await wrapper.find("input").trigger("click");
    await nextTick();
    await nextTick();

    expect(selectedDayTexts()).toEqual(["29"]);
  });

  /**
   * `initPanelState` 也按 `split("-")` 取年月，但它比 `parseDate` 更宽松 ——
   * 只判 `Number.isNaN`。越界月份（13 / 0）会经 `new Date(2024, 12, i)` 静默归一到
   * 次年，网格画 2025 年 1 月而表头按**原值**渲染「2024年13月」，同一面板自相矛盾。
   */
  test("越界月份不回填年月，面板停在当前月（2024-13-01）", async () => {
    const now = new Date();
    wrapper = mount(YdDatePicker, {
      props: { modelValue: "2024-13-01" },
      attachTo: document.body,
    });
    await wrapper.find("input").trigger("click");
    await nextTick();
    await nextTick();

    const header = panel()!.querySelector(".yd-date-picker__header")!;
    const text = (header.textContent || "").replace(/\s+/g, "");
    expect(text).not.toContain("2024年13月");
    // 与「未设 modelValue」同一语义：面板停在当前月
    expect(text).toContain(`${now.getFullYear()}年${now.getMonth() + 1}月`);
  });

  test("正向对照：合法年月仍回填（2024-03-10）", async () => {
    wrapper = mount(YdDatePicker, {
      props: { modelValue: "2024-03-10" },
      attachTo: document.body,
    });
    await wrapper.find("input").trigger("click");
    await nextTick();
    await nextTick();

    const header = panel()!.querySelector(".yd-date-picker__header")!;
    expect((header.textContent || "").replace(/\s+/g, "")).toContain("2024年3月");
  });

  test("range-picker 的 min/max 越界值等价于「没有边界」", async () => {
    wrapper = mount(YdDateRangePicker, {
      props: {
        modelValue: ["2024-02-01", "2024-02-29"],
        // 两个都是越界日期：`"2024-02-31"` 归一成 3/2 会把整个 2 月判成「早于下界」，
        // `"2024-13-01"` 归一成 2025/1/1 后上界形同虚设 —— 前者是消费者可见的错值
        minDate: "2024-02-31",
        maxDate: "2024-13-01",
      } as never,
      attachTo: document.body,
    });
    await wrapper.find("input").trigger("click");
    await nextTick();
    await nextTick();

    const p = panel("yd-date-range");
    expect(p).not.toBeNull();
    // 非法边界应被 `parseDate` 判为 null ⇒ 整块面板没有任何禁用日期
    const btns = currentMonthDays("yd-date-range");
    expect(btns.length).toBeGreaterThan(0);
    expect(btns.filter((b) => b.hasAttribute("disabled"))).toEqual([]);
  });

  test("range-picker 正向对照：合法边界仍然禁用界外日期", async () => {
    wrapper = mount(YdDateRangePicker, {
      props: {
        modelValue: ["2024-02-10", "2024-02-20"],
        minDate: "2024-02-05",
        maxDate: "2024-02-25",
      } as never,
      attachTo: document.body,
    });
    await wrapper.find("input").trigger("click");
    await nextTick();
    await nextTick();

    const p = panel("yd-date-range");
    expect(p).not.toBeNull();
    const days = currentMonthDays("yd-date-range");
    const disabled = days.filter((b) => b.hasAttribute("disabled"));
    // 至少要有界外日期被禁用，否则「没有禁用」的断言在缺陷版下也会通过
    expect(disabled.length).toBeGreaterThan(0);
    expect(dayNumbers(disabled)).not.toContain(10);
    expect(dayNumbers(disabled)).not.toContain(20);
  });
});

describe("utils/date.parseDate 契约", () => {
  test("越界日期返回 null，合法日期返回本地零点", () => {
    expect(parseDate("2024-02-31")).toBeNull();
    expect(parseDate("2024-13-01")).toBeNull();
    expect(parseDate("")).toBeNull();
    const ok = parseDate("2024-02-29");
    expect(ok).not.toBeNull();
    expect(ok!.getFullYear()).toBe(2024);
    expect(ok!.getMonth()).toBe(1);
    expect(ok!.getDate()).toBe(29);
  });
});
