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
