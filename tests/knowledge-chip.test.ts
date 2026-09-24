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
