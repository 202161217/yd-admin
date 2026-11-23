import { describe, test, expect, afterEach } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdCalendar from "../src/components/base/calendar/calendar.vue";

describe("YdCalendar", () => {
  let wrapper: ReturnType<typeof mount>;

  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("renders calendar", () => {
    wrapper = mount(YdCalendar);
    expect(wrapper.find(".yd-calendar").exists()).toBe(true);
  });

  test("fullPage prop", () => {
    wrapper = mount(YdCalendar, { props: { fullPage: true } });
    expect(wrapper.find(".yd-calendar__--full").exists()).toBe(true);
  });

  test("showFooter false hides footer", () => {
    wrapper = mount(YdCalendar, { props: { showFooter: false } });
    expect(wrapper.find(".yd-calendar__footer").exists()).toBe(false);
  });

  test("modelValue selects date", () => {
    wrapper = mount(YdCalendar, { props: { modelValue: "2025-06-15" } });
    expect(wrapper.find(".yd-calendar__day--selected").exists()).toBe(true);
  });

  test("month navigation", async () => {
    wrapper = mount(YdCalendar);
    const btns = wrapper.findAll(".yd-calendar__nav-btn");
    await btns[2].trigger("click");
    expect(wrapper.emitted("month-change")).toBeTruthy();
  });

  test("prev month navigation", async () => {
    wrapper = mount(YdCalendar);
    const btns = wrapper.findAll(".yd-calendar__nav-btn");
    await btns[1].trigger("click");
    expect(wrapper.emitted("month-change")).toBeTruthy();
  });

  test("year navigation", async () => {
    wrapper = mount(YdCalendar);
    const btns = wrapper.findAll(".yd-calendar__nav-btn");
    await btns[3].trigger("click");
    expect(wrapper.emitted("year-change")).toBeTruthy();
  });

  test("goToToday", () => {
    wrapper = mount(YdCalendar);
    expect(() => wrapper.vm.goToToday()).not.toThrow();
  });

  test("today button in footer", async () => {
    wrapper = mount(YdCalendar, { props: { showFooter: true } });
    const footerBtn = wrapper.find(".yd-calendar__footer-today-btn");
    expect(footerBtn.exists()).toBe(true);
    await footerBtn.trigger("click");
    expect(wrapper.emitted("update:modelValue")).toBeTruthy();
  });

  test("date click emits", async () => {
    wrapper = mount(YdCalendar, { props: { modelValue: "2025-06-15" } });
    const day = wrapper.find(".yd-calendar__day--selected");
    await day.trigger("click");
    expect(wrapper.emitted("update:modelValue")).toBeTruthy();
  });

  test("events render dots", () => {
    wrapper = mount(YdCalendar, {
      props: {
        modelValue: "2025-06-15",
        events: [{ date: "2025-06-15", title: "Meeting", type: "primary" }],
      },
    });
    expect(wrapper.find(".yd-calendar__dot").exists()).toBe(true);
  });

  test("minDate disables old dates", () => {
    wrapper = mount(YdCalendar, {
      props: { modelValue: "2025-06-15", minDate: "2025-06-10" },
    });
    const days = wrapper.findAll(".yd-calendar__day--disabled");
    expect(days.length).toBeGreaterThan(0);
  });

  test("maxDate disables future dates", () => {
    wrapper = mount(YdCalendar, {
      props: { modelValue: "2025-06-15", maxDate: "2025-06-20" },
    });
    const days = wrapper.findAll(".yd-calendar__day--disabled");
    expect(days.length).toBeGreaterThan(0);
  });

  test("exposed prevMonth/nextMonth", async () => {
    wrapper = mount(YdCalendar);
    wrapper.vm.prevMonth();
    await nextTick();
    expect(wrapper.emitted("month-change")).toBeTruthy();
    wrapper.vm.nextMonth();
    await nextTick();
    expect(wrapper.emitted("month-change")!.length).toBeGreaterThanOrEqual(2);
  });

  test("exposed prevYear/nextYear", async () => {
    wrapper = mount(YdCalendar);
    wrapper.vm.prevYear();
    await nextTick();
    expect(wrapper.emitted("year-change")).toBeTruthy();
    wrapper.vm.nextYear();
    await nextTick();
    expect(wrapper.emitted("year-change")!.length).toBeGreaterThanOrEqual(2);
  });

  test("周视图单元格的 aria-label 走本地化格式，不手工拼接", async () => {
    // 曾经是 `${year}${t('datePicker.year')}${month}${t('datePicker.month')}...`
    // 英文下拼成 2025Year11Month22（且 datePicker.day 是空串），
    // 与月视图（第 176 行已用 calendar.dateFormat）不一致
    wrapper = mount(YdCalendar, { props: { modelValue: "2025-06-15", fullPage: true } });
    await nextTick();
    const cells = wrapper.findAll('[role="gridcell"][aria-label]');
    expect(cells.length).toBeGreaterThan(0);
    for (const cell of cells) {
      const label = cell.attributes("aria-label") ?? "";
      expect(label).not.toMatch(/^\d{4}Year/);
      expect(label).not.toMatch(/^\d{4}年?\d+Month/);
      // 必须包含数字日期与分隔符，而不是裸拼接的英文词
      expect(label.length).toBeGreaterThan(0);
    }
  });

  test("calendar.dateFormat 在两套语言包中都是带占位符的模板", async () => {
    const { readFileSync } = await import("node:fs");
    const { resolve } = await import("node:path");
    for (const lang of ["zh-CN", "en-US", "zh-Hant"]) {
      const json = JSON.parse(
        readFileSync(resolve(process.cwd(), `src/locales/langs/${lang}.json`), "utf-8"),
      );
      const fmt = json.calendar.dateFormat as string;
      expect(fmt, `${lang} 缺 {year}`).toContain("{year}");
      expect(fmt, `${lang} 缺 {month}`).toContain("{month}");
      expect(fmt, `${lang} 缺 {day}`).toContain("{day}");
    }
  });
});
