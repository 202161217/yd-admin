/**
 * YdTimePicker time-picker component tests.
 */
import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdTimePicker from "../src/components/base/time-picker/time-picker.vue";

afterEach(() => {
  document.body.innerHTML = "";
});

describe("YdTimePicker", () => {
  let wrapper: ReturnType<typeof mount>;

  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("renders input with placeholder", () => {
    wrapper = mount(YdTimePicker, {
      props: { placeholder: "Select time" },
    });
    expect(wrapper.find("input").attributes("placeholder")).toBe("Select time");
  });

  test("modelValue displays in input", () => {
    wrapper = mount(YdTimePicker, {
      props: { modelValue: "14:30:00" },
    });
    expect((wrapper.find("input").element as HTMLInputElement).value).toBe("14:30:00");
  });

  test("disabled prevents opening", async () => {
    wrapper = mount(YdTimePicker, {
      props: { disabled: true },
    });
    await wrapper.find("input").trigger("click");
    await nextTick();
    expect(document.body.querySelector(".yd-time-picker__panel")).toBeNull();
  });

  test("click opens panel", async () => {
    wrapper = mount(YdTimePicker);
    await wrapper.find("input").trigger("click");
    await nextTick();
    expect(document.body.querySelector(".yd-time-picker__panel")).not.toBeNull();
  });

  test("panel shows hours and minutes", async () => {
    wrapper = mount(YdTimePicker, { props: { showSeconds: false } });
    await wrapper.find("input").trigger("click");
    await nextTick();
    const columns = document.body.querySelectorAll(".yd-time-picker__column");
    expect(columns.length).toBe(2);
  });

  test("panel shows seconds column when showSeconds", async () => {
    wrapper = mount(YdTimePicker, { props: { showSeconds: true } });
    await wrapper.find("input").trigger("click");
    await nextTick();
    const columns = document.body.querySelectorAll(".yd-time-picker__column");
    expect(columns.length).toBe(3);
  });

  test("selecting hour emits update:modelValue", async () => {
    wrapper = mount(YdTimePicker, { props: { showSeconds: false } });
    await wrapper.find("input").trigger("click");
    await nextTick();
    const columns = document.body.querySelectorAll(".yd-time-picker__column");
    const hours = columns[0].querySelectorAll(".yd-time-picker__item");
    (hours[14] as HTMLElement).click();
    expect(wrapper.emitted("update:modelValue")).toBeTruthy();
  });

  test("selecting minute emits change", async () => {
    wrapper = mount(YdTimePicker, { props: { showSeconds: false } });
    await wrapper.find("input").trigger("click");
    await nextTick();
    const columns = document.body.querySelectorAll(".yd-time-picker__column");
    const minutes = columns[1].querySelectorAll(".yd-time-picker__item");
    (minutes[30] as HTMLElement).click();
    expect(wrapper.emitted("change")).toBeTruthy();
  });

  test("keyboard Enter opens panel", async () => {
    wrapper = mount(YdTimePicker);
    await wrapper.find("input").trigger("keydown", { key: "Enter" });
    await nextTick();
    expect(document.body.querySelector(".yd-time-picker__panel")).not.toBeNull();
  });

  test("keyboard Escape closes panel", async () => {
    wrapper = mount(YdTimePicker);
    await wrapper.find("input").trigger("click");
    await nextTick();
    expect(document.body.querySelector(".yd-time-picker__panel")).not.toBeNull();
    await wrapper.find("input").trigger("keydown", { key: "Escape" });
    await nextTick();
    expect(document.body.querySelector(".yd-time-picker__panel")).toBeNull();
  });

  test("keyboard ArrowDown opens panel when closed", async () => {
    wrapper = mount(YdTimePicker);
    await wrapper.find("input").trigger("keydown", { key: "ArrowDown" });
    await nextTick();
    expect(document.body.querySelector(".yd-time-picker__panel")).not.toBeNull();
  });

  test("keyboard ArrowUp/Down navigates values", async () => {
    wrapper = mount(YdTimePicker);
    await wrapper.find("input").trigger("click");
    await nextTick();
    await wrapper.find("input").trigger("keydown", { key: "ArrowUp" });
    expect(wrapper.emitted("update:modelValue")).toBeTruthy();
    await wrapper.find("input").trigger("keydown", { key: "ArrowDown" });
    expect(wrapper.emitted("update:modelValue").length).toBeGreaterThanOrEqual(2);
  });

  test("keyboard ArrowLeft/Right switches column", async () => {
    wrapper = mount(YdTimePicker, { props: { showSeconds: true } });
    await wrapper.find("input").trigger("click");
    await nextTick();
    await wrapper.find("input").trigger("keydown", { key: "ArrowRight" });
    await wrapper.find("input").trigger("keydown", { key: "ArrowRight" });
    await wrapper.find("input").trigger("keydown", { key: "ArrowUp" });
    expect(wrapper.emitted("update:modelValue")).toBeTruthy();
  });

  test("aria attributes", () => {
    wrapper = mount(YdTimePicker);
    const input = wrapper.find("input");
    expect(input.attributes("role")).toBe("combobox");
    expect(input.attributes("aria-haspopup")).toBe("listbox");
  });

  test("size class applies", () => {
    wrapper = mount(YdTimePicker, { props: { size: "large" } });
    expect(wrapper.classes()).toContain("yd-time-picker--large");
  });
});
