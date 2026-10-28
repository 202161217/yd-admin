/**
 * YdAiUsagePanel 测试（I4 / W5-4）—— 直接 usage / 消息列表汇总 /
 * 费用行（币种可配）/ 空态与插槽。
 */
import { describe, test, expect } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import YdAiUsagePanel from "../src/components/base/ai-usage-panel/ai-usage-panel.vue";
import type { AiChatMessage } from "../src/types/ai-message";

describe("YdAiUsagePanel", () => {
  test("直接 usage：input/output/total 渲染", () => {
    const wrapper = mount(YdAiUsagePanel, {
      props: { usage: { input: 1200, output: 800 } },
    });
    expect(wrapper.text()).toContain("1.2k tok");
    expect(wrapper.text()).toContain("800 tok");
    expect(wrapper.text()).toContain("2.0k tok");
  });

  test("usage.total 缺省时按 input+output 补齐；total 显式时优先", () => {
    const sum = mount(YdAiUsagePanel, { props: { usage: { input: 100, output: 50 } } });
    expect(sum.text()).toContain("150 tok");
    const explicit = mount(YdAiUsagePanel, {
      props: { usage: { input: 100, output: 50, total: 999 } },
    });
    expect(explicit.text()).toContain("999 tok");
  });

  test("messages 列表自动汇总各消息 usage", () => {
    const messages = [
      { id: "1", role: "user", content: "q" },
      { id: "2", role: "assistant", content: "a", usage: { input: 100, output: 200 } },
      { id: "3", role: "assistant", content: "b", usage: { input: 10, output: 20 } },
    ] as unknown as AiChatMessage[];
    const wrapper = mount(YdAiUsagePanel, { props: { messages } });
    expect(wrapper.text()).toContain("110 tok"); // input 合计
    expect(wrapper.text()).toContain("220 tok"); // output 合计
    expect(wrapper.text()).toContain("330 tok"); // total 合计
  });

  test("费用行：price > 0 时显示（币种可配），price 缺省不显示", () => {
    const usd = mount(YdAiUsagePanel, {
      props: { usage: { total: 2000 }, pricePer1kTokens: 0.02 },
    });
    expect(usd.text()).toContain("$0.04");
    expect(usd.text()).toContain("费用");

    const cny = mount(YdAiUsagePanel, {
      props: { usage: { total: 2000 }, pricePer1kTokens: 0.02, currency: "CNY" },
    });
    expect(cny.text()).toContain("¥0.04");

    const none = mount(YdAiUsagePanel, { props: { usage: { total: 2000 } } });
    expect(none.text()).not.toContain("¥0.04");
    expect(none.text()).not.toContain("$0.04");
  });

  test("模型名徽标与空态插槽", () => {
    const wrapper = mount(YdAiUsagePanel, { props: { usage: null, model: "glm-4" } });
    expect(wrapper.find(".yd-ai-usage-panel__model").text()).toBe("glm-4");
    expect(wrapper.find(".yd-ai-usage-panel__empty").exists()).toBe(true);
    const scoped = mount(YdAiUsagePanel, {
      props: { usage: null },
      slots: { empty: "<span>nothing</span>" },
    });
    expect(scoped.find(".yd-ai-usage-panel__empty").text()).toBe("nothing");
  });
});
