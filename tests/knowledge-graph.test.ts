import { afterEach, describe, expect, test, vi } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick, reactive } from "vue";
import YdKnowledgeGraph from "../src/components/data-display/knowledge-graph/knowledge-graph.vue";
import type { KnowledgeGraphData } from "../src/components/data-display/knowledge-graph/types";
import { aggregateRelations } from "../src/components/data-display/knowledge-graph/utils";

function makeData(): KnowledgeGraphData {
  return {
    schema: {
      entityTypes: {
        person: { label: "人物", color: "#3b82f6", shape: "circle" },
        org: { label: "组织", color: "#22c55e", shape: "rect" },
      },
      relationTypes: { worksAt: { label: "任职于", color: "#94a3b8" } },
    },
    entities: [
      { id: "u1", type: "person", label: "张三" },
      { id: "u2", type: "person", label: "李四" },
      { id: "o1", type: "org", label: "某科技公司" },
    ],
    relations: [
      { id: "r1", source: "u1", target: "o1", type: "worksAt" },
      { id: "r2", source: "u2", target: "o1", type: "worksAt" },
    ],
  };
}

describe("YdKnowledgeGraph", () => {
  let w: ReturnType<typeof mount> | null = null;
  afterEach(() => {
    w?.unmount();
    w = null;
    document.body.innerHTML = "";
  });

  test("渲染画布与实体节点", async () => {
    w = mount(YdKnowledgeGraph, { props: { data: makeData() } });
    await nextTick();
    expect(w.find(".yd-knowledge-graph").exists()).toBe(true);
    expect(w.find(".yd-knowledge-graph__canvas").exists()).toBe(true);
    expect(w.findAll(".yd-knowledge-graph__entity").length).toBe(3);
  });

  test("原地 push 新实体后自动重算布局并渲染（回归：展开邻居场景）", async () => {
    // 消费者（如 demo）持有 reactive 数据，靠原地 push 追加节点，数组引用不变
    const data = reactive(makeData());
    w = mount(YdKnowledgeGraph, { props: { data } });
    await nextTick();
    expect(w.findAll(".yd-knowledge-graph__entity").length).toBe(3);

    data.entities.push({ id: "u3", type: "person", label: "王五" });
    data.relations.push({ id: "r3", source: "u3", target: "o1", type: "worksAt" });
    await nextTick();
    await nextTick();

    expect(w.findAll(".yd-knowledge-graph__entity").length).toBe(4);
    expect(w.find('[data-entity-id="u3"]').exists()).toBe(true);
  });

  test("空数据显示空状态", async () => {
    w = mount(YdKnowledgeGraph, { props: { data: { entities: [], relations: [] } } });
    await nextTick();
    expect(w.find(".yd-knowledge-graph__empty").exists()).toBe(true);
    expect(w.find(".yd-knowledge-graph__canvas").exists()).toBe(false);
  });

  test("点击实体触发 entity-click 事件", async () => {
    w = mount(YdKnowledgeGraph, { props: { data: makeData() } });
    await nextTick();
    await w.findAll(".yd-knowledge-graph__entity")[0]!.trigger("click");
    expect(w.emitted("entity-click")).toBeTruthy();
    expect((w.emitted("entity-click")![0] as unknown[])[0]).toMatchObject({ id: "u1" });
  });

  test("getNeighbors 返回相邻实体", async () => {
    w = mount(YdKnowledgeGraph, { props: { data: makeData() } });
    await nextTick();
    const neighbors = (w.vm as unknown as { getNeighbors: (id: string) => unknown[] }).getNeighbors(
      "o1",
    );
    expect(neighbors).toHaveLength(2);
  });

  test("findPath 返回最短路径（BFS）", async () => {
    w = mount(YdKnowledgeGraph, { props: { data: makeData() } });
    await nextTick();
    const path = (
      w.vm as unknown as { findPath: (s: string, t: string) => unknown[] | null }
    ).findPath("u1", "u2");
    expect(path).not.toBeNull();
    expect((path as unknown[]).map((p) => (p as { id: string }).id)).toEqual(["u1", "o1", "u2"]);
  });

  test("findPath 不可达时返回 null", async () => {
    const data = makeData();
    data.relations = []; // 断开全部关系
    w = mount(YdKnowledgeGraph, { props: { data } });
    await nextTick();
    const path = (
      w.vm as unknown as { findPath: (s: string, t: string) => unknown[] | null }
    ).findPath("u1", "u2");
    expect(path).toBeNull();
  });

  test("搜索框实时弱化不匹配实体", async () => {
    w = mount(YdKnowledgeGraph, { props: { data: makeData(), showSearch: true } });
    await nextTick();
    const input = w.find("input.yd-knowledge-graph__search-input");
    expect(input.exists()).toBe(true);
    await input.setValue("李四");
    await nextTick();
    const u1 = w
      .findAll(".yd-knowledge-graph__entity")
      .find((el) => el.attributes("data-entity-id") === "u1");
    const u2 = w
      .findAll(".yd-knowledge-graph__entity")
      .find((el) => el.attributes("data-entity-id") === "u2");
    expect(u2!.classes()).not.toContain("is-dimmed");
    expect(u1!.classes()).toContain("is-dimmed");
  });

  test("showDetailPanel 点击实体后展示详情面板", async () => {
    w = mount(YdKnowledgeGraph, { props: { data: makeData(), showDetailPanel: true } });
    await nextTick();
    await w.findAll(".yd-knowledge-graph__entity")[0]!.trigger("click");
    await nextTick();
    expect(w.find(".yd-knowledge-graph__detail").exists()).toBe(true);
    expect(w.find(".yd-knowledge-graph__detail").text()).toContain("张三");
  });

  test("未标记 expandable 的实体不显示展开徽标", async () => {
    w = mount(YdKnowledgeGraph, { props: { data: makeData(), expandable: true } });
    await nextTick();
    expect(w.find(".yd-knowledge-graph__entity-toggle").exists()).toBe(false);
  });

  test("展开徽标点击触发 entity-expand", async () => {
    const data = makeData();
    data.entities[0]!.expandable = true;
    w = mount(YdKnowledgeGraph, { props: { data, expandable: true } });
    await nextTick();
    const toggle = w.find(".yd-knowledge-graph__entity-toggle");
    expect(toggle.exists()).toBe(true);
    await toggle.trigger("click");
    await nextTick();
    expect(w.emitted("entity-expand")).toBeTruthy();
  });

  /**
   * 徽标文字用 `--yd-color-fg`（暗色下 #f9fafb），圆点若恒为 #ffffff
   * 则对比度 1.05:1 —— 「+ / −」在暗色主题里完全看不见。
   * 圆点必须跟随画布背景令牌。
   */
  test("展开徽标圆点跟随主题背景（不得硬编码 #ffffff）", async () => {
    const data = makeData();
    data.entities[0]!.expandable = true;
    w = mount(YdKnowledgeGraph, { props: { data, expandable: true } });
    await nextTick();
    const dot = w.find(".yd-knowledge-graph__entity-toggle circle");
    expect(dot.exists()).toBe(true);
    const fill = dot.attributes("fill") ?? "";
    expect(fill).toContain("--yd-knowledge-graph-canvas-bg");
    expect(fill.toLowerCase()).not.toBe("#ffffff");
  });

  test("实体节点描边跟随主题边框令牌（不得硬编码深色 rgba）", async () => {
    w = mount(YdKnowledgeGraph, { props: { data: makeData() } });
    await nextTick();
    const shape = w.find(".yd-knowledge-graph__entity circle, .yd-knowledge-graph__entity rect");
    expect(shape.exists()).toBe(true);
    const stroke = shape.attributes("stroke") ?? "";
    expect(stroke).toContain("--yd-knowledge-graph");
  });

  test("highlightPath 高亮路径节点", async () => {
    w = mount(YdKnowledgeGraph, { props: { data: makeData() } });
    await nextTick();
    const path = (
      w.vm as unknown as { highlightPath: (s: string, t: string) => unknown[] | null }
    ).highlightPath("u1", "u2");
    expect(path).not.toBeNull();
    await nextTick();
    const u1 = w
      .findAll(".yd-knowledge-graph__entity")
      .find((el) => el.attributes("data-entity-id") === "u1");
    expect(u1!.classes()).toContain("is-highlighted");
  });

  test("fitSelected 在有选中时不会抛错", async () => {
    w = mount(YdKnowledgeGraph, { props: { data: makeData() } });
    await nextTick();
    await w.findAll(".yd-knowledge-graph__entity")[0]!.trigger("click");
    await nextTick();
    expect(() => (w.vm as unknown as { fitSelected: () => void }).fitSelected()).not.toThrow();
  });

  test("exportSvg 返回带 XML 声明的完整 SVG", async () => {
    w = mount(YdKnowledgeGraph, { props: { data: makeData() } });
    await nextTick();
    const svg = await (w.vm as unknown as { exportSvg: () => Promise<string> }).exportSvg();
    expect(typeof svg).toBe("string");
    expect(svg.startsWith("<?xml")).toBe(true);
    expect(svg).toContain("<svg");
  });

  test("exportPng 返回 Promise<string>（happy-dom 不触发图片加载，不 await 结果）", async () => {
    w = mount(YdKnowledgeGraph, { props: { data: makeData() } });
    await nextTick();
    const png = (w.vm as unknown as { exportPng: () => Promise<string> }).exportPng();
    expect(typeof (png as unknown as { then: unknown }).then).toBe("function");
  });

  /**
   * `scale` 是公开方法的可选参数。`Math.max(1, Math.round(w * scale))` 是**假守卫**：
   * `Math.max` 对 `NaN` 原样返回 ⇒ `canvas.width = NaN` 被浏览器钳回默认 300×150，
   * 导出图静默降级成缩略图；`0` / `Infinity` / 负数同理。
   */
  test("exportPng 的非法 scale 归一为 2，不把 NaN/0/Infinity 写进 canvas 尺寸", async () => {
    const created: HTMLCanvasElement[] = [];
    const originalCreate = document.createElement.bind(document);
    vi.spyOn(document, "createElement").mockImplementation(((tag: string) => {
      const el = originalCreate(tag);
      if (tag === "canvas") created.push(el as HTMLCanvasElement);
      return el;
    }) as typeof document.createElement);
    // 让 Image 立即"加载成功"，从而进入 onload 分支创建 canvas
    const originalImage = globalThis.Image;
    class FakeImage {
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      set src(_v: string) {
        this.onload?.();
      }
    }
    vi.stubGlobal("Image", FakeImage);
    (HTMLCanvasElement.prototype as unknown as { getContext: unknown }).getContext = () => ({
      fillStyle: "",
      fillRect: () => {},
      drawImage: () => {},
    });
    (HTMLCanvasElement.prototype as unknown as { toDataURL: unknown }).toDataURL = () => "data:";

    try {
      // 正对照：合法 scale 必须真的影响尺寸，否则下面的断言在坏实现下也会绿
      const widthFor = async (scale: number) => {
        created.length = 0;
        w = mount(YdKnowledgeGraph, { props: { data: makeData() } });
        await nextTick();
        await (w.vm as unknown as { exportPng: (s: number) => Promise<string> }).exportPng(scale);
        const width = created[0]!.width;
        w.unmount();
        w = null;
        return width;
      };

      const atTwo = await widthFor(2);
      const atThree = await widthFor(3);
      expect(atTwo).toBeGreaterThan(0);
      expect(atThree).toBeGreaterThan(atTwo);

      for (const scale of [Number.NaN, 0, Infinity, -3]) {
        // 归一后应等价于 scale=2
        expect(await widthFor(scale)).toBe(atTwo);
      }
    } finally {
      vi.stubGlobal("Image", originalImage);
      vi.restoreAllMocks();
    }
  });

  test("点击关系触发 relation-click 并高亮两端", async () => {
    w = mount(YdKnowledgeGraph, { props: { data: makeData() } });
    await nextTick();
    const rel = w.findAll("g.yd-knowledge-graph__relation")[0]!;
    await rel.trigger("click");
    await nextTick();
    expect(w.emitted("relation-click")).toBeTruthy();
    const calls = w.emitted("relation-click") as unknown[][];
    const payload = calls[0]![0] as { id: string };
    expect(payload.id).toBe("r1");
    expect(rel.classes()).toContain("is-highlighted");
  });

  test("aggregateRelations 按 (sourceType→targetType) 归并边并统计数量", () => {
    const data = {
      entities: [
        { id: "a", type: "person" },
        { id: "b", type: "org" },
        { id: "c", type: "person" },
        { id: "d", type: "org" },
      ],
      relations: [
        { source: "a", target: "b" },
        { source: "c", target: "d" },
        { source: "a", target: "d" },
      ],
    };
    const positions = {
      a: { x: 0, y: 0 },
      b: { x: 10, y: 0 },
      c: { x: 0, y: 10 },
      d: { x: 10, y: 10 },
    };
    const agg = aggregateRelations(data as never, positions);
    const po = agg.find((x) => x.sourceType === "person" && x.targetType === "org");
    expect(po?.count).toBe(3);
    expect(agg.find((x) => x.sourceType === "org")).toBeUndefined();
  });
});

describe("YdKnowledgeGraph — 画布高度", () => {
  test("size 预设决定默认高度（small/default/large）", async () => {
    const cases = [
      ["small", "320px"],
      ["default", "480px"],
      ["large", "640px"],
    ] as const;
    for (const [size, px] of cases) {
      const w = mount(YdKnowledgeGraph, { props: { data: makeData(), size } });
      await nextTick();
      expect(w.find(".yd-knowledge-graph").attributes("style")).toContain(`height: ${px}`);
      w.unmount();
    }
  });

  test("height 覆盖 size 预设：数字按 px，字符串原样", async () => {
    const w = mount(YdKnowledgeGraph, { props: { data: makeData(), height: 560 } });
    await nextTick();
    expect(w.find(".yd-knowledge-graph").attributes("style")).toContain("height: 560px");
    w.unmount();

    const w2 = mount(YdKnowledgeGraph, { props: { data: makeData(), height: "60vh" } });
    await nextTick();
    expect(w2.find(".yd-knowledge-graph").attributes("style")).toContain("height: 60vh");
    w2.unmount();
  });

  test("height=0 是合法值，不能回落成 size 预设（假值陷阱）", async () => {
    const w = mount(YdKnowledgeGraph, { props: { data: makeData(), height: 0 } });
    await nextTick();
    const style = w.find(".yd-knowledge-graph").attributes("style") ?? "";
    expect(style).toContain("height: 0px");
    expect(style).not.toContain("480px");
    w.unmount();
  });
});

/**
 * `schema.entityTypes[x].size` 是消费者传入的 `number`：`NaN` / `Infinity` / 负数都合法。
 * 下游 `radius = size / 2` 直接拼进 `rect x="-r" width="r*2"` 与 polygon points ——
 * 实测 `size: NaN` 渲染出 `rect x="NaN" width="NaN"`，**实体整体消失**
 * （circle / polygon 全部不出现，控制台无报错，看起来就像「数据没加载」）。
 */
describe("YdKnowledgeGraph — 实体 size 非有限值", () => {
  function dataWithSize(size: number): KnowledgeGraphData {
    return {
      schema: {
        entityTypes: { person: { label: "人物", size } },
        relationTypes: {},
      },
      entities: [{ id: "a", type: "person", label: "A" }],
      relations: [],
    };
  }

  for (const [label, size] of [
    ["NaN", Number.NaN],
    ["Infinity", Number.POSITIVE_INFINITY],
    ["负数", -5],
  ] as const) {
    test(`size=${label} 回落到默认尺寸，实体仍可见且画布不含 NaN`, async () => {
      const w = mount(YdKnowledgeGraph, {
        props: { data: dataWithSize(size) },
        attachTo: document.body,
      });
      await new Promise((r) => setTimeout(r, 60));
      const html = w.find("svg").html();
      expect(html).not.toContain("NaN");
      // 默认 22 ⇒ circle r=11 / rect x=-11
      const rect = w.findAll("rect").map((r) => r.attributes("x"));
      expect(rect.some((x) => x === "-11")).toBe(true);
      w.unmount();
    });
  }

  test("正向对照：size=40 时半径就是 20", async () => {
    const w = mount(YdKnowledgeGraph, {
      props: { data: dataWithSize(40) },
      attachTo: document.body,
    });
    await new Promise((r) => setTimeout(r, 60));
    const rect = w.findAll("rect").map((r) => r.attributes("x"));
    expect(rect.some((x) => x === "-20")).toBe(true);
    w.unmount();
  });
});
