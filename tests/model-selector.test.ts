/**
 * YdModelSelector 组件测试 — 覆盖 provider 分组、change 载荷与 v-model 同步
 */
import { describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import YdModelSelector from "../src/components/base/model-selector/model-selector.vue";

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
  test("change emits the full option including provider and meta", async () => {
    const wrapper = mountSelector();
    const select = wrapper.findComponent(YdSelectStub);
    select.vm.$emit("change", "gpt-4o");
    await wrapper.vm.$nextTick();
    expect(wrapper.emitted("change")![0]).toEqual([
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

  test("shows provider color dot on trigger for known provider", () => {
    const wrapper = mountSelector({ modelValue: "gpt-4o" });
    const dot = wrapper.find(".yd-model-selector__model-icon svg");
    expect(dot.exists()).toBe(true);
    expect(dot.attributes("style")).toContain("#10a37f");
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
