/**
 * YdMessageActions 组件测试
 *
 * R11-2：按钮改用内部共享基件 `YdAiActionButton`，选择器从内部类名
 * `.yd-message-actions__btn` 改为语义化查询（`button` / `aria-label`），
 * 避免测试与实现细节耦合；同时补充新增的反馈入口用例。
 */
import { afterEach, describe, expect, test, vi } from "vite-plus/test";
import { flushPromises, mount } from "@vue/test-utils";
import YdMessageActions from "../src/components/base/message-actions/message-actions.vue";

const stubs = {
  YdIcon: { props: ["name"], template: "<span class='yd-icon-stub'>{{ name }}</span>" },
};

function mountActions(props: Record<string, unknown> = {}) {
  return mount(YdMessageActions, {
    props: { ...props },
    global: { stubs },
  });
}

function stubClipboard(impl: () => Promise<void> = async () => {}) {
  vi.stubGlobal("navigator", { clipboard: { writeText: impl } });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("YdMessageActions — 按钮渲染", () => {
  test("renders copy and regenerate buttons by default", () => {
    const wrapper = mountActions();
    expect(wrapper.findAll("button").length).toBe(2);
  });

  test("edit button rendered when showEdit is true", () => {
    const wrapper = mountActions({ showEdit: true });
    expect(wrapper.findAll("button").length).toBe(3);
  });

  test("all buttons hidden when all flags off", () => {
    const wrapper = mountActions({ showCopy: false, showRegenerate: false, showEdit: false });
    expect(wrapper.findAll("button").length).toBe(0);
  });
});

describe("YdMessageActions — 事件", () => {
  test("regenerate button emits regenerate", async () => {
    const wrapper = mountActions();
    await wrapper.find("button[aria-label='重新生成']").trigger("click");
    expect(wrapper.emitted("regenerate")).toBeTruthy();
  });

  test("edit button emits edit", async () => {
    const wrapper = mountActions({ showEdit: true });
    await wrapper.find("button[aria-label='编辑']").trigger("click");
    expect(wrapper.emitted("edit")).toBeTruthy();
  });

  test("copy button emits copy with content after clipboard success", async () => {
    stubClipboard();
    const wrapper = mountActions({ content: "hello" });
    await wrapper.find("button[aria-label='复制']").trigger("click");
    await flushPromises();
    expect(wrapper.emitted("copy")![0]).toEqual(["hello"]);
  });

  test("copy button switches to copied state then back", async () => {
    vi.useFakeTimers();
    stubClipboard();
    const wrapper = mountActions({ content: "hello" });
    await wrapper.find("button[aria-label='复制']").trigger("click");
    await flushPromises();
    expect(wrapper.find("button[aria-label='已复制']").exists()).toBe(true);
    await vi.advanceTimersByTimeAsync(2000);
    expect(wrapper.find("button[aria-label='复制']").exists()).toBe(true);
    vi.useRealTimers();
  });

  test("does not emit copy when clipboard fails", async () => {
    vi.stubGlobal("navigator", {
      clipboard: { writeText: () => Promise.reject(new Error("denied")) },
    });
    document.execCommand = vi.fn<() => boolean>(() => false);
    const wrapper = mountActions({ content: "hello" });
    await wrapper.find("button[aria-label='复制']").trigger("click");
    await flushPromises();
    expect(wrapper.emitted("copy")).toBeFalsy();
    expect(wrapper.find("button[aria-label='已复制']").exists()).toBe(false);
  });
});

describe("YdMessageActions — 反馈入口（R11-2 新增）", () => {
  test("反馈入口默认关闭，不渲染点赞/点踩", () => {
    const wrapper = mountActions();
    expect(wrapper.find("button[aria-label='点赞']").exists()).toBe(false);
    expect(wrapper.find("button[aria-label='点踩']").exists()).toBe(false);
  });

  test("showFeedback 开启后渲染点赞/点踩并补反馈浮层", async () => {
    const wrapper = mountActions({ showFeedback: true });
    expect(wrapper.findAll("button").length).toBe(4);
    expect(wrapper.find("button[aria-label='点赞']").exists()).toBe(true);
    // 浮层初始收起
    expect(wrapper.find("textarea").exists()).toBe(false);
    // 点踩展开浮层
    await wrapper.find("button[aria-label='点踩']").trigger("click");
    expect(wrapper.emitted("dislike")).toBeTruthy();
    expect(wrapper.find("textarea").exists()).toBe(true);
  });

  test("点赞在未表态时 emit true、已点赞时 emit null", async () => {
    const a = mountActions({ showFeedback: true, liked: null });
    await a.find("button[aria-label='点赞']").trigger("click");
    expect(a.emitted("like")![0]).toEqual([true]);

    const b = mountActions({ showFeedback: true, liked: true });
    await b.find("button[aria-label='点赞']").trigger("click");
    expect(b.emitted("like")![0]).toEqual([null]);
  });

  test("提交非空反馈后 emit feedback 并收起浮层", async () => {
    const wrapper = mountActions({ showFeedback: true });
    await wrapper.find("button[aria-label='点踩']").trigger("click");
    await wrapper.find("textarea").setValue("需要更详细的引用");
    await wrapper.find("button.yd-ai-feedback-panel__submit-btn").trigger("click");
    expect(wrapper.emitted("feedback")![0]).toEqual(["需要更详细的引用"]);
    expect(wrapper.find("textarea").exists()).toBe(false);
  });

  test("空反馈不提交", async () => {
    const wrapper = mountActions({ showFeedback: true });
    await wrapper.find("button[aria-label='点踩']").trigger("click");
    await wrapper.find("button.yd-ai-feedback-panel__submit-btn").trigger("click");
    expect(wrapper.emitted("feedback")).toBeFalsy();
  });
});
