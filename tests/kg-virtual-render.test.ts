/**
 * 知识图谱空间网格虚拟渲染 — 阈值短路、视口裁剪、网格复用，
 * 以及「实体半径参与裁剪」的边界（中心出视口的大节点仍需渲染）。
 */
import { describe, test, expect } from "vite-plus/test";
import { computed, reactive, ref } from "vue";
import { useVirtualRender } from "../src/components/data-display/knowledge-graph/use-virtual-render";
import type {
  KgEntity,
  KgLayoutConfig,
  KgPositions,
} from "../src/components/data-display/knowledge-graph/types";

function setup(options: {
  entities: KgEntity[];
  positions: KgPositions;
  transform?: { scale: number; x: number; y: number };
  viewSize?: { width: number; height: number };
  enabled?: boolean;
  maxRender?: number;
  getRadii?: () => Map<string, number>;
}) {
  const entities = ref(options.entities);
  const positions = ref(options.positions);
  const transform = ref(options.transform ?? { scale: 1, x: 0, y: 0 });
  const viewSize = ref(options.viewSize ?? { width: 400, height: 300 });
  const config = ref<KgLayoutConfig>({} as KgLayoutConfig);
  const api = useVirtualRender({
    entities,
    positions,
    transform,
    viewSize,
    config,
    enabled: options.enabled,
    maxRender: options.maxRender,
    getRadii: options.getRadii,
  });
  return { ...api, entities, positions, transform, viewSize };
}

const ents = (...ids: string[]): KgEntity[] => ids.map((id) => ({ id, name: id, type: "t" }));

describe("useVirtualRender（知识图谱）— 阈值", () => {
  test("实体数低于 maxRender 时全量渲染", () => {
    const h = setup({
      entities: ents("a", "b", "c"),
      positions: { a: { x: 9999, y: 9999 }, b: { x: 1, y: 1 }, c: { x: 2, y: 2 } },
    });
    expect(h.visibleIds.value.sort()).toEqual(["a", "b", "c"]);
  });

  test("超过阈值后只保留视口内实体", () => {
    const list = ents("in", "out");
    const h = setup({
      entities: list,
      positions: { in: { x: 100, y: 100 }, out: { x: 5000, y: 5000 } },
      maxRender: 1,
    });
    expect(h.visibleIds.value).toEqual(["in"]);
  });
});

describe("useVirtualRender（知识图谱）— 视口与变换", () => {
  test("平移后视口内容变化", () => {
    const h = setup({
      entities: ents("near", "far"),
      positions: { near: { x: 100, y: 100 }, far: { x: 900, y: 900 } },
      maxRender: 1,
    });
    expect(h.visibleIds.value).toEqual(["near"]);

    h.transform.value = { scale: 1, x: -800, y: -800 };
    expect(h.visibleIds.value).toEqual(["far"]);
  });

  test("缩放后世界可见范围随之扩大/缩小", () => {
    const h = setup({
      entities: ents("edge"),
      positions: { edge: { x: 600, y: 100 } },
      viewSize: { width: 400, height: 300 },
      maxRender: 1,
    });
    // scale=1 时 x=600 在 400 宽的视口外
    expect(h.visibleIds.value).toEqual([]);
    // 缩小到 0.5 → 世界可见宽度 800，应命中
    h.transform.value = { scale: 0.5, x: 0, y: 0 };
    expect(h.visibleIds.value).toEqual(["edge"]);
  });
});

describe("useVirtualRender（知识图谱）— 实体半径", () => {
  test("半径超过默认 margin 时按半径外扩可见范围", () => {
    // x=500 超出 400 视口 + 80 margin（480）；半径 150 使外扩量升到 150 → 500 纳入
    const h = setup({
      entities: ents("big"),
      positions: { big: { x: 500, y: 100 } },
      viewSize: { width: 400, height: 300 },
      maxRender: 1,
      getRadii: () => new Map([["big", 150]]),
    });
    expect(h.visibleIds.value).toEqual(["big"]);
  });

  test("半径未提供时退化为按中心点裁剪", () => {
    // x=600 超出 400 视口 + 80 margin；同样位置给了半径则会命中
    const h = setup({
      entities: ents("big"),
      positions: { big: { x: 600, y: 100 } },
      viewSize: { width: 400, height: 300 },
      maxRender: 1,
    });
    expect(h.visibleIds.value).toEqual([]);
  });

  test("完全在视口外的节点即便半径很大也不渲染", () => {
    const h = setup({
      entities: ents("off"),
      positions: { off: { x: 5000, y: 5000 } },
      viewSize: { width: 400, height: 300 },
      maxRender: 1,
      getRadii: () => new Map([["off", 50]]),
    });
    expect(h.visibleIds.value).toEqual([]);
  });
});

describe("useVirtualRender（知识图谱）— 网格缓存", () => {
  test("就地改坐标：网格桶不变，但逐点过滤用实时坐标，结果随之更新", () => {
    const h = setup({
      entities: ents("a", "b"),
      positions: { a: { x: 100, y: 100 }, b: { x: 5000, y: 5000 } },
      maxRender: 1,
    });
    expect(h.visibleIds.value).toEqual(["a"]);
    // 网格按引用缓存，桶归属仍是「旧格子」；逐点过滤读实时坐标 → 已移出视口
    h.positions.value.a = { x: 9000, y: 9000 };
    expect(h.visibleIds.value).toEqual([]);
  });

  test("拖拽结束调用 markGridDirty 后按新坐标重建桶", () => {
    const h = setup({
      entities: ents("moved"),
      positions: { moved: { x: 9000, y: 9000 } },
      maxRender: 1,
    });
    expect(h.visibleIds.value).toEqual([]);
    // 把节点拖回视口：不重建桶就找不到它（旧桶在远处，视口只查近处格子）
    h.positions.value.moved = { x: 100, y: 100 };
    expect(h.visibleIds.value).toEqual([]);
    h.markGridDirty();
    expect(h.visibleIds.value).toEqual(["moved"]);
  });

  test("换 positions 引用会自动重建", () => {
    const h = setup({
      entities: ents("a"),
      positions: { a: { x: 100, y: 100 } },
      maxRender: 1,
    });
    expect(h.visibleIds.value).toEqual(["a"]);
    h.positions.value = { a: { x: 8000, y: 8000 } };
    expect(h.visibleIds.value).toEqual([]);
  });

  test("隐藏实体（entities 引用变化）后重新计算", () => {
    const h = setup({
      entities: ents("a", "b"),
      positions: { a: { x: 100, y: 100 }, b: { x: 120, y: 120 } },
      maxRender: 1,
    });
    expect(h.visibleIds.value.sort()).toEqual(["a", "b"]);
    h.entities.value = ents("a");
    expect(h.visibleIds.value).toEqual(["a"]);
  });
});
