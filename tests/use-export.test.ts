/**
 * use-export 测试 — 内容边界、SVG/PNG/JPEG 导出、下载与组合导出。
 */
import { describe, test, expect, vi, afterEach } from "vite-plus/test";
import { ref } from "vue";
import { useExport } from "../src/components/data-display/flow-chart/use-export";
import type { FlowNode, FlowConnection } from "../src/components/data-display/flow-chart/types";

class FakeImage {
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  private _src = "";
  set src(value: string) {
    this._src = value;
    queueMicrotask(() => this.onload?.());
  }
  get src() {
    return this._src;
  }
}

function fakeSvgEl(opts: { withTransformGroup?: boolean } = {}): SVGSVGElement {
  const transformGroup = opts.withTransformGroup ? { removeAttribute: vi.fn() } : null;
  const clone = {
    attributes: new Map<string, string>(),
    setAttribute(k: string, v: string) {
      this.attributes.set(k, v);
    },
    querySelector: () => transformGroup,
    insertBefore: vi.fn(),
    firstChild: null,
  };
  return {
    cloneNode: () => clone,
  } as unknown as SVGSVGElement;
}

function makeCtx() {
  return {
    scale: vi.fn(),
    fillStyle: "",
    fillRect: vi.fn(),
    drawImage: vi.fn(),
  };
}

function makeHarness(svgEl: SVGSVGElement | null) {
  const svgRef = ref<SVGSVGElement | null>(svgEl);
  const nodes = ref<FlowNode[]>([
    { id: "n1", label: "N1", type: "rect", x: 0, y: 0 },
    { id: "n2", label: "N2", type: "rect", x: 300, y: 100 },
  ]);
  const connections = ref<FlowConnection[]>([{ id: "c1", from: "n1", to: "n2" }]);
  return useExport(svgRef, nodes, connections);
}

function installDomMocks(): {
  ctx: ReturnType<typeof makeCtx>;
  toBlob: ReturnType<typeof vi.fn>;
  click: ReturnType<typeof vi.fn>;
  capturedLinks: HTMLElement[];
} {
  const ctx = makeCtx();
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(
    ctx as unknown as CanvasRenderingContext2D,
  );
  const toBlob = vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation(function (
    this: HTMLCanvasElement,
    cb: BlobCallback | null,
  ) {
    cb?.(new Blob(["fake"], { type: "image/png" }));
  }) as unknown as ReturnType<typeof vi.fn>;

  vi.stubGlobal("Image", FakeImage);
  vi.stubGlobal(
    "XMLSerializer",
    class {
      serializeToString() {
        return "<svg/>";
      }
    },
  );
  vi.stubGlobal("URL", {
    createObjectURL: vi.fn(() => "blob:mock"),
    revokeObjectURL: vi.fn(),
  });

  const capturedLinks: HTMLElement[] = [];
  const click = vi.spyOn(HTMLElement.prototype, "click").mockImplementation(function (
    this: HTMLElement,
  ) {
    capturedLinks.push(this);
  });

  return { ctx, toBlob, click, capturedLinks };
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("useExport — getContentBounds", () => {
  test("computes padded bounds from nodes", () => {
    const api = makeHarness(null);
    expect(api.getContentBounds()).toEqual({ x: -40, y: -40, width: 500, height: 240 });
  });

  test("falls back to default canvas size when no nodes", () => {
    const svgRef = ref<SVGSVGElement | null>(null);
    const nodes = ref<FlowNode[]>([]);
    const connections = ref<FlowConnection[]>([]);
    const api = useExport(svgRef, nodes, connections);
    expect(api.getContentBounds()).toEqual({ x: 0, y: 0, width: 800, height: 600 });
  });
});

describe("useExport — exportSvg", () => {
  test("returns null when svg is missing and toggles exporting flag", async () => {
    const api = makeHarness(null);
    const blob = await api.exportSvg();
    expect(blob).toBeNull();
    expect(api.isExporting.value).toBe(false);
  });

  test("serializes the svg clone with dimensions", async () => {
    const api = makeHarness(fakeSvgEl());
    const blob = await api.exportSvg();
    expect(blob).not.toBeNull();
    expect(blob!.type).toBe("image/svg+xml;charset=utf-8");
    expect(api.isExporting.value).toBe(false);
  });

  test("removes transform group when present", async () => {
    const el = fakeSvgEl({ withTransformGroup: true });
    const api = makeHarness(el);
    const blob = await api.exportSvg({ backgroundColor: "#ffffff", padding: 20 });
    expect(blob).not.toBeNull();
  });
});

/**
 * `XMLSerializer` 只转义 `<` `&` `"`，**不过滤 XML 1.0 非法码点**（happy-dom 实测：
 * 控制字符原样出现在 `serializeToString` 的产物里）。节点 / 连线标签都是消费者数据，
 * 带一个 `\u0000` 就让整份 `.svg` 不良构 —— 图片查看器与下游渲染器解析失败。
 */
describe("useExport — SVG 产物良构性", () => {
  const XML_ILLEGAL = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/;

  /** 桩序列化器返回带非法字符的产物，复刻真实 serializer 的行为 */
  function stubSerializerReturning(xml: string) {
    vi.stubGlobal(
      "XMLSerializer",
      class {
        serializeToString() {
          return xml;
        }
      },
    );
  }

  async function exportSvgText(): Promise<string> {
    const blob = await makeHarness(fakeSvgEl()).exportSvg();
    return blob!.text();
  }

  test("控制字符被剔除（标签里的 \\u0000 不能让产物不良构）", async () => {
    stubSerializerReturning("<svg><text>la\u0000bel\u000B</text></svg>");
    const text = await exportSvgText();
    expect(XML_ILLEGAL.test(text)).toBe(false);
    expect(text).toContain("<text>label</text>");
  });

  test("合法的 \\t \\n 与实体转义保持不变（正对照）", async () => {
    stubSerializerReturning("<svg><text>a&amp;b\nc\td</text></svg>");
    const text = await exportSvgText();
    expect(text).toContain("a&amp;b\nc\td");
    expect(XML_ILLEGAL.test(text)).toBe(false);
  });
});

describe("useExport — exportPng", () => {
  test("renders svg to canvas and returns png blob", async () => {
    const { ctx } = installDomMocks();
    const api = makeHarness(fakeSvgEl());

    const blob = await api.exportPng({ pixelRatio: 3 });
    expect(blob).not.toBeNull();
    expect(ctx.scale).toHaveBeenCalledWith(3, 3);
    expect(ctx.fillRect).toHaveBeenCalledWith(0, 0, 500, 240);
    expect(ctx.drawImage).toHaveBeenCalled();
    expect(api.isExporting.value).toBe(false);
  });

  test("returns null when canvas context is unavailable", async () => {
    installDomMocks();
    const api = makeHarness(fakeSvgEl());
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
    expect(await api.exportPng()).toBeNull();
  });

  test("returns null when svg is missing", async () => {
    installDomMocks();
    const api = makeHarness(null);
    expect(await api.exportPng()).toBeNull();
  });

  test("resolves null when image fails to load", async () => {
    installDomMocks();
    vi.stubGlobal(
      "Image",
      class {
        onload: (() => void) | null = null;
        onerror: (() => void) | null = null;
        private _src = "";
        set src(value: string) {
          this._src = value;
          queueMicrotask(() => this.onerror?.());
        }
        get src() {
          return this._src;
        }
      },
    );
    const api = makeHarness(fakeSvgEl());
    expect(await api.exportPng()).toBeNull();
  });
});

describe("useExport — exportJpeg", () => {
  test("uses jpeg mime and quality", async () => {
    const { toBlob } = installDomMocks();
    const api = makeHarness(fakeSvgEl());

    const blob = await api.exportJpeg({ quality: 0.7 });
    expect(blob).not.toBeNull();
    const toBlobArgs = toBlob.mock.calls[toBlob.mock.calls.length - 1];
    expect(toBlobArgs?.[1]).toBe("image/jpeg");
    expect(toBlobArgs?.[2]).toBe(0.7);
  });
});

describe("useExport — download and exportAndDownload", () => {
  test("downloadBlob creates a link and clicks it", () => {
    const mocks = installDomMocks();
    const api = makeHarness(null);
    api.downloadBlob(new Blob(["x"]), "flow.png");
    expect(mocks.capturedLinks[0]).toBeDefined();
    expect(mocks.capturedLinks[0]!.tagName).toBe("A");
    expect((mocks.capturedLinks[0] as HTMLAnchorElement).download).toBe("flow.png");
    expect((mocks.capturedLinks[0] as HTMLAnchorElement).href).toBe("blob:mock");
  });

  test("svg export downloads with .svg extension", async () => {
    const { capturedLinks } = installDomMocks();
    const api = makeHarness(fakeSvgEl());
    const ok = await api.exportAndDownload("svg", "my-flow");
    expect(ok).toBe(true);
    expect((capturedLinks[0] as HTMLAnchorElement).download).toBe("my-flow.svg");
  });

  test("jpeg export downloads with .jpeg extension", async () => {
    const { capturedLinks } = installDomMocks();
    const api = makeHarness(fakeSvgEl());
    const ok = await api.exportAndDownload("jpeg");
    expect(ok).toBe(true);
    expect((capturedLinks[0] as HTMLAnchorElement).download).toMatch(/\.jpeg$/);
  });

  test("png is the default format", async () => {
    const { capturedLinks } = installDomMocks();
    const api = makeHarness(fakeSvgEl());
    const ok = await api.exportAndDownload();
    expect(ok).toBe(true);
    expect((capturedLinks[0] as HTMLAnchorElement).download).toMatch(/\.png$/);
  });

  test("returns false and skips download when export fails", async () => {
    const { click } = installDomMocks();
    const api = makeHarness(null);
    const ok = await api.exportAndDownload("svg", "missing");
    expect(ok).toBe(false);
    expect(click).not.toHaveBeenCalled();
  });
});

/**
 * `revokeObjectURL` 的时机契约（第九十轮）。
 *
 * 同库四处下载实现里有三处（`chat-export.ts` / `use-table-export.ts` /
 * `artifacts-panel.vue`）都在注释里写明「必须延后一个宏任务，否则部分浏览器会在下载
 * 真正开始前回收 blob，产出 **0 字节文件**」，唯独 flow-chart 的两处（`downloadBlob`、
 * `downloadJSON`）在 `click()` 之后同步撤销 —— **同一行为两套相反实现**。
 *
 * 判据：`click()` 返回时（同步阶段）`revokeObjectURL` 必须**一次都没被调用**；
 * 推完宏任务后才恰好调用一次。这个断言在旧实现下必然失败，与「注释声称」互相印证。
 */
describe("下载实现 — revokeObjectURL 必须延后到宏任务", () => {
  test("downloadBlob：同步阶段不撤销，宏任务里撤销一次", async () => {
    installDomMocks();
    const api = makeHarness(null);
    const revoke = vi.mocked(URL.revokeObjectURL);
    // 清掉前面用例排入宏任务的残余调用，只观测本次 downloadBlob
    await new Promise((r) => setTimeout(r, 0));
    revoke.mockClear();

    api.downloadBlob(new Blob(["x"]), "flow.png");
    expect(revoke).not.toHaveBeenCalled();

    await new Promise((r) => setTimeout(r, 0));
    expect(revoke).toHaveBeenCalledTimes(1);
  });

  test("downloadBlob：程序化点击被拦截时仍在同步阶段回收（不留泄漏）", async () => {
    installDomMocks();
    const api = makeHarness(null);
    const revoke = vi.mocked(URL.revokeObjectURL);
    await new Promise((r) => setTimeout(r, 0));
    revoke.mockClear();
    const click = vi.spyOn(HTMLElement.prototype, "click").mockImplementation(() => {
      throw new Error("blocked");
    });

    api.downloadBlob(new Blob(["x"]), "flow.png");
    expect(revoke).toHaveBeenCalledTimes(1);
    click.mockRestore();
  });
});

// ─── 导出选项归一化 ────────────────────────────────────────────────────
//
// `pixelRatio` / `quality` 类型都是 `number`（公开选项 `FlowExportOptions`）。
// 实测 `pixelRatio: 0` 让 `canvas.width = 0` ⇒ `toBlob` 回调 null ⇒ `exportPng`
// 静默返回 null（用户点导出毫无反应）；`NaN` / `Infinity` 被浏览器钳到默认
// 300×150，导出图静默降级成缩略图。

describe("useExport — 选项归一化", () => {
  test("baseline: pixelRatio is forwarded to ctx.scale (control)", async () => {
    const { ctx } = installDomMocks();
    const api = makeHarness(fakeSvgEl());
    await api.exportPng({ pixelRatio: 3 });
    expect(ctx.scale).toHaveBeenCalledWith(3, 3);
  });

  test.each([0, Number.NaN, Infinity, -2])(
    "pixelRatio=%s falls back to 2 instead of breaking the canvas",
    async (pixelRatio) => {
      const { ctx } = installDomMocks();
      const api = makeHarness(fakeSvgEl());
      const blob = await api.exportPng({ pixelRatio });
      // 修复前 0 / -2 拿到 null（canvas 尺寸为 0），NaN / Infinity 走 1:1 降级
      expect(blob).not.toBeNull();
      expect(ctx.scale).toHaveBeenCalledWith(2, 2);
    },
  );

  test.each([
    [0, 0],
    [2, 1],
    [-1, 0],
  ])("quality=%s is clamped into [0,1] as %s", async (quality, expected) => {
    const { toBlob } = installDomMocks();
    const api = makeHarness(fakeSvgEl());
    await api.exportJpeg({ quality });
    const args = toBlob.mock.calls[toBlob.mock.calls.length - 1];
    expect(args?.[2]).toBe(expected);
  });

  test("quality=NaN falls back to the documented default 0.92", async () => {
    const { toBlob } = installDomMocks();
    const api = makeHarness(fakeSvgEl());
    await api.exportJpeg({ quality: Number.NaN });
    const args = toBlob.mock.calls[toBlob.mock.calls.length - 1];
    expect(args?.[2]).toBe(0.92);
  });
});

// ─── padding 必须真正生效 ─────────────────────────────────────────────
//
// `FlowExportOptions.padding` 声明了但实现里是 `_padding`（未使用），
// `getContentBounds()` 硬编码 40 ⇒ 传 0 与传 200 产出**逐字节相同**的 viewBox。
// 探针实测：两次都是 `"60 60 400 240"`。这不只是「参数无效」，还会让
// PNG/JPEG 的 canvas 尺寸与 viewBox 脱钩（若只改一边就是拉伸/裁切）。

describe("useExport — padding 生效", () => {
  function makeRecordingSvg() {
    const attributes = new Map<string, string>();
    const clone = {
      attributes,
      setAttribute(k: string, v: string) {
        attributes.set(k, v);
      },
      querySelector: () => null,
      insertBefore: vi.fn(),
      firstChild: null,
    };
    const svgEl = { cloneNode: () => clone } as unknown as SVGSVGElement;
    return { svgEl, attributes };
  }

  function toViewBox(b: { x: number; y: number; width: number; height: number }) {
    return `${b.x} ${b.y} ${b.width} ${b.height}`;
  }

  test("getContentBounds 接受 padding 参数（基线对照：0/40/100）", () => {
    const api = makeHarness(null);
    expect(api.getContentBounds(0).x).toBe(0);
    expect(api.getContentBounds(40).x).toBe(-40);
    expect(api.getContentBounds(100).x).toBe(-100);
  });

  test("getContentBounds 不带参数时沿用默认 40（历史行为不变）", () => {
    const api = makeHarness(null);
    expect(api.getContentBounds().x).toBe(-40);
  });

  test("exportSvg 实际把 padding 写进 viewBox", async () => {
    const { svgEl, attributes } = makeRecordingSvg();
    const api = makeHarness(svgEl);
    await api.exportSvg({ padding: 0 });
    // 修复前这里是 "−40 −40 …"（恒用 40），传 0 毫无效果
    expect(attributes.get("viewBox")).toBe(toViewBox(api.getContentBounds(0)));
    expect(api.getContentBounds(0).x).toBe(0);
  });

  test("padding: 0 与 padding: 200 产出不同 viewBox", async () => {
    const a = makeRecordingSvg();
    await makeHarness(a.svgEl).exportSvg({ padding: 0 });
    const b = makeRecordingSvg();
    await makeHarness(b.svgEl).exportSvg({ padding: 200 });

    expect(a.attributes.get("viewBox")).toBeDefined();
    expect(b.attributes.get("viewBox")).toBeDefined();
    expect(a.attributes.get("viewBox")).not.toBe(b.attributes.get("viewBox"));
  });

  test.each([Number.NaN, Infinity, -10])(
    "padding=%s 回落 40（坏值不能让 viewBox 出 NaN/负边距）",
    (padding) => {
      const api = makeHarness(null);
      expect(api.getContentBounds(padding).x).toBe(-40);
    },
  );

  test("JPEG 也走同一份 padding（三个导出器对称）", async () => {
    const { ctx } = installDomMocks();
    const { svgEl, attributes } = makeRecordingSvg();
    const api = makeHarness(svgEl);
    await api.exportJpeg({ padding: 0, pixelRatio: 1 });

    const bounds = api.getContentBounds(0);
    expect(attributes.get("viewBox")).toBe(toViewBox(bounds));
    expect(ctx.fillRect).toHaveBeenCalledWith(0, 0, bounds.width, bounds.height);
    expect(bounds.width).toBe(api.getContentBounds(40).width - 80);
  });

  test("PNG 的 canvas 尺寸与 viewBox 用同一份 padding", async () => {
    const { ctx } = installDomMocks();
    const { svgEl, attributes } = makeRecordingSvg();
    const api = makeHarness(svgEl);
    await api.exportPng({ padding: 0, pixelRatio: 1 });

    const bounds = api.getContentBounds(0);
    // viewBox 来自 padding=0
    expect(attributes.get("viewBox")).toBe(toViewBox(bounds));
    // 画布背景按同一份 padding 的尺寸铺满（修复前恒是 40 的结果，尺寸差 80×80）
    expect(ctx.fillRect).toHaveBeenCalledWith(0, 0, bounds.width, bounds.height);
    // 直接锚定该 padding 的实际尺寸，而不是「两边自洽」
    expect(bounds.width).toBe(api.getContentBounds(40).width - 80);
  });
});
