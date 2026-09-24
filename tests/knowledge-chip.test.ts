/**
 * YdKnowledgeChip 测试 — 标签渲染、上下文占用、可点击。
 */
import { describe, test, expect } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import YdKnowledgeChip from "../src/components/base/knowledge-chip/knowledge-chip.vue";

describe("YdKnowledgeChip", () => {
  test("renders label", () => {
    const wrapper = mount(YdKnowledgeChip, { props: { label: "产品知识库" } });
    expect(wrapper.text()).toContain("产品知识库");
  });

  test("renders usage bar with clamped width", () => {
    const wrapper = mount(YdKnowledgeChip, {
      props: { label: "产品知识库", contextUsage: 35 },
    });
    const usage = wrapper.find(".yd-knowledge-chip__usage");
    expect(usage.exists()).toBe(true);
    expect(usage.attributes("style")).toContain("--usage-width: 35%");
  });

  test("clamps usage to 100", () => {
    const wrapper = mount(YdKnowledgeChip, {
      props: { label: "x", contextUsage: 200 },
    });
    expect(wrapper.find(".yd-knowledge-chip__usage").attributes("style")).toContain("100%");
  });

  test("renders as button when clickable and emits click", async () => {
    const wrapper = mount(YdKnowledgeChip, {
      props: { label: "x", clickable: true },
    });
    const btn = wrapper.find("button.yd-knowledge-chip");
    expect(btn.exists()).toBe(true);
    await btn.trigger("click");
    expect(wrapper.emitted("click")).toHaveLength(1);
  });
});

describe("YdKnowledgeChip 上下文占用（R18）", () => {
  test("usedTokens + contextLength 自动换算（千 token 单位）", () => {
    const wrapper = mount(YdKnowledgeChip, {
      props: { label: "知识库", usedTokens: 32_000, contextLength: 128 },
    });
    expect(wrapper.find(".yd-knowledge-chip__usage").attributes("style")).toContain(
      "--usage-width: 25%",
    );
  });

  test("显式 contextUsage 优先于 usedTokens/contextLength", () => {
    const wrapper = mount(YdKnowledgeChip, {
      props: { label: "知识库", contextUsage: 10, usedTokens: 32_000, contextLength: 128 },
    });
    expect(wrapper.find(".yd-knowledge-chip__usage").attributes("style")).toContain(
      "--usage-width: 10%",
    );
  });

  test("窗口未知时不渲染占条（而不是画一根 0% 的条）", () => {
    const wrapper = mount(YdKnowledgeChip, {
      props: { label: "知识库", usedTokens: 32_000, contextLength: 0 },
    });
    expect(wrapper.find(".yd-knowledge-chip__usage").exists()).toBe(false);
  });

  test("只给 usedTokens 不给窗口也不渲染占条", () => {
    const wrapper = mount(YdKnowledgeChip, {
      props: { label: "知识库", usedTokens: 32_000 },
    });
    expect(wrapper.find(".yd-knowledge-chip__usage").exists()).toBe(false);
  });

  test("占条按档位着色，且对读屏隐藏（信息由 contextLabel 承担）", () => {
    const cases: Array<[number, string]> = [
      [10, "normal"],
      [80, "warning"],
      [95, "danger"],
    ];
    for (const [contextUsage, level] of cases) {
      const wrapper = mount(YdKnowledgeChip, { props: { label: "知识库", contextUsage } });
      const bar = wrapper.find(".yd-knowledge-chip__usage");
      expect(bar.classes()).toContain(`yd-knowledge-chip__usage--${level}`);
      expect(bar.attributes("aria-hidden")).toBe("true");
    }
  });
});
