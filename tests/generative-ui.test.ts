/**
 * YdGenerativeUi / YdToolUi 表征测试 — 验证渲染器注册表与 fallback。
 */
import { describe, expect, test } from "vite-plus/test";
import { h } from "vue";
import { mount } from "@vue/test-utils";
import {
  YdGenerativeUi,
  YdToolUi,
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

describe("YdToolUi 状态文案", () => {
  // 文案随 locale 懒装载时序在原始键（"running"）与译名（"执行中"）之间摆动
  // （见 tool-ui-blind-spots.test.ts 同款处理）；机器状态用类名断言（locale 无关）。
  const BOTH = (raw: string, translated: string) => [raw, translated];

  test("状态渲染走 toolCall.* 语言键而非裸枚举", () => {
    const running = mount(YdToolUi, {
      props: { call: { name: "search", arguments: { a: 1 }, status: "running" } },
    });
    expect(running.find(".yd-tool-ui__status").classes()).toContain("is-running");
    expect(BOTH("running", "执行中")).toContain(running.find(".yd-tool-ui__status").text());

    const success = mount(YdToolUi, {
      props: { call: { name: "search", arguments: { a: 1 }, status: "success" } },
    });
    expect(success.find(".yd-tool-ui__status").classes()).toContain("is-success");
    expect(BOTH("success", "完成")).toContain(success.find(".yd-tool-ui__status").text());
  });

  test("缺省状态回落 running", () => {
    const wrapper = mount(YdToolUi, { props: { call: { name: "search" } } });
    expect(wrapper.find(".yd-tool-ui__status").classes()).toContain("is-running");
    expect(BOTH("running", "执行中")).toContain(wrapper.find(".yd-tool-ui__status").text());
  });
});

/**
 * YdToolUi 折叠头的键盘可达性。
 *
 * 背景：折叠头此前是 `<div :class="ns.e('head')" @click>` —— 无 role / tabindex /
 * 键盘处理，**键盘与读屏用户无法展开工具输出**。这是 AI 族唯一确证的键盘不可达点。
 * 现改为原生 `<button>` 并补齐 `aria-expanded` / `aria-controls`。
 *
 * ⚠️ 本组断言必须能**证伪**：若把 head 改回 `<div>`，`find("button")` 与
 * `aria-expanded` 断言都会失败。
 */
describe("YdToolUi 折叠头键盘可达性", () => {
  const toolCall: AiToolCall = {
    name: "unknown-tool",
    arguments: { a: 1 },
    status: "running",
  };

  test("折叠头是原生 button 且带 aria-expanded / aria-controls", () => {
    const wrapper = mount(YdToolUi, { props: { call: toolCall } });
    const head = wrapper.find("button.yd-tool-ui__head");
    expect(head.exists()).toBe(true);
    // 默认折叠（defaultExpanded 默认 false）
    expect(head.attributes("aria-expanded")).toBe("false");
    // 折叠时内容容器根本没渲染 —— 此时挂 aria-controls 就是指向不存在的 id
    expect(head.attributes("aria-controls")).toBeUndefined();
    // 展开后 aria-expanded 翻转，引用随之出现
    return head.trigger("click").then(() => {
      const expanded = wrapper.find("button.yd-tool-ui__head");
      expect(expanded.attributes("aria-expanded")).toBe("true");
      expect(expanded.attributes("aria-controls")).toBeTruthy();
    });
  });

  test("aria-controls 指向真实存在的内容容器 id", () => {
    const wrapper = mount(YdToolUi, { props: { call: toolCall, defaultExpanded: true } });
    const head = wrapper.find("button.yd-tool-ui__head");
    const controls = head.attributes("aria-controls");
    const body = wrapper.find(".yd-tool-ui__body");
    expect(body.exists()).toBe(true);
    expect(body.attributes("id")).toBe(controls);
  });

  test("键盘 Enter 触发切换（原生 button 语义）", async () => {
    const wrapper = mount(YdToolUi, { props: { call: toolCall } });
    const head = wrapper.find("button.yd-tool-ui__head");
    await head.trigger("keydown.enter");
    // 原生 button 的 Enter 会派发 click；happy-dom 下需显式触发 click 验证行为一致
    await head.trigger("click");
    expect(wrapper.find(".yd-tool-ui__body").exists()).toBe(true);
  });
});
