/**
 * YdDateRangePicker date-range-picker component tests.
 */
import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdDateRangePicker from "../src/components/base/date-picker/date-range-picker.vue";

afterEach(() => {
  document.body.innerHTML = "";
});

describe("YdDateRangePicker", () => {
  let wrapper: ReturnType<typeof mount>;

  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("renders input", () => {
    wrapper = mount(YdDateRangePicker);
    expect(wrapper.find("input").exists()).toBe(true);
  });

  test("disabled prevents opening", async () => {
    wrapper = mount(YdDateRangePicker, { props: { disabled: true } });
    await wrapper.find("input").trigger("click");
    await nextTick();
    expect(document.body.querySelector(".yd-date-range__panel")).toBeNull();
  });

  test("click opens dual panel", async () => {
    wrapper = mount(YdDateRangePicker);
    await wrapper.find("input").trigger("click");
    await nextTick();
    expect(document.body.querySelector(".yd-date-range__panel")).not.toBeNull();
    const panels = document.body.querySelectorAll(".yd-date-range__panel-side");
    expect(panels.length).toBe(2);
  });

  test("modelValue shows in input", () => {
    wrapper = mount(YdDateRangePicker, {
      props: { modelValue: ["2024-01-01", "2024-01-31"] },
    });
    expect(wrapper.find("input").element.value).toContain("2024-01-01");
    expect(wrapper.find("input").element.value).toContain("2024-01-31");
  });

  test("selecting two dates emits range", async () => {
    wrapper = mount(YdDateRangePicker);
    await wrapper.find("input").trigger("click");
    await nextTick();
    const allDays = document.body.querySelectorAll(
      ".yd-date-range__day:not(.yd-date-range__day--other)",
    );
    const firstDay = allDays[0] as HTMLElement;
    firstDay.click();
    await nextTick();
    const secondDay = allDays[5] as HTMLElement;
    secondDay.click();
    await nextTick();
    expect(wrapper.emitted("update:modelValue")).toBeTruthy();
    expect(wrapper.emitted("change")).toBeTruthy();
  });

  test("prev/next month navigation", async () => {
    wrapper = mount(YdDateRangePicker);
    await wrapper.find("input").trigger("click");
    await nextTick();
    const btns = document.body.querySelectorAll(".yd-date-range__header button");
    expect(btns.length).toBeGreaterThanOrEqual(2);
    (btns[0] as HTMLElement).click();
    await nextTick();
    (btns[btns.length - 1] as HTMLElement).click();
    await nextTick();
  });

  test("keyboard Escape closes", async () => {
    wrapper = mount(YdDateRangePicker);
    await wrapper.find("input").trigger("click");
    await nextTick();
    await wrapper.find("input").trigger("keydown", { key: "Escape" });
    await nextTick();
    expect(document.body.querySelector(".yd-date-range__panel")).toBeNull();
  });

  test("keyboard ArrowDown opens", async () => {
    wrapper = mount(YdDateRangePicker);
    await wrapper.find("input").trigger("keydown", { key: "ArrowDown" });
    await nextTick();
    expect(document.body.querySelector(".yd-date-range__panel")).not.toBeNull();
  });

  test("weekdays render on both panels", async () => {
    wrapper = mount(YdDateRangePicker);
    await wrapper.find("input").trigger("click");
    await nextTick();
    const weekdays = document.body.querySelectorAll(".yd-date-range__weekdays");
    expect(weekdays.length).toBe(2);
  });

  test("size prop applies", () => {
    wrapper = mount(YdDateRangePicker, { props: { size: "large" } });
    expect(wrapper.classes()).toContain("yd-date-range--large");
  });

  test("aria attributes", () => {
    wrapper = mount(YdDateRangePicker);
    const input = wrapper.find("input");
    expect(input.attributes("role")).toBe("combobox");
    expect(input.attributes("aria-haspopup")).toBe("dialog");
    expect(input.attributes("aria-controls")).toBeUndefined();
  });
});
