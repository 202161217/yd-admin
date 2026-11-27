/**
 * YdDateRangePicker —— 补白格（非本月日期）的端点标记必须与前导格同源。
 *
 * `buildCalendarDays` 生成 42 格：上月补白 + 本月 + 下月补白。三处对
 * `isStart` / `isEnd` 的判定此前不一致 —— 前导格正常比对，**尾随格硬编码 false**。
 *
 * 后果：右面板显示 2024-03、区间终点为 2024-04-02 时，4 月 2 日正是 3 月网格的
 * 尾随格 —— 它既没有 `--end` 高亮，也不带 `aria-selected="true"`，而同一格的
 * `inRange` 是正常算的。视觉用户与读屏用户都被告知「区间在 3 月就结束了」。
 *
 * 补白格被 `:disabled="!day.current"` 禁用，用户点不到它，所以它不会成为**新**端点 ——
 * 但已选端点（来自 `v-model`）完全可能落在那里。
 */
import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdDateRangePicker from "../src/components/base/date-picker/date-range-picker.vue";

describe("YdDateRangePicker – padding cells keep endpoint markers", () => {
  const wrappers: ReturnType<typeof mount>[] = [];

  afterEach(() => {
    wrappers.splice(0).forEach((w) => w.unmount());
    document.body.innerHTML = "";
  });

  async function openWithRange(start: string, end: string) {
    const wrapper = mount(YdDateRangePicker, {
      props: { modelValue: [start, end] },
      attachTo: document.body,
    });
    wrappers.push(wrapper);
    const trigger = wrapper.find("[role='combobox'], .yd-date-range__control");
    expect(trigger.exists()).toBe(true);
    await trigger.trigger("click");
    await nextTick();
    await new Promise((r) => setTimeout(r, 120));
    return wrapper;
  }

  function paddingCells() {
    return Array.from(
      document.body.querySelectorAll(".yd-date-range__day--other"),
    ) as HTMLElement[];
  }

  test("the trailing padding cell carries the end marker", async () => {
    await openWithRange("2024-03-10", "2024-04-02");
    const cells = paddingCells();
    // 反向前置：必须真的有补白格，否则后续断言会空跑通过
    expect(cells.length).toBeGreaterThan(10);

    const marked = cells.filter((el) => /--start|--end/.test(el.className));
    expect(marked.length).toBe(1);
    expect(marked[0]!.className).toContain("--end");
    expect(marked[0]!.getAttribute("aria-selected")).toBe("true");
  });

  test("the leading padding cell carries the start marker (unchanged)", async () => {
    await openWithRange("2024-02-28", "2024-03-10");
    const cells = paddingCells();
    expect(cells.length).toBeGreaterThan(10);

    const marked = cells.filter((el) => /--start|--end/.test(el.className));
    expect(marked.length).toBe(1);
    expect(marked[0]!.className).toContain("--start");
    expect(marked[0]!.getAttribute("aria-selected")).toBe("true");
  });

  test("in-range padding cells carry neither endpoint class", async () => {
    // 区间跨月：3 月网格里 4 月的补白格若落在区间内，应只有 inRange、不带端点标记
    await openWithRange("2024-03-28", "2024-04-10");
    const cells = paddingCells();
    const marked = cells.filter((el) => /--start|--end/.test(el.className));
    // 端点 4-10 在 3 月网格之外（不在尾随格里）⇒ 理应一个都不标
    expect(marked.length).toBe(0);
  });
});
