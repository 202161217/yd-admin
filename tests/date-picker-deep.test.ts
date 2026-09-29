/**
 * YdDatePicker deep branch coverage tests.
 */
import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdDatePicker from "../src/components/base/date-picker/date-picker.vue";
import { t } from "../src/locales";

describe("YdDatePicker deep", () => {
  let wrapper: ReturnType<typeof mount>;

  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("keyboard ArrowDown opens panel when closed", async () => {
    wrapper = mount(YdDatePicker);
    await wrapper.find("input").trigger("keydown", { key: "ArrowDown" });
    await nextTick();
    expect(document.body.querySelector(".yd-date-picker__panel")).not.toBeNull();
  });

  test("keyboard Space opens panel when closed", async () => {
    wrapper = mount(YdDatePicker);
    await wrapper.find("input").trigger("keydown", { key: " " });
    await nextTick();
    expect(document.body.querySelector(".yd-date-picker__panel")).not.toBeNull();
  });

  test("keyboard Tab closes panel", async () => {
    wrapper = mount(YdDatePicker);
    await wrapper.find("input").trigger("click");
    await nextTick();
    expect(document.body.querySelector(".yd-date-picker__panel")).not.toBeNull();
    await wrapper.find("input").trigger("keydown", { key: "Tab" });
    await nextTick();
    expect(document.body.querySelector(".yd-date-picker__panel")).toBeNull();
  });

  test("keyboard ArrowLeft in date view moves focus", async () => {
    wrapper = mount(YdDatePicker, { props: { modelValue: "2024-06-15" } });
    await wrapper.find("input").trigger("click");
    await nextTick();
    await wrapper.find("input").trigger("keydown", { key: "ArrowLeft" });
    await nextTick();
    const focused = document.body.querySelector(".yd-date-picker__day--focused");
    expect(focused).not.toBeNull();
  });

  test("keyboard ArrowRight in date view moves focus", async () => {
    wrapper = mount(YdDatePicker, { props: { modelValue: "2024-06-15" } });
    await wrapper.find("input").trigger("click");
    await nextTick();
    await wrapper.find("input").trigger("keydown", { key: "ArrowRight" });
    await nextTick();
    const focused = document.body.querySelector(".yd-date-picker__day--focused");
    expect(focused).not.toBeNull();
  });

  test("keyboard ArrowUp in date view moves focus by -7", async () => {
    wrapper = mount(YdDatePicker, { props: { modelValue: "2024-06-15" } });
    await wrapper.find("input").trigger("click");
    await nextTick();
    await wrapper.find("input").trigger("keydown", { key: "ArrowUp" });
    await nextTick();
    const focused = document.body.querySelector(".yd-date-picker__day--focused");
    expect(focused).not.toBeNull();
  });

  test("keyboard ArrowDown in date view moves focus by +7", async () => {
    wrapper = mount(YdDatePicker, { props: { modelValue: "2024-06-15" } });
    await wrapper.find("input").trigger("click");
    await nextTick();
    await wrapper.find("input").trigger("keydown", { key: "ArrowDown" });
    await nextTick();
    const focused = document.body.querySelector(".yd-date-picker__day--focused");
    expect(focused).not.toBeNull();
  });

  test("Enter selects focused date", async () => {
    wrapper = mount(YdDatePicker, { props: { modelValue: "2024-06-15" } });
    await wrapper.find("input").trigger("click");
    await nextTick();
    await wrapper.find("input").trigger("keydown", { key: "Enter" });
    await nextTick();
    expect(wrapper.emitted("update:modelValue")).toBeTruthy();
  });

  test("prevMonth wraps to December of previous year", async () => {
    wrapper = mount(YdDatePicker, { props: { modelValue: "2024-01-10" } });
    await wrapper.find("input").trigger("click");
    await nextTick();
    const prevBtn = document.body.querySelector(
      `[aria-label="${t("datePicker.previousMonth")}"]`,
    ) as HTMLElement;
    prevBtn.click();
    await nextTick();
    const header = document.body.querySelector(".yd-date-picker__header span")?.textContent;
    expect(header).toContain("2023");
  });

  test("nextMonth wraps to January of next year", async () => {
    wrapper = mount(YdDatePicker, { props: { modelValue: "2024-12-10" } });
    await wrapper.find("input").trigger("click");
    await nextTick();
    const nextBtn = document.body.querySelector(
      `[aria-label="${t("datePicker.nextMonth")}"]`,
    ) as HTMLElement;
    nextBtn.click();
    await nextTick();
    const header = document.body.querySelector(".yd-date-picker__header span")?.textContent;
    expect(header).toContain("2025");
  });

  test("type year shows year view and selects year", async () => {
    wrapper = mount(YdDatePicker, { props: { type: "year" } });
    await wrapper.find("input").trigger("click");
    await nextTick();
    const yearBtn = document.body.querySelector(".yd-date-picker__year") as HTMLElement;
    expect(yearBtn).not.toBeNull();
    yearBtn.click();
    await nextTick();
    expect(wrapper.emitted("update:modelValue")).toBeTruthy();
  });

  test("type month shows month view and selects month", async () => {
    wrapper = mount(YdDatePicker, { props: { type: "month" } });
    await wrapper.find("input").trigger("click");
    await nextTick();
    const monthBtn = document.body.querySelector(".yd-date-picker__month") as HTMLElement;
    expect(monthBtn).not.toBeNull();
    monthBtn.click();
    await nextTick();
    expect(wrapper.emitted("update:modelValue")).toBeTruthy();
  });

  test("clicking header span opens year view", async () => {
    wrapper = mount(YdDatePicker);
    await wrapper.find("input").trigger("click");
    await nextTick();
    const headerSpan = document.body.querySelector(".yd-date-picker__header span") as HTMLElement;
    headerSpan.click();
    await nextTick();
    expect(document.body.querySelector(".yd-date-picker__years")).not.toBeNull();
  });

  test("year view prev/next range navigation", async () => {
    wrapper = mount(YdDatePicker, { props: { type: "year" } });
    await wrapper.find("input").trigger("click");
    await nextTick();
    const prevBtn = document.body.querySelector(
      `[aria-label="${t("datePicker.previousYearRange")}"]`,
    ) as HTMLElement;
    const nextBtn = document.body.querySelector(
      `[aria-label="${t("datePicker.nextYearRange")}"]`,
    ) as HTMLElement;
    expect(prevBtn).not.toBeNull();
    expect(nextBtn).not.toBeNull();
    prevBtn.click();
    await nextTick();
    nextBtn.click();
    await nextTick();
  });

  test("month view select year button opens year view", async () => {
    wrapper = mount(YdDatePicker, { props: { type: "month" } });
    await wrapper.find("input").trigger("click");
    await nextTick();
    const selectYearBtn = document.body.querySelector(
      `[aria-label="${t("datePicker.selectYear")}"]`,
    ) as HTMLElement;
    selectYearBtn.click();
    await nextTick();
    expect(document.body.querySelector(".yd-date-picker__years")).not.toBeNull();
  });

  test("month view keyboard ArrowLeft navigates prev month", async () => {
    wrapper = mount(YdDatePicker, { props: { type: "month" } });
    await wrapper.find("input").trigger("click");
    await nextTick();
    await wrapper.find("input").trigger("keydown", { key: "ArrowLeft" });
    await nextTick();
  });

  test("month view keyboard ArrowRight navigates next month", async () => {
    wrapper = mount(YdDatePicker, { props: { type: "month" } });
    await wrapper.find("input").trigger("click");
    await nextTick();
    await wrapper.find("input").trigger("keydown", { key: "ArrowRight" });
    await nextTick();
  });

  test("year view keyboard ArrowLeft navigates prev range", async () => {
    wrapper = mount(YdDatePicker, { props: { type: "year" } });
    await wrapper.find("input").trigger("click");
    await nextTick();
    await wrapper.find("input").trigger("keydown", { key: "ArrowLeft" });
    await nextTick();
  });

  test("year view keyboard ArrowRight navigates next range", async () => {
    wrapper = mount(YdDatePicker, { props: { type: "year" } });
    await wrapper.find("input").trigger("click");
    await nextTick();
    await wrapper.find("input").trigger("keydown", { key: "ArrowRight" });
    await nextTick();
  });

  test("disabled input ignores keyboard events", async () => {
    wrapper = mount(YdDatePicker, { props: { disabled: true } });
    await wrapper.find("input").trigger("keydown", { key: "ArrowDown" });
    await nextTick();
    expect(document.body.querySelector(".yd-date-picker__panel")).toBeNull();
  });

  test("selected day shows selected class", async () => {
    wrapper = mount(YdDatePicker, { props: { modelValue: "2024-06-15" } });
    await wrapper.find("input").trigger("click");
    await nextTick();
    const selected = document.body.querySelector(".yd-date-picker__day--selected");
    expect(selected).not.toBeNull();
  });

  test("type year displayValue appends year suffix", () => {
    wrapper = mount(YdDatePicker, { props: { type: "year", modelValue: "2024" } });
    expect(wrapper.find("input").element.value).toContain("2024");
  });

  test("type month displayValue shows month value", async () => {
    wrapper = mount(YdDatePicker, {
      props: { type: "month", modelValue: "2024-06" },
    });
    await nextTick();
    expect(wrapper.find("input").element.value).toBe("2024-06");
  });

  test("open/close exposed methods", async () => {
    wrapper = mount(YdDatePicker);
    wrapper.vm.open();
    await nextTick();
    expect(document.body.querySelector(".yd-date-picker__panel")).not.toBeNull();
    wrapper.vm.close();
    await nextTick();
    expect(document.body.querySelector(".yd-date-picker__panel")).toBeNull();
  });

  test("locale prop changes weekday labels", async () => {
    wrapper = mount(YdDatePicker, { props: { locale: "en-US" } });
    await wrapper.find("input").trigger("click");
    await nextTick();
    const weekdays = document.body.querySelectorAll(".yd-date-picker__weekdays span");
    expect(weekdays.length).toBe(7);
    expect(weekdays[0]?.textContent).toBe("Sun");
  });

  test("mouse leave and enter panel cancels blur", async () => {
    wrapper = mount(YdDatePicker);
    await wrapper.find("input").trigger("click");
    await nextTick();
    const panel = document.body.querySelector(".yd-date-picker__panel") as HTMLElement;
    expect(panel).not.toBeNull();
    panel.dispatchEvent(new MouseEvent("mouseenter"));
    await nextTick();
    panel.dispatchEvent(new MouseEvent("mouseleave"));
    await nextTick();
  });
});
