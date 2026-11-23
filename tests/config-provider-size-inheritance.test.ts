/**
 * ConfigProvider 尺寸继承的接线断言。
 *
 * 背景（第十八轮审计实测，2026-11-23）：15 个组件的 `withDefaults` 里把 `size`
 * 写成了 `"medium"` 字面量，而 resolved 逻辑是 `props.size ?? formContext?.size?.value
 * ?? configSize.value` —— 默认值先兜住，`ConfigProvider` / `Form` 的配置**永远读不到**。
 * `checkbox` / `rate` / `switch` 三个组件的文档明确写着「未传时回落 Form 上下文 /
 * ConfigProvider」，契约被代码违背且无任何守卫可见（prop-drift 只比名字）。
 *
 * 这类缺陷的特征是**删掉实现没有任何测试变红** —— 渲染结果在未配置时完全一样
 * （`DEFAULT_SIZE` 也是 medium）。所以这里断言的是唯一可区分的观测量：
 * 外层 `size="large"` 时子组件的 size 修饰类。
 */
import { mount } from "@vue/test-utils";
import { describe, test, expect, afterEach } from "vite-plus/test";
import { nextTick } from "vue";
import YdConfigProvider from "../src/components/config-provider/config-provider.vue";
import YdCheckbox from "../src/components/base/checkbox/checkbox.vue";
import YdSwitch from "../src/components/base/switch/switch.vue";
import YdRate from "../src/components/base/rate/rate.vue";
import YdInput from "../src/components/base/input/input.vue";
import YdSelect from "../src/components/base/select/select.vue";
import YdSlider from "../src/components/base/slider/slider.vue";
import YdTextarea from "../src/components/base/textarea/textarea.vue";
import YdProgress from "../src/components/data-display/progress/progress.vue";
import YdLoadingBar from "../src/components/feedback/loading-bar/loading-bar.vue";

afterEach(() => {
  document.body.innerHTML = "";
});

function mountInConfig(Component: unknown, inner: string, props: Record<string, unknown> = {}) {
  return mount(
    {
      components: { YdConfigProvider, Inner: Component as never },
      setup: () => ({ innerProps: props }),
      template: `<YdConfigProvider size="large"><Inner v-bind="innerProps">${inner}</Inner></YdConfigProvider>`,
    },
    { attachTo: document.body },
  );
}

describe("ConfigProvider size 继承", () => {
  test("YdCheckbox 继承 size（文档承诺回落 ConfigProvider）", async () => {
    const w = mountInConfig(YdCheckbox, "", { modelValue: true });
    await nextTick();
    const el = w.find(".yd-checkbox-wrapper");
    expect(el.exists()).toBe(true);
    expect(el.classes()).toContain("yd-checkbox-wrapper--large");
  });

  test("YdSwitch 继承 size（文档承诺回落 ConfigProvider）", async () => {
    const w = mountInConfig(YdSwitch, "");
    await nextTick();
    const el = w.find(".yd-switch");
    expect(el.exists()).toBe(true);
    expect(el.classes()).toContain("yd-switch--large");
  });

  test("YdRate 继承 size（文档承诺回落 ConfigProvider）", async () => {
    const w = mountInConfig(YdRate, "", { modelValue: 0 });
    await nextTick();
    const el = w.find(".yd-rate");
    expect(el.exists()).toBe(true);
    expect(el.classes()).toContain("yd-rate--large");
  });

  test("YdInput 继承 size", async () => {
    const w = mountInConfig(YdInput, "", { modelValue: "" });
    await nextTick();
    expect(w.find(".yd-input").classes()).toContain("yd-input--large");
  });

  test("YdSelect 继承 size", async () => {
    const w = mountInConfig(YdSelect, "", { modelValue: "", options: [] });
    await nextTick();
    const el = w.find(".yd-select-wrapper");
    expect(el.exists()).toBe(true);
    expect(el.classes().some((c) => c.includes("--large"))).toBe(true);
  });

  test("YdSlider 继承 size", async () => {
    const w = mountInConfig(YdSlider, "", { modelValue: 0 });
    await nextTick();
    const el = w.find(".yd-slider");
    expect(el.exists()).toBe(true);
    expect(el.classes()).toContain("yd-slider--large");
  });

  test("YdTextarea 继承 size", async () => {
    const w = mountInConfig(YdTextarea, "", { modelValue: "" });
    await nextTick();
    const el = w.find(".yd-textarea");
    expect(el.exists()).toBe(true);
    expect(el.classes().some((c) => c.endsWith("--large"))).toBe(true);
  });

  test("YdProgress 继承 size", async () => {
    const w = mountInConfig(YdProgress, "", { percentage: 30 });
    await nextTick();
    const el = w.find(".yd-progress");
    expect(el.exists()).toBe(true);
    expect(el.classes().some((c) => c.endsWith("--large"))).toBe(true);
  });

  test("YdLoadingBar 继承 size", async () => {
    // `visible` 是内部 ref，只能通过暴露的 start() 打开
    const w = mountInConfig(YdLoadingBar, "");
    await nextTick();
    (w.findComponent({ name: "YdLoadingBar" }).vm as unknown as { start: () => void }).start();
    await nextTick();
    const el = document.body.querySelector(".yd-loading-bar");
    expect(el).not.toBeNull();
    expect(el!.classList.contains("yd-loading-bar--large")).toBe(true);
    w.unmount();
  });

  test("显式 size 仍然优先于 ConfigProvider", async () => {
    const w = mountInConfig(YdSwitch, "", { size: "mini" });
    await nextTick();
    const el = w.find(".yd-switch");
    expect(el.classes()).toContain("yd-switch--mini");
    expect(el.classes()).not.toContain("yd-switch--large");
  });
});
