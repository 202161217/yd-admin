/**
 * branch-push-6 — Component tests for 12 components covering key branches.
 */
import { describe, test, expect, vi, afterEach, beforeEach } from "vite-plus/test";
import { mount, flushPromises } from "@vue/test-utils";
import { nextTick, h, defineComponent } from "vue";

vi.mock("../src/utils/sanitize-html.js", () => ({
  sanitizeHtml: (s: string) => s,
}));

let wrapper: ReturnType<typeof mount> | null = null;

afterEach(() => {
  wrapper?.unmount();
  wrapper = null;
  document.body.innerHTML = "";
});

// ═══════════════════════════════════════════════════════════════════════
// 1. streaming-markdown.vue
// ═══════════════════════════════════════════════════════════════════════
import YdStreamingMarkdown from "../src/components/base/streaming-markdown/streaming-markdown.vue";

describe("YdStreamingMarkdown", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  test("renders with empty content", () => {
    wrapper = mount(YdStreamingMarkdown);
    expect(wrapper.classes()).toContain("yd-streaming-markdown");
  });

  test("applies streaming class when streaming=true and final=false", () => {
    wrapper = mount(YdStreamingMarkdown, {
      props: { streaming: true, final: false },
    });
    expect(wrapper.classes()).toContain("is-streaming");
  });

  test("applies final class when final=true", () => {
    wrapper = mount(YdStreamingMarkdown, {
      props: { streaming: false, final: true },
    });
    expect(wrapper.classes()).toContain("is-final");
  });

  test("applies size class from prop", () => {
    wrapper = mount(YdStreamingMarkdown, {
      props: { size: "large" },
    });
    expect(wrapper.classes()).toContain("yd-streaming-markdown--large");
  });

  test("cursor renders with custom glyph/color and is aria-hidden", async () => {
    wrapper = mount(YdStreamingMarkdown, {
      props: {
        streaming: true,
        showCursor: true,
        content: "hello",
        cursor: "|",
        cursorColor: "#ff0000",
      },
    });
    await nextTick();
    const cursors = wrapper.findAll(".yd-streaming-markdown__cursor");
    expect(cursors.length).toBe(1);
    expect(cursors[0]!.text()).toBe("|");
    // 光标是纯装饰，必须对读屏隐藏（否则每次块重渲染都念一遍）
    expect(cursors[0]!.attributes("aria-hidden")).toBe("true");
    // cursorColor 以 CSS 变量下发
    expect(cursors[0]!.attributes("style")).toContain("--yd-streaming-cursor-color: #ff0000");
  });

  test("cursor gate: !final && streaming && showCursor", async () => {
    wrapper = mount(YdStreamingMarkdown, {
      props: { streaming: true, showCursor: true, final: true, content: "hi" },
    });
    await nextTick();
    expect(wrapper.findAll(".yd-streaming-markdown__cursor").length).toBe(0);

    // final=false 但 showCursor=false ⇒ 仍不渲染
    await wrapper.setProps({ final: false, showCursor: false });
    expect(wrapper.findAll(".yd-streaming-markdown__cursor").length).toBe(0);

    // 非流式 ⇒ 不渲染
    await wrapper.setProps({ showCursor: true, streaming: false });
    expect(wrapper.findAll(".yd-streaming-markdown__cursor").length).toBe(0);

    // 三个条件同时满足 ⇒ 渲染
    await wrapper.setProps({ streaming: true });
    expect(wrapper.findAll(".yd-streaming-markdown__cursor").length).toBe(1);
  });

  test("scrollToBottom exposed method", async () => {
    wrapper = mount(YdStreamingMarkdown, { props: { content: "test" } });
    await nextTick();
    await new Promise((r) => setTimeout(r, 80));
    await nextTick();
    expect(typeof (wrapper.vm as any).scrollToBottom).toBe("function");
    (wrapper.vm as any).scrollToBottom();
  });

  test("getRenderedHtml exposed method", async () => {
    wrapper = mount(YdStreamingMarkdown, { props: { content: "**bold**" } });
    await nextTick();
    await new Promise((r) => setTimeout(r, 80));
    await nextTick();
    const html = (wrapper.vm as any).getRenderedHtml();
    expect(typeof html).toBe("string");
  });
});

// ═══════════════════════════════════════════════════════════════════════
// 2. prompt-input.vue
// ═══════════════════════════════════════════════════════════════════════
import YdPromptInput from "../src/components/base/prompt-input/prompt-input.vue";

describe("YdPromptInput", () => {
  test("renders textarea with placeholder", () => {
    wrapper = mount(YdPromptInput, {
      props: { placeholder: "Ask something..." },
    });
    expect(wrapper.find("textarea").attributes("placeholder")).toBe("Ask something...");
  });

  test("disabled prop disables textarea", () => {
    wrapper = mount(YdPromptInput, { props: { disabled: true } });
    expect(wrapper.find("textarea").attributes("disabled")).toBeDefined();
  });

  test("emits focus on textarea focus", async () => {
    wrapper = mount(YdPromptInput);
    await wrapper.find("textarea").trigger("focus");
    expect(wrapper.emitted("focus")).toBeTruthy();
  });

  test("emits blur on textarea blur", async () => {
    wrapper = mount(YdPromptInput);
    await wrapper.find("textarea").trigger("blur");
    expect(wrapper.emitted("blur")).toBeTruthy();
  });

  test("submitOnEnter: Enter key emits submit", async () => {
    wrapper = mount(YdPromptInput, {
      props: { modelValue: "hello", submitOnEnter: true },
    });
    await wrapper.find("textarea").trigger("keydown", { key: "Enter" });
    await nextTick();
    expect(wrapper.emitted("submit")).toBeTruthy();
  });

  test("Shift+Enter inserts newline instead of submitting", async () => {
    wrapper = mount(YdPromptInput, {
      props: { modelValue: "hello", submitOnEnter: true },
    });
    await wrapper.find("textarea").trigger("keydown", {
      key: "Enter",
      shiftKey: true,
    });
    expect(wrapper.emitted("submit")).toBeFalsy();
  });

  test("stop button shown when streaming+showStop", async () => {
    wrapper = mount(YdPromptInput, {
      props: { streaming: true, showStop: true, stopLabel: "停止生成" },
    });
    await nextTick();
    const stop = wrapper.find(".yd-prompt-input__stop");
    expect(stop.attributes("type")).toBe("button");
    expect(stop.attributes("aria-label")).toBe("停止生成");
    expect(stop.attributes("title")).toBe("停止生成");
    // 停止符号方块确实渲染
    // 停止方块已收敛到 YdStopButton（circle 形态），类名随组件走
    expect(wrapper.findAll(".yd-stop-button__square").length).toBe(1);
    // 成对：非流式时不出现停止按钮
    await wrapper.setProps({ streaming: false });
    expect(wrapper.findAll(".yd-prompt-input__stop").length).toBe(0);
    // 成对：showStop=false 时也不出现（两个闸门都要覆盖）
    await wrapper.setProps({ streaming: true, showStop: false });
    expect(wrapper.findAll(".yd-prompt-input__stop").length).toBe(0);
  });

  test("stop button emits stop event", async () => {
    wrapper = mount(YdPromptInput, {
      props: { streaming: true, showStop: true },
    });
    await nextTick();
    await wrapper.find(".yd-prompt-input__stop").trigger("click");
    expect(wrapper.emitted("stop")).toBeTruthy();
  });

  test("streaming class applied when streaming", () => {
    wrapper = mount(YdPromptInput, { props: { streaming: true } });
    expect(wrapper.classes()).toContain("yd-prompt-input--streaming");
  });
});

// ═══════════════════════════════════════════════════════════════════════
// 3. dropdown.vue
// ═══════════════════════════════════════════════════════════════════════
import YdDropdown from "../src/components/navigation/dropdown/dropdown.vue";

describe("YdDropdown", () => {
  const items = [
    { label: "Edit", key: "edit" },
    { label: "Delete", key: "delete" },
    { label: "Copy", key: "copy" },
  ];

  test("hover trigger opens menu on mouseenter", async () => {
    wrapper = mount(YdDropdown, {
      props: { trigger: "hover", items },
    });
    await wrapper.find(".yd-dropdown").trigger("mouseenter");
    await nextTick();
    expect(document.body.querySelector(".yd-dropdown__menu")).not.toBeNull();
  });

  test("hover trigger closes menu on mouseleave", async () => {
    wrapper = mount(YdDropdown, {
      props: { trigger: "hover", items },
    });
    await wrapper.find(".yd-dropdown").trigger("mouseenter");
    await nextTick();
    await wrapper.find(".yd-dropdown").trigger("mouseleave");
    await new Promise((r) => setTimeout(r, 250));
    await nextTick();
    expect(document.body.querySelector(".yd-dropdown__menu")).toBeNull();
  });

  test("Escape key closes menu", async () => {
    wrapper = mount(YdDropdown, {
      props: { trigger: "click", items },
    });
    await wrapper.find(".yd-dropdown").trigger("click");
    await nextTick();
    const menu = document.body.querySelector(".yd-dropdown__menu");
    expect(menu).not.toBeNull();
    menu!.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    await nextTick();
    expect(wrapper.emitted("close")).toBeTruthy();
  });

  test("click on item emits select", async () => {
    wrapper = mount(YdDropdown, {
      props: { trigger: "click", items },
    });
    await wrapper.find(".yd-dropdown").trigger("click");
    await nextTick();
    const menuItem = document.body.querySelector(".yd-dropdown__item") as HTMLElement;
    expect(menuItem).not.toBeNull();
    menuItem.click();
    await nextTick();
    expect(wrapper.emitted("select")).toBeTruthy();
    expect(wrapper.emitted("select")![0][0]).toEqual(expect.objectContaining({ key: "edit" }));
  });

  test("placement drives menu geometry", async () => {
    // happy-dom 无布局：必须手工喂 rect，否则 clamp 会把两个 placement 压成同一 left。
    const rect = { top: 100, bottom: 140, left: 200, right: 300, width: 100, height: 40 };

    async function openWith(placement: string): Promise<string> {
      const w = mount(YdDropdown, {
        props: { trigger: "click", placement, items: [{ label: "A", key: "a" }] },
      });
      const trigger = w.find(".yd-dropdown").element as HTMLElement;
      trigger.getBoundingClientRect = () =>
        ({ x: 200, y: 100, toJSON: () => ({}), ...rect }) as DOMRect;
      await w.find(".yd-dropdown").trigger("click");
      await nextTick();
      const style = document.body.querySelector(".yd-dropdown__menu")!.getAttribute("style")!;
      w.unmount();
      document.body.innerHTML = "";
      return style;
    }

    // bottom-end: left = rect.right - menuWidth(180) = 120
    // right-start: left = rect.right + offset(4) = 304
    // 两处 left 不同 ⇒ placement 真的参与了定位计算（而非仅「被接受」）。
    expect(await openWith("bottom-end")).toContain("left: 120px");
    expect(await openWith("right-start")).toContain("left: 304px");
  });

  test("exposed open/close methods", async () => {
    wrapper = mount(YdDropdown, {
      props: { trigger: "click", items },
    });
    (wrapper.vm as any).open();
    await nextTick();
    expect(document.body.querySelector(".yd-dropdown__menu")).not.toBeNull();
    (wrapper.vm as any).close();
    await nextTick();
    expect(document.body.querySelector(".yd-dropdown__menu")).toBeNull();
  });
});

// ═══════════════════════════════════════════════════════════════════════
// 4. split.vue
// ═══════════════════════════════════════════════════════════════════════
import YdSplit from "../src/components/layout/split/split.vue";

describe("YdSplit", () => {
  const SplitTest = defineComponent({
    components: { YdSplit },
    setup() {
      return () =>
        h(
          YdSplit,
          {},
          {
            first: () => h("div", { id: "pane-a" }, "Panel A"),
            second: () => h("div", { id: "pane-b" }, "Panel B"),
          },
        );
    },
  });

  test("renders both panes and divider", async () => {
    wrapper = mount(SplitTest);
    // onMounted 才写入 defaultSplit，须等一拍再看 ARIA
    await nextTick();
    expect(wrapper.find("#pane-a").text()).toBe("Panel A");
    expect(wrapper.find("#pane-b").text()).toBe("Panel B");
    // 分隔条 = separator + 方向/取值范围/文案 ARIA（defaultSplit 默认 50）
    const divider = wrapper.find(".yd-split__divider");
    expect(divider.attributes("role")).toBe("separator");
    expect(divider.attributes("aria-orientation")).toBe("horizontal");
    expect(divider.attributes("aria-valuenow")).toBe("50");
    expect(divider.attributes("aria-valuemin")).toBe("10");
    expect(divider.attributes("aria-valuemax")).toBe("90");
    expect(divider.attributes("aria-valuetext")).toBe("50%");
    expect(divider.attributes("aria-label")).toBe("分割面板拖拽条");
    // 把手：1 个 handle + 8 根纹路
    expect(wrapper.findAll(".yd-split__divider-handle").length).toBe(1);
    expect(wrapper.findAll(".yd-split__divider-bar").length).toBe(8);
  });

  test("modelValue controls split position", async () => {
    wrapper = mount(YdSplit, {
      props: { modelValue: 30 },
      slots: {
        first: () => h("div", "A"),
        second: () => h("div", "B"),
      },
    });
    await nextTick();
    const divider = wrapper.find(".yd-split__divider");
    expect(divider.attributes("aria-valuenow")).toBe("30");
  });

  test("keyboard ArrowRight adjusts split", async () => {
    wrapper = mount(YdSplit, {
      props: { step: 5 },
      slots: {
        first: () => h("div", "A"),
        second: () => h("div", "B"),
      },
    });
    await nextTick();
    const divider = wrapper.find(".yd-split__divider");
    await divider.trigger("keydown", { key: "ArrowRight" });
    await nextTick();
    expect(wrapper.emitted("update:modelValue")).toBeTruthy();
  });

  test("keyboard ArrowLeft adjusts split", async () => {
    wrapper = mount(YdSplit, {
      props: { step: 5, defaultSplit: 50 },
      slots: {
        first: () => h("div", "A"),
        second: () => h("div", "B"),
      },
    });
    await nextTick();
    const divider = wrapper.find(".yd-split__divider");
    await divider.trigger("keydown", { key: "ArrowLeft" });
    await nextTick();
    expect(wrapper.emitted("update:modelValue")).toBeTruthy();
  });

  test("collapsible shows collapse buttons with aria labels", () => {
    wrapper = mount(YdSplit, {
      props: { collapsible: true },
      slots: {
        first: () => h("div", "A"),
        second: () => h("div", "B"),
      },
    });
    const btns = wrapper.findAll(".yd-split__collapse-btn");
    expect(btns.length).toBe(2);
    expect(wrapper.find(".yd-split__collapse-btn--first").attributes("aria-label")).toBe(
      "收起左侧面板",
    );
    expect(wrapper.find(".yd-split__collapse-btn--second").attributes("aria-label")).toBe(
      "收起右侧面板",
    );

    // 成对：collapsible=false 时按钮不渲染
    wrapper.unmount();
    wrapper = mount(YdSplit, {
      props: { collapsible: false },
      slots: {
        first: () => h("div", "A"),
        second: () => h("div", "B"),
      },
    });
    expect(wrapper.findAll(".yd-split__collapse-btn").length).toBe(0);
  });

  test("collapseFirst toggles first pane", async () => {
    wrapper = mount(YdSplit, {
      props: { collapsible: true },
      slots: {
        first: () => h("div", "A"),
        second: () => h("div", "B"),
      },
    });
    await wrapper.find(".yd-split__collapse-btn--first").trigger("click");
    await nextTick();
    expect(wrapper.emitted("collapse")).toBeTruthy();
    (wrapper.vm as any).collapseFirst();
    await nextTick();
    expect(wrapper.emitted("expand")).toBeTruthy();
  });

  test("collapseSecond toggles second pane", async () => {
    wrapper = mount(YdSplit, {
      props: { collapsible: true },
      slots: {
        first: () => h("div", "A"),
        second: () => h("div", "B"),
      },
    });
    await wrapper.find(".yd-split__collapse-btn--second").trigger("click");
    await nextTick();
    expect(wrapper.emitted("collapse")).toBeTruthy();
  });

  test("touchstart on divider initiates drag", async () => {
    wrapper = mount(YdSplit, {
      props: { defaultSplit: 50 },
      slots: {
        first: () => h("div", "A"),
        second: () => h("div", "B"),
      },
    });
    await nextTick();
    const divider = wrapper.find(".yd-split__divider");
    await divider.trigger("touchstart", {
      touches: [{ clientX: 100, clientY: 100 }],
    });
    await nextTick();
    expect(wrapper.emitted("drag-start")).toBeTruthy();
  });
});

// ═══════════════════════════════════════════════════════════════════════
// 5. back-top.vue
// ═══════════════════════════════════════════════════════════════════════
import YdBackTop from "../src/components/navigation/back-top/back-top.vue";

describe("YdBackTop", () => {
  let rafQueue: Array<(ts: number) => void> = [];
  let rafId = 0;

  beforeEach(() => {
    rafQueue = [];
    rafId = 0;
    // @ts-expect-error test stub
    globalThis.requestAnimationFrame = (cb: (ts: number) => void) => {
      rafId += 1;
      rafQueue.push(cb);
      return rafId;
    };
    // @ts-expect-error test stub
    globalThis.cancelAnimationFrame = () => {
      rafQueue = [];
    };
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
  });

  function setScroll(val: number) {
    document.documentElement.scrollTop = val;
    document.body.scrollTop = val;
    window.dispatchEvent(new Event("scroll"));
  }

  test("custom bottom/right position", () => {
    wrapper = mount(YdBackTop, { props: { bottom: 50, right: 60, height: 0 } });
    const style = wrapper.attributes("style");
    expect(style).toContain("bottom: 50px");
    expect(style).toContain("right: 60px");
  });

  test("exposed back() scrolls to top", async () => {
    wrapper = mount(YdBackTop, { props: { height: 0, duration: 0 } });
    await flushPromises();
    setScroll(500);
    await nextTick();
    (wrapper.vm as any).back();
    expect(document.documentElement.scrollTop).toBe(0);
  });

  test("exposed scrollToTop() scrolls to top", async () => {
    wrapper = mount(YdBackTop, { props: { height: 0, duration: 0 } });
    await flushPromises();
    setScroll(600);
    await nextTick();
    (wrapper.vm as any).scrollToTop();
    expect(document.documentElement.scrollTop).toBe(0);
  });

  test("Enter key triggers scroll to top", async () => {
    wrapper = mount(YdBackTop, { props: { height: 0, duration: 0 } });
    await flushPromises();
    setScroll(400);
    await nextTick();
    await wrapper.find(".yd-back-top").trigger("keydown", { key: "Enter" });
    expect(document.documentElement.scrollTop).toBe(0);
  });

  test("visible ref exposed", async () => {
    wrapper = mount(YdBackTop, { props: { height: 0 } });
    await flushPromises();
    expect((wrapper.vm as any).visible).toBe(true);
  });

  test("duration=0 jumps instantly", async () => {
    wrapper = mount(YdBackTop, { props: { height: 0, duration: 0 } });
    await flushPromises();
    setScroll(800);
    await nextTick();
    await wrapper.find(".yd-back-top").trigger("click");
    expect(document.documentElement.scrollTop).toBe(0);
  });
});

// ═══════════════════════════════════════════════════════════════════════
// 6. reasoning.vue
// ═══════════════════════════════════════════════════════════════════════
import YdReasoning from "../src/components/base/reasoning/reasoning.vue";

describe("YdReasoning", () => {
  test("streaming class applied when streaming=true", () => {
    wrapper = mount(YdReasoning, { props: { streaming: true } });
    expect(wrapper.classes()).toContain("yd-reasoning--streaming");
  });

  test("streaming indicator shows exactly 3 dots and is aria-hidden", async () => {
    wrapper = mount(YdReasoning, {
      props: { streaming: true, collapsible: false },
    });
    const indicator = wrapper.find(".yd-reasoning__streaming-indicator");
    expect(indicator.attributes("aria-hidden")).toBe("true");
    expect(wrapper.findAll(".yd-reasoning__streaming-dot").length).toBe(3);

    // 成对：非流式不渲染指示器
    await wrapper.setProps({ streaming: false });
    expect(wrapper.findAll(".yd-reasoning__streaming-indicator").length).toBe(0);
    expect(wrapper.findAll(".yd-reasoning__streaming-dot").length).toBe(0);
  });

  test("duration formatted as ms", () => {
    wrapper = mount(YdReasoning, {
      props: { duration: 500, collapsible: true },
    });
    expect(wrapper.text()).toContain("500ms");
  });

  test("duration formatted as seconds", () => {
    wrapper = mount(YdReasoning, {
      props: { duration: 2500, collapsible: true },
    });
    expect(wrapper.text()).toContain("2.5s");
  });

  test("custom label", () => {
    wrapper = mount(YdReasoning, {
      props: { label: "Thinking...", collapsible: true },
    });
    expect(wrapper.text()).toContain("Thinking...");
  });

  test("slot content renders", () => {
    wrapper = mount(YdReasoning, {
      props: { collapsible: false, expanded: true },
      slots: { default: "Custom reasoning content" },
    });
    expect(wrapper.text()).toContain("Custom reasoning content");
  });

  test("size class applied", () => {
    wrapper = mount(YdReasoning, { props: { size: "small" } });
    expect(wrapper.classes()).toContain("yd-reasoning--small");
  });

  test("trigger click expands", async () => {
    wrapper = mount(YdReasoning, { props: { collapsible: true } });
    const trigger = wrapper.find(".yd-reasoning__trigger");
    expect(trigger.exists()).toBe(true);
    await trigger.trigger("click");
    expect(wrapper.emitted("expand")).toBeTruthy();
  });
});

// ═══════════════════════════════════════════════════════════════════════
// 7. popconfirm.vue
// ═══════════════════════════════════════════════════════════════════════
import YdPopconfirm from "../src/components/feedback/popconfirm/popconfirm.vue";

describe("YdPopconfirm", () => {
  test("renders trigger slot", () => {
    wrapper = mount(YdPopconfirm, {
      slots: { default: "Delete item?" },
    });
    expect(wrapper.text()).toContain("Delete item?");
  });

  test("click trigger opens popover with title", async () => {
    wrapper = mount(YdPopconfirm, {
      props: { title: "Are you sure?" },
      slots: { default: () => h("button", "Trigger") },
    });
    await wrapper.find("[role='button']").trigger("click");
    await nextTick();
    const popup = document.body.querySelector(".yd-popconfirm__popover");
    expect(popup).not.toBeNull();
    expect(popup!.textContent).toContain("Are you sure?");
  });

  test("confirm emits confirm event", async () => {
    wrapper = mount(YdPopconfirm, {
      props: { title: "Proceed?" },
      slots: { default: () => h("button", "Open") },
    });
    await wrapper.find("[role='button']").trigger("click");
    await nextTick();
    const confirmBtn = document.body.querySelector(
      ".yd-popconfirm__footer button:last-child",
    ) as HTMLElement;
    expect(confirmBtn).not.toBeNull();
    confirmBtn.click();
    await nextTick();
    expect(wrapper.emitted("confirm")).toBeTruthy();
  });

  test("cancel emits cancel event", async () => {
    wrapper = mount(YdPopconfirm, {
      props: { title: "Proceed?" },
      slots: { default: () => h("button", "Open") },
    });
    await wrapper.find("[role='button']").trigger("click");
    await nextTick();
    const cancelBtn = document.body.querySelector(
      ".yd-popconfirm__footer button:first-child",
    ) as HTMLElement;
    expect(cancelBtn).not.toBeNull();
    cancelBtn.click();
    await nextTick();
    expect(wrapper.emitted("cancel")).toBeTruthy();
  });

  test("hideIcon hides question mark", async () => {
    wrapper = mount(YdPopconfirm, {
      props: { title: "Confirm?", hideIcon: true },
      slots: { default: () => h("button", "Open") },
    });
    await wrapper.find("[role='button']").trigger("click");
    await nextTick();
    const popup = document.body.querySelector(".yd-popconfirm__popover");
    expect(popup!.querySelector(".yd-popconfirm__icon")).toBeNull();
  });

  test("popover dialog carries role/aria-label and a matching arrow", async () => {
    wrapper = mount(YdPopconfirm, {
      props: { title: "OK?" },
      slots: { default: () => h("button", "T") },
    });
    await wrapper.find("[role='button']").trigger("click");
    await nextTick();
    const popup = document.body.querySelector(".yd-popconfirm__popover")!;
    expect(popup.getAttribute("role")).toBe("dialog");
    expect(popup.getAttribute("aria-label")).toBe("OK?");
    // 箭头必须挂在气泡内，且方位类与气泡修饰类同源（都由 usePopperPosition 下发）
    const arrow = popup.querySelector(".yd-popconfirm__arrow")!;
    const suffix = popup.className.match(/yd-popconfirm--(\w+)/)![1];
    expect(arrow.className).toContain(`yd-popconfirm__arrow--${suffix}`);
  });
});

// ═══════════════════════════════════════════════════════════════════════
// 8. breadcrumb.vue
// ═══════════════════════════════════════════════════════════════════════
import YdBreadcrumb from "../src/components/navigation/breadcrumb/breadcrumb.vue";

describe("YdBreadcrumb", () => {
  const items = [
    { label: "Home", to: "/" },
    { label: "Users", to: "/users" },
    { label: "Profile" },
  ];

  test("renders all items", () => {
    wrapper = mount(YdBreadcrumb, { props: { items } });
    expect(wrapper.text()).toContain("Home");
    expect(wrapper.text()).toContain("Users");
    expect(wrapper.text()).toContain("Profile");
  });

  test("last item has aria-current=page", () => {
    wrapper = mount(YdBreadcrumb, { props: { items } });
    const current = wrapper.find(".yd-breadcrumb__current");
    expect(current.exists()).toBe(true);
    expect(current.attributes("aria-current")).toBe("page");
  });

  test("separator slot overrides default", () => {
    wrapper = mount(YdBreadcrumb, {
      props: { items, separator: "/" },
      slots: { separator: () => h("span", { class: "custom-sep" }, ">") },
    });
    expect(wrapper.findAll(".custom-sep").length).toBe(2);
  });

  test("navigate emit for items with to", async () => {
    wrapper = mount(YdBreadcrumb, { props: { items } });
    const links = wrapper.findAll(".yd-breadcrumb__link");
    await links[0].trigger("click");
    expect(wrapper.emitted("navigate")).toBeTruthy();
    expect(wrapper.emitted("navigate")![0][0]).toEqual(expect.objectContaining({ label: "Home" }));
  });

  test("items without to render as span", () => {
    wrapper = mount(YdBreadcrumb, { props: { items } });
    const links = wrapper.findAll(".yd-breadcrumb__link");
    expect(links.length).toBe(2);
    const lastItem = wrapper.find(".yd-breadcrumb__current");
    expect(lastItem.element.tagName).toBe("SPAN");
  });

  test("custom separator string", () => {
    wrapper = mount(YdBreadcrumb, {
      props: { items, separator: "→" },
    });
    expect(wrapper.text()).toContain("→");
  });
});

// ═══════════════════════════════════════════════════════════════════════
// 9. stepper.vue
// ═══════════════════════════════════════════════════════════════════════
import YdStepper from "../src/components/navigation/stepper/stepper.vue";

describe("YdStepper", () => {
  const steps = [
    { title: "Step 1", description: "First" },
    { title: "Step 2" },
    { title: "Step 3" },
  ];

  test("renders all steps", () => {
    wrapper = mount(YdStepper, { props: { items: steps, current: 0 } });
    expect(wrapper.text()).toContain("Step 1");
    expect(wrapper.text()).toContain("Step 2");
    expect(wrapper.text()).toContain("Step 3");
  });

  test("current step has aria-current=step", () => {
    wrapper = mount(YdStepper, { props: { items: steps, current: 1 } });
    const items = wrapper.findAll(".yd-stepper__item");
    expect(items[1].attributes("aria-current")).toBe("step");
  });

  test("readonly prevents click", async () => {
    wrapper = mount(YdStepper, {
      props: { items: steps, current: 1, clickable: true, readonly: true },
    });
    await wrapper.findAll(".yd-stepper__item")[0].trigger("click");
    expect(wrapper.emitted("click")).toBeFalsy();
  });

  test("description rendered", () => {
    wrapper = mount(YdStepper, { props: { items: steps, current: 0 } });
    expect(wrapper.text()).toContain("First");
  });

  test("step line rendered between steps", () => {
    wrapper = mount(YdStepper, { props: { items: steps, current: 0 } });
    // 3 步 ⇒ 2 根连接线（末步不带线）
    expect(wrapper.findAll(".yd-stepper__item").length).toBe(3);
    expect(wrapper.findAll(".yd-stepper__line").length).toBe(2);
  });

  test("clickable emits click and change", async () => {
    wrapper = mount(YdStepper, {
      props: { items: steps, current: 2, clickable: true },
    });
    await wrapper.findAll(".yd-stepper__item")[0].trigger("click");
    expect(wrapper.emitted("click")).toBeTruthy();
    expect(wrapper.emitted("change")).toBeTruthy();
  });
});

// ═══════════════════════════════════════════════════════════════════════
// 10. textarea.vue
// ═══════════════════════════════════════════════════════════════════════
import YdTextarea from "../src/components/base/textarea/textarea.vue";

describe("YdTextarea", () => {
  test("emits focus on focus", async () => {
    wrapper = mount(YdTextarea);
    await wrapper.find("textarea").trigger("focus");
    expect(wrapper.emitted("focus")).toBeTruthy();
  });

  test("emits blur on blur", async () => {
    wrapper = mount(YdTextarea);
    await wrapper.find("textarea").trigger("blur");
    expect(wrapper.emitted("blur")).toBeTruthy();
  });

  test("autosize object prop accepted", () => {
    wrapper = mount(YdTextarea, {
      props: { autosize: { minRows: 2, maxRows: 6 } },
    });
    expect(wrapper.find("textarea").attributes("rows")).toBeUndefined();
  });

  test("variant prop maps to variant classes (default→outlined)", () => {
    wrapper = mount(YdTextarea, { props: { variant: "filled" } });
    expect(wrapper.classes()).toContain("yd-textarea-wrapper--filled");
    expect(wrapper.find("textarea").classes()).toContain("yd-textarea--filled");

    // 已废弃的 "default" 归一化为 "outlined"
    wrapper.unmount();
    wrapper = mount(YdTextarea, { props: { variant: "default" } });
    expect(wrapper.classes()).toContain("yd-textarea-wrapper--outlined");
    expect(wrapper.find("textarea").classes()).not.toContain("yd-textarea--default");
  });

  test("exposed focus method", () => {
    wrapper = mount(YdTextarea);
    expect(typeof (wrapper.vm as any).focus).toBe("function");
  });

  test("exposed blur method", () => {
    wrapper = mount(YdTextarea);
    expect(typeof (wrapper.vm as any).blur).toBe("function");
  });

  test("input emits update:modelValue", async () => {
    wrapper = mount(YdTextarea, { props: { modelValue: "" } });
    const textarea = wrapper.find("textarea");
    await textarea.setValue("hello");
    expect(wrapper.emitted("update:modelValue")).toBeTruthy();
    expect(wrapper.emitted("update:modelValue")![0][0]).toBe("hello");
  });

  test("placeholder prop", () => {
    wrapper = mount(YdTextarea, { props: { placeholder: "Type here..." } });
    expect(wrapper.find("textarea").attributes("placeholder")).toBe("Type here...");
  });
});

// ═══════════════════════════════════════════════════════════════════════
// 11. flow-property-panel.vue
// ═══════════════════════════════════════════════════════════════════════
import FlowPropertyPanel from "../src/components/data-display/flow-chart/components/flow-property-panel.vue";

describe("FlowPropertyPanel", () => {
  const mockNode = {
    id: "n1",
    label: "Start",
    type: "rect" as const,
    x: 100,
    y: 100,
    width: 120,
    height: 60,
    color: "#ff0000",
    borderColor: "#000000",
  };

  const mockConn = {
    id: "c1",
    from: "n1",
    to: "n2",
    label: "Yes",
    style: "bezier" as const,
    color: "#d9d9d9",
  };

  test("renders connection editing panel", () => {
    wrapper = mount(FlowPropertyPanel, {
      props: { selectedNode: null, selectedConnection: mockConn },
    });
    // 属性面板文案已 i18n 化（A3）——测试环境 fallbackT 解析为 zh-CN 值
    expect(wrapper.text()).toContain("连线属性");
    expect(wrapper.text()).toContain("标签");
    expect(wrapper.text()).toContain("颜色");
  });

  test("renders node editing panel", () => {
    wrapper = mount(FlowPropertyPanel, {
      props: { selectedNode: mockNode, selectedConnection: null },
    });
    expect(wrapper.text()).toContain("节点属性");
    expect(wrapper.text()).toContain("标签");
    expect(wrapper.text()).toContain("描述");
  });

  test("close emit", async () => {
    wrapper = mount(FlowPropertyPanel, {
      props: { selectedNode: null, selectedConnection: null },
    });
    await wrapper.find(".yd-flow-chart__property-panel-close").trigger("click");
    expect(wrapper.emitted("close")).toBeTruthy();
  });

  test("connection label input emits update:selectedConnection", async () => {
    wrapper = mount(FlowPropertyPanel, {
      props: { selectedNode: null, selectedConnection: mockConn },
    });
    const input = wrapper.find(".yd-flow-chart__property-input");
    await input.setValue("New Label");
    await nextTick();
    expect(wrapper.emitted("update:selectedConnection")).toBeTruthy();
  });

  test("node type select emits update:selectedNode", async () => {
    wrapper = mount(FlowPropertyPanel, {
      props: { selectedNode: mockNode, selectedConnection: null },
    });
    const select = wrapper.find(".yd-flow-chart__property-select");
    await select.setValue("diamond");
    await nextTick();
    expect(wrapper.emitted("update:selectedNode")).toBeTruthy();
  });

  test("port groups shown for node", () => {
    const nodeWithPorts = {
      ...mockNode,
      portGroups: [
        { id: "group1", position: "right" as const, count: 2, shape: "circle" as const },
      ],
    };
    wrapper = mount(FlowPropertyPanel, {
      props: { selectedNode: nodeWithPorts, selectedConnection: null },
    });
    expect(wrapper.text()).toContain("端口组");
    const groupInput = wrapper.find(
      ".yd-flow-chart__property-port-group .yd-flow-chart__property-input",
    );
    expect((groupInput.element as HTMLInputElement).value).toBe("group1");
  });

  test("circle type hides width/height, shows radius", () => {
    const circleNode = { ...mockNode, type: "circle" as const };
    wrapper = mount(FlowPropertyPanel, {
      props: { selectedNode: circleNode, selectedConnection: null },
    });
    expect(wrapper.text()).toContain("半径");
    const labels = wrapper.findAll(".yd-flow-chart__property-label");
    const labelTexts = labels.map((l) => l.text());
    expect(labelTexts).not.toContain("宽度");
    expect(labelTexts).not.toContain("高度");
  });

  test("empty state when nothing selected", () => {
    wrapper = mount(FlowPropertyPanel, {
      props: { selectedNode: null, selectedConnection: null },
    });
    expect(wrapper.text()).toContain("选中节点或连线");
  });
});

// ═══════════════════════════════════════════════════════════════════════
// 12. model-selector.vue
// ═══════════════════════════════════════════════════════════════════════
import YdModelSelector from "../src/components/base/model-selector/model-selector.vue";

describe("YdModelSelector", () => {
  const options = [
    { label: "GPT-4o", value: "gpt-4o", provider: "openai", description: "Flagship model" },
    {
      label: "Claude 3",
      value: "claude-3",
      provider: "anthropic",
      description: "Thoughtful model",
    },
  ];

  test("renders with options", () => {
    wrapper = mount(YdModelSelector, { props: { options } });
    expect(wrapper.classes()).toContain("yd-model-selector--medium");
    // 选项按 provider 分组后透传给内部 YdSelect（分组标签首字母大写）
    const select = wrapper.findComponent({ name: "YdSelect" });
    expect(select.props("options")).toEqual([
      { label: "Openai", options: [{ label: "GPT-4o", value: "gpt-4o" }] },
      { label: "Anthropic", options: [{ label: "Claude 3", value: "claude-3" }] },
    ]);
    expect(select.props("placeholder")).toBe("选择模型...");
    // 未选模型 ⇒ 无 provider 圆点、无 info 面板
    expect(wrapper.findAll(".yd-model-selector__model-icon").length).toBe(0);
    expect(wrapper.findAll(".yd-model-selector__info").length).toBe(0);
  });

  test("provider color for openai model", async () => {
    wrapper = mount(YdModelSelector, {
      props: { options, modelValue: "gpt-4o" },
    });
    await nextTick();
    expect(wrapper.find(".yd-model-selector").exists()).toBe(true);
    expect(wrapper.find(".yd-model-selector").classes().length).toBeGreaterThan(0);
  });

  test("showInfo toggle hides/shows info panel", async () => {
    wrapper = mount(YdModelSelector, {
      props: { options, modelValue: "gpt-4o", showInfo: false },
    });
    expect(wrapper.findAll(".yd-model-selector__info").length).toBe(0);

    await wrapper.setProps({ showInfo: true });
    expect(wrapper.findAll(".yd-model-selector__info").length).toBe(1);
    expect(wrapper.find(".yd-model-selector__info-name").text()).toBe("GPT-4o");
    expect(wrapper.find(".yd-model-selector__info-desc").text()).toBe("Flagship model");
    // provider 圆点随选中模型出现
    expect(wrapper.findAll(".yd-model-selector__model-icon").length).toBe(1);
  });

  test("showInfo=true shows info when model selected", () => {
    wrapper = mount(YdModelSelector, {
      props: { options, modelValue: "gpt-4o", showInfo: true },
    });
    expect(wrapper.find(".yd-model-selector__info").exists()).toBe(true);
    expect(wrapper.text()).toContain("GPT-4o");
    expect(wrapper.text()).toContain("Flagship model");
  });

  test("description shown in info", () => {
    wrapper = mount(YdModelSelector, {
      props: { options, modelValue: "claude-3", showInfo: true },
    });
    expect(wrapper.text()).toContain("Thoughtful model");
  });

  test("external modelValue synced", async () => {
    wrapper = mount(YdModelSelector, {
      props: { options, modelValue: "gpt-4o" },
    });
    await wrapper.setProps({ modelValue: "claude-3" });
    await nextTick();
    expect(wrapper.text()).toContain("Claude 3");
  });
});
