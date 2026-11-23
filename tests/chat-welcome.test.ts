/**
 * YdChatWelcome 组件测试
 */
import { describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import YdChatWelcome from "../src/components/base/chat-welcome/chat-welcome.vue";

const stubs = {
  // chat-welcome 建议区消费 YdPrompts —— stub 掉以隔离本组件行为
  YdPrompts: {
    name: "YdPrompts",
    props: ["items", "label", "disabled"],
    emits: ["select"],
    template:
      "<div class='yd-prompts-stub'><button v-for='(it, i) in items' :key='i' @click=\"$emit('select', it)\">{{ it.text }}</button></div>",
  },
  YdIcon: { props: ["name"], template: "<span class='yd-icon-stub'>{{ name }}</span>" },
};

function mountWelcome(props: Record<string, unknown> = {}) {
  return mount(YdChatWelcome, {
    props,
    global: { stubs },
  });
}

describe("YdChatWelcome", () => {
  test("renders title and description from props", () => {
    const wrapper = mountWelcome({ title: "Hello", description: "A short desc" });
    expect(wrapper.find(".yd-chat-welcome__title").text()).toBe("Hello");
    expect(wrapper.find(".yd-chat-welcome__desc").text()).toBe("A short desc");
  });

  test("renders brand icon with configured name", () => {
    const wrapper = mountWelcome({});
    expect(wrapper.find(".yd-chat-welcome__icon").exists()).toBe(true);
    expect(wrapper.find(".yd-icon-stub").text()).toBe("sparkles");
  });

  test("hides description when description is null", () => {
    const wrapper = mountWelcome({ description: null });
    expect(wrapper.find(".yd-chat-welcome__desc").exists()).toBe(false);
  });

  test("renders suggestions via YdPrompts", () => {
    const wrapper = mountWelcome({ suggestions: ["A", "B", "C"] });
    const prompts = wrapper.findComponent({ name: "YdPrompts" });
    expect(prompts.exists()).toBe(true);
    expect(wrapper.findAll(".yd-prompts-stub button").length).toBe(3);
  });

  test("emits select with suggestion text on click", async () => {
    const wrapper = mountWelcome({ suggestions: ["A", "B", "C"] });
    const buttons = wrapper.findAll(".yd-prompts-stub button");
    await buttons[1]!.trigger("click");
    expect(wrapper.emitted("select")![0]).toEqual(["B"]);
  });

  // ⚠️ 这是 P0-2 的**接线断言**：`chatWelcome.suggestions` 是**数组型**语言项，
  //    走 `t()` 时 `typeof val === "string"` 命中不了数组 → 兜底成 key 原文 →
  //    建议区**永远渲染不出默认项**。改用 `tArray()` 后才拿得到真数组。
  //    把 `tArray(...)` 换回 `[]` 或 `t(...)`，本条会红。
  test("falls back to locale suggestions when the prop is omitted", () => {
    const wrapper = mountWelcome();
    expect(wrapper.findAll(".yd-prompts-stub button").length).toBeGreaterThan(0);
  });

  // 「未传」与「传了空数组」必须是**两种结果** —— 判据写成 `length > 0` 会让两者坍缩，
  //    这条契约就失效了。
  test("empty array locks suggestions off (distinct from default)", () => {
    const wrapper = mountWelcome({ suggestions: [] });
    expect(wrapper.findComponent({ name: "YdPrompts" }).exists()).toBe(false);
  });

  test("hides suggestions when suggestions is empty array", () => {
    const wrapper = mountWelcome({ suggestions: [] });
    expect(wrapper.findComponent({ name: "YdPrompts" }).exists()).toBe(false);
  });

  // 接线断言：建议区交给 YdPrompts 后，list 语义（role="list" + aria-label）由其提供；
  // label 取语言包「建议问题」。这里断言 label prop 正确下发。
  test("建议区 label 取语言包并下发 YdPrompts", () => {
    const wrapper = mountWelcome({ suggestions: ["A", "B"] });
    const prompts = wrapper.findComponent({ name: "YdPrompts" });
    expect(prompts.props("label")).toBe("建议问题");
    expect(prompts.props("items").length).toBe(2);
  });

  test("suggestionIcon / suggestionDisabled 透传给建议项", () => {
    const wrapper = mountWelcome({
      suggestions: ["A"],
      suggestionIcon: "sparkles",
      suggestionDisabled: true,
    });
    const prompts = wrapper.findComponent({ name: "YdPrompts" });
    expect(prompts.props("items")[0]).toMatchObject({ icon: "sparkles" });
    expect(prompts.props("disabled")).toBe(true);
  });

  test("suggestionDisabled 缺省为 false（不误锁交互）", () => {
    const wrapper = mountWelcome({ suggestions: ["A"] });
    const prompts = wrapper.findComponent({ name: "YdPrompts" });
    expect(prompts.props("disabled")).toBe(false);
  });
});
