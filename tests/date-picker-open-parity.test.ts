/**
 * 「打开面板」的三条路径必须产出一致状态。
 *
 * 缺陷形态：`visible = true` 被单独写在键盘分支里，绕过了点击路径的状态初始化。
 * 后果不是「面板没打开」，而是面板打开在**错误的月份**、已选值不高亮，
 * 此时按 Enter 确认的是「今天所在月的那一格」——静默改写消费者数据。
 *
 * 实测（修复前）：已选 `2024-03-10` 的 YdDatePicker，点击打开 + Enter 得到
 * `2024-03-10`，键盘打开 + Enter 得到 `2026-11-01`。
 */
import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdDatePicker from "../src/components/base/date-picker/date-picker.vue";
import YdDateRangePicker from "../src/components/base/date-picker/date-range-picker.vue";

afterEach(() => {
  document.body.innerHTML = "";
});

type Opener = "click" | "keydown";

async function openDatePicker(model: string, by: Opener) {
  document.body.innerHTML = "";
  const wrapper = mount(YdDatePicker, { props: { modelValue: model } });
  await nextTick();
  const input = wrapper.find("input");
  if (by === "click") await input.trigger("click");
  else await input.trigger("keydown", { key: "ArrowDown" });
  await nextTick();
  const panel = document.body.querySelector(".yd-date-picker__panel")!;
  const snapshot = {
    header: panel.querySelector(".yd-date-picker__header span")?.textContent?.trim() ?? "",
    selected: panel.querySelectorAll(".yd-date-picker__day--selected").length,
  };
  return { wrapper, input, snapshot };
}

async function openRangePicker(model: [string, string], by: Opener) {
  document.body.innerHTML = "";
  const wrapper = mount(YdDateRangePicker, { props: { modelValue: model } });
  await nextTick();
  const input = wrapper.find("input");
  if (by === "click") await input.trigger("click");
  else await input.trigger("keydown", { key: "ArrowDown" });
  await nextTick();
  const panel = document.body.querySelector(".yd-date-range__panel")!;
  return {
    wrapper,
    panel,
    snapshot: {
      headers: [...panel.querySelectorAll(".yd-date-range__header span")]
        .map((node) => node.textContent?.trim())
        .filter(Boolean),
      start: panel.querySelectorAll(".yd-date-range__day--start").length,
      end: panel.querySelectorAll(".yd-date-range__day--end").length,
      inRange: panel.querySelectorAll(".yd-date-range__day--in-range").length,
    },
  };
}

describe("YdDatePicker 打开路径一致性", () => {
  test("键盘打开与点击打开的表头/高亮一致", async () => {
    const viaClick = await openDatePicker("2024-03-10", "click");
    const clickSnapshot = { ...viaClick.snapshot };
    viaClick.wrapper.unmount();

    const viaKey = await openDatePicker("2024-03-10", "keydown");
    const keySnapshot = { ...viaKey.snapshot };
    viaKey.wrapper.unmount();

    expect(keySnapshot.header).toBe("2024年3月");
    expect(keySnapshot).toEqual(clickSnapshot);
    // 反向下限：两处都必须是「有高亮」而非「都没有」
    expect(clickSnapshot.selected).toBe(1);
  });

  test("键盘打开后按 Enter 确认的是已选值，不是今天", async () => {
    const { wrapper, input } = await openDatePicker("2024-03-10", "keydown");
    await input.trigger("keydown", { key: "Enter" });
    await nextTick();
    const emitted = wrapper.emitted("update:modelValue") as unknown[][] | undefined;
    wrapper.unmount();
    expect(emitted?.at(-1)?.[0]).toBe("2024-03-10");
  });

  test("open() 与点击打开一致（程序化入口同样要初始化）", async () => {
    document.body.innerHTML = "";
    const wrapper = mount(YdDatePicker, { props: { modelValue: "2024-03-10" } });
    await nextTick();
    (wrapper.vm as unknown as { open: () => void }).open();
    await nextTick();
    const panel = document.body.querySelector(".yd-date-picker__panel")!;
    const header = panel.querySelector(".yd-date-picker__header span")?.textContent?.trim();
    const selected = panel.querySelectorAll(".yd-date-picker__day--selected").length;
    wrapper.unmount();
    expect(header).toBe("2024年3月");
    expect(selected).toBe(1);
  });

  test("open() 在 disabled 时不打开", async () => {
    document.body.innerHTML = "";
    const wrapper = mount(YdDatePicker, { props: { disabled: true } });
    await nextTick();
    (wrapper.vm as unknown as { open: () => void }).open();
    await nextTick();
    const opened = !!document.body.querySelector(".yd-date-picker__panel");
    wrapper.unmount();
    expect(opened).toBe(false);
  });
});

describe("YdDateRangePicker 打开路径一致性", () => {
  test("键盘打开与点击打开的表头/区间高亮一致", async () => {
    const viaClick = await openRangePicker(["2024-01-01", "2024-01-31"], "click");
    const clickSnapshot = { ...viaClick.snapshot };
    viaClick.wrapper.unmount();

    const viaKey = await openRangePicker(["2024-01-01", "2024-01-31"], "keydown");
    const keySnapshot = { ...viaKey.snapshot };
    viaKey.wrapper.unmount();

    expect(keySnapshot.headers).toEqual(["2024年1月", "2024年2月"]);
    expect(keySnapshot).toEqual(clickSnapshot);
    // 反向下限：区间高亮必须真的存在，否则「两边都是 0」也会通过
    expect(clickSnapshot.inRange).toBeGreaterThan(0);
    expect(clickSnapshot.start).toBe(1);
    expect(clickSnapshot.end).toBe(2);
  });

  test("键盘打开后首次点击补的是终点，而不是覆盖已有起点", async () => {
    const { wrapper, panel } = await openRangePicker(["2024-03-10", ""], "keydown");
    // 必须点起点之后的日期：点更早的日期会走「交换起止」分支，测不出覆盖
    const days = [...panel.querySelectorAll(".yd-date-range__day:not(.yd-date-range__day--other)")];
    (days[19] as HTMLElement).click();
    await nextTick();
    const emitted = wrapper.emitted("update:modelValue") as unknown[][] | undefined;
    const payload = emitted?.at(-1)?.[0] as [string, string] | undefined;
    wrapper.unmount();
    // 起点保持 03-10，终点被补上
    expect(payload?.[0]).toBe("2024-03-10");
    expect(payload?.[1]).toBe("2024-03-20");
  });
});
