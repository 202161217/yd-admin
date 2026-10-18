/**
 * YdModelSelector 组件测试 — 覆盖 provider 分组、change 载荷与 v-model 同步
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import YdModelSelector from "../src/components/base/model-selector/model-selector.vue";

const ROOT = resolve(import.meta.dirname, "..");

const options = [
  { label: "gpt-4o", value: "gpt-4o", provider: "openai", meta: { context_length: 128 } },
  { label: "gpt-4o-mini", value: "gpt-4o-mini", provider: "openai" },
  { label: "claude-3.5", value: "claude-3.5", provider: "anthropic" },
  { label: "local-model", value: "local" },
];

const YdSelectStub = {
  props: ["modelValue", "options", "placeholder"],
  emits: ["update:modelValue", "change"],
  template: "<div class='yd-select-stub'><slot name='prefix' /></div>",
};

function mountSelector(props: Record<string, unknown> = {}) {
  return mount(YdModelSelector, {
    props: { options, ...props },
    global: { stubs: { YdSelect: YdSelectStub, YdIcon: true } },
  });
}

describe("YdModelSelector — provider grouping", () => {
  test("groups options by provider with capitalized labels", () => {
    const wrapper = mountSelector();
    const select = wrapper.findComponent(YdSelectStub);
    const passed = select.props("options") as Array<{ label: string; options: unknown[] }>;
    expect(passed).toHaveLength(3);
    const labels = passed.map((g) => g.label);
    expect(labels).toEqual(["Openai", "Anthropic", "其他"]);
    const openai = passed[0]!.options as Array<{ label: string; value: string }>;
    expect(openai.map((o) => o.value)).toEqual(["gpt-4o", "gpt-4o-mini"]);
  });

  test("flat options when no provider present", () => {
    const wrapper = mountSelector({
      options: [
        { label: "a", value: "a" },
        { label: "b", value: "b" },
      ],
    });
    const passed = wrapper.findComponent(YdSelectStub).props("options") as Array<{
      label: string;
      value: string;
    }>;
    expect(Array.isArray(passed)).toBe(true);
    expect(passed[0]).toEqual({ label: "a", value: "a" });
  });

  test("placeholder falls back to i18n", () => {
    const wrapper = mountSelector();
    const passed = wrapper.findComponent(YdSelectStub).props("placeholder");
    expect(passed).toBe("选择模型...");
  });
});

describe("YdModelSelector — events", () => {
  test("change 只回传 value（与 YdSelect/YdCheckbox 一致）", async () => {
    const wrapper = mountSelector();
    const select = wrapper.findComponent(YdSelectStub);
    select.vm.$emit("change", "gpt-4o");
    await wrapper.vm.$nextTick();
    expect(wrapper.emitted("change")![0]).toEqual(["gpt-4o"]);
  });

  test("option-change 回传完整 option（含 provider 与 meta）", async () => {
    const wrapper = mountSelector();
    const select = wrapper.findComponent(YdSelectStub);
    select.vm.$emit("change", "gpt-4o");
    await wrapper.vm.$nextTick();
    expect(wrapper.emitted("option-change")![0]).toEqual([
      { label: "gpt-4o", value: "gpt-4o", provider: "openai", meta: { context_length: 128 } },
    ]);
  });

  test("v-model updates when select changes", async () => {
    const wrapper = mountSelector({ modelValue: "gpt-4o" });
    const select = wrapper.findComponent(YdSelectStub);
    select.vm.$emit("update:modelValue", "claude-3.5");
    await wrapper.vm.$nextTick();
    expect(wrapper.emitted("update:modelValue")!.at(-1)).toEqual(["claude-3.5"]);
  });

  test("provider 品牌色走 token，不再内置 hex（R19）", () => {
    const wrapper = mountSelector({ modelValue: "gpt-4o" });
    const dot = wrapper.find(".yd-model-selector__model-icon svg");
    expect(dot.exists()).toBe(true);
    const style = dot.attributes("style") ?? "";
    expect(style).toContain("var(--yd-ai-provider-openai");
    // 硬编码 hex 在暗色主题下不会跟随变化 —— 表现为深底上一颗看不见的暗色圆点
    expect(style).not.toMatch(/#[0-9a-f]{3,8}\b/i);
  });

  test("provider 名归一成 slug：大小写 / 空格 / 连字符都能命中 token", () => {
    const cases: Array<[string, string]> = [
      ["OpenAI", "openai"],
      ["Anthropic ", "anthropic"],
      ["  Mistral  ", "mistral"],
      ["google-ai", "google-ai"],
      ["AI 21 Labs", "ai-21-labs"],
    ];
    for (const [provider, slug] of cases) {
      const wrapper = mountSelector({
        modelValue: "m",
        options: [{ label: "m", value: "m", provider }],
      });
      const style = wrapper.find(".yd-model-selector__model-icon svg").attributes("style") ?? "";
      expect(style, provider).toContain(`var(--yd-ai-provider-${slug}`);
    }
  });

  test("未知 provider 与无 provider 都回落到默认色 token", () => {
    const unknown = mountSelector({
      modelValue: "x",
      options: [{ label: "x", value: "x", provider: "Some New Vendor" }],
    });
    expect(unknown.find(".yd-model-selector__model-icon svg").attributes("style")).toContain(
      "var(--yd-ai-provider-some-new-vendor, var(--yd-ai-provider-default))",
    );

    const none = mountSelector({ modelValue: "local" });
    expect(none.find(".yd-model-selector__model-icon svg").attributes("style")).toContain(
      "var(--yd-ai-provider-default)",
    );
  });

  test("providerColor 显式覆盖 token", () => {
    const wrapper = mountSelector({
      modelValue: "m",
      options: [{ label: "m", value: "m", provider: "openai", providerColor: "rebeccapurple" }],
    });
    const style = wrapper.find(".yd-model-selector__model-icon svg").attributes("style") ?? "";
    expect(style).toContain("rebeccapurple");
    expect(style).not.toContain("--yd-ai-provider-openai");
  });

  test("品牌色 token 真的在主题里定义了（否则静默回落成灰点）", () => {
    const css = readFileSync(resolve(ROOT, "src/styles/tokens/ai.css"), "utf-8");
    for (const provider of ["default", "openai", "anthropic", "google", "mistral", "cohere"]) {
      const defined = [...css.matchAll(new RegExp(`--yd-ai-provider-${provider}\\s*:`, "g"))];
      expect(defined.length, `--yd-ai-provider-${provider}`).toBeGreaterThan(0);
    }
    // 亮色之外必须有暗色覆盖，否则深色主题下对比度不足
    const darkBlock = css.slice(css.indexOf('[data-theme="dark"]'));
    for (const provider of ["openai", "anthropic", "google", "mistral", "cohere"]) {
      expect(darkBlock, `dark --yd-ai-provider-${provider}`).toContain(
        `--yd-ai-provider-${provider}:`,
      );
    }
  });

  test("shows model info meta tags", () => {
    const wrapper = mountSelector({ modelValue: "gpt-4o", showInfo: true });
    const tags = wrapper.findAll(".yd-model-selector__info-tag");
    expect(tags.length).toBeGreaterThan(0);
    expect(tags[0]!.text()).toContain("128k");
  });

  test("上下文标签走共享换算：非法 context_length 不出标签", () => {
    const wrapper = mountSelector({
      modelValue: "bad",
      showInfo: true,
      options: [{ label: "bad", value: "bad", meta: { context_length: 0 } }],
    });
    expect(wrapper.findAll(".yd-model-selector__info-tag").length).toBe(0);
  });

  test("上下文标签与 token-counter 的分母同源（128 ⇒ 128k）", () => {
    const wrapper = mountSelector({ modelValue: "gpt-4o", showInfo: true });
    const tag = wrapper.find(".yd-model-selector__info-tag");
    expect(tag.text()).toContain("128k");
    expect(tag.text()).toContain("上下文");
  });
});

describe("YdModelSelector — prefix icon", () => {
  test("showIcon 默认渲染模型图标，且不向 span 注入 SVG 专有属性", () => {
    // 真实 YdIcon（不用 stub）：根是 <span>，focusable 属 SVG，落到 span 上无效
    const wrapper = mount(YdModelSelector, { props: { options } });
    const prefix = wrapper.find(".yd-model-selector__prefix");
    expect(prefix.exists()).toBe(true);
    const icon = prefix.find(".yd-icon");
    expect(icon.exists()).toBe(true);
    expect(icon.attributes("focusable")).toBeUndefined();
    // aria-hidden 由外层 prefix 容器负责，图标本身不再叠加
    expect(prefix.attributes("aria-hidden")).toBe("true");
  });

  test("showIcon=false 时不渲染图标（负例正对照）", () => {
    const wrapper = mount(YdModelSelector, { props: { options, showIcon: false } });
    // 只统计 prefix 区内的图标：YdSelect 自身也会渲染 .yd-icon（清空/箭头）
    const prefix = wrapper.find(".yd-model-selector__prefix");
    expect(prefix.exists()).toBe(true);
    expect(prefix.findAll(".yd-icon")).toHaveLength(0);
  });
});
