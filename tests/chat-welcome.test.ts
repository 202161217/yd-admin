/**
 * YdChatWelcome 组件测试
 */
import { describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import YdChatWelcome from "../src/components/base/chat-welcome/chat-welcome.vue";

const stubs = {
  YdButton: { template: "<button @click='$emit(\"click\")'><slot /></button>" },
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

  test("renders suggestion buttons from suggestions", () => {
    const wrapper = mountWelcome({ suggestions: ["A", "B", "C"] });
    const buttons = wrapper.findAll(".yd-chat-welcome__suggestions button");
    expect(buttons.length).toBe(3);
  });

  test("emits select with suggestion text on click", async () => {
    const wrapper = mountWelcome({ suggestions: ["A", "B", "C"] });
    const buttons = wrapper.findAll(".yd-chat-welcome__suggestions button");
    await buttons[1]!.trigger("click");
    expect(wrapper.emitted("select")![0]).toEqual(["B"]);
  });

  test("hides suggestions when suggestions is empty array", () => {
    const wrapper = mountWelcome({ suggestions: [] });
    expect(wrapper.find(".yd-chat-welcome__suggestions").exists()).toBe(false);
  });
});
