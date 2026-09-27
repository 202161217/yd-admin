/**
 * YdFeedbackButtons 组件测试 — 覆盖复制按钮（copyText 重构）与反馈交互
 */
import { afterEach, beforeEach, describe, expect, test, vi } from "vite-plus/test";
import { mount, flushPromises } from "@vue/test-utils";
import YdFeedbackButtons from "../src/components/base/feedback-buttons/feedback-buttons.vue";

const originalClipboard = globalThis.navigator?.clipboard;

beforeEach(() => {
  Object.defineProperty(globalThis.navigator, "clipboard", {
    value: { writeText: vi.fn<() => Promise<void>>(() => Promise.resolve()) },
    configurable: true,
  });
});

afterEach(() => {
  vi.restoreAllMocks();
  Object.defineProperty(globalThis.navigator, "clipboard", {
    value: originalClipboard,
    configurable: true,
  });
  document.body.innerHTML = "";
});

describe("YdFeedbackButtons — copy button", () => {
  test("copy button calls copyText with content and emits copy", async () => {
    const wrapper = mount(YdFeedbackButtons, { props: { content: "hello world" } });
    const writeText = (globalThis.navigator.clipboard as { writeText: ReturnType<typeof vi.fn> })
      .writeText;
    await wrapper.find("button[aria-label='复制']").trigger("click");
    await flushPromises();
    expect(writeText).toHaveBeenCalledWith("hello world");
    expect(wrapper.emitted("copy")).toBeTruthy();
    expect(wrapper.emitted("copy")![0]).toEqual(["hello world"]);
  });

  test("copy button switches to copied state then back", async () => {
    vi.useFakeTimers();
    const wrapper = mount(YdFeedbackButtons, { props: { content: "x" } });
    await wrapper.find("button[aria-label='复制']").trigger("click");
    await flushPromises();
    expect(wrapper.find("button[aria-label='已复制']").exists()).toBe(true);
    await vi.advanceTimersByTimeAsync(2000);
    expect(wrapper.find("button[aria-label='复制']").exists()).toBe(true);
    vi.useRealTimers();
  });

  test("does not emit copy when copyText fails", async () => {
    Object.defineProperty(globalThis.navigator, "clipboard", {
      value: {
        writeText: vi.fn<() => Promise<void>>(() => Promise.reject(new Error("denied"))),
      },
      configurable: true,
    });
    document.execCommand = vi.fn<() => boolean>(() => false);
    const wrapper = mount(YdFeedbackButtons, { props: { content: "x" } });
    await wrapper.find("button[aria-label='复制']").trigger("click");
    await flushPromises();
    expect(wrapper.emitted("copy")).toBeFalsy();
    expect(wrapper.find("button[aria-label='已复制']").exists()).toBe(false);
  });
});

describe("YdFeedbackButtons — like/dislike/share/bookmark/regenerate", () => {
  test("like button toggles like value", async () => {
    const wrapper = mount(YdFeedbackButtons, { props: { liked: false } });
    await wrapper.find("button[aria-label='点赞']").trigger("click");
    expect(wrapper.emitted("like")![0]).toEqual([true]);
  });

  test("like button clears when already liked", async () => {
    const wrapper = mount(YdFeedbackButtons, { props: { liked: true } });
    await wrapper.find("button[aria-label='点赞']").trigger("click");
    expect(wrapper.emitted("like")![0]).toEqual([null]);
  });

  test("dislike shows feedback form and emits dislike", async () => {
    const wrapper = mount(YdFeedbackButtons, {
      props: { showFeedbackForm: true },
    });
    await wrapper.find("button[aria-label='点踩']").trigger("click");
    expect(wrapper.emitted("dislike")).toBeTruthy();
    expect(wrapper.find("textarea").exists()).toBe(true);
  });

  test("share button emits share", async () => {
    const wrapper = mount(YdFeedbackButtons, { props: { showShare: true } });
    await wrapper.find("button[aria-label='分享']").trigger("click");
    expect(wrapper.emitted("share")).toBeTruthy();
  });

  test("bookmark button toggles bookmark", async () => {
    const wrapper = mount(YdFeedbackButtons, { props: { showBookmark: true, bookmarked: false } });
    await wrapper.find("button[aria-label='收藏']").trigger("click");
    expect(wrapper.emitted("bookmark")![0]).toEqual([true]);
  });

  test("regenerate button emits regenerate", async () => {
    const wrapper = mount(YdFeedbackButtons, { props: { showRegenerate: true } });
    await wrapper.find("button[aria-label='重新生成']").trigger("click");
    expect(wrapper.emitted("regenerate")).toBeTruthy();
  });

  test("submit feedback emits feedback text and clears", async () => {
    const wrapper = mount(YdFeedbackButtons, {
      props: { showFeedbackForm: true },
    });
    await wrapper.find("button[aria-label='点踩']").trigger("click");
    await wrapper.find("textarea").setValue("great work");
    await wrapper.find("button.yd-ai-feedback-panel__submit-btn").trigger("click");
    expect(wrapper.emitted("feedback")![0]).toEqual(["great work"]);
    // 提交后表单关闭（textarea 从 DOM 移除）
    expect(wrapper.find("textarea").exists()).toBe(false);
  });

  test("empty feedback is not submitted", async () => {
    const wrapper = mount(YdFeedbackButtons, { props: { showFeedbackForm: true } });
    await wrapper.find("button[aria-label='点踩']").trigger("click");
    await wrapper.find("button.yd-ai-feedback-panel__submit-btn").trigger("click");
    expect(wrapper.emitted("feedback")).toBeFalsy();
  });

  test("hidden buttons are not rendered", () => {
    const wrapper = mount(YdFeedbackButtons, {
      props: { showLike: false, showCopy: false, showDislike: false },
    });
    expect(wrapper.find("button[aria-label='点赞']").exists()).toBe(false);
    expect(wrapper.find("button[aria-label='复制']").exists()).toBe(false);
    expect(wrapper.find("button[aria-label='点踩']").exists()).toBe(false);
  });
});

/**
 * R11-2 / P1-1：几何从 `.yd-feedback-buttons--{size} .__btn` 的 CSS 规则搬到了
 * 组件内的 SIZE_GEOMETRY 表（并换算为 `YdIcon` 的 `size`，因为改前写的是
 * `svg { width }`、覆盖 icon.css 的 100%）。此处锁定映射，防止后续漂移。
 *
 * P1-1 起取值是**尺寸令牌**而非 px 数字——故断言的是 CSS 变量里出现了哪个
 * token，而非数值。这样「对齐 4px 阶梯」这件事本身被测试钉住。
 */
describe("YdFeedbackButtons — 尺寸几何（R11-2 / P1-1）", () => {
  const CASES: Array<[string, string, string]> = [
    ["mini", "var(--yd-ai-avatar-sm)", "14px"],
    ["small", "var(--yd-ai-control-sm)", "var(--yd-ai-icon-sm)"],
    ["medium", "var(--yd-ai-control-sm)", "var(--yd-ai-icon-sm)"],
    ["large", "var(--yd-ai-control)", "var(--yd-ai-icon)"],
  ];

  for (const [size, box, icon] of CASES) {
    test(`size=${size} → 盒 ${box} / 图标 ${icon}`, () => {
      const wrapper = mount(YdFeedbackButtons, { props: { size } });
      const btn = wrapper.find(".yd-ai-action-button");
      // 盒尺寸以 CSS 变量注入（值为 token 表达式）
      expect(btn.attributes("style")).toContain(`--yd-ai-action-button-size: ${box}`);
      // 图标尺寸透传给 YdIcon 的 `size` prop → 渲染成 svg 的 width/height
      expect(wrapper.find(".yd-icon").attributes("style")).toContain(`width: ${icon}`);
    });
  }

  test("未传 size 时跟随全局配置（默认 medium）", () => {
    const wrapper = mount(YdFeedbackButtons);
    expect(wrapper.find(".yd-ai-action-button").attributes("style")).toContain(
      "--yd-ai-action-button-size: var(--yd-ai-control-sm)",
    );
  });
});
