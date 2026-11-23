/**
 * YdStatistic 组件测试 — 数值格式化、标题/前后缀、趋势箭头、动画与背景装饰。
 */
import { afterEach, describe, expect, test, vi } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import YdStatistic from "../src/components/data-display/statistic/statistic.vue";
import { safeHref } from "../src/utils/safe-href";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  document.body.innerHTML = "";
});

describe("YdStatistic", () => {
  test("formats a number with thousands separators", () => {
    const wrapper = mount(YdStatistic, { props: { value: 1234567.89 } });
    expect(wrapper.find(".yd-statistic__value").text()).toBe("1,234,567.89");
  });

  test("applies the precision override", () => {
    const wrapper = mount(YdStatistic, { props: { value: 3.14159, precision: 2 } });
    expect(wrapper.find(".yd-statistic__value").text()).toBe("3.14");
  });

  test("uses a custom decimal separator", () => {
    const wrapper = mount(YdStatistic, { props: { value: 1234.5, decimalSeparator: "," } });
    expect(wrapper.find(".yd-statistic__value").text()).toBe("1,234,5");
  });

  test("returns string values as-is", () => {
    const wrapper = mount(YdStatistic, { props: { value: "12K" } });
    expect(wrapper.find(".yd-statistic__value").text()).toBe("12K");
  });

  test("renders the title, prefix and suffix", () => {
    const wrapper = mount(YdStatistic, {
      props: { value: 1, title: "T", prefix: "¥", suffix: "元" },
    });
    expect(wrapper.text()).toContain("T");
    expect(wrapper.text()).toContain("¥");
    expect(wrapper.text()).toContain("元");
  });

  test("prefix and suffix slots override props", () => {
    const wrapper = mount(YdStatistic, {
      props: { value: 1, prefix: "old", suffix: "old" },
      slots: { prefix: "<b>P</b>", suffix: "<b>S</b>" },
    });
    expect(wrapper.find(".yd-statistic__prefix b").text()).toBe("P");
    expect(wrapper.find(".yd-statistic__suffix b").text()).toBe("S");
  });

  test("renders an up trend arrow when status is up", () => {
    const wrapper = mount(YdStatistic, { props: { value: 1, subTotal: 10, status: "up" } });
    expect(wrapper.find(".yd-statistic__trend--up").exists()).toBe(true);
    expect(wrapper.find(".yd-statistic__sub-total").text()).toContain("10");
  });

  test("renders a down trend arrow when status is down", () => {
    const wrapper = mount(YdStatistic, { props: { value: 1, subTotal: 10, status: "down" } });
    expect(wrapper.find(".yd-statistic__trend--down").exists()).toBe(true);
  });

  test("omits the trend when there is no status", () => {
    const wrapper = mount(YdStatistic, { props: { value: 1, subTotal: 10 } });
    expect(wrapper.find(".yd-statistic__trend").exists()).toBe(false);
  });

  test("applies the row layout style", () => {
    const wrapper = mount(YdStatistic, { props: { value: 1, layout: "row" } });
    expect(wrapper.find(".yd-statistic").attributes("style")).toContain("display: flex");
  });

  test("applies the align modifier class", () => {
    const wrapper = mount(YdStatistic, { props: { value: 1, align: "center" } });
    expect(wrapper.find(".yd-statistic--align-center").exists()).toBe(true);
  });

  test("uses a safe bgDecor URL", () => {
    const wrapper = mount(YdStatistic, {
      props: { value: 1, bgDecor: "https://example.com/bg.png", bgDecorColor: "#f00" },
    });
    const style = wrapper.find(".yd-statistic__bg-decor").attributes("style");
    expect(style).toContain("https://example.com/bg.png");
    expect(style).toContain("#f00");
  });

  test("rejects unsafe bgDecor URLs", () => {
    const wrapper = mount(YdStatistic, {
      props: { value: 1, bgDecor: "javascript:alert(1)" },
    });
    expect(wrapper.find(".yd-statistic__bg-decor").attributes("style")).toBeUndefined();
  });

  /**
   * 收敛到共享 `safeHref` 后必须拦住的形态。
   *
   * 旧实现是「黑名单（只认 `javascript:` / `data:` 前缀）+ `new URL()` 可解析即放行」。
   * 下面这些形态**全部能绕过**它：前缀判定被一个前导空格/控制字符破坏，
   * 而 `new URL()` 又解析得动（协议是合法的 `javascript:` / `data:` / `vbscript:`），
   * 于是载荷被原样写进 `background-image`。
   *
   * ⚠️ **只保留「happy-dom 真的会保留 style」的用例**：`java\tscript:` 这类带控制字符的
   * 值确实能被 `new URL` 接受、也确实被新实现拒绝，但 happy-dom 的 CSS 解析器会把这些值
   * **整个丢弃**（`style.backgroundImage` 恒为空串），于是断言对两种实现都成立 → **证伪不出来**。
   * 这类形态改为直接在 `safeHref` 函数层断言（见本文件末尾的纯函数表），
   * 那里没有 CSS 解析器这个中间层，差异是可观测的。
   */
  test.each([
    { label: "双前导空格 + data:text/html（旧实现会原样写入）", url: "  data:text/html,x" },
  ])("安全收敛：$label ⇒ 不写 background-image", ({ url }) => {
    const wrapper = mount(YdStatistic, { props: { value: 1, bgDecor: url } });
    expect(wrapper.find(".yd-statistic__bg-decor").attributes("style")).toBeUndefined();
  });

  test("安全收敛：合法远端 URL 仍放行（保证上面的拦截不是「一律拒绝」）", () => {
    const wrapper = mount(YdStatistic, {
      props: { value: 1, bgDecor: "https://cdn.example.com/decor.png" },
    });
    expect(wrapper.find(".yd-statistic__bg-decor").attributes("style")).toContain(
      "https://cdn.example.com/decor.png",
    );
  });

  test("安全收敛：bgDecorColor 与 bgDecor 的放行互不牵连", () => {
    const wrapper = mount(YdStatistic, {
      props: { value: 1, bgDecor: "javascript:alert(1)", bgDecorColor: "#123456" },
    });
    const style = wrapper.find(".yd-statistic__bg-decor").attributes("style");
    expect(style).toContain("#123456");
    expect(style).not.toContain("javascript:");
  });

  test("animates toward the target value", () => {
    let rafCb: (() => void) | null = null;
    vi.stubGlobal("requestAnimationFrame", (cb: () => void) => {
      rafCb = cb;
      return 1;
    });
    const wrapper = mount(YdStatistic, { props: { value: 100, animationDuration: 1000 } });
    rafCb!(performance.now() + 1000);
    expect(wrapper.find(".yd-statistic__value").text()).toBe("100");
  });

  test("cancels a pending animation frame on unmount", () => {
    vi.stubGlobal("requestAnimationFrame", () => 1);
    const cancelSpy = vi.fn();
    vi.stubGlobal("cancelAnimationFrame", cancelSpy);
    const wrapper = mount(YdStatistic, { props: { value: 50 } });
    wrapper.unmount();
    expect(cancelSpy).toHaveBeenCalled();
  });

  test("cancels the previous frame when the value changes mid-animation", async () => {
    vi.stubGlobal("requestAnimationFrame", () => 1);
    const cancelSpy = vi.fn();
    vi.stubGlobal("cancelAnimationFrame", cancelSpy);
    const wrapper = mount(YdStatistic, { props: { value: 50 } });
    await wrapper.setProps({ value: 80 });
    expect(cancelSpy).toHaveBeenCalled();
  });
});

/**
 * 函数层表：钉死「`statistic` 的判定与全库链接场景同源」这条契约。
 *
 * 为什么不在组件上测：`java\tscript:` / `vbscript:` 这类值会被 happy-dom 的 CSS 解析器
 * **整个丢弃**（`style.backgroundImage` 恒为空串），而 `  data:text/html,x` 又能被保留 ——
 * 也就是说 DOM 层只对**值本身能通过 CSS 解析**的那一小撮形态可观测。凡不能被保留的形态，
 * 断言对旧实现（黑名单，放行）与新实现（归一化 + 黑名单，拒绝）**结果相同** →
 * 恒真、证伪不出来。这类形态只能在 `safeHref` 上断言。
 *
 * ⚠️ 本组是**共享函数的守卫**，不是组件边界的证伪：把 `statistic.vue` 换回旧实现，
 * 这一组**仍然会绿**（它没经过组件）。真正能拦住「换回旧实现」的是上面那条 DOM 用例
 * ——已实测：注入旧实现后该用例精确变红（`expected 'background-image: url("data:text/html…' to be undefined`）。
 */
describe("YdStatistic — bgDecor 安全判定与共享 safeHref 同源", () => {
  test.each([
    { label: "vbscript 协议（旧黑名单没枚举到）", url: "vbscript:msgbox(1)", safe: false },
    { label: "制表符混淆的 javascript:", url: "java\tscript:alert(1)", safe: false },
    { label: "换行混淆的 javascript:", url: "java\nscript:alert(1)", safe: false },
    { label: "空字节混淆的 javascript:", url: "java\u0000script:alert(1)", safe: false },
    { label: "data:image/svg+xml（可执行 svg）", url: "data:image/svg+xml,<svg/>", safe: false },
    { label: "裸 javascript:", url: "javascript:alert(1)", safe: false },
    { label: "合法远端地址", url: "https://cdn.example.com/d.png", safe: true },
  ])("$label", ({ url, safe }) => {
    const result = safeHref(url);
    expect(Boolean(result)).toBe(safe);
  });
});

describe("YdStatistic — SSR 无 requestAnimationFrame", () => {
  test("setup 阶段没有 rAF 时直接落地终值，不抛错", async () => {
    // immediate watch 在 setup 里执行；SSR 环境没有 rAF，此前会
    // TypeError: requestAnimationFrame is not defined
    vi.stubGlobal("requestAnimationFrame", undefined);
    const { createSSRApp, h } = await import("vue");
    const { renderToString } = await import("vue/server-renderer");
    const app = createSSRApp({ render: () => h(YdStatistic, { value: 1234 }) });
    const html = await renderToString(app);
    expect(html).toContain("1,234");
  });

  test("浏览器内仍走动画路径（对照，防止守卫把正常路径一起拦掉）", async () => {
    const raf = vi.fn((cb: FrameRequestCallback) => {
      cb(performance.now() + 10000);
      return 1;
    });
    vi.stubGlobal("requestAnimationFrame", raf);
    vi.stubGlobal("cancelAnimationFrame", vi.fn());
    mount(YdStatistic, { props: { value: 500 } });
    expect(raf).toHaveBeenCalled();
  });
});
