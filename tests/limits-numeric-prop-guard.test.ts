/**
 * 限额类数值 prop 的归一 —— 三处同族缺陷（第八十八轮）。
 *
 * 共同判据：**限额类 prop 的失效方向必须是「仍然限制」，绝不能是「放开」**。
 * `NaN` 是 falsy / 比较恒 false，三种写法都会静默放开限制：
 *  ① `if (props.maxCount && …)` —— `NaN` 短路整条判据（YdUpload）
 *  ② `slice(0, NaN)` —— 返回空数组（useCalendarEvents / useClipboard）
 *  ③ `x + NaN` —— 坐标变 NaN（useClipboard.pasteOffset）
 */
import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { ref } from "vue";
import YdUpload from "../src/components/base/upload/upload.vue";
import { useCalendarEvents } from "../src/components/base/calendar/use-calendar-events";
import { useClipboard } from "../src/components/data-display/flow-chart/use-clipboard";
import YdBadge from "../src/components/base/badge/badge.vue";
import YdFlowChart from "../src/components/data-display/flow-chart/flow-chart.vue";
import YdKnowledgeGraph from "../src/components/data-display/knowledge-graph/knowledge-graph.vue";
import YdChartFunnel from "../src/components/data-display/chart/chart-funnel.vue";
import YdChartPie from "../src/components/data-display/chart/chart-pie.vue";
import YdChartDonut from "../src/components/data-display/chart/chart-donut.vue";
import YdChartLine from "../src/components/data-display/chart/chart-line.vue";
import YdChartBar from "../src/components/data-display/chart/chart-bar.vue";
import YdProgress from "../src/components/data-display/progress/progress.vue";
import YdFlowNode from "../src/components/data-display/flow-chart/components/flow-node.vue";
import { getNodeWidth, getNodeHeight } from "../src/components/data-display/flow-chart/utils";

afterEach(() => {
  document.body.innerHTML = "";
});

function makeFile(name: string, sizeBytes: number): File {
  const file = new File(["x"], name, { type: "text/plain" });
  Object.defineProperty(file, "size", { value: sizeBytes });
  return file;
}

async function uploadAndCount(
  props: { maxSize?: number; maxCount?: number },
  files: File[],
): Promise<{ exceed: number; rendered: number }> {
  const wrapper = mount(YdUpload, {
    props: { autoUpload: false, ...props },
    attachTo: document.body,
  });
  const input = wrapper.find("input[type=file]");
  const el = input.element as HTMLInputElement;
  Object.defineProperty(el, "files", { value: files, configurable: true });
  await input.trigger("change");
  await new Promise((r) => setTimeout(r, 30));
  const result = {
    exceed: wrapper.emitted("exceed")?.length ?? 0,
    rendered: wrapper.findAll(".yd-upload__file").length,
  };
  wrapper.unmount();
  return result;
}

describe("YdUpload — maxSize / maxCount 非有限值仍须限制", () => {
  test("正向对照：maxSize=1 拒绝 2MB 文件", async () => {
    const r = await uploadAndCount({ maxSize: 1 }, [makeFile("big.txt", 2 * 1024 * 1024)]);
    expect(r.exceed).toBe(1);
    expect(r.rendered).toBe(0);
  });

  test("maxSize=NaN 回落到 10MB，仍拒绝 50MB 文件（旧实现静默收下）", async () => {
    const r = await uploadAndCount({ maxSize: Number.NaN }, [
      makeFile("huge.txt", 50 * 1024 * 1024),
    ]);
    expect(r.exceed).toBe(1);
    expect(r.rendered).toBe(0);
  });

  test("maxSize=Infinity 回落到 10MB，仍拒绝 50MB 文件", async () => {
    const r = await uploadAndCount({ maxSize: Number.POSITIVE_INFINITY }, [
      makeFile("huge.txt", 50 * 1024 * 1024),
    ]);
    expect(r.exceed).toBe(1);
    expect(r.rendered).toBe(0);
  });

  test("正向对照：maxCount=3 时 12 个文件收 3 拒 9", async () => {
    const many = Array.from({ length: 12 }, (_, i) => makeFile(`f${i}.txt`, 10));
    const r = await uploadAndCount({ maxCount: 3 }, many);
    expect(r.rendered).toBe(3);
    expect(r.exceed).toBe(9);
  });

  test("maxCount=NaN 回落到 9，12 个文件收 9 拒 3（旧实现全收）", async () => {
    const many = Array.from({ length: 12 }, (_, i) => makeFile(`f${i}.txt`, 10));
    const r = await uploadAndCount({ maxCount: Number.NaN }, many);
    expect(r.rendered).toBe(9);
    expect(r.exceed).toBe(3);
  });

  test("maxCount=-1 回落到 9，而不是「负数额度」", async () => {
    const many = Array.from({ length: 12 }, (_, i) => makeFile(`f${i}.txt`, 10));
    const r = await uploadAndCount({ maxCount: -1 }, many);
    expect(r.rendered).toBe(9);
    expect(r.exceed).toBe(3);
  });
});

describe("useCalendarEvents — maxEventsPerDay 非有限值", () => {
  const events = ref([
    { date: "2026-11-10", title: "E1" },
    { date: "2026-11-10", title: "E2" },
    { date: "2026-11-10", title: "E3" },
  ]);
  const day = new Date(2026, 10, 10);

  function probe(max: number) {
    const api = useCalendarEvents(events, ref(max));
    return { visible: api.getVisibleEvents(day).length, hidden: api.getHiddenEventsCount(day) };
  }

  test("正向对照：4 显示全部 3 条、2 显示 2 条并隐藏 1 条", () => {
    expect(probe(4)).toEqual({ visible: 3, hidden: 0 });
    expect(probe(2)).toEqual({ visible: 2, hidden: 1 });
  });

  test("NaN 回落到 4（旧实现 visible=0 / hidden=NaN —— 当日事件整片消失）", () => {
    const r = probe(Number.NaN);
    expect(r.visible).toBe(3);
    expect(Number.isNaN(r.hidden)).toBe(false);
    expect(r.hidden).toBe(0);
  });

  test("Infinity 回落到 4，不出现 Infinity 参与减法", () => {
    expect(probe(Number.POSITIVE_INFINITY)).toEqual({ visible: 3, hidden: 0 });
  });

  test("负数回落到 4（旧实现显示 1 条却声称还有 5 条）", () => {
    const r = probe(-2);
    expect(r.visible).toBe(3);
    expect(r.hidden).toBe(0);
  });
});

describe("useClipboard — maxItems / pasteOffset 非有限值", () => {
  function probe(opts: { maxItems?: number; pasteOffset?: number }) {
    const nodes = ref([
      { id: "a", x: 100, y: 100 },
      { id: "b", x: 200, y: 200 },
      { id: "c", x: 300, y: 300 },
    ]);
    const connections = ref([]);
    const clip = useClipboard(nodes, connections, opts);
    clip.copy(["a", "b", "c"]);
    const copied = clip.state.value.count;
    clip.paste();
    const pasted = nodes.value.filter((n) => n.id.includes("_paste_"));
    return { copied, coords: pasted.map((n) => [n.x, n.y] as [number, number]) };
  }

  test("正向对照：maxItems=2 复制 2 个、偏移 20", () => {
    const r = probe({ maxItems: 2, pasteOffset: 20 });
    expect(r.copied).toBe(2);
    expect(r.coords).toEqual([
      [120, 120],
      [220, 220],
    ]);
  });

  test("pasteOffset=NaN 回落到 20（旧实现粘贴出 NaN 坐标，节点凭空消失）", () => {
    const r = probe({ pasteOffset: Number.NaN });
    expect(r.copied).toBe(3);
    for (const [x, y] of r.coords) {
      expect(Number.isFinite(x)).toBe(true);
      expect(Number.isFinite(y)).toBe(true);
    }
    expect(r.coords[0]).toEqual([120, 120]);
  });

  test("pasteOffset=Infinity 回落到 20", () => {
    const r = probe({ pasteOffset: Number.POSITIVE_INFINITY });
    expect(r.coords[0]).toEqual([120, 120]);
  });

  test("maxItems=NaN 回落到 50，复制不静默为空（旧实现 copied=0）", () => {
    expect(probe({ maxItems: Number.NaN }).copied).toBe(3);
  });

  test("maxItems=-1 回落到 50，而不是「负额度」", () => {
    expect(probe({ maxItems: -1 }).copied).toBe(3);
  });
});

describe("YdBadge — max / offset 非有限值", () => {
  function badgeText(props: Record<string, unknown>): string {
    const w = mount(YdBadge, { props: { show: true, ...props } });
    const text = w.text();
    w.unmount();
    return text;
  }
  function badgeTransform(props: Record<string, unknown>): string {
    const w = mount(YdBadge, { props: { show: true, ...props } });
    const inner = w.find(".yd-badge__dot");
    const transform = inner.exists() ? ((inner.element as HTMLElement).style.transform ?? "") : "";
    w.unmount();
    return transform;
  }

  test("正向对照：value=150 / max=99 渲染 99+，offset 生效", () => {
    expect(badgeText({ value: 150 })).toBe("99+");
    expect(badgeTransform({ value: 5, offset: [4, -2] })).toContain("4px");
  });

  test("max=NaN 回落到 99，封顶不失效（旧实现原样渲染 150）", () => {
    expect(badgeText({ value: 150, max: Number.NaN })).toBe("99+");
  });

  test("offset=NaN 不拼出非法 calc（旧实现 transform 含 NaNpx 被整条丢弃）", () => {
    const transform = badgeTransform({ value: 5, offset: [Number.NaN, 0] });
    expect(transform).not.toContain("NaN");
  });

  test("offset 单轴非法时另一轴仍生效", () => {
    const transform = badgeTransform({ value: 5, offset: [Number.NaN, -3] });
    expect(transform).not.toContain("NaN");
    expect(transform).toContain("-3px");
  });
});

describe("YdFlowChart — width/height 的 number 分支必须与 string 分支同样兜底", () => {
  /** 观测点是主 SVG 的 viewBox：`canvasWidth` 拼进去，"NaN" 会让整张图坐标系统失效 */
  function mainViewBox(width: unknown, height: unknown): string {
    const w = mount(YdFlowChart, {
      props: {
        nodes: [{ id: "a", x: 10, y: 10, label: "A" }],
        connections: [],
        autoFit: false,
        width: width as number,
        height: height as number,
      },
      attachTo: document.body,
    });
    const svg = w
      .findAll("svg")
      .find((s) => (s.attributes("viewBox") ?? "").split(" ")[2] !== "24");
    const box = svg?.attributes("viewBox") ?? "";
    w.unmount();
    return box;
  }

  test("正向对照：400×300 进入 viewBox", () => {
    expect(mainViewBox(400, 300)).toBe("0 0 400 300");
  });

  test("number NaN 回落到 800（旧实现 viewBox 变成 '0 0 NaN 300'）", () => {
    const box = mainViewBox(Number.NaN, 300);
    expect(box).not.toContain("NaN");
    expect(box).toBe("0 0 800 300");
  });

  test("number Infinity 回落到 600（高度）", () => {
    const box = mainViewBox(400, Number.POSITIVE_INFINITY);
    expect(box).not.toContain("Infinity");
    expect(box).toBe("0 0 400 600");
  });

  test("字符串非法值与数字非法值行为一致", () => {
    expect(mainViewBox("abc", "xyz")).toBe("0 0 800 600");
  });
});

describe("YdKnowledgeGraph — height 数字分支", () => {
  test("height=NaN 回落到 size 预设（旧实现内联 height 被浏览器丢弃）", () => {
    const w = mount(YdKnowledgeGraph, {
      props: { data: { entities: [], relations: [] }, height: Number.NaN } as never,
      attachTo: document.body,
    });
    const style = (w.find(".yd-knowledge-graph").element as HTMLElement).style.height;
    w.unmount();
    expect(style).toBe("480px");
  });

  test("height=0 仍保留（折叠态合法，正向对照）", () => {
    const w = mount(YdKnowledgeGraph, {
      props: { data: { entities: [], relations: [] }, height: 0 } as never,
      attachTo: document.body,
    });
    const style = (w.find(".yd-knowledge-graph").element as HTMLElement).style.height;
    w.unmount();
    expect(style).toBe("0px");
  });

  test("height=640 字符串与数字等价（正向对照）", () => {
    const w = mount(YdKnowledgeGraph, {
      props: { data: { entities: [], relations: [] }, height: "640px" } as never,
      attachTo: document.body,
    });
    const style = (w.find(".yd-knowledge-graph").element as HTMLElement).style.height;
    w.unmount();
    expect(style).toBe("640px");
  });
});

describe("YdFlowChart — minZoom / maxZoom 非有限值不得污染缩放", () => {
  async function zoomTextAfter(
    props: Record<string, unknown>,
    which: "in" | "out",
  ): Promise<string> {
    const w = mount(YdFlowChart, {
      props: {
        nodes: [{ id: "a", x: 0, y: 0, label: "A" }],
        connections: [],
        showToolbar: true,
        ...props,
      } as never,
      attachTo: document.body,
    });
    await new Promise((r) => setTimeout(r, 50));
    const btn = w
      .findAll("button")
      .find((b) => b.attributes("aria-label") === (which === "in" ? "放大" : "缩小"));
    if (btn) await btn.trigger("click");
    await new Promise((r) => setTimeout(r, 60));
    const text = w
      .findAll("button, span")
      .map((n) => n.text())
      .find((t) => t.includes("%"));
    w.unmount();
    return text ?? "";
  }

  test("正向对照：默认放大到 130%", async () => {
    expect(await zoomTextAfter({}, "in")).toBe("130%");
  });

  test("maxZoom=NaN 时放大仍有效（旧实现渲染 NaN%）", async () => {
    const text = await zoomTextAfter({ maxZoom: Number.NaN }, "in");
    expect(text).not.toContain("NaN");
    expect(text).toBe("130%");
  });

  test("minZoom=NaN 时缩小仍有效（旧实现渲染 NaN%）", async () => {
    const text = await zoomTextAfter({ minZoom: Number.NaN }, "out");
    expect(text).not.toContain("NaN");
    expect(text).toBe("77%");
  });

  test("maxZoom 小于 minZoom 时以 minZoom 为准，不产生空区间", async () => {
    const text = await zoomTextAfter({ minZoom: 2, maxZoom: 0.5 }, "in");
    expect(text).not.toContain("NaN");
    expect(Number.parseInt(text)).toBeGreaterThanOrEqual(200);
  });
});

describe("YdChartFunnel — stageOpacity 非有限值不得写进 SVG opacity", () => {
  function opacities(stageOpacity: number): string[] {
    const w = mount(YdChartFunnel, {
      props: {
        data: [
          { label: "A", value: 100 },
          { label: "B", value: 60 },
        ],
        highlightedIndex: 0,
        stageOpacity,
      } as never,
      attachTo: document.body,
    });
    const list = w.findAll("polygon").map((p) => p.attributes("opacity") ?? "");
    w.unmount();
    return list;
  }

  test("正向对照：stageOpacity=1 时高亮 1 / 其余 0.35", () => {
    expect(opacities(1)).toEqual(["1", "0.35"]);
  });

  test('stageOpacity=NaN 回落到 1（旧实现渲染 opacity="NaN"）', () => {
    expect(opacities(Number.NaN)).toEqual(["1", "0.35"]);
  });

  test('stageOpacity=Infinity 回落到 1（旧实现渲染 opacity="Infinity"）', () => {
    expect(opacities(Number.POSITIVE_INFINITY)).toEqual(["1", "0.35"]);
  });

  test("stageOpacity 超出 [0,1] 被夹紧", () => {
    expect(opacities(5)[0]).toBe("1");
  });
});

describe("图表族 — height 非有限值不得写进 viewBox", () => {
  const CHART_DATA = [
    { label: "a", value: 10 },
    { label: "b", value: 20 },
  ];
  const CHARTS = [
    ["pie", YdChartPie],
    ["line", YdChartLine],
    ["funnel", YdChartFunnel],
    ["bar", YdChartBar],
  ] as const;

  function viewBoxOf(Comp: unknown, height: number): string {
    const w = mount(Comp as never, { props: { data: CHART_DATA, height } as never });
    const box = w.find("svg").attributes("viewBox") ?? "";
    w.unmount();
    return box;
  }

  test("正向对照：height=300 时 viewBox 用该值", () => {
    for (const [, Comp] of CHARTS) expect(viewBoxOf(Comp, 300)).toBe("0 0 600 300");
  });

  test("height=NaN 回落到默认 400（旧实现渲染 0 0 600 NaN）", () => {
    for (const [name, Comp] of CHARTS) {
      expect(`${name}:${viewBoxOf(Comp, Number.NaN)}`).toBe(`${name}:0 0 600 400`);
    }
  });

  test("height=Infinity / 负数同样回落", () => {
    for (const [, Comp] of CHARTS) {
      expect(viewBoxOf(Comp, Number.POSITIVE_INFINITY)).toBe("0 0 600 400");
      expect(viewBoxOf(Comp, -5)).toBe("0 0 600 400");
    }
  });
});

describe("图表族 — 字号 / 线宽 / 圆角 非有限值不得写进 SVG 属性", () => {
  const CHART_DATA = [
    { label: "a", value: 10 },
    { label: "b", value: 20 },
  ];

  function textSizes(Comp: unknown, props: Record<string, unknown>): string[] {
    const w = mount(Comp as never, { props: { data: CHART_DATA, ...props } as never });
    const sizes = w.findAll("text").map((t) => t.attributes("font-size") ?? "");
    w.unmount();
    return sizes;
  }

  test("正向对照：指定字号原样生效", () => {
    expect(textSizes(YdChartPie, { labelFontSize: 16 })).toEqual(["16", "14", "16", "14"]);
    expect(textSizes(YdChartDonut, { centerText: "T", centerFontSize: 24 }).at(-1)).toBe("24");
  });

  test('YdChartPie.labelFontSize=NaN 回落到 12（旧实现渲染 font-size="NaN"）', () => {
    expect(textSizes(YdChartPie, { labelFontSize: Number.NaN })).toEqual(["12", "10", "12", "10"]);
  });

  test("YdChartDonut.centerFontSize=Infinity 回落到 20", () => {
    expect(
      textSizes(YdChartDonut, { centerText: "T", centerFontSize: Number.POSITIVE_INFINITY }).at(-1),
    ).toBe("20");
  });

  test("YdChartFunnel.labelFontSize=NaN 时字号与 y 坐标都不得为 NaN", () => {
    const w = mount(YdChartFunnel, {
      props: { data: CHART_DATA, labelFontSize: Number.NaN } as never,
    });
    const texts = w.findAll("text");
    const sizes = texts.map((t) => t.attributes("font-size") ?? "");
    const ys = texts.map((t) => t.attributes("y") ?? "");
    w.unmount();
    expect(sizes.every((s) => s === "12" || s === "10")).toBe(true);
    expect(ys.every((y) => !y.includes("NaN"))).toBe(true);
  });

  test('YdChartLine.lineWidth=NaN 回落到 2（旧实现渲染 stroke-width="NaN"）', () => {
    const w = mount(YdChartLine, { props: { data: CHART_DATA, lineWidth: Number.NaN } as never });
    const widths = w.findAll("path").map((p) => p.attributes("stroke-width") ?? "");
    w.unmount();
    expect(widths).toEqual(["2"]);
  });

  test('YdChartBar.barRadius=-3 回落到 2（旧实现渲染 rx="-3"）', async () => {
    const w = mount(YdChartBar, { props: { data: CHART_DATA, barRadius: -3 } as never });
    await new Promise((r) => setTimeout(r, 20));
    const rx = w.findAll("rect.yd-chart-bar__rect").map((r) => r.attributes("rx") ?? "");
    w.unmount();
    expect(rx).toEqual(["2", "2"]);
  });
});

describe("YdProgress — strokeWidth 非有限值 / 负数不得写进 SVG", () => {
  function widths(strokeWidth: number): string[] {
    const w = mount(YdProgress, {
      props: { percentage: 50, type: "circle", strokeWidth } as never,
    });
    const list = w.findAll("circle").map((c) => c.attributes("stroke-width") ?? "");
    w.unmount();
    return list;
  }

  test("正向对照：strokeWidth=12 原样生效，0 保留（无描边合法）", () => {
    expect(widths(12)).toEqual(["12", "12"]);
    expect(widths(0)).toEqual(["0", "0"]);
  });

  test('strokeWidth=Infinity 回落到 8（旧实现渲染 stroke-width="Infinity"）', () => {
    expect(widths(Number.POSITIVE_INFINITY)).toEqual(["8", "8"]);
  });

  test('strokeWidth 负数回落到 8（旧实现渲染 stroke-width="-2"）', () => {
    expect(widths(-2)).toEqual(["8", "8"]);
  });

  test("strokeWidth=NaN 回落到 8", () => {
    expect(widths(Number.NaN)).toEqual(["8", "8"]);
  });
});

describe("流程图节点 — node.width / height / radius 非有限值不得写进 SVG", () => {
  function rectSize(v: number): string[] {
    const w = mount(YdFlowNode as never, {
      props: {
        node: { id: "n1", type: "rect", x: 0, y: 0, label: "A", width: v, height: v },
      } as never,
    });
    const rect = w.find("rect");
    const out = [rect.attributes("width") ?? "", rect.attributes("height") ?? ""];
    w.unmount();
    return out;
  }

  test("正向对照：width=200 原样生效", () => {
    expect(rectSize(200)).toEqual(["200", "200"]);
  });

  test("width=NaN 回落到类型默认 120×60（旧实现的 `|| 120` 对 NaN 也是 falsy，此处为正向对照）", () => {
    expect(rectSize(Number.NaN)).toEqual(["120", "60"]);
  });

  test("width=Infinity / 负数同样回落（`||` 兜不住 truthy 的 Infinity 与负数）", () => {
    expect(rectSize(Number.POSITIVE_INFINITY)).toEqual(["120", "60"]);
    expect(rectSize(-50)).toEqual(["120", "60"]);
  });

  test("circle 的 radius 非有限值回落 30", () => {
    for (const r of [Number.NaN, Number.POSITIVE_INFINITY, -5]) {
      const w = mount(YdFlowNode as never, {
        props: { node: { id: "c1", type: "circle", x: 0, y: 0, label: "C", radius: r } } as never,
      });
      const got = w.find("circle").attributes("r");
      w.unmount();
      expect(got).toBe("30");
    }
  });

  test("几何 helper 是 27 处调用点的唯一入口：脏值回落类型默认", () => {
    const rect = { id: "a", type: "rect", x: 0, y: 0, width: Number.NaN } as never;
    expect(getNodeWidth(rect)).toBe(120);
    expect(getNodeHeight(rect)).toBe(60);
    const inf = { id: "b", type: "rect", x: 0, y: 0, width: Number.POSITIVE_INFINITY } as never;
    expect(getNodeWidth(inf)).toBe(120);
    const circle = {
      id: "c",
      type: "circle",
      x: 0,
      y: 0,
      radius: Number.POSITIVE_INFINITY,
    } as never;
    expect(getNodeWidth(circle)).toBe(60);
  });
});
