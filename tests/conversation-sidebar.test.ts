/**
 * YdConversationSidebar 测试 — 会话渲染、选中态、事件。
 */
import { describe, test, expect } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import YdConversationSidebar from "../src/components/base/conversation-sidebar/conversation-sidebar.vue";

const conversations = [
  { id: "c1", title: "第一个对话" },
  { id: "c2", title: "第二个对话" },
];

describe("YdConversationSidebar", () => {
  test("renders conversation titles", () => {
    const wrapper = mount(YdConversationSidebar, { props: { conversations } });
    expect(wrapper.text()).toContain("第一个对话");
    expect(wrapper.text()).toContain("第二个对话");
  });

  test("marks active conversation", () => {
    const wrapper = mount(YdConversationSidebar, {
      props: { conversations, currentConversationId: "c2" },
    });
    expect(wrapper.find(".yd-conversation-sidebar__row--active").exists()).toBe(true);
    expect(wrapper.find(".yd-conversation-sidebar__row--active").text()).toContain("第二个对话");
  });

  test("emits select on click", async () => {
    const wrapper = mount(YdConversationSidebar, { props: { conversations } });
    const items = wrapper.findAll(".yd-conversation-sidebar__item");
    await items[1].trigger("click");
    expect(wrapper.emitted("select")?.[0]).toEqual(["c2"]);
  });

  test("emits delete on delete button", async () => {
    const wrapper = mount(YdConversationSidebar, { props: { conversations } });
    const deletes = wrapper.findAll(".yd-conversation-sidebar__delete");
    await deletes[0].trigger("click");
    expect(wrapper.emitted("delete")?.[0]).toEqual(["c1"]);
  });

  test("emits new-conversation", async () => {
    const wrapper = mount(YdConversationSidebar, { props: { conversations, showNewChat: true } });
    await wrapper.find("button").trigger("click");
    expect(wrapper.emitted("new-conversation")).toHaveLength(1);
  });

  test("shows empty state when no conversations", () => {
    const wrapper = mount(YdConversationSidebar, { props: { conversations: [] } });
    expect(wrapper.find(".yd-conversation-sidebar__empty").exists()).toBe(true);
  });
});
