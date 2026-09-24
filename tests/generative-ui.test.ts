/**
 * YdGenerativeUi / YdToolUi 表征测试 — 验证渲染器注册表与 fallback。
 */
import { describe, expect, test } from "vite-plus/test";
import { h } from "vue";
import { mount } from "@vue/test-utils";
import {
  YdGenerativeUi,
  registerToolRenderer,
  getToolRenderer,
} from "../src/components/base/generative-ui/index";
import type { AiToolCall } from "../src/composables/use-chat";

const call: AiToolCall = {
  name: "weather",
  arguments: { city: "Shanghai" },
  status: "success",
};

describe("tool renderer registry", () => {
  test("registers and retrieves a renderer", () => {
    const fn = () => h("div", "weather-ui");
    registerToolRenderer("weather", fn);
    expect(getToolRenderer("weather")).toBe(fn);
  });
});

describe("YdGenerativeUi", () => {
  test("renders registered tool UI", () => {
    registerToolRenderer("weather", () => h("div", { class: "custom-weather" }, "28°C"));
    const wrapper = mount(YdGenerativeUi, { props: { calls: [call] } });
    expect(wrapper.find(".custom-weather").exists()).toBe(true);
  });

  test("falls back to raw args when no renderer", () => {
    const wrapper = mount(YdGenerativeUi, {
      props: { calls: [{ name: "unknown", arguments: { a: 1 }, status: "running" }] },
    });
    expect(wrapper.find(".yd-tool-ui__raw").exists()).toBe(true);
  });
});
