/**
 * YdDatePicker date-picker component tests.
 */
import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdDatePicker from "../src/components/base/date-picker/date-picker.vue";
import { t } from "../src/locales";

afterEach(() => {
  document.body.innerHTML = "";
});

describe("YdDatePicker", () => {
  let wrapper: ReturnType<typeof mount>;

  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("renders input", () => {
    wrapper = mount(YdDatePicker);
    expect(wrapper.find("input").exists()).toBe(true);
  });

  test("placeholder applies", () => {
    wrapper = mount(YdDatePicker, { props: { placeholder: "Pick date" } });
    expect(wrapper.find("input").attributes("placeholder")).toBe("Pick date");
  });

  test("disabled prevents opening", async () => {
    wrapper = mount(YdDatePicker, { props: { disabled: true } });
    await wrapper.find("input").trigger("click");
    await nextTick();
    expect(document.body.querySelector(".yd-date-picker__panel")).toBeNull();
  });

  test("click opens panel with calendar", async () => {
    wrapper = mount(YdDatePicker);
    await wrapper.find("input").trigger("click");
    await nextTick();
    expect(document.body.querySelector(".yd-date-picker__panel")).not.toBeNull();
    expect(document.body.querySelector(".yd-date-picker__days")).not.toBeNull();
  });

  test("calendar shows weekdays", async () => {
    wrapper = mount(YdDatePicker);
    await wrapper.find("input").trigger("click");
    await nextTick();
    const weekdays = document.body.querySelectorAll(".yd-date-picker__weekdays span");
    expect(weekdays.length).toBe(7);
  });

  test("clicking a day selects it", async () => {
    wrapper = mount(YdDatePicker);
    await wrapper.find("input").trigger("click");
    await nextTick();
    const dayBtn = document.body.querySelector(
      ".yd-date-picker__day:not(.yd-date-picker__day--other)",
    );
    expect(dayBtn).not.toBeNull();
    (dayBtn as HTMLElement).click();
    await nextTick();
    expect(wrapper.emitted("update:modelValue")).toBeTruthy();
    expect(wrapper.emitted("change")).toBeTruthy();
  });

  test("prev/next month navigation", async () => {
    wrapper = mount(YdDatePicker);
    await wrapper.find("input").trigger("click");
    await nextTick();
    const prevBtn = document.body.querySelector(
      `[aria-label="${t("datePicker.previousMonth")}"]`,
    ) as HTMLElement;
    const nextBtn = document.body.querySelector(
      `[aria-label="${t("datePicker.nextMonth")}"]`,
    ) as HTMLElement;
    expect(prevBtn).not.toBeNull();
    expect(nextBtn).not.toBeNull();
    prevBtn.click();
    await nextTick();
    nextBtn.click();
    await nextTick();
  });

  test("modelValue displays in input", () => {
    wrapper = mount(YdDatePicker, { props: { modelValue: "2024-06-15" } });
    expect((wrapper.find("input").element as HTMLInputElement).value).toBe("2024-06-15");
  });

  test("year view opens when type is year", async () => {
    wrapper = mount(YdDatePicker, { props: { type: "year" } });
    await wrapper.find("input").trigger("click");
    await nextTick();
    expect(document.body.querySelector(".yd-date-picker__years")).not.toBeNull();
  });

  test("month view opens when type is month", async () => {
    wrapper = mount(YdDatePicker, { props: { type: "month" } });
    await wrapper.find("input").trigger("click");
    await nextTick();
    expect(document.body.querySelector(".yd-date-picker__months")).not.toBeNull();
  });

  test("keyboard Enter opens panel", async () => {
    wrapper = mount(YdDatePicker);
    await wrapper.find("input").trigger("keydown", { key: "Enter" });
    await nextTick();
    expect(document.body.querySelector(".yd-date-picker__panel")).not.toBeNull();
  });

  test("keyboard Escape closes panel", async () => {
    wrapper = mount(YdDatePicker);
    await wrapper.find("input").trigger("click");
    await nextTick();
    expect(document.body.querySelector(".yd-date-picker__panel")).not.toBeNull();
    await wrapper.find("input").trigger("keydown", { key: "Escape" });
    await nextTick();
    expect(document.body.querySelector(".yd-date-picker__panel")).toBeNull();
  });

  test("aria attributes", () => {
    wrapper = mount(YdDatePicker);
    const input = wrapper.find("input");
    expect(input.attributes("role")).toBe("combobox");
    expect(input.attributes("aria-haspopup")).toBe("grid");
  });

  test("size prop applies", () => {
    wrapper = mount(YdDatePicker, { props: { size: "large" } });
    expect(wrapper.classes()).toContain("yd-date-picker--large");
  });

  test("year select navigates to month view", async () => {
    wrapper = mount(YdDatePicker);
    await wrapper.find("input").trigger("click");
    await nextTick();
    const header = document.body.querySelector(".yd-date-picker__header span") as HTMLElement;
    header.click();
    await nextTick();
    expect(document.body.querySelector(".yd-date-picker__years")).not.toBeNull();
  });

  test("exposed open/close", async () => {
    wrapper = mount(YdDatePicker);
    wrapper.vm.open();
    await nextTick();
    expect(document.body.querySelector(".yd-date-picker__panel")).not.toBeNull();
    wrapper.vm.close();
    await nextTick();
    expect(document.body.querySelector(".yd-date-picker__panel")).toBeNull();
  });
});
