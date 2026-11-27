/**
 * YdWatermark —— 文档承诺的四个 prop 是否真的接线。
 *
 * `offsetX` / `offsetY` / `position` / `tiled` 曾经只出现在 `withDefaults`、类型与
 * watch 源数组里，**从没被读过**。watch 源数组里列着它们尤其有欺骗性：看起来
 * 「已经接好了」，实际改值不产生任何差异。
 *
 * 文档写明：offsetX「水平偏移」、offsetY「垂直偏移」、position「非平铺时的位置」、
 * tiled「是否平铺」。消费者按文档传值后必须可观测。
 *
 * ⚠️ 既有用例（`watermark-deep.test.ts` 的「offset prop」）只断言
 * `.yd-watermark` 存在 —— 无论 offset 有没有生效都通过，是典型的假绿。
 */
import { afterEach, describe, expect, test, vi } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdWatermark from "../src/components/data-display/watermark/watermark.vue";

interface CanvasSpy {
  translate: number[][];
  drawImage: unknown[][];
}

function installCanvasSpy(): CanvasSpy {
  const calls: CanvasSpy = { translate: [], drawImage: [] };
  // 先取原始实现：`document.createElement` 被 mock 后 bind(document) 会解析到 mock 自身
  const realCreate = Document.prototype.createElement;
  vi.spyOn(document, "createElement").mockImplementation(((tag: string) => {
    const el = realCreate.call(document, tag);
    if (tag === "canvas") {
      const c = el as HTMLCanvasElement;
      (c as unknown as { getContext: unknown }).getContext = () => ({
        globalAlpha: 1,
        font: "",
        fillStyle: "",
        textAlign: "",
        textBaseline: "",
        translate: (x: number, y: number) => calls.translate.push([x, y]),
        rotate: () => {},
        fillText: () => {},
        drawImage: (...args: unknown[]) => calls.drawImage.push(args),
        scale: () => {},
        clearRect: () => {},
        fillRect: () => {},
      });
      (c as unknown as { toDataURL: unknown }).toDataURL = () => "data:image/png;base64,x";
    }
    return el;
  }) as typeof document.createElement);
  return calls;
}

let wrapper: ReturnType<typeof mount> | undefined;

afterEach(() => {
  wrapper?.unmount();
  wrapper = undefined;
  document.body.innerHTML = "";
  vi.restoreAllMocks();
});

async function mountWatermark(props: Record<string, unknown>) {
  wrapper = mount(YdWatermark, { props: props as never, attachTo: document.body });
  // onMounted 里直接调用 renderWatermark（300ms 防抖只用于 resize 等外部触发）
  await nextTick();
  return wrapper;
}

/** 覆盖层的内联样式串（`:style` 以字符串形式绑定，落在 style 属性上） */
function overlayStyleText(): string {
  const el = document.querySelector(".yd-watermark__overlay");
  return el ? (el.getAttribute("style") ?? "") : "";
}

describe("YdWatermark — offsetX / offsetY 接线", () => {
  test("正对照：默认位移为画布中心（探针本身能读到 translate）", async () => {
    const spy = installCanvasSpy();
    await mountWatermark({ content: "abc" });
    const [x, y] = spy.translate.at(-1)!;
    expect(x).toBeGreaterThan(0);
    expect(y).toBeGreaterThan(0);
  });

  test("offsetX / offsetY 改变绘制单元的平移量", async () => {
    const base = installCanvasSpy();
    await mountWatermark({ content: "abc" });
    const [baseX, baseY] = base.translate.at(-1)!;
    const baseCount = base.translate.length;
    wrapper?.unmount();
    wrapper = undefined;
    vi.restoreAllMocks();

    const shifted = installCanvasSpy();
    await mountWatermark({ content: "abc", offsetX: 10, offsetY: -20 });
    // 修复前：offsetX/offsetY 从未被读取，translate 与基线逐字节相同
    expect(shifted.translate.length).toBe(baseCount);
    const [x, y] = shifted.translate.at(-1)!;
    expect(x).toBe(baseX + 10);
    expect(y).toBe(baseY - 20);
  });

  test("offsetX / offsetY 为脏值时归一为 0（translate 不接收 NaN/Infinity）", async () => {
    for (const bad of [Number.NaN, Infinity, -Infinity]) {
      const spy = installCanvasSpy();
      await mountWatermark({ content: "abc", offsetX: bad, offsetY: bad });
      const [x, y] = spy.translate.at(-1)!;
      expect(Number.isFinite(x)).toBe(true);
      expect(Number.isFinite(y)).toBe(true);
      wrapper?.unmount();
      wrapper = undefined;
      vi.restoreAllMocks();
    }
  });
});

describe("YdWatermark — tiled / position 接线", () => {
  test("默认平铺：background-repeat 为 repeat，且不写 background-position", async () => {
    installCanvasSpy();
    await mountWatermark({ content: "abc" });
    const style = overlayStyleText();
    expect(style).toContain("background-repeat: repeat");
    expect(style).not.toContain("background-position");
  });

  test("tiled=false 只铺一份，并按 position 定位", async () => {
    installCanvasSpy();
    await mountWatermark({ content: "abc", tiled: false, position: "center" });
    const style = overlayStyleText();
    // 修复前：background-repeat 硬编码 repeat，position 从不被读取
    expect(style).toContain("background-repeat: no-repeat");
    expect(style).toContain("background-position: center");
  });

  test("position 三种取值映射到 CSS 关键字", async () => {
    for (const [position, keyword] of [
      ["left", "left"],
      ["center", "center"],
      ["right", "right"],
    ] as const) {
      installCanvasSpy();
      await mountWatermark({ content: "abc", tiled: false, position });
      expect(overlayStyleText()).toContain(`background-position: ${keyword}`);
      wrapper?.unmount();
      wrapper = undefined;
      vi.restoreAllMocks();
    }
  });

  test("tiled=false 时运行期改 position 会更新覆盖层样式", async () => {
    installCanvasSpy();
    await mountWatermark({ content: "abc", tiled: false, position: "left" });
    expect(overlayStyleText()).toContain("background-position: left");

    await wrapper!.setProps({ position: "right" } as never);
    await nextTick();
    expect(overlayStyleText()).toContain("background-position: right");
  });
});

describe("YdWatermark — 图片路径的尺寸归一化", () => {
  test("imageWidth / imageHeight 为脏值时 drawImage 收到的是归一后的有限值", async () => {
    // jsdom/happy-dom 不加载真实图片：手动触发 onload，模拟图片解码完成
    const realImage = globalThis.Image;
    class FakeImage {
      crossOrigin = "";
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      set src(_v: string) {
        queueMicrotask(() => this.onload?.());
      }
    }
    // @ts-expect-error 测试替身只需要 onload/src 两个成员
    globalThis.Image = FakeImage;

    try {
      for (const bad of [Number.NaN, Infinity]) {
        const spy = installCanvasSpy();
        await mountWatermark({
          image: "https://example.com/logo.png",
          imageWidth: bad,
          imageHeight: bad,
        });
        await new Promise((r) => setTimeout(r, 0));
        await nextTick();
        const args = spy.drawImage.at(-1);
        expect(args).toBeDefined();
        // drawImage(img, dx, dy, dWidth, dHeight) —— 后四个必须是有限值
        for (const v of args!.slice(1) as number[]) {
          expect(Number.isFinite(v)).toBe(true);
        }
        // 修复前用 `props.imageWidth!` 直传：NaN 宽高让图片整体不出现（画布本身正常）
        expect(args![3]).toBe(120);
        expect(args![4]).toBe(64);
        wrapper?.unmount();
        wrapper = undefined;
        vi.restoreAllMocks();
      }
    } finally {
      globalThis.Image = realImage;
    }
  });
});
