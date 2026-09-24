/**
 * YdStopButton 组件测试 — 覆盖渲染、点击事件、禁用态
 */
import { describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import YdStopButton from "../src/components/base/stop-button/stop-button.vue";

describe("YdStopButton", () => {
  test("renders stop square and default label", () => {
    const wrapper = mount(YdStopButton);
    expect(wrapper.find(".yd-stop-button__square").exists()).toBe(true);
    expect(wrapper.attributes("aria-label")).toBeTruthy();
  });

  test("emits stop on click", async () => {
    const wrapper = mount(YdStopButton);
    await wrapper.find("button").trigger("click");
    expect(wrapper.emitted("stop")).toBeTruthy();
  });

  test("disabled button does not emit", async () => {
    const wrapper = mount(YdStopButton, { props: { disabled: true } });
    await wrapper.find("button").trigger("click");
    expect(wrapper.emitted("stop")).toBeFalsy();
  });

  test("shows label text when provided", () => {
    const wrapper = mount(YdStopButton, { props: { label: "停止生成" } });
    expect(wrapper.text()).toContain("停止生成");
  });
});
