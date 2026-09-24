/**
 * YdCodeBlock 测试 — 代码渲染、HTML 转义、行号、头部与复制。
 */
import { describe, test, expect, vi, afterEach } from "vite-plus/test";
import { mount, flushPromises } from "@vue/test-utils";
import { createTextVNode, defineComponent, h, ref } from "vue";
import YdCodeBlock from "../src/components/base/code-block/code-block.vue";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("YdCodeBlock — rendering", () => {
  test("renders code content", () => {
    const wrapper = mount(YdCodeBlock, { props: { code: "const a = 1;" } });
    expect(wrapper.text()).toContain("const a = 1;");
  });

  test("escapes html in code", () => {
    const wrapper = mount(YdCodeBlock, { props: { code: "<script>alert(1)</script>" } });
    expect(wrapper.html()).not.toContain("<script>");
    expect(wrapper.html()).toContain("&lt;script&gt;");
  });

  test("shows language badge and filename", () => {
    const wrapper = mount(YdCodeBlock, {
      props: { code: "x", language: "javascript", filename: "app.js" },
    });
    expect(wrapper.text()).toContain("javascript");
    expect(wrapper.text()).toContain("app.js");
  });

  test("hides header when showHeader is false", () => {
    const wrapper = mount(YdCodeBlock, { props: { code: "x", showHeader: false } });
    expect(wrapper.find(".yd-code-block__header").exists()).toBe(false);
  });

  test("renders line numbers when enabled", () => {
    const wrapper = mount(YdCodeBlock, {
      props: { code: "line1\nline2\nline3", showLineNumbers: true },
    });
    expect(wrapper.findAll(".yd-code-block__line-number").length).toBe(3);
  });

  test("hides line numbers by default", () => {
    const wrapper = mount(YdCodeBlock, { props: { code: "line1\nline2" } });
    expect(wrapper.find(".yd-code-block__lines").exists()).toBe(false);
  });
});

describe("YdCodeBlock — copy", () => {
  test("shows copy button when copyable", () => {
    const wrapper = mount(YdCodeBlock, { props: { code: "x", copyable: true } });
    expect(wrapper.find(".yd-code-block__copy").exists()).toBe(true);
  });

  test("hides copy button when copyable is false", () => {
    const wrapper = mount(YdCodeBlock, { props: { code: "x", copyable: false } });
    expect(wrapper.find(".yd-code-block__copy").exists()).toBe(false);
  });

  // 全量跑时该用例偶发超时（并行负载下 flushPromises 延迟），显式给 30s
  test("copies code and emits copy", { timeout: 30_000 }, async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", { clipboard: { writeText } });
    const wrapper = mount(YdCodeBlock, { props: { code: "const a = 1;" } });
    await wrapper.find(".yd-code-block__copy").trigger("click");
    await flushPromises();
    expect(writeText).toHaveBeenCalledWith("const a = 1;");
    expect(wrapper.emitted("copy")).toBeTruthy();
    expect(wrapper.emitted("copy")![0][0]).toBe("const a = 1;");
  });

  test("resets copied state after 2s", async () => {
    vi.useFakeTimers();
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", { clipboard: { writeText } });
    const wrapper = mount(YdCodeBlock, { props: { code: "x", copyable: true } });
    await wrapper.find(".yd-code-block__copy").trigger("click");
    await flushPromises();
    expect(wrapper.find(".yd-code-block__copy").text()).toContain("已复制");
    vi.advanceTimersByTime(2000);
    await flushPromises();
    expect(wrapper.find(".yd-code-block__copy").text()).not.toContain("已复制");
    vi.useRealTimers();
  });

  test("does not emit copy when clipboard write fails", async () => {
    const writeText = vi.fn().mockRejectedValue(new Error("denied"));
    vi.stubGlobal("navigator", { clipboard: { writeText } });
    const wrapper = mount(YdCodeBlock, { props: { code: "x", copyable: true } });
    await wrapper.find(".yd-code-block__copy").trigger("click");
    await flushPromises();
    expect(wrapper.emitted("copy")).toBeFalsy();
    expect(wrapper.find(".yd-code-block__copy").text()).not.toContain("已复制");
  });

  test("clears pending copy timer on unmount", async () => {
    const clearSpy = vi.spyOn(globalThis, "clearTimeout");
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", { clipboard: { writeText } });
    const wrapper = mount(YdCodeBlock, { props: { code: "x", copyable: true } });
    await wrapper.find(".yd-code-block__copy").trigger("click");
    await flushPromises();
    wrapper.unmount();
    expect(clearSpy).toHaveBeenCalled();
  });

  test("clipboard 不可用时走 copyText 的 execCommand 降级", async () => {
    vi.stubGlobal("navigator", {});
    const exec = vi.fn(() => true);
    document.execCommand = exec;
    const wrapper = mount(YdCodeBlock, { props: { code: "fallback me", copyable: true } });
    await wrapper.find(".yd-code-block__copy").trigger("click");
    await flushPromises();
    expect(exec).toHaveBeenCalledWith("copy");
    expect(wrapper.emitted("copy")![0][0]).toBe("fallback me");
  });
});

describe("YdCodeBlock — R7b rawCode 响应式源（default slot）", () => {
  test("slot 文本作为代码源：渲染、行数与复制载荷均来自 slot", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", { clipboard: { writeText } });
    const wrapper = mount(YdCodeBlock, {
      props: { showLineNumbers: true, copyable: true },
      slots: { default: () => createTextVNode("const a = 1;\nlet b = 2;") },
    });
    await flushPromises();
    await wrapper.vm.$nextTick();
    expect(wrapper.find(".yd-code-block__code").text()).toContain("const a = 1;");
    expect(wrapper.findAll(".yd-code-block__line-number")).toHaveLength(2);
    await wrapper.find(".yd-code-block__copy").trigger("click");
    await flushPromises();
    expect(writeText).toHaveBeenCalledWith("const a = 1;\nlet b = 2;");
  });

  test("slot 内容变更即重渲染（旧 textContent 读法非响应式的回归防线）", async () => {
    const slotText = ref("one\n-two");
    const Parent = defineComponent({
      setup: () => () =>
        h(
          YdCodeBlock,
          { showLineNumbers: true },
          { default: () => createTextVNode(slotText.value) },
        ),
    });
    const wrapper = mount(Parent);
    await flushPromises();
    await wrapper.vm.$nextTick();
    expect(wrapper.findAll(".yd-code-block__line-number")).toHaveLength(2);

    slotText.value = "only-line";
    await flushPromises();
    await wrapper.vm.$nextTick();
    expect(wrapper.find(".yd-code-block__code").text()).toContain("only-line");
    expect(wrapper.findAll(".yd-code-block__line-number")).toHaveLength(1);
  });

  test("props.code 优先于 slot", async () => {
    const wrapper = mount(YdCodeBlock, {
      props: { code: "from-props" },
      slots: { default: "from-slot" },
    });
    await flushPromises();
    await wrapper.vm.$nextTick();
    expect(wrapper.find(".yd-code-block__code").text()).toContain("from-props");
    expect(wrapper.find(".yd-code-block__code").text()).not.toContain("from-slot");
  });
});

describe("YdCodeBlock — 三态 UI（R7a：折叠/应用/全屏）", () => {
  test("默认不开启任何操作按钮", () => {
    const wrapper = mount(YdCodeBlock, { props: { code: "x" } });
    expect(wrapper.findAll(".yd-code-block__action").length).toBe(0);
  });

  test("collapsible：点击切换收起/展开，body 折叠类与 aria-expanded 同步", async () => {
    const wrapper = mount(YdCodeBlock, { props: { code: "x", collapsible: true } });
    const btn = wrapper.find(".yd-code-block__action");
    const body = wrapper.find(".yd-code-block__body");
    expect(btn.text()).toBe("收起");
    expect(btn.attributes("aria-expanded")).toBe("true");
    expect(body.classes()).not.toContain("yd-code-block__body--collapsed");

    await btn.trigger("click");
    expect(btn.text()).toBe("展开");
    expect(btn.attributes("aria-expanded")).toBe("false");
    expect(body.classes()).toContain("yd-code-block__body--collapsed");

    await btn.trigger("click");
    expect(body.classes()).not.toContain("yd-code-block__body--collapsed");
  });

  test("applyable：应用/插入按钮各自携带代码发射事件", async () => {
    const wrapper = mount(YdCodeBlock, {
      props: { code: "SELECT 1;", applyable: true },
    });
    const btns = wrapper.findAll(".yd-code-block__action");
    expect(btns.map((b) => b.text())).toEqual(["应用", "插入"]);
    await btns[0]!.trigger("click");
    await btns[1]!.trigger("click");
    expect(wrapper.emitted("apply")).toEqual([["SELECT 1;"]]);
    expect(wrapper.emitted("insert")).toEqual([["SELECT 1;"]]);
  });

  test("fullscreenable：点击进入全屏（根类切换），按钮变退出全屏", async () => {
    const wrapper = mount(YdCodeBlock, { props: { code: "x", fullscreenable: true } });
    const btn = wrapper.find(".yd-code-block__action");
    expect(btn.text()).toBe("全屏");
    expect(wrapper.classes()).not.toContain("yd-code-block--fullscreen");

    await btn.trigger("click");
    expect(wrapper.classes()).toContain("yd-code-block--fullscreen");
    expect(btn.attributes("aria-pressed")).toBe("true");
    expect(btn.text()).toBe("退出全屏");

    await btn.trigger("click");
    expect(wrapper.classes()).not.toContain("yd-code-block--fullscreen");
  });

  test("全屏中按 ESC 退出", async () => {
    const wrapper = mount(YdCodeBlock, { props: { code: "x", fullscreenable: true } });
    await wrapper.find(".yd-code-block__action").trigger("click");
    expect(wrapper.classes()).toContain("yd-code-block--fullscreen");

    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    await flushPromises();
    expect(wrapper.classes()).not.toContain("yd-code-block--fullscreen");
    wrapper.unmount();
  });

  test("ESC 与卸载均摘除 keydown 监听，不泄漏", async () => {
    const removeSpy = vi.spyOn(window, "removeEventListener");
    const wrapper = mount(YdCodeBlock, { props: { code: "x", fullscreenable: true } });
    await wrapper.find(".yd-code-block__action").trigger("click");
    removeSpy.mockClear();
    // ESC 路径：退出即摘除
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    await flushPromises();
    expect(removeSpy).toHaveBeenCalledWith("keydown", expect.any(Function));
    // 卸载路径：全屏中直接卸载也要摘除
    removeSpy.mockClear();
    await wrapper.find(".yd-code-block__action").trigger("click");
    wrapper.unmount();
    expect(removeSpy).toHaveBeenCalledWith("keydown", expect.any(Function));
  });

  test("无文件名时 spacer 占位保证按钮右对齐", () => {
    const wrapper = mount(YdCodeBlock, { props: { code: "x", collapsible: true } });
    expect(wrapper.find(".yd-code-block__spacer").exists()).toBe(true);
    const withName = mount(YdCodeBlock, {
      props: { code: "x", filename: "a.ts", collapsible: true },
    });
    expect(withName.find(".yd-code-block__spacer").exists()).toBe(false);
  });
});
