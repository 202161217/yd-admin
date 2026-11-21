/**
 * YdChatPage 交互测试：I1 选区浮动工具条、I3 内联编辑/分支、I4 回底浮钮、I9 ⌘K 快捷键。
 */
import { describe, test, expect } from "vite-plus/test";
import { mount, type VueWrapper } from "@vue/test-utils";
import { nextTick } from "vue";
import { YdChatPage } from "../../src/components/base/chat-page/index";
import type { AiChatMessage } from "../../src/composables/use-chat";

const messages: AiChatMessage[] = [
  { id: "m1", role: "user", content: "帮我写一首关于大海的诗" },
  { id: "m2", role: "assistant", content: "海浪轻拍着岸边的礁石，潮声里藏着古老的故事。" },
];

function wait(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

function mountPage() {
  return mount(YdChatPage, {
    props: { messages },
    attachTo: document.body,
  }) as VueWrapper;
}

describe("YdChatPage", () => {
  // 文件首个用例承担 chat-page.vue（837 行，含 markdown/streaming 子组件树）的
  // 编译/transform 开销，并发全量下会顶破默认超时（与 demo-apps、branch-push-11
  // 同类装载抖动：全量下 transform 累计 184s，单跑本文件首个用例已达 2.6s）。
  // 后续用例共享 transform 缓存、无此开销。显式放宽本用例，不用全局 testTimeout
  // 兜底（避免掩盖真实卡死）。
  test("渲染消息条数与内容", async () => {
    const wrapper = mountPage();
    await wait(300);
    expect(wrapper.findAll(".yd-chat-page__message").length).toBe(2);
    expect(wrapper.text()).toContain("大海");
    expect(wrapper.find('[role="toolbar"]').exists()).toBe(false);
    wrapper.unmount();
  }, 30000);

  test("⌘K 聚焦输入框（I9）", async () => {
    const wrapper = mountPage();
    const ta = wrapper.find("textarea");
    expect(ta.exists()).toBe(true);
    // keymap 监听挂在 chat-page 根元素（多实例隔离，见 use-chat-keymap）
    ta.element.dispatchEvent(
      new KeyboardEvent("keydown", { key: "k", metaKey: true, bubbles: true }),
    );
    await nextTick();
    expect(document.activeElement).toBe(ta.element);
    wrapper.unmount();
  });

  // 选区工具条用例依赖真实 DOM 布局（Range.getBoundingClientRect）与 300ms 等待，
  // 并发全量下同样易顶破默认超时，显式放宽。
  test("选区浮动工具条：选中助手文本后浮现并触发 selection-action（I1）", async () => {
    const wrapper = mountPage();
    await wait(300);
    // R10 后气泡容器由 chat-page 自有 __message-bubble 迁移到 YdChatBubble，双选择器兼容
    const bubble = wrapper.find(".yd-chat-page__message-bubble, .yd-chat-bubble");
    const range = document.createRange();
    range.selectNodeContents(bubble.element);
    const sel = window.getSelection();
    sel?.removeAllRanges();
    sel?.addRange(range);
    document.dispatchEvent(new Event("selectionchange"));
    await wait(20);
    await nextTick();

    const toolbar = document.querySelector('[role="toolbar"]');
    expect(toolbar).not.toBeNull();

    const askBtn = document.querySelector(".yd-chat-page__selection-btn") as HTMLButtonElement;
    askBtn.click();
    await nextTick();

    const emitted = wrapper.emitted("selection-action");
    expect(emitted?.[0]).toEqual(["ask", expect.any(String)]);
    // 只派发事件，不代为发送（避免与父级处理重复发消息）
    expect(wrapper.emitted("send")).toBeUndefined();
    wrapper.unmount();
  }, 30000);

  test("用户消息内联编辑并分支提交（I3）", async () => {
    const wrapper = mountPage();
    await wait(300);
    const trigger = wrapper.find(".yd-chat-page__edit-trigger");
    expect(trigger.exists()).toBe(true);
    await trigger.trigger("click");
    await nextTick();

    const editInput = wrapper.find("textarea.yd-chat-page__edit-input");
    expect(editInput.exists()).toBe(true);
    await editInput.setValue("改写：关于星空的诗");

    const sendBtn = wrapper.findAll(".yd-chat-page__edit-actions button").at(0)!;
    await sendBtn.trigger("click");
    await nextTick();

    const emitted = wrapper.emitted("edit-message-commit");
    expect(emitted?.[0]).toEqual(["m1", "改写：关于星空的诗"]);
    wrapper.unmount();
  });

  test("回到底部浮钮存在（I4）", () => {
    const wrapper = mountPage();
    const fab = wrapper.find(".yd-chat-page__scroll-fab");
    expect(fab.exists()).toBe(true);
    expect(fab.attributes("aria-label")).toBeTruthy();
    wrapper.unmount();
  });

  test("多选模式：勾选消息后导出与批量删除（批量操作）", async () => {
    const wrapper = mountPage();
    await wait(300);

    const selectBtn = wrapper.find(".yd-chat-page__header-btn");
    expect(selectBtn.exists()).toBe(true);
    await selectBtn.trigger("click");
    await nextTick();

    const bar = wrapper.find(".yd-chat-page__select-bar");
    expect(bar.exists()).toBe(true);

    const boxes = wrapper.findAll(".yd-chat-page__select-box input");
    expect(boxes.length).toBe(2);
    await boxes[0]!.setValue(true);
    await nextTick();
    expect(wrapper.text()).toContain("1");

    // 导出 JSON
    const exportBtns = wrapper.findAll(".yd-chat-page__select-actions button");
    await exportBtns[1]!.trigger("click");
    const exported = wrapper.emitted("export-messages");
    expect(exported?.[0]?.[0]).toBe("json");
    expect(String(exported?.[0]?.[1])).toContain("大海");

    // 批量删除
    await exportBtns[2]!.trigger("click");
    expect(wrapper.emitted("delete-messages")?.[0]).toEqual([["m1"]]);
    wrapper.unmount();
  });
});
