/**
 * YdChatBubble 测试 — 角色样式、名称/时间戳、头像开关与默认插槽。
 */
import { describe, test, expect } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import YdChatBubble from "../src/components/base/chat-bubble/chat-bubble.vue";

describe("YdChatBubble — rendering", () => {
  test("renders default slot content", () => {
    const wrapper = mount(YdChatBubble, { slots: { default: "<p>hello</p>" } });
    expect(wrapper.find("p").text()).toBe("hello");
  });

  test("defaults to assistant role and shows avatar", () => {
    const wrapper = mount(YdChatBubble, { slots: { default: "hi" } });
    expect(wrapper.classes()).toContain("yd-chat-bubble--assistant");
    expect(wrapper.find(".yd-chat-bubble__avatar").exists()).toBe(true);
  });

  test("applies role class for user and system", () => {
    const user = mount(YdChatBubble, { props: { role: "user" }, slots: { default: "hi" } });
    expect(user.classes()).toContain("yd-chat-bubble--user");
    const system = mount(YdChatBubble, { props: { role: "system" }, slots: { default: "hi" } });
    expect(system.classes()).toContain("yd-chat-bubble--system");
  });

  test("hides avatar when showAvatar is false", () => {
    const wrapper = mount(YdChatBubble, {
      props: { showAvatar: false },
      slots: { default: "hi" },
    });
    expect(wrapper.find(".yd-chat-bubble__avatar").exists()).toBe(false);
  });
});

describe("YdChatBubble — name & timestamp", () => {
  test("shows name when showName is true", () => {
    const wrapper = mount(YdChatBubble, {
      props: { showName: true, name: "Alice" },
      slots: { default: "hi" },
    });
    expect(wrapper.find(".yd-chat-bubble__name").exists()).toBe(true);
    expect(wrapper.text()).toContain("Alice");
  });

  test("hides name by default", () => {
    const wrapper = mount(YdChatBubble, { slots: { default: "hi" } });
    expect(wrapper.find(".yd-chat-bubble__name").exists()).toBe(false);
  });

  test("shows timestamp when showTimestamp is true", () => {
    const wrapper = mount(YdChatBubble, {
      props: { showTimestamp: true, timestamp: new Date("2024-01-01T10:30:00") },
      slots: { default: "hi" },
    });
    expect(wrapper.find(".yd-chat-bubble__time").exists()).toBe(true);
    expect(wrapper.find(".yd-chat-bubble__time").text()).not.toBe("");
  });

  test("hides timestamp by default", () => {
    const wrapper = mount(YdChatBubble, { slots: { default: "hi" } });
    expect(wrapper.find(".yd-chat-bubble__time").exists()).toBe(false);
  });
});

describe("YdChatBubble — tool 角色（I5/A2）", () => {
  test("tool 角色的默认可访问名不再回落成「你」", () => {
    // displayName 默认只出现在根节点的 aria-label（名字行需 showName 才渲染）
    const wrapper = mount(YdChatBubble, { props: { role: "tool" }, slots: { default: "x" } });
    expect(wrapper.attributes("aria-label")).toBe("工具");

    const withName = mount(YdChatBubble, {
      props: { role: "tool", showName: true },
      slots: { default: "x" },
    });
    expect(withName.find(".yd-chat-bubble__name").text()).toBe("工具");
  });

  test("tool 角色带上 role 修饰类（默认变体样式挂点）", () => {
    const wrapper = mount(YdChatBubble, { props: { role: "tool" }, slots: { default: "x" } });
    expect(wrapper.find(".yd-chat-bubble--tool").exists()).toBe(true);
  });

  test("显式 name 优先于角色默认名", () => {
    const wrapper = mount(YdChatBubble, {
      props: { role: "tool", name: "search" },
      slots: { default: "x" },
    });
    expect(wrapper.text()).toContain("search");
  });
});
