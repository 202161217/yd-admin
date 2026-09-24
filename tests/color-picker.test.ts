/**
 * YdColorPicker color-picker component tests.
 */
import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdColorPicker from "../src/components/base/color-picker/color-picker.vue";

afterEach(() => {
  document.body.innerHTML = "";
});

describe("YdColorPicker", () => {
  let wrapper: ReturnType<typeof mount>;

  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("renders trigger", () => {
    wrapper = mount(YdColorPicker);
    expect(wrapper.find(".yd-color-picker-wrapper").exists()).toBe(true);
  });

  test("label renders", () => {
    wrapper = mount(YdColorPicker, { props: { label: "Color" } });
    expect(wrapper.find("label").text()).toBe("Color");
  });

  test("required shows asterisk", () => {
    wrapper = mount(YdColorPicker, { props: { label: "Color", required: true } });
    expect(wrapper.find(".yd-color-picker__required").text()).toBe("*");
  });

  test("disabled prevents opening", async () => {
    wrapper = mount(YdColorPicker, { props: { disabled: true } });
    await wrapper.find(".yd-color-picker-wrapper").trigger("click");
    await nextTick();
    expect(document.body.querySelector(".yd-color-picker__dropdown")).toBeNull();
  });

  test("click opens dropdown with saturation area", async () => {
    wrapper = mount(YdColorPicker, { props: { modelValue: "#ff0000" } });
    await wrapper.find(".yd-color-picker-wrapper").trigger("click");
    await nextTick();
    expect(document.body.querySelector(".yd-color-picker__dropdown")).not.toBeNull();
    expect(document.body.querySelector(".yd-color-picker__saturation")).not.toBeNull();
  });

  test("hue bar renders", async () => {
    wrapper = mount(YdColorPicker, { props: { modelValue: "#ff0000" } });
    await wrapper.find(".yd-color-picker-wrapper").trigger("click");
    await nextTick();
    expect(document.body.querySelector(".yd-color-picker__hue")).not.toBeNull();
  });

  test("preset colors render", async () => {
    wrapper = mount(YdColorPicker, { props: { modelValue: "#ff0000" } });
    await wrapper.find(".yd-color-picker-wrapper").trigger("click");
    await nextTick();
    const presets = document.body.querySelectorAll(".yd-color-picker__preset-item");
    expect(presets.length).toBeGreaterThanOrEqual(10);
  });

  test("clicking preset emits value", async () => {
    wrapper = mount(YdColorPicker, { props: { modelValue: "#ffffff" } });
    await wrapper.find(".yd-color-picker-wrapper").trigger("click");
    await nextTick();
    const preset = document.body.querySelector(".yd-color-picker__preset-item") as HTMLElement;
    preset.click();
    await nextTick();
    expect(wrapper.emitted("update:modelValue")).toBeTruthy();
    expect(wrapper.emitted("change")).toBeTruthy();
  });

  test("editable input renders", () => {
    wrapper = mount(YdColorPicker, { props: { modelValue: "#ff0000" } });
    expect(wrapper.find(".yd-color-picker__input").exists()).toBe(true);
  });

  test("non-editable hides input", () => {
    wrapper = mount(YdColorPicker, { props: { editable: false } });
    expect(wrapper.find(".yd-color-picker__input").exists()).toBe(false);
  });

  test("clearable button renders when value present", () => {
    wrapper = mount(YdColorPicker, { props: { modelValue: "#ff0000", clearable: true } });
    expect(wrapper.find(".yd-color-picker__clear").exists()).toBe(true);
  });

  test("clear button resets value", async () => {
    wrapper = mount(YdColorPicker, { props: { modelValue: "#ff0000", clearable: true } });
    await wrapper.find(".yd-color-picker__clear").trigger("click");
    expect(wrapper.emitted("update:modelValue")![0][0]).toBe("");
  });

  test("showPreview renders preview", () => {
    wrapper = mount(YdColorPicker, { props: { modelValue: "#ff0000", showPreview: true } });
    expect(wrapper.find(".yd-color-picker__preview").exists()).toBe(true);
  });

  test("no preview when showPreview false", () => {
    wrapper = mount(YdColorPicker, { props: { modelValue: "#ff0000", showPreview: false } });
    expect(wrapper.find(".yd-color-picker__preview").exists()).toBe(false);
  });

  test("error message renders", () => {
    wrapper = mount(YdColorPicker, { props: { error: "Invalid color" } });
    expect(wrapper.find(".yd-color-picker__message--error").text()).toBe("Invalid color");
  });

  test("hint message renders", () => {
    wrapper = mount(YdColorPicker, { props: { hint: "Pick a color" } });
    expect(wrapper.find(".yd-color-picker__message").text()).toBe("Pick a color");
  });

  test("alpha bar renders when showAlpha", async () => {
    wrapper = mount(YdColorPicker, {
      props: { modelValue: "#ff0000", showAlpha: true },
    });
    await wrapper.find(".yd-color-picker-wrapper").trigger("click");
    await nextTick();
    expect(document.body.querySelector(".yd-color-picker__alpha")).not.toBeNull();
  });

  test("size prop applies", () => {
    wrapper = mount(YdColorPicker, { props: { size: "large" } });
    expect(wrapper.classes()).toContain("yd-color-picker-wrapper--large");
  });

  test("aria attributes", () => {
    wrapper = mount(YdColorPicker);
    const el = wrapper.find(".yd-color-picker-wrapper");
    expect(el.attributes("role")).toBe("combobox");
    expect(el.attributes("aria-haspopup")).toBe("dialog");
  });

  test("modelValue hex displays in input", () => {
    wrapper = mount(YdColorPicker, { props: { modelValue: "#ff0000" } });
    expect((wrapper.find(".yd-color-picker__input").element as HTMLInputElement).value).toBe(
      "#ff0000",
    );
  });
});
