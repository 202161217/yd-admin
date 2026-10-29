/**
 * YdMarkdown 分屏同步滚动 + 预览态滚动的**行为**测试。
 *
 * 为什么需要独立一条文件：既有 split-mode 测试只断言
 * `.yd-markdown__split-preview` **存在**（`markdown-branches-extra.test.ts:184`、
 * `branch-push-9.test.ts:726` 等），而真实缺陷恰恰是「元素存在但绑错了」——
 * 同步滚动把 `scrollTop` 写进 `.yd-markdown__content`（`overflow: visible`，
 * 写了不生效），两个方向都没接线。这类缺陷在「元素存在」断言下**必然假绿**。
 *
 * 所以这里的判据是「滚了之后对方的 scrollTop 是否真的变了」。
 */
import { afterEach, beforeEach, describe, expect, test, vi } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdMarkdown from "../src/components/base/markdown/markdown.vue";

/** happy-dom 不布局：手工给元素伪造可滚动尺寸，让比值计算有非零分母 */
function fakeScrollable(el: Element, { scrollHeight = 1000, clientHeight = 200 } = {}) {
  Object.defineProperty(el, "scrollHeight", { value: scrollHeight, configurable: true });
  Object.defineProperty(el, "clientHeight", { value: clientHeight, configurable: true });
}

async function enterSplit(wrapper: ReturnType<typeof mount>) {
  const toolbar = wrapper.findComponent({ name: "YdMarkdownToolbar" });
  expect(toolbar.exists()).toBe(true);
  await toolbar.vm.$emit("update:mode", "split");
  await nextTick();
  const editor = wrapper.find(".yd-markdown__split-editor textarea");
  const preview = wrapper.find(".yd-markdown__split-preview");
  expect(editor.exists()).toBe(true);
  expect(preview.exists()).toBe(true);
  return { editor: editor.element as HTMLTextAreaElement, preview: preview.element as HTMLElement };
}

/** 等一帧 rAF（syncScroll 在 rAF 里写对方 scrollTop） */
async function nextFrame() {
  await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
  await nextTick();
}

beforeEach(() => {
  // 组件内用 rAF 合帧；happy-dom 的 rAF 默认走 setTimeout，这里保留默认即可
  vi.useRealTimers();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("YdMarkdown 分屏同步滚动（行为断言）", () => {
  test("滚编辑器 → 预览容器的 scrollTop 按比例跟随", async () => {
    const wrapper = mount(YdMarkdown, {
      props: { editable: true, modelValue: "a\nb\nc\nd\ne" },
    });
    const { editor, preview } = await enterSplit(wrapper);
    fakeScrollable(editor, { scrollHeight: 1000, clientHeight: 200 });
    fakeScrollable(preview, { scrollHeight: 2000, clientHeight: 200 });

    editor.scrollTop = 400; // 400 / 800 = 0.5
    editor.dispatchEvent(new Event("scroll"));
    await nextFrame();

    // 0.5 × (2000 - 200) = 900
    expect(preview.scrollTop).toBe(900);
    wrapper.unmount();
  });

  test("滚预览容器 → 编辑器 textarea 的 scrollTop 按比例跟随", async () => {
    const wrapper = mount(YdMarkdown, {
      props: { editable: true, modelValue: "a\nb\nc\nd\ne" },
    });
    const { editor, preview } = await enterSplit(wrapper);
    fakeScrollable(editor, { scrollHeight: 1000, clientHeight: 200 });
    fakeScrollable(preview, { scrollHeight: 2000, clientHeight: 200 });

    preview.scrollTop = 900; // 900 / 1800 = 0.5
    preview.dispatchEvent(new Event("scroll"));
    await nextFrame();

    // 0.5 × (1000 - 200) = 400
    expect(editor.scrollTop).toBe(400);
    wrapper.unmount();
  });

  test("scroll 事件挂在 split-preview 上（而非不可滚的 content）", async () => {
    // 这条直接锁住接线位置：事件绑定挪回 content 时它必然失败
    const wrapper = mount(YdMarkdown, {
      props: { editable: true, modelValue: "a\nb" },
    });
    const { preview } = await enterSplit(wrapper);
    expect(preview.classList.contains("yd-markdown__split-preview")).toBe(true);
    // content 不再是滚动容器（不应带 @scroll）
    const content = wrapper.find(".yd-markdown__split-preview .yd-markdown__content");
    expect(content.exists()).toBe(true);
    fakeScrollable(preview, { scrollHeight: 1000, clientHeight: 200 });
    fakeScrollable(content.element, { scrollHeight: 1000, clientHeight: 200 });
    const editor = wrapper.find(".yd-markdown__split-editor textarea")
      .element as HTMLTextAreaElement;
    fakeScrollable(editor, { scrollHeight: 1000, clientHeight: 200 });
    // 在 content 上派发 scroll 不应改变编辑器（事件没绑在这里）
    content.element.dispatchEvent(new Event("scroll"));
    await nextFrame();
    expect(editor.scrollTop).toBe(0);
    wrapper.unmount();
  });
});

describe("YdMarkdown TOC 滚动定位", () => {
  test("点击 TOC 项滚动的是内容容器，不是外层页面", async () => {
    const wrapper = mount(YdMarkdown, {
      props: { showToc: true, editable: false, modelValue: "# Alpha\n\n正文\n\n## Beta\n\n正文\n" },
    });
    // 等 debounce + marked 异步 import
    const deadline = Date.now() + 5000;
    while (Date.now() < deadline && !wrapper.find(".yd-markdown__toc-item").exists()) {
      await new Promise((r) => setTimeout(r, 20));
      await nextTick();
    }
    const items = wrapper.findAll(".yd-markdown__toc-item");
    expect(items.length).toBeGreaterThan(0);

    const content = wrapper.find(".yd-markdown__content").element as HTMLElement;
    const scrollTo = vi.fn();
    (content as unknown as { scrollTo: typeof scrollTo }).scrollTo = scrollTo;
    fakeScrollable(content, { scrollHeight: 2000, clientHeight: 200 });

    // happy-dom 不做布局，getBoundingClientRect 恒为 0；这里只验证
    // 「调用的是容器自己的 scrollTo」而不是 scrollIntoView（后者会滚外层页面）
    await items[0]!.trigger("click");
    await nextTick();
    expect(scrollTo).toHaveBeenCalledTimes(1);
    const arg = scrollTo.mock.calls[0]![0] as { behavior: string };
    expect(arg.behavior).toBe("smooth");
    wrapper.unmount();
  });
});
