/**
 * flow-chart rank 感知路由测试（B2）— 布局 rankMap 接入连线渲染端口选择。
 *
 * 有 rank 信息时首条分支跟随布局主轴（TB → 垂直出入），其余分支交替让位；
 * 无 rank / 同 rank 时回退几何启发式。
 */
import { describe, test, expect } from "vite-plus/test";
import { computed, ref, type Ref, type ComputedRef } from "vue";
import { useConnectionRender } from "../src/components/data-display/flow-chart/use-connection-render";
import type { FlowNode, FlowConnection } from "../src/components/data-display/flow-chart/types";

function setup(
  nodes: FlowNode[],
  connections: FlowConnection[],
  opts: {
    rankMap?: ReadonlyMap<string, number>;
    layoutDirection?: "TB" | "LR" | "RL" | "BT";
    style?: "orthogonal" | "straight" | "manhattan";
  } = {},
) {
  const displayNodes = computed(() => nodes) as ComputedRef<FlowNode[]>;
  const displayConnections = computed(() => connections) as ComputedRef<FlowConnection[]>;
  const connectionsRef = ref(connections) as Ref<FlowConnection[]>;
  const activeRoutingStyle = ref(opts.style ?? "orthogonal");
  return useConnectionRender(displayNodes, displayConnections, connectionsRef, connections, {
    activeRoutingStyle,
    bezierRouteData: computed(() => []),
    rankMap: opts.rankMap ? ref(opts.rankMap) : undefined,
    layoutDirection: opts.layoutDirection,
  });
}

// TB 布局：源 rank 0 在上，目标 rank 1 在下；但几何位置上目标偏右更显著
// （dx=300, dy=60 → 几何启发式会选水平轴），rank 信息应纠偏为垂直主轴。
const tbNodes: FlowNode[] = [
  { id: "a", label: "A", type: "rect", x: 0, y: 0, width: 120, height: 60 },
  { id: "b", label: "B", type: "rect", x: 300, y: 120, width: 120, height: 60 },
];

describe("useConnectionRender — rank-aware port selection (B2)", () => {
  test("TB ranks force vertical axis for the first branch despite horizontal geometry", () => {
    const render = setup(tbNodes, [{ id: "c1", from: "a", to: "b" }], {
      rankMap: new Map([
        ["a", 0],
        ["b", 1],
      ]),
      layoutDirection: "TB",
    });

    const d = render.connectionRenderData.value[0]!;
    // 垂直主轴：从源底部中心出（cx=60, y=60），进入目标顶部中心（cx=360, y=120）
    expect(d.path).toContain("M 60 60");
    expect(d.path).toContain("L 360 120");
    expect(d.exitX).toBe(60);
    expect(d.exitY).toBe(60);
  });

  test("LR ranks force horizontal axis for the first branch", () => {
    // 几何位置上下偏移更显著（dy 大），但 LR rank 应选水平轴：从源右侧出、目标左侧入
    const nodes: FlowNode[] = [
      { id: "a", label: "A", type: "rect", x: 0, y: 0, width: 120, height: 60 },
      { id: "b", label: "B", type: "rect", x: 200, y: 300, width: 120, height: 60 },
    ];
    const render = setup(nodes, [{ id: "c1", from: "a", to: "b" }], {
      rankMap: new Map([
        ["a", 0],
        ["b", 1],
      ]),
      layoutDirection: "LR",
    });

    const d = render.connectionRenderData.value[0]!;
    expect(d.path).toContain("M 120 30");
    expect(d.path).toContain("L 200 330");
  });

  test("second branch from the same source alternates away from the rank axis", () => {
    const render = setup(
      tbNodes,
      [
        { id: "c1", from: "a", to: "b" },
        { id: "c2", from: "a", to: "b" },
      ],
      {
        rankMap: new Map([
          ["a", 0],
          ["b", 1],
        ]),
        layoutDirection: "TB",
      },
    );

    const [first, second] = render.connectionRenderData.value;
    // 首条分支垂直主轴（rank 主轴），第二条分支交替为水平
    expect(first!.path).toContain("M 60 60");
    expect(second!.path).toContain("M 120 30");
  });

  test("falls back to geometric heuristic without rank info", () => {
    const render = setup(tbNodes, [{ id: "c1", from: "a", to: "b" }], {
      layoutDirection: "TB",
    });

    const d = render.connectionRenderData.value[0]!;
    // dx=300 > dy=60 → 几何启发式选水平轴：从源右侧出（120, 30），进入目标左侧（300, 150）
    expect(d.path).toContain("M 120 30");
    expect(d.path).toContain("L 300 150");
  });

  test("falls back to geometric heuristic when both nodes share a rank", () => {
    const render = setup(tbNodes, [{ id: "c1", from: "a", to: "b" }], {
      rankMap: new Map([
        ["a", 2],
        ["b", 2],
      ]),
      layoutDirection: "TB",
    });

    const d = render.connectionRenderData.value[0]!;
    expect(d.path).toContain("M 120 30");
    expect(d.path).toContain("L 300 150");
  });
});
