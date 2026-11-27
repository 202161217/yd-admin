/**
 * YdReasoning 组件测试 — 覆盖折叠/展开、流式自动展开与自动收起、受控 expanded、markdown 渲染
 */
import { describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import YdReasoning from "../src/components/base/reasoning/reasoning.vue";

const stubs = {
  YdIcon: true,
  YdMarkdown: {
    props: ["modelValue"],
    template: "<div class='yd-markdown-stub'>{{ modelValue }}</div>",
  },
  YdStreamingMarkdown: {
    props: ["content"],
    template: "<div class='yd-streaming-stub'>{{ content }}</div>",
  },
};

function mountReasoning(props: Record<string, unknown> = {}) {
  return mount(YdReasoning, { props, global: { stubs } });
}

describe("YdReasoning — collapse/expand", () => {
  test("collapsed by default, trigger expands, header collapses", async () => {
    const wrapper = mountReasoning({ content: "推理中" });
    expect(wrapper.find(".yd-reasoning__content").exists()).toBe(false);

    await wrapper.find(".yd-reasoning__trigger").trigger("click");
    expect(wrapper.find(".yd-reasoning__content").exists()).toBe(true);
    expect(wrapper.emitted("expand")).toBeTruthy();

    await wrapper.find(".yd-reasoning__header").trigger("click");
    expect(wrapper.find(".yd-reasoning__content").exists()).toBe(false);
    expect(wrapper.emitted("collapse")).toBeTruthy();
  });

  test("non-collapsible renders content directly without trigger", () => {
    const wrapper = mountReasoning({ content: "固定内容", collapsible: false });
    expect(wrapper.find(".yd-reasoning__trigger").exists()).toBe(false);
    expect(wrapper.find(".yd-reasoning__content").exists()).toBe(true);
  });

  test("non-collapsible shows inline duration", () => {
    const wrapper = mountReasoning({ content: "x", collapsible: false, duration: 2500 });
    expect(wrapper.find(".yd-reasoning__inline-duration").text()).toContain("2.5s");
  });

  test("formats duration in ms when under a second", () => {
    const wrapper = mountReasoning({ content: "x", collapsible: false, duration: 400 });
    expect(wrapper.find(".yd-reasoning__inline-duration").text()).toContain("400ms");
  });
});

describe("YdReasoning — streaming auto expand/collapse", () => {
  test("auto expands on streaming start and auto collapses when it ends", async () => {
    const wrapper = mountReasoning({ content: "思考", streaming: false });
    expect(wrapper.find(".yd-reasoning__content").exists()).toBe(false);

    await wrapper.setProps({ streaming: true });
    expect(wrapper.find(".yd-reasoning__content").exists()).toBe(true);

    await wrapper.setProps({ streaming: false });
    expect(wrapper.find(".yd-reasoning__content").exists()).toBe(false);
  });

  test("does not auto collapse a manually-expanded panel when streaming ends", async () => {
    const wrapper = mountReasoning({ content: "思考" });
    await wrapper.find(".yd-reasoning__trigger").trigger("click");
    expect(wrapper.find(".yd-reasoning__content").exists()).toBe(true);

    await wrapper.setProps({ streaming: true });
    await wrapper.setProps({ streaming: false });
    // 手动展开过，不应自动收起
    expect(wrapper.find(".yd-reasoning__content").exists()).toBe(true);
  });
});

describe("YdReasoning — controlled expanded (v-model)", () => {
  test("external expanded prop syncs internal state", async () => {
    const wrapper = mountReasoning({ content: "x", expanded: false });
    await wrapper.setProps({ expanded: true });
    expect(wrapper.find(".yd-reasoning__content").exists()).toBe(true);
    await wrapper.setProps({ expanded: false });
    expect(wrapper.find(".yd-reasoning__content").exists()).toBe(false);
  });

  test("internal toggle emits update:expanded", async () => {
    const wrapper = mountReasoning({ content: "x" });
    await wrapper.find(".yd-reasoning__trigger").trigger("click");
    expect(wrapper.emitted("update:expanded")!.at(-1)).toEqual([true]);
    await wrapper.find(".yd-reasoning__header").trigger("click");
    expect(wrapper.emitted("update:expanded")!.at(-1)).toEqual([false]);
  });

  // `expanded` 是受控 prop，首帧即 true 是常见用法（直接渲染已展开的推理过程）。
  // watch 默认不对初值触发，缺 immediate 时挂载瞬间的状态同步会被静默丢弃。
  test("initial expanded=true renders expanded on first frame", () => {
    const wrapper = mountReasoning({ content: "x", expanded: true });
    expect(wrapper.find(".yd-reasoning__content").exists()).toBe(true);
    expect(wrapper.classes()).toContain("yd-reasoning--expanded");
    expect(wrapper.find(".yd-reasoning__trigger").exists()).toBe(false);
  });

  // 初始化不是用户操作：immediate 同步置值时 emit 的回写 watcher 尚未注册，
  // 不应对外多派发一次 update:expanded。
  test("initial expanded=true does not emit update:expanded", () => {
    const wrapper = mountReasoning({ content: "x", expanded: true });
    expect(wrapper.emitted("update:expanded")).toBeUndefined();
  });

  test("initial expanded=false stays collapsed and silent", () => {
    const wrapper = mountReasoning({ content: "x", expanded: false });
    expect(wrapper.find(".yd-reasoning__content").exists()).toBe(false);
    expect(wrapper.emitted("update:expanded")).toBeUndefined();
  });
});

describe("YdReasoning — content rendering", () => {
  test("renders markdown via YdMarkdown when no slot (not streaming)", () => {
    const wrapper = mountReasoning({ content: "**bold**", collapsible: false });
    expect(wrapper.find(".yd-markdown-stub").text()).toBe("**bold**");
  });

  test("renders streaming markdown while streaming", () => {
    const wrapper = mountReasoning({ content: "流式", streaming: true, collapsible: false });
    expect(wrapper.find(".yd-streaming-stub").text()).toBe("流式");
  });

  test("slot content takes precedence over markdown", () => {
    const wrapper = mount(YdReasoning, {
      props: { content: "markdown", collapsible: false },
      slots: { default: "<p>slot 内容</p>" },
      global: { stubs },
    });
    expect(wrapper.text()).toContain("slot 内容");
    expect(wrapper.find(".yd-markdown-stub").exists()).toBe(false);
  });

  test("uses default label from i18n when label not provided", async () => {
    const wrapper = mountReasoning({ content: "x" });
    await wrapper.find(".yd-reasoning__trigger").trigger("click");
    expect(wrapper.find(".yd-reasoning__header").text()).toContain("推理");
  });
});
