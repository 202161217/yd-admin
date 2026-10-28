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

describe("YdConversationSidebar — 长列表截断（I7/C2）", () => {
  const many = Array.from({ length: 200 }, (_, i) => ({
    id: `c${i}`,
    title: `会话 ${i}`,
  }));

  test("未传 maxCount 时不截断（零行为变更）", () => {
    const wrapper = mount(YdConversationSidebar, { props: { conversations: many } });
    expect(wrapper.findAll(".yd-conversation-sidebar__row")).toHaveLength(200);
  });

  test("maxCount 生效：只渲染前 N 条", () => {
    const wrapper = mount(YdConversationSidebar, {
      props: { conversations: many, maxCount: 20 },
    });
    const rows = wrapper.findAll(".yd-conversation-sidebar__row");
    expect(rows).toHaveLength(20);
    expect(rows[0]!.text()).toContain("会话 0");
    expect(rows[19]!.text()).toContain("会话 19");
  });

  test("maxCount 大于列表长度时不截断", () => {
    const wrapper = mount(YdConversationSidebar, {
      props: { conversations: many.slice(0, 5), maxCount: 20 },
    });
    expect(wrapper.findAll(".yd-conversation-sidebar__row")).toHaveLength(5);
  });

  test("maxCount <= 0 视为不截断（防御非法值）", () => {
    const wrapper = mount(YdConversationSidebar, {
      props: { conversations: many.slice(0, 10), maxCount: 0 },
    });
    expect(wrapper.findAll(".yd-conversation-sidebar__row")).toHaveLength(10);
  });
});
