/**
 * YdWatermark 数值 prop 归一化。
 *
 * `fontSize` / `gapX` / `gapY` / `rotate` / `opacity` / `imageWidth` / `imageHeight`
 * 都是 `number`，`withDefaults` 只兜 `undefined` —— `NaN` / `Infinity` / 负数原样
 * 穿过并直接进 `canvas.width` / `ctx.translate` / `ctx.font`。
 *
 * 实测（修复前）：`gapX: NaN` 让画布从 157px 退回浏览器默认 300px，
 * `ctx.translate(NaN/2, NaN/2)` 之后所有绘制命令都被丢弃 —— 水印静默变成
 * 一块尺寸错误的空白图案，控制台无报错。
 */
import { afterEach, describe, expect, test, vi } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdWatermark from "../src/components/data-display/watermark/watermark.vue";

/** 记录 drawTile 里 canvas 的最终尺寸与绘制上下文收到的参数 */
function installCanvasSpy() {
  const sizes: { width: number; height: number }[] = [];
  const ctxCalls: { translate: number[][]; font: string[]; alpha: number[] } = {
    translate: [],
    font: [],
    alpha: [],
  };
  // 必须在 spy 安装**之前**拿到原始实现：`document.createElement` 被 mock 后
  // `document.createElement.bind(document)` 会在调用时解析到 mock 自身 ⇒ 无限递归。
  const realCreate = Document.prototype.createElement;
  vi.spyOn(document, "createElement").mockImplementation(((tag: string) => {
    const el = realCreate.call(document, tag);
    if (tag === "canvas") {
      const c = el as HTMLCanvasElement;
      sizes.push({
        get width() {
          return c.width;
        },
        get height() {
          return c.height;
        },
      });
      (c as unknown as { getContext: unknown }).getContext = () => ({
        set globalAlpha(v: number) {
          ctxCalls.alpha.push(v);
        },
        get globalAlpha() {
          return 1;
        },
        set font(v: string) {
          ctxCalls.font.push(v);
        },
        get font() {
          return "";
        },
        fillStyle: "",
        textAlign: "",
        textBaseline: "",
        translate: (x: number, y: number) => ctxCalls.translate.push([x, y]),
        rotate: () => {},
        fillText: () => {},
        drawImage: () => {},
        scale: () => {},
        clearRect: () => {},
        fillRect: () => {},
      });
      (c as unknown as { toDataURL: unknown }).toDataURL = () => "data:image/png;base64,x";
    }
    return el;
  }) as typeof document.createElement);
  return { sizes, ctxCalls };
}

let wrapper: ReturnType<typeof mount> | undefined;

afterEach(() => {
  wrapper?.unmount();
  wrapper = undefined;
  document.body.innerHTML = "";
  vi.restoreAllMocks();
});

async function measure(props: Record<string, unknown>) {
  const spy = installCanvasSpy();
  spy.sizes.length = 0;
  wrapper = mount(YdWatermark, { props: props as never, attachTo: document.body });
  // 首次渲染有 300ms 防抖
  await new Promise((r) => setTimeout(r, 380));
  await nextTick();
  return spy;
}

describe("YdWatermark — 数值 prop 归一化", () => {
  test("正对照：合法 gapX 决定 canvas 宽度（探针本身有效）", async () => {
    const a = await measure({ content: "abc", gapX: 100 });
    const w100 = a.sizes.at(-1)!.width;
    wrapper?.unmount();
    wrapper = undefined;

    const b = await measure({ content: "abc", gapX: 200 });
    const w200 = b.sizes.at(-1)!.width;

    expect(w100).toBeGreaterThan(0);
    expect(w200).toBeGreaterThan(w100);
  });

  test("gapX / gapY 为 NaN 时回落默认值，画布不等价于浏览器默认尺寸", async () => {
    const baseline = await measure({ content: "abc", gapX: 100, gapY: 80 });
    const baseSize = { ...baseline.sizes.at(-1)! };
    wrapper?.unmount();
    wrapper = undefined;

    for (const bad of [Number.NaN, Infinity, -Infinity]) {
      const dirty = await measure({ content: "abc", gapX: bad, gapY: bad });
      const size = dirty.sizes.at(-1)!;
      // 修复前：gapX=NaN ⇒ canvas.width 被钳成 300（浏览器默认），与 100 的基线不同
      expect(size.width).toBe(baseSize.width);
      expect(size.height).toBe(baseSize.height);
      // translate 同样不能收到 NaN
      const last = dirty.ctxCalls.translate.at(-1)!;
      expect(Number.isFinite(last[0])).toBe(true);
      expect(Number.isFinite(last[1])).toBe(true);
      wrapper?.unmount();
      wrapper = undefined;
    }
  });

  test("fontSize / opacity 为 NaN 时回落默认值，font 与 alpha 不是脏值", async () => {
    for (const bad of [Number.NaN, Infinity, -Infinity]) {
      const spy = await measure({ content: "abc", fontSize: bad, opacity: bad });
      const font = spy.ctxCalls.font.at(-1) ?? "";
      expect(font).not.toContain("NaN");
      expect(font).not.toContain("Infinity");
      expect(font).toContain("14px");
      const alpha = spy.ctxCalls.alpha.at(-1);
      expect(Number.isFinite(alpha)).toBe(true);
      wrapper?.unmount();
      wrapper = undefined;
    }
  });

  test("rotate 为 NaN 时回落 -30，不产出 NaN 画布尺寸", async () => {
    const baseline = await measure({ content: "abc", rotate: -30 });
    const base = { ...baseline.sizes.at(-1)! };
    wrapper?.unmount();
    wrapper = undefined;

    const dirty = await measure({ content: "abc", rotate: Number.NaN });
    const size = dirty.sizes.at(-1)!;
    expect(size.width).toBe(base.width);
    expect(size.height).toBe(base.height);
  });
});
