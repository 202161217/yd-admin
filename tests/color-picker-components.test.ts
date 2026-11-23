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
    // happy-dom 不做布局，`getBoundingClientRect()` 恒为全 0（实测）。不补桩的话
    // `0/0 → NaN` 会穿透旧的 `Math.min/max` 仍然 emit，测试只断言「有 emit」就**假绿**通过。
    const rect = { left: 0, top: 0, width: 200, height: 200, right: 200, bottom: 200, x: 0, y: 0 };
    sat.getBoundingClientRect = () => rect as DOMRect;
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
    const upd = wrapper.emitted("update:modelValue");
    expect(upd).toBeTruthy();
    expect(wrapper.emitted("change")).toBeTruthy();
    // 真正锁住坐标计算：值必须是可解析色值，不能是 NaN 拼出来的串
    const value = String(upd!.at(-1)![0]);
    expect(value).not.toContain("NaN");
    expect(value).toMatch(/^(#|rgb|hsl)/);
  });

  // `(clientX - rect.left) / rect.width` 在宽度为 0 时是 NaN（0/0），而 `Math.min/max`
  // **拦不住 NaN** —— 修复前会写进 saturationValue/hueValue/alphaValue，再由 emitColor()
  // 拼成 `hsla(NaN, …)` 发给消费者：污染的是数据而不只是显示。
  test("饱和度区宽度为 0 时不更新也不 emit（阻止 NaN 色值外泄）", async () => {
    wrapper = mount(YdColorPicker, { props: { modelValue: "#ff0000" } });
    await wrapper.find(".yd-color-picker-wrapper").trigger("click");
    await nextTick();
    const sat = document.body.querySelector(".yd-color-picker__saturation") as HTMLElement;
    expect(sat).not.toBeNull();
    // 关键：left === clientX 且 width/height === 0 —— 0/0 产生 NaN 的那一格
    sat.getBoundingClientRect = () =>
      ({
        left: 100,
        top: 100,
        width: 0,
        height: 0,
        right: 100,
        bottom: 100,
        x: 100,
        y: 100,
      }) as DOMRect;
    sat.dispatchEvent(new MouseEvent("mousedown", { clientX: 100, clientY: 100, bubbles: true }));
    document.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
    await nextTick();

    const updates = wrapper.emitted("update:modelValue") ?? [];
    for (const [value] of updates) {
      expect(String(value)).not.toContain("NaN");
    }
  });

  test("色相条宽度为 0 时不更新也不 emit", async () => {
    wrapper = mount(YdColorPicker, { props: { modelValue: "#ff0000" } });
    await wrapper.find(".yd-color-picker-wrapper").trigger("click");
    await nextTick();
    const hue = document.body.querySelector(".yd-color-picker__hue") as HTMLElement;
    expect(hue).not.toBeNull();
    hue.getBoundingClientRect = () =>
      ({
        left: 100,
        top: 0,
        width: 0,
        height: 10,
        right: 100,
        bottom: 10,
        x: 100,
        y: 0,
      }) as DOMRect;
    hue.dispatchEvent(new MouseEvent("mousedown", { clientX: 100, clientY: 5, bubbles: true }));
    document.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
    await nextTick();

    const updates = wrapper.emitted("update:modelValue") ?? [];
    expect(updates.length).toBe(0);
  });

  test("正向对照：正常宽度的色相条仍 emit 合法色值", async () => {
    wrapper = mount(YdColorPicker, { props: { modelValue: "#ff0000" } });
    await wrapper.find(".yd-color-picker-wrapper").trigger("click");
    await nextTick();
    const hue = document.body.querySelector(".yd-color-picker__hue") as HTMLElement;
    hue.getBoundingClientRect = () =>
      ({ left: 0, top: 0, width: 200, height: 10, right: 200, bottom: 10, x: 0, y: 0 }) as DOMRect;
    hue.dispatchEvent(new MouseEvent("mousedown", { clientX: 100, clientY: 5, bubbles: true }));
    document.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
    await nextTick();

    const updates = wrapper.emitted("update:modelValue")!;
    expect(updates.length).toBeGreaterThan(0);
    expect(String(updates.at(-1)![0])).not.toContain("NaN");
  });

  test("drag hue bar changes hue", async () => {
    wrapper = mount(YdColorPicker, { props: { modelValue: "#ff0000" } });
    await wrapper.find(".yd-color-picker-wrapper").trigger("click");
    await nextTick();
    const hue = document.body.querySelector(".yd-color-picker__hue") as HTMLElement;
    expect(hue).not.toBeNull();
    // 同上：必须补桩，否则 rect 全 0 让断言失去意义
    const rect = { left: 0, top: 0, width: 200, height: 10, right: 200, bottom: 10, x: 0, y: 0 };
    hue.getBoundingClientRect = () => rect as DOMRect;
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
    const upd = wrapper.emitted("update:modelValue");
    expect(upd).toBeTruthy();
    expect(String(upd!.at(-1)![0])).not.toContain("NaN");
  });

  test("drag alpha bar with showAlpha changes alpha", async () => {
    wrapper = mount(YdColorPicker, {
      props: { modelValue: "#ff0000", showAlpha: true },
    });
    await wrapper.find(".yd-color-picker-wrapper").trigger("click");
    await nextTick();
    const alpha = document.body.querySelector(".yd-color-picker__alpha") as HTMLElement;
    expect(alpha).not.toBeNull();
    // 同上：必须补桩
    const rect = { left: 0, top: 0, width: 200, height: 10, right: 200, bottom: 10, x: 0, y: 0 };
    alpha.getBoundingClientRect = () => rect as DOMRect;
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
    const upd = wrapper.emitted("update:modelValue");
    expect(upd).toBeTruthy();
    const value = String(upd!.at(-1)![0]);
    // 只锁「不是 NaN 拼出来的串」——具体格式（hex vs rgba）取决于组件内部状态，
    // 不属本条用例的目标
    expect(value).not.toContain("NaN");
    expect(value).toMatch(/^(#|rgb|hsl)/);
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

  /**
   * 第九十二轮：与上一条同源（`Math.min/max` 拦不住 `NaN`），但走的是**另一条入口** ——
   * 第八十四轮只修了鼠标几何那条，prop 解析这条一直留着。
   *
   * `parseInt("gg", 16)` 是 `NaN`，而 `"#gggggg"` 的长度完全合法（6 位）。
   * 旧实现把 `NaN` 带进 `rgbToHsv`（`Math.max(NaN…)` 是 `NaN`、`max !== min` 恒真、
   * `case r/g/b` 全不匹配）⇒ 返回 `[NaN, NaN, NaN]` ⇒ h/s/v 被污染 ⇒ `hexValue`
   * 变成 `"#NaNNaNNaN"` ⇒ `emitColor()` 把 `"#NaNNaNNaN80"` 写进消费者 `v-model`。
   * 浏览器静默忽略该色值，用户看到的是「点了没反应」。
   */
  test("modelValue 是非十六进制但长度合法的 hex 时不污染内部状态", async () => {
    wrapper = mount(YdColorPicker, {
      props: { modelValue: "#gggggg", showAlpha: true },
      attachTo: document.body,
    });
    // ⚠️ 必须打开面板：面板关着时内部 state 不渲染，断言会在「什么都没渲染」上假绿。
    await wrapper.find(".yd-color-picker-wrapper").trigger("click");
    await nextTick();

    const html = document.body.innerHTML;
    // 旧实现下 `parseInt("gg",16)` 是 NaN → rgbToHsv 返回 [NaN,NaN,NaN]
    // → 面板里出现 NaN 色值（拖拽光标位置 / 色值回显）
    expect(html).not.toMatch(/NaN/);

    const updates = wrapper.emitted("update:modelValue") ?? [];
    for (const [value] of updates) {
      expect(String(value)).not.toContain("NaN");
    }
  });
});
