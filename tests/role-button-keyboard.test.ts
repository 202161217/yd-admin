/**
 * `role="button"` 的元素必须真的能被键盘当作按钮使用。
 *
 * `<span role="button" @click>` 是给辅助技术的承诺：这个位置是按钮。
 * 但若同时缺少 `tabindex`（Tab 键无法聚焦）与 `keydown`（回车/空格无效），
 * 承诺就不兑现 —— 屏幕阅读器会念「按钮」，用户按下却什么也不会发生。
 * `vue-tsc` 与全部 31 个守卫都看不见：`role` 是合法属性、`@click` 是合法监听。
 *
 * 实测缺口（2026-11-23 第一百零二轮）：
 * - `input` / `color-picker` / `tree-select` 的 clear 按钮：三者都是同一份拷贝
 * - `date-picker` 的年月切换标题：有 `tabindex` 但回车无效
 */
import { describe, test, expect } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdInput from "../src/components/base/input/input.vue";
import YdColorPicker from "../src/components/base/color-picker/color-picker.vue";
import YdTreeSelect from "../src/components/base/tree-select/tree-select.vue";
import YdInputTag from "../src/components/base/input-tag/input-tag.vue";
import YdDatePicker from "../src/components/base/date-picker/date-picker.vue";

/** 按 Enter 或 Space 应触发 click 语义 */
async function press(el: Element, key: "Enter" | " ") {
  el.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }));
  await nextTick();
}

function clearButton(wrapper: ReturnType<typeof mount>, cls: string) {
  const el = wrapper.find(`.${cls}`);
  expect(el.exists()).toBe(true);
  return el.element;
}

describe("clear 按钮的键盘可达性", () => {
  test("YdInput clear：role=button 且有 tabindex，Enter 触发清空", async () => {
    const wrapper = mount(YdInput, { props: { modelValue: "abc", clearable: true } });
    const el = clearButton(wrapper, "yd-input__clear");
    expect(el.getAttribute("role")).toBe("button");
    expect(el.getAttribute("tabindex")).toBe("0");

    await press(el, "Enter");
    const emitted = wrapper.emitted("update:modelValue");
    expect(emitted).toBeTruthy();
    expect(emitted!.at(-1)).toEqual([""]);
    expect(wrapper.emitted("clear")).toBeTruthy();
  });

  test("YdInput clear：Space 同样触发清空（原生 button 语义）", async () => {
    const wrapper = mount(YdInput, { props: { modelValue: "abc", clearable: true } });
    const el = clearButton(wrapper, "yd-input__clear");

    await press(el, " ");
    expect(wrapper.emitted("update:modelValue")!.at(-1)).toEqual([""]);
  });

  test("YdInput clear：鼠标点击仍然生效（正向对照）", async () => {
    const wrapper = mount(YdInput, { props: { modelValue: "abc", clearable: true } });
    await wrapper.find(".yd-input__clear").trigger("click");
    expect(wrapper.emitted("update:modelValue")!.at(-1)).toEqual([""]);
  });

  test("YdColorPicker clear：tabindex 存在且 Enter 触发清空", async () => {
    const wrapper = mount(YdColorPicker, { props: { modelValue: "#ff0000", clearable: true } });
    const el = clearButton(wrapper, "yd-color-picker__clear");
    expect(el.getAttribute("tabindex")).toBe("0");

    await press(el, "Enter");
    expect(wrapper.emitted("update:modelValue")).toBeTruthy();
  });

  test("YdTreeSelect clear：tabindex 存在且 Enter 触发清空", async () => {
    const wrapper = mount(YdTreeSelect, {
      props: {
        modelValue: "a",
        clearable: true,
        options: [{ label: "A", value: "a" }],
      },
    });
    const el = clearButton(wrapper, "yd-tree-select__clear");
    expect(el.getAttribute("tabindex")).toBe("0");

    await press(el, "Enter");
    expect(wrapper.emitted("update:modelValue")).toBeTruthy();
  });

  test("YdInputTag clear：图标清空按钮有 role/tabindex/aria-label，Enter 清空", async () => {
    const wrapper = mount(YdInputTag, {
      props: { modelValue: ["a", "b"], clearable: true },
    });
    const el = clearButton(wrapper, "yd-input-tag__clear");
    // 修复前这是裸 <YdIcon>，三者全无，屏幕阅读器只念一个空 span
    expect(el.getAttribute("role")).toBe("button");
    expect(el.getAttribute("tabindex")).toBe("0");
    expect(el.getAttribute("aria-label")).toBeTruthy();

    await press(el, "Enter");
    expect(wrapper.emitted("update:modelValue")!.at(-1)).toEqual([[]]);
  });

  test("YdInputTag clear：鼠标点击仍然生效（正向对照）", async () => {
    const wrapper = mount(YdInputTag, {
      props: { modelValue: ["a", "b"], clearable: true },
    });
    await wrapper.find(".yd-input-tag__clear").trigger("click");
    expect(wrapper.emitted("update:modelValue")!.at(-1)).toEqual([[]]);
  });

  test("YdDatePicker 年月标题：Enter 切换为年视图", async () => {
    const wrapper = mount(YdDatePicker, {
      props: { modelValue: "2026-11-23" },
      attachTo: document.body,
    });
    await nextTick();
    await wrapper.find("input").trigger("click");
    await nextTick();

    // 面板 Teleport 到 body，须在 document 上找
    const panels = [...document.querySelectorAll(".yd-date-picker__panel")];
    expect(panels.length, "面板应已打开").toBeGreaterThan(0);
    const trigger = [...document.querySelectorAll('[role="button"][tabindex="0"]')].find((el) =>
      /2026/.test(el.textContent || ""),
    );
    expect(trigger, "年月切换标题应当存在").toBeTruthy();

    expect(document.querySelector(".yd-date-picker__years")).toBeNull();
    trigger!.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    await nextTick();
    expect(document.querySelector(".yd-date-picker__years"), "Enter 后应切到年视图").not.toBeNull();
    wrapper.unmount();
  });
});
