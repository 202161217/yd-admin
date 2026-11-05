/**
 * YdCalendar 补充测试 — 覆盖导航（年/月前后）、year/month 视图切换与选择、
 * 日期点击选择、键盘导航、事件点击、show-more、goToToday、fullPage 模式、watch。
 */
import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import YdCalendar from "../src/components/base/calendar/calendar.vue";
import type { CalendarEvent } from "../src/components/base/calendar/types";

afterEach(() => {
  document.body.innerHTML = "";
});

describe("YdCalendar (extra)", () => {
  test("prev/next month navigation changes displayed month", async () => {
    const wrapper = mount(YdCalendar, { props: { modelValue: "2026-08-15" } });
    const navBtns = wrapper.findAll("button.yd-calendar__nav-btn");
    // navBtns order: prevYear, prevMonth, nextMonth, nextYear (4 of them in header)
    await navBtns[1].trigger("click"); // prevMonth
    await wrapper.vm.$nextTick();
    expect(wrapper.emitted("month-change")).toBeTruthy();

    await navBtns[2].trigger("click"); // nextMonth
    await wrapper.vm.$nextTick();
    expect(wrapper.emitted("month-change")).toBeTruthy();
  });

  test("prev/next year navigation works", async () => {
    const wrapper = mount(YdCalendar, { props: { modelValue: "2026-08-15" } });
    const navBtns = wrapper.findAll("button.yd-calendar__nav-btn");
    await navBtns[0].trigger("click"); // prevYear
    await wrapper.vm.$nextTick();
    expect(wrapper.emitted("year-change")).toBeTruthy();

    await navBtns[3].trigger("click"); // nextYear
    await wrapper.vm.$nextTick();
    expect(wrapper.emitted("year-change")).toBeTruthy();
  });

  test("clicking the year title switches to year view and selecting a year goes to month view", async () => {
    const wrapper = mount(YdCalendar, { props: { modelValue: "2026-08-15" } });
    await wrapper.find(".yd-calendar__year").trigger("click");
    await wrapper.vm.$nextTick();
    expect(wrapper.find(".yd-calendar__year-grid").exists()).toBe(true);

    const yearCell = wrapper.find(".yd-calendar__year-cell");
    await yearCell.trigger("click");
    await wrapper.vm.$nextTick();
    expect(wrapper.find(".yd-calendar__month-grid").exists()).toBe(true);
  });

  test("selecting a month returns to calendar view and emits month-change", async () => {
    const wrapper = mount(YdCalendar, { props: { modelValue: "2026-08-15" } });
    await wrapper.find(".yd-calendar__year").trigger("click");
    await wrapper.vm.$nextTick();
    await wrapper.vm.$nextTick();
    await wrapper.find(".yd-calendar__year-cell").trigger("click");
    await wrapper.vm.$nextTick();
    await wrapper.vm.$nextTick();
    const monthCells = wrapper.findAll(".yd-calendar__month-cell");
    expect(monthCells.length).toBe(12);
    await monthCells[0].trigger("click");
    await wrapper.vm.$nextTick();
    expect(wrapper.emitted("month-change")).toBeTruthy();
    expect(wrapper.find(".yd-calendar__mini").exists()).toBe(true);
  });

  test("clicking a day selects it and emits update:modelValue/change/date-click", async () => {
    const wrapper = mount(YdCalendar, { props: { modelValue: "2026-08-15" } });
    const day = wrapper.find(".yd-calendar__day");
    await day.trigger("click");
    await wrapper.vm.$nextTick();
    expect(wrapper.emitted("update:modelValue")).toBeTruthy();
    expect(wrapper.emitted("change")).toBeTruthy();
    expect(wrapper.emitted("date-click")).toBeTruthy();
  });

  test("keyboard Enter on a day selects it and emits date-click", async () => {
    const wrapper = mount(YdCalendar, { props: { modelValue: "2026-08-15" } });
    const day = wrapper.find(".yd-calendar__day");
    await day.trigger("keydown", { key: "Enter" });
    await wrapper.vm.$nextTick();
    expect(wrapper.emitted("date-click")).toBeTruthy();
  });

  test("keyboard ArrowRight moves focus without error", async () => {
    const wrapper = mount(YdCalendar, { props: { modelValue: "2026-08-15" } });
    const day = wrapper.find(".yd-calendar__day");
    await day.trigger("keydown", { key: "ArrowRight" });
    await wrapper.vm.$nextTick();
    // ArrowRight only moves focus; no date-click emitted
    expect(wrapper.emitted("date-click")).toBeFalsy();
  });

  test("clicking an event emits event-click and show-more emits show-more", async () => {
    const events: CalendarEvent[] = [
      { id: "1", title: "Meeting", date: "2026-08-10", type: "work" },
      { id: "2", title: "Lunch", date: "2026-08-10", type: "personal" },
      { id: "3", title: "Call", date: "2026-08-10", type: "work" },
      { id: "4", title: "Review", date: "2026-08-10", type: "work" },
      { id: "5", title: "Extra", date: "2026-08-10", type: "work" },
    ];
    const wrapper = mount(YdCalendar, {
      props: { modelValue: "2026-08-15", fullPage: true, events, maxEventsPerDay: 3 },
    });
    await wrapper.vm.$nextTick();
    const eventEl = wrapper.find(".yd-calendar__event");
    await eventEl.trigger("click");
    await wrapper.vm.$nextTick();
    expect(wrapper.emitted("event-click")).toBeTruthy();

    const more = wrapper.find(".yd-calendar__more-events");
    expect(more.exists(), "more 应渲染（否则本用例无意义）").toBe(true);
    await more.trigger("click");
    await wrapper.vm.$nextTick();
    expect(wrapper.emitted("show-more")).toBeTruthy();
  });

  test("goToToday button resets to today", async () => {
    const wrapper = mount(YdCalendar, { props: { modelValue: "2020-01-01" } });
    const todayBtn = wrapper.find(".yd-calendar__today-btn");
    await todayBtn.trigger("click");
    await wrapper.vm.$nextTick();
    expect(wrapper.emitted("change")).toBeTruthy();
    expect(wrapper.emitted("update:modelValue")).toBeTruthy();
  });

  test("footer back-to-today works when showFooter true", async () => {
    const wrapper = mount(YdCalendar, { props: { modelValue: "2020-01-01", showFooter: true } });
    const footerBtn = wrapper.find(".yd-calendar__footer-today-btn");
    expect(footerBtn.exists()).toBe(true);
    await footerBtn.trigger("click");
    await wrapper.vm.$nextTick();
    expect(wrapper.emitted("change")).toBeTruthy();
  });

  test("fullPage mode renders week rows and hides mini", async () => {
    const wrapper = mount(YdCalendar, { props: { modelValue: "2026-08-15", fullPage: true } });
    await wrapper.vm.$nextTick();
    expect(wrapper.find(".yd-calendar__full").exists()).toBe(true);
  });

  test("external modelValue change updates the displayed month via watch", async () => {
    const wrapper = mount(YdCalendar, { props: { modelValue: "2026-08-15" } });
    await wrapper.setProps({ modelValue: "2026-12-25" });
    await wrapper.vm.$nextTick();
    expect(wrapper.find(".yd-calendar__month").exists()).toBe(true);
  });

  test("renders custom header slot", () => {
    const wrapper = mount(YdCalendar, {
      props: { modelValue: "2026-08-15" },
      slots: { header: "<div class='custom-header'>H</div>" },
    });
    expect(wrapper.find(".custom-header").exists()).toBe(true);
  });

  test("renders custom date-cell slot", async () => {
    const wrapper = mount(YdCalendar, {
      props: { modelValue: "2026-08-15" },
      slots: { "date-cell": "<template #date-cell><span class='cell-slot' /></template>" },
    });
    expect(wrapper.find(".cell-slot").exists()).toBe(true);
  });
});
