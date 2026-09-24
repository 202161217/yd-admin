import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdColorPicker from "../src/components/base/color-picker/color-picker.vue";

describe("YdColorPicker deep", () => {
  let wrapper: ReturnType<typeof mount>;

  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("alpha slider renders when showAlpha", async () => {
    wrapper = mount(YdColorPicker, {
      props: { modelValue: "#ff0000", showAlpha: true },
    });
    await wrapper.find(".yd-color-picker-wrapper").trigger("click");
    await nextTick();
    const alpha = document.body.querySelector(".yd-color-picker__alpha");
    expect(alpha).not.toBeNull();
    expect(alpha!.querySelector(".yd-color-picker__alpha-cursor")).not.toBeNull();
  });

  test("preset panel renders custom preset colors", async () => {
    wrapper = mount(YdColorPicker, {
      props: {
        modelValue: "#ff0000",
        presetColors: ["#ff0000", "#00ff00"],
      },
    });
    await wrapper.find(".yd-color-picker-wrapper").trigger("click");
    await nextTick();
    const presets = document.body.querySelectorAll(".yd-color-picker__preset-item");
    expect(presets.length).toBe(2);
  });

  test("format switch shows hex and rgb inputs", async () => {
    wrapper = mount(YdColorPicker, {
      props: { modelValue: "#ff0000" },
    });
    await wrapper.find(".yd-color-picker-wrapper").trigger("click");
    await nextTick();
    const labels = document.body.querySelectorAll(".yd-color-picker__value-label");
    const labelTexts = Array.from(labels).map((el) => el.textContent);
    expect(labelTexts).toContain("HEX");
    expect(labelTexts).toContain("R");
    expect(labelTexts).toContain("G");
    expect(labelTexts).toContain("B");
  });

  test("size small applies small class", () => {
    wrapper = mount(YdColorPicker, { props: { size: "small" } });
    expect(wrapper.classes()).toContain("yd-color-picker-wrapper--small");
  });

  test("disabled state prevents interaction", async () => {
    wrapper = mount(YdColorPicker, { props: { disabled: true, modelValue: "#ff0000" } });
    expect(wrapper.classes()).toContain("yd-color-picker-wrapper--disabled");
    await wrapper.find(".yd-color-picker-wrapper").trigger("click");
    await nextTick();
    expect(document.body.querySelector(".yd-color-picker__dropdown")).toBeNull();
  });

  test("open/close toggle via click", async () => {
    wrapper = mount(YdColorPicker, { props: { modelValue: "#ff0000" } });
    await wrapper.find(".yd-color-picker-wrapper").trigger("click");
    await nextTick();
    expect(document.body.querySelector(".yd-color-picker__dropdown")).not.toBeNull();

    await wrapper.find(".yd-color-picker-wrapper").trigger("click");
    await nextTick();
    expect(document.body.querySelector(".yd-color-picker__dropdown")).toBeNull();
  });

  test("clearable clears color", async () => {
    wrapper = mount(YdColorPicker, {
      props: { modelValue: "#ff0000", clearable: true },
    });
    const clear = wrapper.find(".yd-color-picker__clear");
    expect(clear.exists()).toBe(true);
    await clear.trigger("click");
    await nextTick();
    expect(wrapper.emitted("update:modelValue")![0][0]).toBe("");
    expect(wrapper.emitted("change")![0][0]).toBe("");
  });

  test("modelValue updates displayed color", async () => {
    wrapper = mount(YdColorPicker, { props: { modelValue: "#00ff00" } });
    expect((wrapper.find(".yd-color-picker__input").element as HTMLInputElement).value).toBe(
      "#00ff00",
    );

    await wrapper.setProps({ modelValue: "#0000ff" });
    await nextTick();
    expect((wrapper.find(".yd-color-picker__input").element as HTMLInputElement).value).toBe(
      "#0000ff",
    );
  });

  test("color values panel shows hex and rgb inputs", async () => {
    wrapper = mount(YdColorPicker, { props: { modelValue: "#ff0000" } });
    await wrapper.find(".yd-color-picker-wrapper").trigger("click");
    await nextTick();
    const values = document.body.querySelector(".yd-color-picker__values");
    expect(values).not.toBeNull();
    const hexInput = values!.querySelector(".yd-color-picker__value-input") as HTMLInputElement;
    expect(hexInput).not.toBeNull();
    expect(hexInput.value.toLowerCase()).toBe("#ff0000");
  });

  test("dropdown shows saturation area", async () => {
    wrapper = mount(YdColorPicker, { props: { modelValue: "#ff0000" } });
    await wrapper.find(".yd-color-picker-wrapper").trigger("click");
    await nextTick();
    expect(document.body.querySelector(".yd-color-picker__saturation")).not.toBeNull();
    expect(document.body.querySelector(".yd-color-picker__hue")).not.toBeNull();
    expect(document.body.querySelector(".yd-color-picker__saturation-cursor")).not.toBeNull();
  });
});
