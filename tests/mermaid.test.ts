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
    // ⚠️ v0.4.2 起 bar 里有两个按钮（放大 + 查看源码），首个不再是源码按钮 ——
    // 用文案精确定位，避免点错按钮导致假绿/假红。
    await wrapper
      .findAll("button")
      .find((b) => b.text().includes("查看源码"))!
      .trigger("click");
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

/**
 * v0.4.2 放大层。
 *
 * 背景：窄高图（`graph TD` 竖排）在消息流里只能占 ~260px 宽，8 节点长流程图
 * 更是只剩 96px 宽 —— 消息流里注定「看不清整体」。放大层是这类图的最终解。
 */
describe("YdMermaid — v0.4.2 放大层", () => {
  test("默认渲染出放大按钮（zoomable 默认 true）", async () => {
    const wrapper = mount(YdMermaid, { props: { code: "graph TD; A-->B" } });
    await flushPromises();
    const btn = wrapper.find(".yd-mermaid__bar .yd-mermaid__src-btn");
    // ⚠️ 两个按钮（放大 / 查看源码）——用 aria-label 精确定位放大按钮
    expect(wrapper.find('[aria-label="放大"]').exists()).toBe(true);
    expect(btn.exists()).toBe(true);
  });

  test("点击放大按钮：容器带 fullscreen 修饰类且真正 Teleport 到 body", async () => {
    const wrapper = mount(YdMermaid, {
      props: { code: "graph TD; A-->B" },
      attachTo: document.body,
    });
    await flushPromises();
    // ⚠️ Teleport 到 body 的节点**不受 wrapper.unmount() 回收**，会跨用例残留；
    // 每个用例开始先清场，否则「放大态不存在」这类断言会被上一个用例污染。
    document.querySelectorAll(".yd-mermaid__svg--fullscreen").forEach((el) => el.remove());
    expect(document.querySelector(".yd-mermaid__svg--fullscreen")).toBeNull();

    await wrapper.find('[aria-label="放大"]').trigger("click");
    await nextTick();
    // Teleport disabled=false 时移出组件子树 → 只能在 document 上找；
    // 反证：组件子树里必须找不到（否则说明根本没 Teleport，只是套了个类名）
    expect(document.querySelector(".yd-mermaid__svg--fullscreen")).not.toBeNull();
    expect(wrapper.find(".yd-mermaid__svg--fullscreen").exists()).toBe(false);
    // 放大态出现退出按钮
    expect(document.querySelector('[aria-label="退出放大"]')).not.toBeNull();
    wrapper.unmount();
    document.querySelectorAll(".yd-mermaid__svg--fullscreen").forEach((el) => el.remove());
  });

  test("退出放大：回到内联态，全屏类消失且节点回归组件子树", async () => {
    const wrapper = mount(YdMermaid, {
      props: { code: "graph TD; A-->B" },
      attachTo: document.body,
    });
    await flushPromises();
    document.querySelectorAll(".yd-mermaid__svg--fullscreen").forEach((el) => el.remove());
    await wrapper.find('[aria-label="放大"]').trigger("click");
    await nextTick();
    expect(document.querySelector(".yd-mermaid__svg--fullscreen")).not.toBeNull();

    await wrapper.find('[aria-label="退出放大"]').trigger("click");
    await nextTick();
    expect(document.querySelector(".yd-mermaid__svg--fullscreen")).toBeNull();
    // 退出后节点回到组件子树（Teleport 关闭）
    expect(wrapper.find(".yd-mermaid__svg").exists()).toBe(true);
    wrapper.unmount();
    document.querySelectorAll(".yd-mermaid__svg--fullscreen").forEach((el) => el.remove());
  });

  test("ESC 退出放大", async () => {
    const wrapper = mount(YdMermaid, {
      props: { code: "graph TD; A-->B" },
      attachTo: document.body,
    });
    await flushPromises();
    await wrapper.find('[aria-label="放大"]').trigger("click");
    await nextTick();
    expect(document.querySelector(".yd-mermaid__svg--fullscreen")).not.toBeNull();

    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    await nextTick();
    expect(document.querySelector(".yd-mermaid__svg--fullscreen")).toBeNull();
    wrapper.unmount();
  });

  // ⚠️ 诚实声明：本用例**无法**证伪「ESC 守卫缺失」——happy-dom 中每个用例拿到独立的
  // window，setup 期挂上的常驻监听不会跨用例残留，所以「守卫被删」在这层观察不到。
  // 它实际只覆盖「初始非放大态 = 无全屏节点、无滚动锁、按钮 aria-pressed=false」。
  // 守卫真正的验证依赖真机/集成层，不在此处假装覆盖。
  test("非放大初始态：无全屏节点、无滚动锁、放大按钮为未按下", async () => {
    const wrapper = mount(YdMermaid, {
      props: { code: "graph TD; A-->B" },
      attachTo: document.body,
    });
    await flushPromises();
    document.querySelectorAll(".yd-mermaid__svg--fullscreen").forEach((el) => el.remove());
    expect(document.body.style.overflow).not.toBe("hidden");

    // 非放大态按 ESC 不应凭空进入放大态
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    await nextTick();
    expect(document.querySelector(".yd-mermaid__svg--fullscreen")).toBeNull();
    expect(document.body.style.overflow).not.toBe("hidden");
    expect(wrapper.find('[aria-label="放大"]').attributes("aria-pressed")).toBe("false");
    wrapper.unmount();
  });

  test("zoomable=false 时不渲染放大按钮", async () => {
    const wrapper = mount(YdMermaid, {
      props: { code: "graph TD; A-->B", zoomable: false },
    });
    await flushPromises();
    expect(wrapper.find('[aria-label="放大"]').exists()).toBe(false);
    // 查看源码按钮仍在
    expect(wrapper.find('[aria-label="放大"]').exists()).toBe(false);
    expect(wrapper.html()).toContain("查看源码");
  });

  test("切到源码视图时自动退出放大（否则图没了遮罩还在）", async () => {
    const wrapper = mount(YdMermaid, {
      props: { code: "graph TD; A-->B" },
      attachTo: document.body,
    });
    await flushPromises();
    document.querySelectorAll(".yd-mermaid__svg--fullscreen").forEach((el) => el.remove());
    await wrapper.find('[aria-label="放大"]').trigger("click");
    await nextTick();
    expect(document.querySelector(".yd-mermaid__svg--fullscreen")).not.toBeNull();

    // 点「查看源码」
    await wrapper.find(".yd-mermaid__bar .yd-mermaid__src-btn:last-child").trigger("click");
    await nextTick();
    expect(document.querySelector(".yd-mermaid__svg--fullscreen")).toBeNull();
    expect(wrapper.find(".yd-mermaid__src").exists()).toBe(true);
    // ⚠️ 关键：`v-else` 会让全屏节点消失（这一条无论如何都过），真正区分实现的是
    // 「zoomed 标志是否被复位」——没复位则滚动锁仍锁着 body，源码视图下整页滚不动。
    expect(document.body.style.overflow).not.toBe("hidden");
    // 再切回图表，不应仍停在放大态（否则图一回来就全屏，用户莫名其妙）
    await wrapper.find(".yd-mermaid__bar .yd-mermaid__src-btn:last-child").trigger("click");
    await nextTick();
    expect(document.querySelector(".yd-mermaid__svg--fullscreen")).toBeNull();
    wrapper.unmount();
  });

  test("卸载时若仍处放大态，解除 body 滚动锁（否则整页锁死）", async () => {
    const wrapper = mount(YdMermaid, {
      props: { code: "graph TD; A-->B" },
      attachTo: document.body,
    });
    await flushPromises();
    await wrapper.find('[aria-label="放大"]').trigger("click");
    await nextTick();
    expect(document.body.style.overflow).toBe("hidden");

    wrapper.unmount();
    await nextTick();
    expect(document.body.style.overflow).not.toBe("hidden");
  });

  test("放大态带 aria-pressed 反映状态", async () => {
    const wrapper = mount(YdMermaid, {
      props: { code: "graph TD; A-->B" },
      attachTo: document.body,
    });
    await flushPromises();
    const btn = wrapper.find('[aria-label="放大"]');
    expect(btn.attributes("aria-pressed")).toBe("false");
    await btn.trigger("click");
    await nextTick();
    // 放大后按钮变为「退出放大」并 aria-pressed=true
    const exit = wrapper.find('[aria-label="退出放大"]');
    expect(exit.exists()).toBe(true);
    expect(exit.attributes("aria-pressed")).toBe("true");
    wrapper.unmount();
  });
});
