/**
 * YdDateRangePicker —— `role="combobox"` 的触发器必须能被 Enter / Space / ArrowDown 打开。
 *
 * 此前 `handleKeydown` 只认 `ArrowDown`：键盘用户把焦点放在触发器上按 `Enter`
 * **毫无反应**，而 `date-picker` 三个键都能开 —— 同族里落单的那一个。
 *
 * `role="combobox"` 对辅助技术承诺的是「这个控件可展开」，而 Enter / Space 是
 * 最基本的两个激活键（WCAG 2.1.1 键盘可达）。
 */
import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdDateRangePicker from "../src/components/base/date-picker/date-range-picker.vue";

describe("YdDateRangePicker – keyboard opens the panel", () => {
  const wrappers: ReturnType<typeof mount>[] = [];

  afterEach(() => {
    wrappers.splice(0).forEach((w) => w.unmount());
    document.body.innerHTML = "";
  });

  async function pressTrigger(key: string, opts: { disabled?: boolean } = {}) {
    const wrapper = mount(YdDateRangePicker, {
      props: opts.disabled ? { disabled: true } : {},
      attachTo: document.body,
    });
    wrappers.push(wrapper);

    const trigger = wrapper.find("[role='combobox']");
    await trigger.trigger("focus");
    trigger.element.dispatchEvent(
      new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }),
    );
    await nextTick();
    await new Promise((resolve) => setTimeout(resolve, 60));

    const opened = !!document.body.querySelector("[role='dialog']");
    return { wrapper, opened };
  }

  test.each(["Enter", " ", "ArrowDown"])("%s opens the panel", async (key) => {
    const { opened } = await pressTrigger(key);
    expect(opened).toBe(true);
  });

  test("disabled trigger ignores every key", async () => {
    for (const key of ["Enter", " ", "ArrowDown"]) {
      const { opened } = await pressTrigger(key, { disabled: true });
      expect(opened).toBe(false);
      document.body.innerHTML = "";
    }
  });

  test("keys are inert while the panel is already open", async () => {
    const wrapper = mount(YdDateRangePicker, { attachTo: document.body });
    wrappers.push(wrapper);

    const trigger = wrapper.find("[role='combobox']");
    await trigger.trigger("focus");
    trigger.element.dispatchEvent(
      new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true, cancelable: true }),
    );
    await nextTick();
    await new Promise((resolve) => setTimeout(resolve, 60));
    expect(document.body.querySelectorAll("[role='dialog']").length).toBe(1);

    // 再按 Enter 不应重开一个（面板是单实例，重开会重置已选起点）
    trigger.element.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }),
    );
    await nextTick();
    expect(document.body.querySelectorAll("[role='dialog']").length).toBe(1);
  });
});
