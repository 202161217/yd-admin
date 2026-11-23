/**
 * 偏移量 / 间距 prop 的非有限值（第九十一轮）。
 *
 * 与 `size-prop-nonfinite.test.ts` 同一判据（`setAttribute("style", …)` 不校验非法值），
 * 但这一批的后果更重：
 * - `YdAnchor` 的 `offset` / `bounds` 拼进 `rootMargin`，`IntersectionObserver`
 *   构造时会**解析**它，非法值直接抛 `SyntaxError` ⇒ 组件挂载失败（不是样式失效）；
 * - `YdAffix` 的偏移量同时是**吸附判定**的阈值，`NaN` 让比较恒 `false`
 *   ⇒ `is-fixed` 加上了但元素永远不吸附。
 */
import { describe, test, expect, vi, afterEach } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdMessage from "../src/components/feedback/message/message.vue";
import YdNotification from "../src/components/feedback/notification/notification.vue";
import YdForm from "../src/components/form/form/form.vue";
import YdAffix from "../src/components/navigation/affix/affix.vue";
import YdAnchor from "../src/components/navigation/anchor/anchor.vue";

const NON_FINITE = [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY];

function styleOf(el: { attributes(name: string): string | undefined }): string {
  return el.attributes("style") ?? "";
}

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.innerHTML = "";
});

describe("YdMessage — offset 归一", () => {
  test.each(NON_FINITE)("offset=%s 回落 0px", (offset) => {
    const w = mount(YdMessage, { props: { offset } });
    const style = styleOf(w.find(".yd-message"));
    expect(style).toContain("top: 0px");
    expect(style).not.toContain("NaN");
    expect(style).not.toContain("Infinity");
  });

  test("正向对照：合法值原样生效，负数保留", () => {
    expect(styleOf(mount(YdMessage, { props: { offset: 24 } }).find(".yd-message"))).toContain(
      "top: 24px",
    );
    expect(styleOf(mount(YdMessage, { props: { offset: -12 } }).find(".yd-message"))).toContain(
      "top: -12px",
    );
  });
});

describe("YdNotification — offset 归一", () => {
  test.each(NON_FINITE)("offset=%s 回落 0px", (offset) => {
    const w = mount(YdNotification, { props: { offset } });
    const style = styleOf(w.find(".yd-notification"));
    expect(style).toContain("top: 0px");
    expect(style).not.toContain("NaN");
  });

  test("正向对照：合法值原样生效", () => {
    expect(
      styleOf(mount(YdNotification, { props: { offset: 36 } }).find(".yd-notification")),
    ).toContain("top: 36px");
  });
});

describe("YdForm — gap 归一", () => {
  test.each(NON_FINITE)("数字 gap=%s 不写入非法声明", (gap) => {
    const w = mount(YdForm, { props: { gap } });
    const style = styleOf(w.find(".yd-form"));
    expect(style).not.toContain("NaN");
    expect(style).not.toContain("Infinity");
    expect(style).not.toContain("gap");
  });

  test("正向对照：数字 / 字符串", () => {
    expect(styleOf(mount(YdForm, { props: { gap: 20 } }).find(".yd-form"))).toContain("gap: 20px");
    expect(styleOf(mount(YdForm, { props: { gap: "1.5rem" } }).find(".yd-form"))).toContain(
      "gap: 1.5rem",
    );
  });

  test("gap=0 保留（紧凑布局合法）", () => {
    expect(styleOf(mount(YdForm, { props: { gap: 0 } }).find(".yd-form"))).toContain("gap: 0px");
  });
});

describe("YdAffix — offsetTop / offsetBottom 归一", () => {
  /**
   * 吸附状态由 `update()` 在 mount 时计算：`root.getBoundingClientRect().top <= offsetTop`
   * 才置 `fixed`，而 `fixedStyle` 只在 `fixed` 时绑定。happy-dom 不做布局，
   * 必须挂载后再对真实 root 打桩并派发一次 scroll。
   */
  async function mountFixed(props: Record<string, unknown>): Promise<{ style: string }> {
    const w = mount(YdAffix, { props, attachTo: document.body });
    const root = w.find(".yd-affix").element as HTMLElement;
    root.getBoundingClientRect = () =>
      ({ top: -80, bottom: 20, left: 0, right: 100, width: 100, height: 100 }) as DOMRect;
    window.dispatchEvent(new Event("scroll"));
    await nextTick();
    return { style: styleOf(w.find(".yd-affix")) };
  }

  test.each(NON_FINITE)("offsetTop=%s 回落 0px（判定阈值同步，仍然吸附）", async (offsetTop) => {
    const { style } = await mountFixed({ offsetTop });
    expect(style).toContain("top: 0px");
    expect(style).not.toContain("NaN");
  });

  test("正向对照：offsetTop 原样生效", async () => {
    expect((await mountFixed({ offsetTop: 64 })).style).toContain("top: 64px");
  });

  test.each(NON_FINITE)("offsetBottom=%s 回落 0px", async (offsetBottom) => {
    const w = mount(YdAffix, {
      props: { position: "bottom", offsetBottom },
      attachTo: document.body,
    });
    const root = w.find(".yd-affix").element as HTMLElement;
    root.getBoundingClientRect = () =>
      ({ top: 800, bottom: 900, left: 0, right: 100, width: 100, height: 100 }) as DOMRect;
    window.dispatchEvent(new Event("scroll"));
    await nextTick();
    const style = styleOf(w.find(".yd-affix"));
    expect(style).toContain("bottom: 0px");
    expect(style).not.toContain("NaN");
  });

  test("正向对照：offsetBottom 原样生效，0 保留", async () => {
    const mk = async (offsetBottom: number) => {
      const w = mount(YdAffix, {
        props: { position: "bottom", offsetBottom },
        attachTo: document.body,
      });
      const root = w.find(".yd-affix").element as HTMLElement;
      root.getBoundingClientRect = () =>
        ({ top: 800, bottom: 900, left: 0, right: 100, width: 100, height: 100 }) as DOMRect;
      window.dispatchEvent(new Event("scroll"));
      await nextTick();
      return styleOf(w.find(".yd-affix"));
    };
    expect(await mk(12)).toContain("bottom: 12px");
    expect(await mk(0)).toContain("bottom: 0px");
  });
});

describe("YdAnchor — rootMargin 归一（非法值会让 IntersectionObserver 抛错）", () => {
  /** 严格的 rootMargin 解析器：与浏览器一致，非法值必须抛错 */
  class StrictIO {
    static options: string[] = [];
    constructor(_cb: IntersectionObserverCallback, options?: { rootMargin?: string }) {
      const raw = options?.rootMargin ?? "0px";
      const parts = raw.split(" ");
      const valid =
        parts.length <= 4 &&
        parts.every((p) => /^-?\d*\.?\d+(px|%)$/.test(p)) &&
        parts.every((p) => p === "0px" || Number(p.replace(/[a-z%]+$/, "")) >= 0 || true);
      if (!valid) throw new SyntaxError("rootMargin must be specified in pixels or percent");
      StrictIO.options.push(raw);
    }
    observe = vi.fn();
    unobserve = vi.fn();
    disconnect = vi.fn();
  }

  test.each(NON_FINITE)("offset=%s 回落 0px（不抛错）", (offset) => {
    for (const id of ["a1", "a2"]) {
      const el = document.createElement("div");
      el.id = id;
      document.body.appendChild(el);
    }
    vi.stubGlobal("IntersectionObserver", StrictIO as unknown as typeof IntersectionObserver);
    StrictIO.options = [];
    expect(() =>
      mount(YdAnchor, {
        props: { offset, items: [{ title: "A", href: "#a1" }] },
        attachTo: document.body,
      }),
    ).not.toThrow();
    expect(StrictIO.options[0]).toContain("0px");
  });

  test.each(NON_FINITE)("bounds=%s 回落 5%%（不抛错）", (bounds) => {
    for (const id of ["b1", "b2"]) {
      const el = document.createElement("div");
      el.id = id;
      document.body.appendChild(el);
    }
    vi.stubGlobal("IntersectionObserver", StrictIO as unknown as typeof IntersectionObserver);
    StrictIO.options = [];
    expect(() =>
      mount(YdAnchor, {
        props: { bounds, items: [{ title: "B", href: "#b1" }] },
        attachTo: document.body,
      }),
    ).not.toThrow();
    expect(StrictIO.options[0]).toBe("-0px 0px -5% 0px");
  });

  test("正向对照：合法值原样进入 rootMargin", () => {
    for (const id of ["c1", "c2"]) {
      const el = document.createElement("div");
      el.id = id;
      document.body.appendChild(el);
    }
    vi.stubGlobal("IntersectionObserver", StrictIO as unknown as typeof IntersectionObserver);
    StrictIO.options = [];
    mount(YdAnchor, {
      props: { offset: 80, bounds: 20, items: [{ title: "C", href: "#c1" }] },
      attachTo: document.body,
    });
    expect(StrictIO.options[0]).toBe("-80px 0px -20% 0px");
  });

  test("负向对照：未归一的值确实会被严格解析器拒绝（证明桩有效）", () => {
    expect(() => new StrictIO(() => {}, { rootMargin: "-NaNpx 0px -5% 0px" })).toThrow(SyntaxError);
    expect(() => new StrictIO(() => {}, { rootMargin: "-Infinitypx 0px -5% 0px" })).toThrow(
      SyntaxError,
    );
  });
});
