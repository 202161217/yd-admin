/**
 * YdWatermark canvas 竞态修复（2026-11-22 第三轮审计 P2-1）：
 * - canvas 从模块级共享改实例级 → 两个实例的绘制互不污染
 * - 图片 onload 迟到时按 renderToken 丢弃 → 不覆盖新渲染的产出
 *
 * happy-dom 的 createElement('canvas') 返回原生 happy-dom 节点（getContext 为 null），
 * 因此在 document.createElement 上做替身注入：canvas 标签返回可编程桩，其余原样放行。
 */
import { afterEach, describe, expect, test, vi } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdWatermark from "../src/components/data-display/watermark/watermark.vue";

interface FakeCtx {
  ops: string[];
  globalAlpha: number;
  font: string;
  fillStyle: string;
  textAlign: string;
  textBaseline: string;
  translate(x: number, y: number): void;
  rotate(rad: number): void;
  fillText(text: string, x: number, y: number): void;
  drawImage(...args: unknown[]): void;
}

function makeFakeCtx(): FakeCtx {
  const ops: string[] = [];
  return {
    ops,
    globalAlpha: 1,
    font: "",
    fillStyle: "",
    textAlign: "",
    textBaseline: "",
    translate: (x) => ops.push(`translate:${x}`),
    rotate: (r) => ops.push(`rotate:${r}`),
    fillText: (text) => ops.push(`text:${text}`),
    // 不能 JSON.stringify（引号会混进 toDataURL → style 属性解析失败），用无引号标记
    drawImage: (img: unknown, dx: unknown, dy: unknown, w: unknown, h: unknown) =>
      ops.push(`image:${(img as { src?: string })?.src ?? "?"}@${dx},${dy},${w}x${h}`),
  };
}

interface FakeCanvas {
  width: number;
  height: number;
  ctx: FakeCtx;
  dataUrl: string;
}

let fakeCanvases: FakeCanvas[];
let imageCtors: Array<{ src: string; fireOk: () => void; fireErr: () => void }>;

function stubDocumentCanvas() {
  fakeCanvases = [];
  imageCtors = [];
  const realCreate = document.createElement.bind(document);
  vi.spyOn(document, "createElement").mockImplementation(((tag: string) => {
    if (String(tag).toLowerCase() === "canvas") {
      const canvas: FakeCanvas = {
        width: 0,
        height: 0,
        ctx: makeFakeCtx(),
        dataUrl: "",
      };
      fakeCanvases.push(canvas);
      return {
        width: 0,
        height: 0,
        getContext: () => canvas.ctx,
        toDataURL: () => {
          canvas.dataUrl = `data:${canvas.ctx.ops.join("|")}`;
          return canvas.dataUrl;
        },
      };
    }
    return realCreate(tag);
  }) as unknown as typeof document.createElement);

  vi.stubGlobal(
    "Image",
    class {
      crossOrigin = "";
      src = "";
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      constructor() {
        const self = this;
        imageCtors.push({
          get src() {
            return self.src;
          },
          fireOk: () => self.onload?.(),
          fireErr: () => self.onerror?.(),
        });
      }
    } as unknown as typeof Image,
  );
}

let wrapper: ReturnType<typeof mount> | undefined;

afterEach(() => {
  wrapper?.unmount();
  wrapper = undefined;
  document.body.innerHTML = "";
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function mountWatermark(props: Record<string, unknown> = {}) {
  return mount(YdWatermark, { props: props as never, attachTo: document.body });
}

function producedUrl(): string {
  // 组件把 toDataURL 的结果写进 watermarkUrl，overlay 的 background-image 引用它
  const overlay = document.body.querySelector<HTMLElement>(".yd-watermark__overlay");
  return overlay?.style.backgroundImage ?? "";
}

describe("YdWatermark canvas 竞态", () => {
  test("两个实例各自持有独立画布（实例隔离）", async () => {
    stubDocumentCanvas();
    wrapper = mount(
      {
        components: { YdWatermark },
        template: `
          <YdWatermark content="A" />
          <YdWatermark content="B" />`,
      },
      { attachTo: document.body },
    );
    await nextTick();
    expect(fakeCanvases.length).toBe(2);
    // 每块画布各画各的内容，不串
    expect(fakeCanvases[0]!.ctx.ops.join("|")).toContain("text:A");
    expect(fakeCanvases[1]!.ctx.ops.join("|")).toContain("text:B");
  });

  test("正常图片 onload 产出图片平铺帧", async () => {
    stubDocumentCanvas();
    wrapper = mountWatermark({ image: "https://example.com/logo.png" });
    await nextTick();
    // watch 渲染 + 防篡改 observer 的 style 回声可能各发一次渲染，取首个 Image
    expect(imageCtors.length).toBeGreaterThanOrEqual(1);
    imageCtors[0]!.fireOk();
    await nextTick();
    await nextTick();
    const url = producedUrl();
    expect(url).toContain("image:");
    expect(url).not.toContain("text:");
  });

  test("迟到图片 onload 不覆盖新渲染产出（token 丢弃）", async () => {
    stubDocumentCanvas();
    wrapper = mountWatermark({ content: "X", fontSize: 14 });
    await nextTick();
    const textUrl = producedUrl();
    expect(textUrl).toContain("text:X");

    // 切到图片水印：发起异步加载（watch 渲染 + 防篡改 observer 回声各一次）
    await wrapper.setProps({ image: "https://example.com/logo.png" });
    expect(imageCtors.length).toBeGreaterThanOrEqual(1);

    // 图片未回来时 props 再变 → 触发新一轮同步渲染（文本帧）
    await wrapper.setProps({ fontSize: 24 });
    const newTextUrl = producedUrl();

    // 最早一批 onload 此刻才回来 —— 必须被 token 拦下：不覆盖新产出
    imageCtors[0]!.fireOk();
    await nextTick();
    expect(producedUrl()).toBe(newTextUrl);
    expect(producedUrl()).not.toContain("image:");
    expect(textUrl).not.toBe(newTextUrl); // 新渲染确实重新画了
  });

  test("图片加载失败回退文本帧（onerror 自包含重建）", async () => {
    stubDocumentCanvas();
    wrapper = mountWatermark({ content: "FALLBACK", image: "https://example.com/broken.png" });
    await nextTick();
    imageCtors[0]!.fireErr();
    await nextTick();
    await nextTick();
    const url = producedUrl();
    expect(url).toContain("text:FALLBACK");
    expect(url).not.toContain("image:");
  });

  test("卸载后迟到的 onload 不再写状态", async () => {
    stubDocumentCanvas();
    wrapper = mountWatermark({ image: "https://example.com/logo.png" });
    await nextTick();
    wrapper.unmount();
    wrapper = undefined;
    imageCtors[0]!.fireOk();
    // 画布不再被触碰：无新绘制操作发生
    expect(fakeCanvases[0]!.ctx.ops.filter((op) => op.startsWith("image:")).length).toBe(0);
  });
});
