/**
 * T2.1 盲区第四批（收官）：YdImagePreviewGroup / YdLayoutContent / YdToolUi /
 * YdButtonGroup / YdCheckboxGroup / YdLayoutFooter / YdLoginCentered
 */
import { describe, expect, test } from "vite-plus/test";
import { defineComponent, h, inject } from "vue";
import { mount } from "@vue/test-utils";
import YdImagePreviewGroup from "../src/components/data-display/image/image-preview-group.vue";
import { IMAGE_PREVIEW_GROUP_KEY } from "../src/constants/injection-keys";
import YdLayoutContent from "../src/components/layout/layout/layout-content.vue";
import YdToolUi from "../src/components/base/generative-ui/tool-ui.vue";
import {
  registerToolRenderer,
  unregisterToolRenderer,
} from "../src/components/base/generative-ui/register-tool";
import YdButtonGroup from "../src/components/base/button-group/button-group.vue";
import YdCheckboxGroup from "../src/components/base/checkbox/checkbox-group.vue";
import YdLayoutFooter from "../src/components/layout/layout/layout-footer.vue";
import YdLoginCentered from "../src/components/base/login/login-centered.vue";

describe("YdToolUi", () => {
  const call = { name: "web_search", arguments: { query: "vue3" }, status: "success" };

  test("头部渲染工具名与状态，默认折叠（无 body）", () => {
    const w = mount(YdToolUi, { props: { call } });
    expect(w.find(".yd-tool-ui__name").text()).toBe("web_search");
    // 机器状态用类名断言（locale 无关）；文案随 locale 懒装载时序在
    // 原始键（"success"）与译名（"完成"）之间摆动，两态皆合法。
    // 但「原始语言键」不合法 —— `t()` 缺键时返回 `toolCall.<x>` 全串，
    // 那是把 key 渲染给用户（第二百三十七轮）。
    expect(w.find(".yd-tool-ui__status").classes()).toContain("is-success");
    const statusText = w.find(".yd-tool-ui__status").text();
    expect(statusText).toBeTruthy();
    expect(statusText).not.toContain("toolCall.");
    expect(w.find(".yd-tool-ui__body").exists()).toBe(false);
    expect(w.find(".yd-tool-ui__head").attributes("aria-expanded")).toBe("false");
  });

  test("点击头部展开：无注册渲染器时显示格式化参数 JSON", async () => {
    const w = mount(YdToolUi, { props: { call } });
    await w.find(".yd-tool-ui__head").trigger("click");
    expect(w.find(".yd-tool-ui__body").exists()).toBe(true);
    expect(w.find(".yd-tool-ui__head").attributes("aria-expanded")).toBe("true");
    expect(w.find(".yd-tool-ui__raw").text()).toContain('"query": "vue3"');
  });

  test("defaultExpanded 直接展开", () => {
    const w = mount(YdToolUi, { props: { call, defaultExpanded: true } });
    expect(w.find(".yd-tool-ui__body").exists()).toBe(true);
  });

  test("注册的自定义渲染器优先生效", async () => {
    registerToolRenderer("custom_tool", () => h("div", { class: "custom-render" }, "自定义渲染"));
    try {
      const w = mount(YdToolUi, {
        props: { call: { name: "custom_tool", arguments: {} }, defaultExpanded: true },
      });
      expect(w.find(".custom-render").text()).toBe("自定义渲染");
    } finally {
      unregisterToolRenderer("custom_tool");
    }
  });

  /**
   * 循环引用参数是 MCP 工具返回的常见形态，而 `JSON.stringify` 对它抛
   * `TypeError`。抛点在 `rawArgs` computed 里 = **渲染期**：点开折叠面板
   * 整个组件就地白屏。同族的 `YdToolCall` / `agent-workflow` 都有 try/catch。
   */
  test("参数含循环引用时展开不抛错（渲染期 TypeError 回归）", async () => {
    const args: Record<string, unknown> = { query: "vue3" };
    args.self = args;
    const w = mount(YdToolUi, {
      props: { call: { name: "web_search", arguments: args, status: "success" } },
    });
    await expect(w.find(".yd-tool-ui__head").trigger("click")).resolves.toBeUndefined();
    expect(w.find(".yd-tool-ui__body").exists()).toBe(true);
    // 降级成 String(obj) = "[object Object]"，有内容可读而不是空/崩溃
    expect(w.find(".yd-tool-ui__raw").text()).toBe("[object Object]");
  });

  test("正向对照：非循环引用仍输出缩进 JSON", async () => {
    const w = mount(YdToolUi, {
      props: { call: { name: "web_search", arguments: { query: "vue3", top: 3 } } },
    });
    await w.find(".yd-tool-ui__head").trigger("click");
    const text = w.find(".yd-tool-ui__raw").text();
    expect(text).toContain('"query": "vue3"');
    expect(text).toContain('"top": 3');
    // 确实是缩进格式（非 String() 降级）
    expect(text).not.toBe("[object Object]");
  });
});
