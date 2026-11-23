/**
 * YdLoadingBar 的三个「读回成功但渲染无效」盲区：
 *  ① 声明式 `percent` 挂载不生效（`watch` 无 `immediate` + `visible` 恒 false）；
 *  ② 命令式 `loadingBar.size` / `.color` 只写 exposeProxy，组件收不到；
 *  ③ `NaN` 百分比渲染成空 `width`，块级元素撑满轨道 = 假「100%」。
 *
 * 现有 `use-loading-bar.test.ts` 只断言 getter 回报的值，因此 ② 长绿。
 */
import { describe, test, expect, afterEach } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdLoadingBar from "../src/components/feedback/loading-bar/loading-bar.vue";
import { loadingBar, useLoadingBar } from "../src/composables/use-loading-bar";

function bar(): HTMLElement | null {
  return document.querySelector(".yd-loading-bar");
}

function inner(): HTMLElement | null {
  return document.querySelector(".yd-loading-bar__inner");
}

afterEach(() => {
  useLoadingBar().dispose();
  document.body.replaceChildren();
});

describe("YdLoadingBar — 声明式 percent", () => {
  test("挂载即渲染并按 percent 设定宽度", async () => {
    const w = mount(YdLoadingBar, { props: { percent: 50 }, attachTo: document.body });
    await nextTick();
    expect(bar()).toBeTruthy();
    expect(inner()!.style.width).toBe("50%");
    w.unmount();
  });

  test("percent 变化实时反映到宽度", async () => {
    const w = mount(YdLoadingBar, { props: { percent: 20 }, attachTo: document.body });
    await w.setProps({ percent: 75 });
    expect(inner()!.style.width).toBe("75%");
    w.unmount();
  });

  test("percent 夹在 0~100", async () => {
    const w = mount(YdLoadingBar, { props: { percent: 140 }, attachTo: document.body });
    await nextTick();
    expect(inner()!.style.width).toBe("100%");
    await w.setProps({ percent: -30 });
    expect(inner()!.style.width).toBe("0%");
    w.unmount();
  });

  test("percent=0 不唤醒可见性（宽度 0 是合法目标值，但不该凭空出现一条空条）", async () => {
    const w = mount(YdLoadingBar, { props: { percent: 0 }, attachTo: document.body });
    await nextTick();
    expect(bar()).toBeNull();
    w.unmount();
  });
});

describe("YdLoadingBar — NaN 不落进 CSS", () => {
  test("setPercent(NaN) 落到 0%，不是空 width", async () => {
    const w = mount(YdLoadingBar, { attachTo: document.body });
    (w.vm as unknown as { setPercent: (n: number) => void }).setPercent(Number.NaN);
    await nextTick();
    expect(inner()!.style.width).toBe("0%");
    w.unmount();
  });

  test("percent=NaN 落到 0%", async () => {
    const w = mount(YdLoadingBar, { props: { percent: Number.NaN }, attachTo: document.body });
    (w.vm as unknown as { setPercent: (n: number) => void }).setPercent(Number.NaN);
    await nextTick();
    expect(inner()!.style.width).toBe("0%");
    w.unmount();
  });

  test("Infinity 与 NaN 同口径回落到 0%（不显示成「已加载满」）", async () => {
    const w = mount(YdLoadingBar, { attachTo: document.body });
    (w.vm as unknown as { setPercent: (n: number) => void }).setPercent(Number.POSITIVE_INFINITY);
    await nextTick();
    expect(inner()!.style.width).toBe("0%");
    w.unmount();
  });
});

describe("loadingBar 单例 — size/color 必须真的渲染", () => {
  test("size setter 改变尺寸修饰类", async () => {
    loadingBar.start();
    await nextTick();
    expect(bar()!.className).toContain("yd-loading-bar--medium");

    loadingBar.size = "large";
    await nextTick();
    expect(bar()!.className).toContain("yd-loading-bar--large");
    expect(bar()!.className).not.toContain("yd-loading-bar--medium");
  });

  test("size getter 读的是实际生效值", () => {
    loadingBar.start();
    loadingBar.size = "small";
    expect(loadingBar.size).toBe("small");
  });

  /**
   * ⚠️ 断言口径说明：happy-dom 一旦把某样式属性写成 `var(--x)`，之后对该属性的
   * 赋值会被**静默忽略**（实测 `el.style.background = "var(--a)"` 后再赋 `rgb(1,2,3)`
   * 仍读回 `"var(--a)"`）。那是测试环境的 CSS 变量解析限制，不是组件行为 ——
   * 因此这里验证「首次 patch 即带上自定义色」（真实浏览器同样走这条路径），
   * 而不是「从主题色改成自定义色」。
   */
  test("color setter 真正穿透到渲染层", async () => {
    loadingBar.start();
    loadingBar.color = "rgb(255, 0, 0)";
    await nextTick();
    expect(inner()!.style.background).toBe("rgb(255, 0, 0)");
    expect(loadingBar.color).toBe("rgb(255, 0, 0)");
  });

  test("start({ size, color }) 两项都真正生效", async () => {
    loadingBar.start({ size: "large", color: "rgb(0, 128, 0)" });
    await nextTick();
    expect(bar()!.className).toContain("yd-loading-bar--large");
    expect(inner()!.style.background).toBe("rgb(0, 128, 0)");
  });

  test("color 未设时按 status 取主题色", async () => {
    const w = mount(YdLoadingBar, {
      props: { percent: 10, status: "success" },
      attachTo: document.body,
    });
    await nextTick();
    expect(inner()!.style.background).toBe("var(--yd-color-success)");
    w.unmount();
  });

  test("setColor(undefined) 清空覆盖值，getColor 回落到空", async () => {
    loadingBar.start();
    loadingBar.color = "rgb(255, 0, 0)";
    await nextTick();
    expect(loadingBar.color).toBe("rgb(255, 0, 0)");

    loadingBar.color = undefined;
    expect(loadingBar.color).toBe("");
  });
});
