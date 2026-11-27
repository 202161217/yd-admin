/**
 * YdTimePicker —— `format` 传 `null` 时点选时间不得崩溃。
 *
 * `withDefaults` 只兜 `undefined`，而 `:format="null"`（后端配置字段为空是常态）
 * 会一路穿到 `effectiveFormat` 的 `.replace` 与下游 `formatTime`，在**用户点选
 * 时间的那一刻**抛 `TypeError: Cannot read properties of null (reading 'replace')`。
 *
 * 为什么长期没被发现：这是**惰性求值** —— `effectiveFormat` 只在 `updateValue()`
 * 里被读，挂载时完全不求值。只断言「组件能挂载」的用例在缺陷版上照样绿。
 *
 * 同文件的 `parseTime` 早就有 `typeof value !== "string"` 守卫（注释记录着
 * `:modelValue="null"` 的同一类事故），`effectiveFormat` 是落单的那一处。
 */
import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdTimePicker from "../src/components/base/time-picker/time-picker.vue";

describe("YdTimePicker – null format", () => {
  const wrappers: ReturnType<typeof mount>[] = [];

  afterEach(() => {
    wrappers.splice(0).forEach((w) => w.unmount());
    document.body.innerHTML = "";
  });

  async function selectFirstMinute(props: Record<string, unknown>) {
    const wrapper = mount(YdTimePicker, { props, attachTo: document.body });
    wrappers.push(wrapper);
    const trigger = wrapper.find("[role='combobox']");
    await trigger.trigger("click");
    await nextTick();
    await new Promise((resolve) => setTimeout(resolve, 50));

    const options = document.body.querySelectorAll('[role="option"]');
    expect(options.length).toBeGreaterThan(0);
    (options[1] as HTMLElement).click();
    await nextTick();
    return wrapper;
  }

  test("null format falls back instead of throwing", async () => {
    const wrapper = await selectFirstMinute({ format: null, showSeconds: false });
    const emitted = wrapper.emitted("update:modelValue");
    expect(emitted).toBeDefined();
    expect(typeof emitted![0]![0]).toBe("string");
  });

  test("null format with seconds banner enabled also survives", async () => {
    const wrapper = await selectFirstMinute({ format: null, showSeconds: true });
    const emitted = wrapper.emitted("update:modelValue");
    expect(emitted).toBeDefined();
    // 回落值含秒位
    expect(String(emitted![0]![0])).toMatch(/^\d{2}:\d{2}:\d{2}$/);
  });

  test("empty-string format falls back too", async () => {
    const wrapper = await selectFirstMinute({ format: "", showSeconds: false });
    expect(wrapper.emitted("update:modelValue")).toBeDefined();
  });

  test("a valid format is respected unchanged (positive control)", async () => {
    const wrapper = await selectFirstMinute({ format: "HH:mm", showSeconds: false });
    expect(wrapper.emitted("update:modelValue")![0]![0]).toBe("01:00");
  });

  test("a format ending in ss drops seconds when showSeconds is off", async () => {
    const wrapper = await selectFirstMinute({ format: "HH:mm:ss", showSeconds: false });
    expect(wrapper.emitted("update:modelValue")![0]![0]).toBe("01:00");
  });

  test("showSeconds keeps the seconds token", async () => {
    const wrapper = await selectFirstMinute({ format: "HH:mm:ss", showSeconds: true });
    expect(String(wrapper.emitted("update:modelValue")![0]![0])).toMatch(/^01:00:\d{2}$/);
  });
});
