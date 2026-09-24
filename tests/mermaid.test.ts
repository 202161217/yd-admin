/**
 * YdMermaid 表征测试 — 验证挂载、骨架/回退与源码切换；R8 防抖与渲染接入。
 */
import { expect, test, describe, vi } from "vite-plus/test";
import { mount, flushPromises } from "@vue/test-utils";
import { nextTick } from "vue";

const renderMermaidSvg = vi.fn(() => Promise.resolve('<svg data-ok="1"></svg>'));
vi.mock("../src/utils/mermaid-render.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../src/utils/mermaid-render.js")>();
  return { ...actual, renderMermaidSvg: (code: string) => renderMermaidSvg(code) };
});

const { YdMermaid } = await import("../src/components/base/mermaid/index");

describe("YdMermaid", () => {
  test("mounts and shows source toggle", () => {
    const wrapper = mount(YdMermaid, { props: { code: "graph TD; A-->B" } });
    expect(wrapper.find(".yd-mermaid").exists()).toBe(true);
    expect(wrapper.find(".yd-mermaid__src-btn").exists()).toBe(true);
  });

  test("toggles source view", async () => {
    const wrapper = mount(YdMermaid, { props: { code: "graph TD; A-->B" } });
    await wrapper.find(".yd-mermaid__src-btn").trigger("click");
    expect(wrapper.find(".yd-mermaid__src").exists()).toBe(true);
  });
});

describe("YdMermaid — R8 渲染接入", () => {
  test("挂载即渲染并注入消毒后的 SVG", async () => {
    renderMermaidSvg.mockClear();
    const wrapper = mount(YdMermaid, { props: { code: "graph TD; A-->B" } });
    await flushPromises();
    expect(renderMermaidSvg).toHaveBeenCalledWith("graph TD; A-->B");
    expect(wrapper.find('[data-ok="1"]').exists()).toBe(true);
    expect(wrapper.find(".yd-mermaid__skeleton").exists()).toBe(false);
  });

  test("code 变更 300ms 防抖，只渲染最后一次", async () => {
    vi.useFakeTimers();
    renderMermaidSvg.mockClear();
    const wrapper = mount(YdMermaid, { props: { code: "a" } });
    await vi.advanceTimersByTimeAsync(0);
    expect(renderMermaidSvg).toHaveBeenCalledTimes(1);

    await wrapper.setProps({ code: "b" });
    await nextTick();
    await wrapper.setProps({ code: "c" });
    await nextTick();
    expect(renderMermaidSvg).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(300);
    await flushPromises();
    expect(renderMermaidSvg).toHaveBeenCalledTimes(2);
    expect(renderMermaidSvg).toHaveBeenLastCalledWith("c");
    vi.useRealTimers();
  });

  test("渲染失败时 fallback 显示代码块", async () => {
    renderMermaidSvg.mockRejectedValueOnce(new Error("mermaid not available"));
    const wrapper = mount(YdMermaid, { props: { code: "bad syntax", fallback: true } });
    await flushPromises();
    expect(wrapper.find(".yd-mermaid__error").exists()).toBe(true);
    expect(wrapper.findComponent({ name: "YdCodeBlock" }).exists()).toBe(true);
  });
});
