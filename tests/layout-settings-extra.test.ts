/**
 * YdLayoutSettings 补充测试 — 覆盖各设置项按钮的 emit 处理器（theme/fontSize/siderWidth/collapsed/waterfall）。
 * 注意：YdDrawer 默认 Teleport 到 body，故设置项按钮位于 document.body 中（原生元素，用 .click() 触发）。
 */
import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import YdLayoutSettings from "../src/components/layout/layout/layout-settings.vue";
import type { SettingItem } from "../src/components/layout/layout/layout-types";

afterEach(() => {
  document.body.innerHTML = "";
});

const settingsList: SettingItem[] = [
  { key: "theme", type: "theme", label: "主题" },
  { key: "fontSize", type: "fontSize", label: "字号" },
  { key: "siderWidth", type: "siderWidth", label: "侧栏宽度" },
  { key: "collapsed", type: "collapsed", label: "折叠" },
  { key: "waterfall", type: "waterfall", label: "瀑布流" },
  { key: "custom", type: "custom", slot: "customSlot", label: "自定义" },
];

function baseProps(overrides: Record<string, unknown> = {}) {
  return {
    visible: true,
    settingsList,
    theme: "light" as const,
    collapsed: false,
    siderWidth: 200,
    waterfall: false,
    popupAlign: "container" as const,
    fontSize: "medium",
    ...overrides,
  };
}

function clickOpts(idx: number) {
  const opts = Array.from(
    document.body.querySelectorAll(".yd-layout-settings__option"),
  ) as HTMLElement[];
  opts[idx]!.click();
}

describe("YdLayoutSettings (extra)", () => {
  test("selecting a theme emits update:theme", async () => {
    const wrapper = mount(YdLayoutSettings, { props: baseProps(), attachTo: document.body });
    clickOpts(1);
    expect(wrapper.emitted("update:theme")![0]).toEqual(["dark"]);
    wrapper.unmount();
  });

  test("selecting a font size emits update:fontSize", async () => {
    const wrapper = mount(YdLayoutSettings, { props: baseProps(), attachTo: document.body });
    const opts = Array.from(
      document.body.querySelectorAll(".yd-layout-settings__option"),
    ) as HTMLElement[];
    opts.slice(3, 7)[0]!.click();
    expect(wrapper.emitted("update:fontSize")![0]).toEqual(["mini"]);
    wrapper.unmount();
  });

  test("selecting a sider width emits update:siderWidth", async () => {
    const wrapper = mount(YdLayoutSettings, { props: baseProps(), attachTo: document.body });
    const opts = Array.from(
      document.body.querySelectorAll(".yd-layout-settings__option"),
    ) as HTMLElement[];
    opts.slice(7, 10)[2]!.click();
    expect(wrapper.emitted("update:siderWidth")![0]).toEqual([240]);
    wrapper.unmount();
  });

  test("toggling collapsed emits update:collapsed via switch", async () => {
    const wrapper = mount(YdLayoutSettings, { props: baseProps() });
    const switchEl = wrapper.findComponent({ name: "YdSwitch" });
    await switchEl.vm.$emit("update:modelValue", true);
    expect(wrapper.emitted("update:collapsed")![0]).toEqual([true]);
  });

  test("selecting waterfall traditional emits update:waterfall false and popupAlign container", async () => {
    const wrapper = mount(YdLayoutSettings, { props: baseProps(), attachTo: document.body });
    const opts = Array.from(
      document.body.querySelectorAll(".yd-layout-settings__option"),
    ) as HTMLElement[];
    opts.slice(10, 13)[0]!.click();
    expect(wrapper.emitted("update:waterfall")![0]).toEqual([false]);
    expect(wrapper.emitted("update:popupAlign")![0]).toEqual(["container"]);
    wrapper.unmount();
  });

  test("selecting waterfall container emits update:waterfall true and popupAlign container", async () => {
    const wrapper = mount(YdLayoutSettings, { props: baseProps(), attachTo: document.body });
    const opts = Array.from(
      document.body.querySelectorAll(".yd-layout-settings__option"),
    ) as HTMLElement[];
    opts.slice(10, 13)[1]!.click();
    expect(wrapper.emitted("update:waterfall")![0]).toEqual([true]);
    expect(wrapper.emitted("update:popupAlign")![0]).toEqual(["container"]);
    wrapper.unmount();
  });

  test("selecting waterfall floating emits update:waterfall true and popupAlign trigger", async () => {
    const wrapper = mount(YdLayoutSettings, { props: baseProps(), attachTo: document.body });
    const opts = Array.from(
      document.body.querySelectorAll(".yd-layout-settings__option"),
    ) as HTMLElement[];
    opts.slice(10, 13)[2]!.click();
    expect(wrapper.emitted("update:waterfall")![0]).toEqual([true]);
    expect(wrapper.emitted("update:popupAlign")![0]).toEqual(["trigger"]);
    wrapper.unmount();
  });

  test("renders custom slot when item type is custom", async () => {
    const wrapper = mount(YdLayoutSettings, {
      props: baseProps(),
      slots: { custom: "<div class='custom-slot'>hi</div>" },
      attachTo: document.body,
    });
    await new Promise((r) => setTimeout(r, 0));
    expect(document.body.querySelector(".custom-slot")).not.toBeNull();
    wrapper.unmount();
  });

  test("updates visible when drawer update:modelValue emitted", async () => {
    const wrapper = mount(YdLayoutSettings, { props: baseProps() });
    const drawer = wrapper.findComponent({ name: "YdDrawer" });
    await drawer.vm.$emit("update:modelValue", false);
    expect(wrapper.emitted("update:visible")![0]).toEqual([false]);
  });
});
