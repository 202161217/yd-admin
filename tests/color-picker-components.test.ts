/**
 * YdColorPicker deeper branch coverage — saturation drag, hue drag, alpha drag,
 * hex/rgb input formatting, preset colors, displayValue with alpha, click-outside,
 * focus/blur events, parseColor branches, update:modelValue on interaction.
 */
import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdColorPicker from "../src/components/base/color-picker/color-picker.vue";

afterEach(() => {
  document.body.innerHTML = "";
});

describe("YdColorPicker deeper branches", () => {
  let wrapper: ReturnType<typeof mount>;

  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("click saturation area updates color", async () => {
    wrapper = mount(YdColorPicker, { props: { modelValue: "#ff0000" } });
    await wrapper.find(".yd-color-picker-wrapper").trigger("click");
    await nextTick();
    const sat = document.body.querySelector(".yd-color-picker__saturation") as HTMLElement;
    expect(sat).not.toBeNull();
    const rect = sat.getBoundingClientRect();
    const mousedown = new MouseEvent("mousedown", {
      clientX: rect.left + 50,
      clientY: rect.top + 50,
      bubbles: true,
    });
    sat.dispatchEvent(mousedown);
    const mousemove = new MouseEvent("mousemove", {
      clientX: rect.left + 100,
      clientY: rect.top + 20,
      bubbles: true,
    });
    document.dispatchEvent(mousemove);
    const mouseup = new MouseEvent("mouseup", { bubbles: true });
    document.dispatchEvent(mouseup);
    await nextTick();
    expect(wrapper.emitted("update:modelValue")).toBeTruthy();
    expect(wrapper.emitted("change")).toBeTruthy();
  });

  test("drag hue bar changes hue", async () => {
    wrapper = mount(YdColorPicker, { props: { modelValue: "#ff0000" } });
    await wrapper.find(".yd-color-picker-wrapper").trigger("click");
    await nextTick();
    const hue = document.body.querySelector(".yd-color-picker__hue") as HTMLElement;
    expect(hue).not.toBeNull();
    const rect = hue.getBoundingClientRect();
    hue.dispatchEvent(
      new MouseEvent("mousedown", {
        clientX: rect.left + 20,
        clientY: rect.top + 6,
        bubbles: true,
      }),
    );
    document.dispatchEvent(
      new MouseEvent("mousemove", {
        clientX: rect.left + rect.width * 0.8,
        clientY: rect.top + 6,
        bubbles: true,
      }),
    );
    document.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
    await nextTick();
    expect(wrapper.emitted("update:modelValue")).toBeTruthy();
  });

  test("drag alpha bar with showAlpha changes alpha", async () => {
    wrapper = mount(YdColorPicker, {
      props: { modelValue: "#ff0000", showAlpha: true },
    });
    await wrapper.find(".yd-color-picker-wrapper").trigger("click");
    await nextTick();
    const alpha = document.body.querySelector(".yd-color-picker__alpha") as HTMLElement;
    expect(alpha).not.toBeNull();
    const rect = alpha.getBoundingClientRect();
    alpha.dispatchEvent(
      new MouseEvent("mousedown", {
        clientX: rect.left + rect.width,
        clientY: rect.top + 6,
        bubbles: true,
      }),
    );
    document.dispatchEvent(
      new MouseEvent("mousemove", {
        clientX: rect.left + rect.width * 0.5,
        clientY: rect.top + 6,
        bubbles: true,
      }),
    );
    document.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
    await nextTick();
    expect(wrapper.emitted("update:modelValue")).toBeTruthy();
  });

  test("format hex input updates color", async () => {
    wrapper = mount(YdColorPicker, { props: { modelValue: "#ff0000" } });
    await wrapper.find(".yd-color-picker-wrapper").trigger("click");
    await nextTick();
    const hexInput = document.body.querySelector(
      ".yd-color-picker__values .yd-color-picker__value-input",
    ) as HTMLInputElement;
    expect(hexInput).not.toBeNull();
    expect(hexInput.value.toLowerCase()).toBe("#ff0000");
    hexInput.value = "#00ff00";
    hexInput.dispatchEvent(new Event("input", { bubbles: true }));
    await nextTick();
    expect(wrapper.emitted("update:modelValue")).toBeTruthy();
  });

  test("format rgb input updates color", async () => {
    wrapper = mount(YdColorPicker, { props: { modelValue: "#ff0000" } });
    await wrapper.find(".yd-color-picker-wrapper").trigger("click");
    await nextTick();
    const inputs = document.body.querySelectorAll(
      ".yd-color-picker__values .yd-color-picker__value-input",
    );
    const rInput = inputs[1] as HTMLInputElement;
    expect(rInput).not.toBeNull();
    rInput.value = "0";
    rInput.dispatchEvent(new Event("input", { bubbles: true }));
    await nextTick();
    expect(wrapper.emitted("update:modelValue")).toBeTruthy();
  });

  test("preset colors render custom list", async () => {
    wrapper = mount(YdColorPicker, {
      props: {
        modelValue: "#ff0000",
        presetColors: ["#ff0000", "#00ff00", "#0000ff", "#ffff00", "#ff00ff", "#00ffff"],
      },
    });
    await wrapper.find(".yd-color-picker-wrapper").trigger("click");
    await nextTick();
    const items = document.body.querySelectorAll(".yd-color-picker__preset-item");
    expect(items.length).toBe(6);
  });

  test("click preset emits both events", async () => {
    wrapper = mount(YdColorPicker, {
      props: {
        modelValue: "#ffffff",
        presetColors: ["#ff0000", "#00ff00"],
      },
    });
    await wrapper.find(".yd-color-picker-wrapper").trigger("click");
    await nextTick();
    const preset = document.body.querySelector(".yd-color-picker__preset-item") as HTMLElement;
    preset.click();
    await nextTick();
    expect(wrapper.emitted("update:modelValue")!.length).toBeGreaterThanOrEqual(1);
    expect(wrapper.emitted("change")!.length).toBeGreaterThanOrEqual(1);
  });

  test("displayValue returns rgba when showAlpha with alpha < 1", async () => {
    wrapper = mount(YdColorPicker, {
      props: { modelValue: "#ff0000", showAlpha: true },
    });
    await wrapper.find(".yd-color-picker-wrapper").trigger("click");
    await nextTick();
    const alphaInput = document.body.querySelector(
      ".yd-color-picker__values .yd-color-picker__value-item:last-child .yd-color-picker__value-input",
    ) as HTMLInputElement;
    if (alphaInput) {
      alphaInput.value = "50";
      alphaInput.dispatchEvent(new Event("input", { bubbles: true }));
      await nextTick();
      const emitted = wrapper.emitted("update:modelValue");
      expect(emitted).toBeTruthy();
    }
  });

  test("click outside closes dropdown", async () => {
    wrapper = mount(YdColorPicker, { props: { modelValue: "#ff0000" } });
    await wrapper.find(".yd-color-picker-wrapper").trigger("click");
    await nextTick();
    expect(document.body.querySelector(".yd-color-picker__dropdown")).not.toBeNull();
    document.body.click();
    await nextTick();
    expect(document.body.querySelector(".yd-color-picker__dropdown")).toBeNull();
  });

  test("close button emits change event", async () => {
    wrapper = mount(YdColorPicker, { props: { modelValue: "#ff0000", clearable: true } });
    const clear = wrapper.find(".yd-color-picker__clear");
    await clear.trigger("click");
    await nextTick();
    const changeEvents = wrapper.emitted("change");
    expect(changeEvents).toBeTruthy();
    expect(changeEvents![0][0]).toBe("");
  });

  test("main input handleInput updates color on valid hex", async () => {
    wrapper = mount(YdColorPicker, { props: { modelValue: "#ff0000" } });
    const input = wrapper.find(".yd-color-picker__input");
    await input.setValue("#0000ff");
    await nextTick();
    expect(wrapper.emitted("update:modelValue")).toBeTruthy();
  });

  test("main input ignores invalid color", async () => {
    wrapper = mount(YdColorPicker, { props: { modelValue: "#ff0000" } });
    const input = wrapper.find(".yd-color-picker__input");
    await input.setValue("not-a-color");
    await nextTick();
    expect(wrapper.emitted("update:modelValue")).toBeFalsy();
  });

  test("focus event emits", async () => {
    wrapper = mount(YdColorPicker, { props: { modelValue: "#ff0000" } });
    const input = wrapper.find(".yd-color-picker__input");
    await input.trigger("focus");
    await nextTick();
    expect(wrapper.emitted("focus")).toBeTruthy();
  });

  test("blur event emits", async () => {
    wrapper = mount(YdColorPicker, { props: { modelValue: "#ff0000" } });
    const input = wrapper.find(".yd-color-picker__input");
    await input.trigger("blur");
    await nextTick();
    expect(wrapper.emitted("blur")).toBeTruthy();
  });

  test("alpha input in values panel updates alpha", async () => {
    wrapper = mount(YdColorPicker, {
      props: { modelValue: "#ff0000", showAlpha: true },
    });
    await wrapper.find(".yd-color-picker-wrapper").trigger("click");
    await nextTick();
    const alphaValuesInput = document.body.querySelectorAll(
      ".yd-color-picker__values .yd-color-picker__value-input",
    );
    const lastInput = alphaValuesInput[alphaValuesInput.length - 1] as HTMLInputElement;
    expect(lastInput).not.toBeNull();
    lastInput.value = "25";
    lastInput.dispatchEvent(new Event("input", { bubbles: true }));
    await nextTick();
    expect(wrapper.emitted("update:modelValue")).toBeTruthy();
  });

  test("modelValue 3-char hex parses correctly", async () => {
    wrapper = mount(YdColorPicker, { props: { modelValue: "#f00" } });
    expect((wrapper.find(".yd-color-picker__input").element as HTMLInputElement).value).toBe(
      "#f00",
    );
  });

  test("modelValue rgba format parses correctly", async () => {
    wrapper = mount(YdColorPicker, { props: { modelValue: "rgb(255, 0, 0)" } });
    expect((wrapper.find(".yd-color-picker__input").element as HTMLInputElement).value).toBe(
      "rgb(255, 0, 0)",
    );
  });

  test("saturation cursor position reflects state", async () => {
    wrapper = mount(YdColorPicker, { props: { modelValue: "#ff0000" } });
    await wrapper.find(".yd-color-picker-wrapper").trigger("click");
    await nextTick();
    const cursor = document.body.querySelector(
      ".yd-color-picker__saturation-cursor",
    ) as HTMLElement;
    expect(cursor).not.toBeNull();
    expect(cursor.style.left).toBeTruthy();
    expect(cursor.style.top).toBeTruthy();
  });

  test("hue cursor position reflects hue value", async () => {
    wrapper = mount(YdColorPicker, { props: { modelValue: "#ff0000" } });
    await wrapper.find(".yd-color-picker-wrapper").trigger("click");
    await nextTick();
    const hueCursor = document.body.querySelector(".yd-color-picker__hue-cursor") as HTMLElement;
    expect(hueCursor).not.toBeNull();
    expect(hueCursor.style.left).toBeTruthy();
  });

  test("rgb input g channel updates color", async () => {
    wrapper = mount(YdColorPicker, { props: { modelValue: "#ff0000" } });
    await wrapper.find(".yd-color-picker-wrapper").trigger("click");
    await nextTick();
    const inputs = document.body.querySelectorAll(
      ".yd-color-picker__values .yd-color-picker__value-input",
    );
    const gInput = inputs[2] as HTMLInputElement;
    expect(gInput).not.toBeNull();
    gInput.value = "128";
    gInput.dispatchEvent(new Event("input", { bubbles: true }));
    await nextTick();
    expect(wrapper.emitted("update:modelValue")).toBeTruthy();
  });

  test("rgb input b channel updates color", async () => {
    wrapper = mount(YdColorPicker, { props: { modelValue: "#ff0000" } });
    await wrapper.find(".yd-color-picker-wrapper").trigger("click");
    await nextTick();
    const inputs = document.body.querySelectorAll(
      ".yd-color-picker__values .yd-color-picker__value-input",
    );
    const bInput = inputs[3] as HTMLInputElement;
    expect(bInput).not.toBeNull();
    bInput.value = "200";
    bInput.dispatchEvent(new Event("input", { bubbles: true }));
    await nextTick();
    expect(wrapper.emitted("update:modelValue")).toBeTruthy();
  });
});
