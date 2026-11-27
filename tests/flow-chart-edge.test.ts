/**
 * FlowChart 路由/布局/渲染模块补充测试 — use-bezier-route / use-snapline / use-layout /
 * use-connection-render / use-minimap 的缓存、分支、边界与派生计算。
 */
import { expect, test, describe } from "vite-plus/test";
import { computed, defineComponent, h, nextTick, ref } from "vue";
import { mount } from "@vue/test-utils";
import type { FlowNode, FlowConnection } from "../src/components/data-display/flow-chart/types";
import { useBezierRoute } from "../src/components/data-display/flow-chart/use-bezier-route";
import { useSnapline } from "../src/components/data-display/flow-chart/use-snapline";
import {
  useLayout,
  findRoots,
  findLeaves,
  hasCycle,
} from "../src/components/data-display/flow-chart/use-layout";
import {
  useConnectionRender,
  gatewaySymbolPath,
} from "../src/components/data-display/flow-chart/use-connection-render";
import { useMinimap } from "../src/components/data-display/flow-chart/use-minimap";

function withSetup(factory: () => any) {
  let result: any;
  const Comp = defineComponent({
    setup() {
      result = factory();
      return () => h("div");
    },
  });
  const wrapper = mount(Comp);
  return { api: result, wrapper };
}

function rect(id: string, x: number, y: number, width = 120, height = 60): FlowNode {
  return { id, type: "rect", x, y, width, height, label: id };
}

// ─── useBezierRoute ─────────────────────────────────────────────────────

describe("useBezierRoute — 补充边界", () => {
  test("默认选项使用 bezier 样式并生成带控制点的曲线", () => {
    const nodes = ref([rect("a", 0, 0), rect("b", 200, 0)]);
    const connections = ref<FlowConnection[]>([{ id: "c1", from: "a", to: "b" }]);
    const { api } = withSetup(() => useBezierRoute(nodes, connections));

    const route = api.getConnectionRoute("c1");
    expect(route!.path).toContain("C");
    expect(route!.controlPoint1).toBeTruthy();
    expect(route!.controlPoint2).toBeTruthy();
    expect(route!.labelY).toBe((route!.exitY + route!.entryY) / 2 - 10);
  });

  test("连接级别 style 覆盖默认样式", () => {
    const nodes = ref([rect("a", 0, 0), rect("b", 200, 0)]);
    const connections = ref<FlowConnection[]>([
      { id: "c1", from: "a", to: "b", style: "straight" },
    ]);
    const { api } = withSetup(() => useBezierRoute(nodes, connections, { defaultStyle: "bezier" }));

    const route = api.getConnectionRoute("c1");
    expect(route!.path).toBe(
      `M ${route!.exitX} ${route!.exitY} L ${route!.entryX} ${route!.entryY}`,
    );
  });

  test("同源多分支交替使用水平/垂直方向", () => {
    const nodes = ref([rect("a", 0, 0), rect("b", 200, 0), rect("c", 300, 10)]);
    const connections = ref<FlowConnection[]>([
      { id: "c1", from: "a", to: "b" },
      { id: "c2", from: "a", to: "c" },
    ]);
    const { api } = withSetup(() => useBezierRoute(nodes, connections));

    const r1 = api.getConnectionRoute("c1")!;
    const r2 = api.getConnectionRoute("c2")!;
    // 第一条自然方向为水平，第二条同向分支交替为垂直
    expect(r1.path).toBe("M 120 30 C 152 30, 168 30, 200 30");
    expect(r2.path).toBe("M 120 30 C 120 34, 300 36, 300 40");
  });

  test("同 from/to 的平行连线不再共用缓存路径（R9）", () => {
    const nodes = ref([rect("a", 0, 0), rect("b", 200, 0)]);
    const connections = ref<FlowConnection[]>([
      { id: "c1", from: "a", to: "b" },
      { id: "c2", from: "a", to: "b" },
    ]);
    const { api } = withSetup(() => useBezierRoute(nodes, connections));

    const r1 = api.getConnectionRoute("c1")!;
    const r2 = api.getConnectionRoute("c2")!;
    // 缓存 key 缺分支索引时第二条会直接复用第一条结果，两条线完全重叠
    expect(r2.path).not.toBe(r1.path);
    expect(JSON.stringify(r2.controlPoint1)).not.toBe(JSON.stringify(r1.controlPoint1));
  });

  test("节点位移后重算，平行连线仍保持分离（R9）", async () => {
    const nodes = ref([rect("a", 0, 0), rect("b", 200, 0)]);
    const connections = ref<FlowConnection[]>([
      { id: "c1", from: "a", to: "b" },
      { id: "c2", from: "a", to: "b" },
    ]);
    const { api } = withSetup(() => useBezierRoute(nodes, connections));

    const before = [api.getConnectionRoute("c1")!.path, api.getConnectionRoute("c2")!.path];
    nodes.value = [rect("a", 0, 40), rect("b", 200, 0)];
    await nextTick();
    const after = [api.getConnectionRoute("c1")!.path, api.getConnectionRoute("c2")!.path];

    expect(after[0]).not.toBe(before[0]);
    expect(after[1]).not.toBe(after[0]);
  });

  test("缺失节点边界时返回空路径", () => {
    const nodes = ref([rect("a", 0, 0)]);
    const connections = ref<FlowConnection[]>([{ id: "c1", from: "a", to: "missing" }]);
    const { api } = withSetup(() => useBezierRoute(nodes, connections));

    const route = api.getConnectionRoute("c1");
    expect(route!.path).toBe("");
    expect(route!.exitX).toBe(0);
  });

  test("getConnectionRoute 对未知 ID 返回 undefined", () => {
    const nodes = ref([rect("a", 0, 0), rect("b", 200, 0)]);
    const connections = ref<FlowConnection[]>([{ id: "c1", from: "a", to: "b" }]);
    const { api } = withSetup(() => useBezierRoute(nodes, connections));

    expect(api.getConnectionRoute("nope")).toBeUndefined();
  });

  test("generatePath 支持 straight / orthogonal 样式", () => {
    const nodes = ref([rect("a", 0, 0), rect("b", 200, 0)]);
    const connections = ref<FlowConnection[]>([]);
    const { api } = withSetup(() => useBezierRoute(nodes, connections));

    const straight = api.generatePath(nodes.value[0], nodes.value[1], "straight");
    expect(straight.path).toContain("L");
    expect(straight.path).not.toContain("C");

    const ortho = api.generatePath(nodes.value[0], nodes.value[1], "orthogonal");
    expect(ortho.path.split("L").length).toBe(4);

    const bez = api.generatePath(nodes.value[0], nodes.value[1], "bezier");
    expect(bez.path).toContain("C");
    expect(bez.controlPoint1).toBeTruthy();
  });

  test("findConnectionAtPoint 命中/未命中/空路径守卫", () => {
    const nodes = ref([rect("a", 0, 0), rect("b", 200, 0)]);
    const connections = ref<FlowConnection[]>([
      { id: "c1", from: "a", to: "b" },
      { id: "c2", from: "a", to: "missing" },
    ]);
    const { api } = withSetup(() => useBezierRoute(nodes, connections));

    expect(api.findConnectionAtPoint(160, 30)).toBe("c1");
    expect(api.findConnectionAtPoint(10, 10)).toBeNull();
    // 大 threshold 命中
    expect(api.findConnectionAtPoint(300, 100, 200)).toBe("c1");
  });

  test("大量连接触发缓存淘汰后路径仍正确", () => {
    const a = rect("a", 0, 0);
    const b = rect("b", 400, 0);
    const nodes = ref([a, b]);
    const connections = ref<FlowConnection[]>(
      Array.from({ length: 520 }, (_, i) => ({ id: `c${i}`, from: "a", to: "b" })),
    );
    const { api } = withSetup(() => useBezierRoute(nodes, connections, { curvature: 0.5 }));

    expect(api.routeData.value.length).toBe(520);
    const first = api.getConnectionRoute("c0");
    const last = api.getConnectionRoute("c519");
    expect(first!.path).toBeTruthy();
    expect(last!.path).toBeTruthy();
  });

  test("垂直方向连接使用垂直贝塞尔与正交路径", () => {
    const nodes = ref([rect("a", 0, 0), rect("b", 0, 200)]);
    const connections = ref<FlowConnection[]>([{ id: "c1", from: "a", to: "b" }]);
    const { api } = withSetup(() => useBezierRoute(nodes, connections));

    const route = api.getConnectionRoute("c1")!;
    // a(0,0) 底边中心 (60,60)，b(0,200) 顶边中心 (60,200)
    expect(route.exitX).toBe(60);
    expect(route.exitY).toBe(60);
    expect(route.entryX).toBe(60);
    expect(route.entryY).toBe(200);
    // 垂直贝塞尔：dy=140，offset=56，控制点 x 与端点 x 一致
    expect(route.path).toBe("M 60 60 C 60 116, 60 144, 60 200");

    const ortho = api.generatePath(nodes.value[0], nodes.value[1], "orthogonal");
    expect(ortho.path).toBe("M 60 60 L 60 130 L 60 130 L 60 200");
    const straight = api.generatePath(nodes.value[0], nodes.value[1], "straight");
    expect(straight.path).toBe("M 60 60 L 60 200");
  });

  test("nodeMap 与 nodeBounds 派生 map 可访问", () => {
    const nodes = ref([rect("a", 0, 0), rect("b", 200, 0)]);
    const connections = ref<FlowConnection[]>([{ id: "c1", from: "a", to: "b" }]);
    const { api } = withSetup(() => useBezierRoute(nodes, connections));

    expect(api.nodeMap.value.get("a")?.id).toBe("a");
    expect(api.nodeBounds.value.get("b")?.cx).toBe(260);
    expect(api.nodeMap.value.size).toBe(2);
  });

  test("自定义 curvature 影响控制点偏移", () => {
    const nodes = ref([rect("a", 0, 0), rect("b", 200, 0)]);
    const connections = ref<FlowConnection[]>([{ id: "c1", from: "a", to: "b" }]);
    const { api } = withSetup(() => useBezierRoute(nodes, connections, { curvature: 0.8 }));

    // dx=80, offset = 80*0.8 = 64
    const route = api.getConnectionRoute("c1")!;
    expect(route.path).toBe("M 120 30 C 184 30, 136 30, 200 30");
  });
});

// ─── useSnapline ────────────────────────────────────────────────────────

describe("useSnapline — 补充边界", () => {
  test("对齐时返回偏移量与可视化参考线", () => {
    const nodes = ref([rect("a", 0, 0)]);
    const { api } = withSetup(() => useSnapline(nodes, { tolerance: 10 }));

    const result = api.computeSnapLines("b", 5, 2, 120, 60);
    expect(result.dx).toBe(-5);
    expect(result.dy).toBe(-2);
    expect(result.lines.length).toBe(2);
    const v = result.lines.find((l: any) => l.type === "vertical")!;
    const h = result.lines.find((l: any) => l.type === "horizontal")!;
    expect(v.position).toBe(60);
    expect(v.start).toBe(-10);
    expect(v.end).toBe(70);
    expect(h.position).toBe(30);
    expect(h.start).toBe(-10);
    expect(h.end).toBe(130);
    expect(api.snapLines.value.length).toBe(2);
  });

  test("完全对齐时精确吸附", () => {
    const nodes = ref([rect("a", 0, 0)]);
    const { api } = withSetup(() => useSnapline(nodes, { tolerance: 10 }));

    const result = api.computeSnapLines("b", 0, 0, 120, 60);
    expect(result.dx).toBe(0);
    expect(result.dy).toBe(0);
    expect(result.lines.length).toBe(2);
  });

  test("远离其他节点时不产生吸附", () => {
    const nodes = ref([rect("a", 0, 0)]);
    const { api } = withSetup(() => useSnapline(nodes, { tolerance: 10 }));

    const result = api.computeSnapLines("b", 500, 500, 120, 60);
    expect(result.dx).toBe(0);
    expect(result.dy).toBe(0);
    expect(result.lines.length).toBe(0);
    expect(api.snapLines.value.length).toBe(0);
  });

  test("默认容差为 5", () => {
    const nodes = ref([rect("a", 0, 0)]);
    const { api } = withSetup(() => useSnapline(nodes));

    expect(api.computeSnapLines("b", 4, 0, 120, 60).lines.length).toBeGreaterThan(0);
    expect(api.computeSnapLines("b", 6, 6, 120, 60).lines.length).toBe(0);
  });

  test("节点缺省尺寸时使用默认宽高", () => {
    const nodes = ref<FlowNode[]>([{ id: "a", type: "rect", x: 0, y: 0, label: "A" }]);
    const { api } = withSetup(() => useSnapline(nodes, { tolerance: 10 }));

    // 默认 120x60：拖拽节点中心 60,30 对齐 a 的中心 60,30
    const result = api.computeSnapLines("b", 0, 0, 120, 60);
    expect(result.dx).toBe(0);
    expect(result.lines.length).toBe(2);
  });
});

// ─── useLayout ──────────────────────────────────────────────────────────

describe("useLayout — 补充边界", () => {
  test("BT 方向反转 Y 轴", () => {
    const nodes = ref([rect("a", 0, 0), rect("b", 200, 0)]);
    const connections = ref<FlowConnection[]>([{ id: "c1", from: "a", to: "b" }]);
    const { api } = withSetup(() => useLayout(nodes, connections, { direction: "BT" }));

    const [na, nb] = api.positionedNodes.value;
    expect(na.y).toBeGreaterThan(nb.y);
  });

  test("RL 方向反转 X 轴", () => {
    const nodes = ref([rect("a", 0, 0), rect("b", 200, 0)]);
    const connections = ref<FlowConnection[]>([{ id: "c1", from: "a", to: "b" }]);
    const { api } = withSetup(() => useLayout(nodes, connections, { direction: "RL" }));

    const [na, nb] = api.positionedNodes.value;
    expect(na.x).toBeGreaterThan(nb.x);
  });

  test("findRoots / findLeaves / hasCycle", () => {
    const nodes = [rect("a", 0, 0), rect("b", 200, 0), rect("c", 400, 0)];
    const chain = [
      { id: "c1", from: "a", to: "b" },
      { id: "c2", from: "b", to: "c" },
    ];
    expect(findRoots(nodes, chain).map((n) => n.id)).toEqual(["a"]);
    expect(findLeaves(nodes, chain).map((n) => n.id)).toEqual(["c"]);
    expect(hasCycle(nodes, chain)).toBe(false);

    const cycle = [...chain, { id: "c3", from: "c", to: "a" }];
    expect(hasCycle(nodes, cycle)).toBe(true);
  });

  test("孤立节点归入第 0 层", () => {
    const nodes = ref([rect("a", 0, 0), rect("b", 200, 0)]);
    const connections = ref<FlowConnection[]>([]);
    const { api } = withSetup(() => useLayout(nodes, connections, { direction: "TB" }));

    const positioned = api.positionedNodes.value;
    expect(positioned[0].y).toBe(positioned[1].y);
  });

  test("布局缓存复用相同结构的计算结果", () => {
    const nodes = ref([rect("a", 0, 0), rect("b", 200, 0)]);
    const connections = ref<FlowConnection[]>([{ id: "c1", from: "a", to: "b" }]);
    const { api } = withSetup(() => useLayout(nodes, connections, { direction: "TB" }));

    const first = api.layoutResult.value;
    const second = api.layoutResult.value;
    expect(first).toBe(second);

    // 节点 ID 变化触发重算
    nodes.value = [rect("a", 0, 0), rect("b2", 200, 0)];
    expect(api.layoutResult.value).not.toBe(first);
  });

  test("applyLayout 返回新定位数组", () => {
    const nodes = ref([rect("a", 0, 0), rect("b", 200, 0)]);
    const connections = ref<FlowConnection[]>([{ id: "c1", from: "a", to: "b" }]);
    const { api } = withSetup(() => useLayout(nodes, connections, { direction: "TB" }));

    const applied = api.applyLayout(nodes.value, connections.value);
    expect(applied).not.toBe(nodes.value);
    expect(applied.length).toBe(2);
    expect(applied[0]).toHaveProperty("x");
  });

  test("菱形合流时节点取更深层级", () => {
    const nodes = ref([rect("a", 0, 0), rect("b", 200, 0), rect("c", 200, 200)]);
    const connections = ref<FlowConnection[]>([
      { id: "c1", from: "a", to: "b" },
      { id: "c2", from: "a", to: "c" },
      { id: "c3", from: "c", to: "b" },
    ]);
    const { api } = withSetup(() => useLayout(nodes, connections, { direction: "TB" }));

    const byId = new Map(api.positionedNodes.value.map((n: FlowNode) => [n.id, n]));
    // b 经由 a->c->b 到达，层数应比 c 深
    expect(byId.get("b").y).toBeGreaterThan(byId.get("c").y);
  });

  test("自定义节点尺寸参与布局宽度计算", () => {
    const nodes = ref([rect("a", 0, 0, 200, 40), rect("b", 0, 0, 200, 40)]);
    const connections = ref<FlowConnection[]>([]);
    const { api } = withSetup(() => useLayout(nodes, connections, { direction: "TB" }));

    // 同层两个 200 宽节点：-220 与 20 起，最右 220，加 padding 40 → 260
    const [na] = api.positionedNodes.value;
    expect(na.x).toBe(-220);
    expect(api.graphSize.value.width).toBe(260);
  });

  test("长边拆分：跨越 >1 层的连接生成中间虚拟节点", () => {
    const nodes = ref([rect("a", 0, 0), rect("b", 0, 0), rect("c", 0, 0), rect("d", 0, 0)]);
    const connections = ref<FlowConnection[]>([
      { id: "ab", from: "a", to: "b" },
      { id: "bc", from: "b", to: "c" },
      { id: "cd", from: "c", to: "d" },
      // a(rank0) -> d(rank3)：跨越 3 层
      { id: "ad", from: "a", to: "d" },
    ]);
    const { api } = withSetup(() => useLayout(nodes, connections, { direction: "TB" }));
    const result = api.layoutResult.value;

    // 在 rank1、rank2 各生成一个 dummy 节点
    expect(result.dummyNodes).toHaveLength(2);
    expect(result.dummyNodes.map((dn) => dn.rank).sort()).toEqual([1, 2]);
    expect(result.dummyNodes[0].connectionId).toBe("ad");

    // dummy 节点不出现在真实节点列表中
    expect(result.nodes).toHaveLength(4);
    expect(api.positionedNodes.value).toHaveLength(4);

    // 长边链按连接 id 暴露中间点，供路由消费
    const chain = result.dummyChains.get("ad");
    expect(chain).toBeDefined();
    expect(chain.from).toBe("a");
    expect(chain.to).toBe("d");
    expect(chain.points).toHaveLength(2);
  });

  test("barycenter 排序重排层内节点以降低交叉", () => {
    // rank0: [a0, b0]；rank1 初始 [a1, b1]
    // 边 a0->b1 与 b0->a1 交叉；barycenter 应将 a1/b1 互换位置
    const nodes = ref([rect("a0", 0, 0), rect("b0", 0, 0), rect("a1", 0, 0), rect("b1", 0, 0)]);
    const connections = ref<FlowConnection[]>([
      { id: "c1", from: "a0", to: "b1" },
      { id: "c2", from: "b0", to: "a1" },
    ]);
    const { api } = withSetup(() => useLayout(nodes, connections, { direction: "TB" }));
    const result = api.layoutResult.value;
    const xById = new Map(result.nodes.map((n) => [n.id, n.x]));

    expect(result.rankMap.get("a0")).toBe(0);
    expect(result.rankMap.get("b0")).toBe(0);
    expect(result.rankMap.get("a1")).toBe(1);
    expect(result.rankMap.get("b1")).toBe(1);

    // 交叉项为 a1(父 b0) 与 b1(父 a0)；排序后 b1 的 barycenter 更小，应位于 a1 左侧
    expect(xById.get("b1")).toBeLessThan(xById.get("a1"));
  });

  test("rankMap 输出每个真实节点的层号（扇出）", () => {
    const nodes = ref([
      rect("a", 0, 0),
      rect("b", 0, 0),
      rect("c", 0, 0),
      rect("d", 0, 0),
      rect("e", 0, 0),
    ]);
    const connections = ref<FlowConnection[]>([
      { id: "ab", from: "a", to: "b" },
      { id: "bc", from: "b", to: "c" },
      { id: "cd", from: "c", to: "d" },
      { id: "ce", from: "c", to: "e" },
    ]);
    const { api } = withSetup(() => useLayout(nodes, connections, { direction: "TB" }));
    const result = api.layoutResult.value;

    expect(result.rankMap.get("a")).toBe(0);
    expect(result.rankMap.get("b")).toBe(1);
    expect(result.rankMap.get("c")).toBe(2);
    expect(result.rankMap.get("d")).toBe(3);
    expect(result.rankMap.get("e")).toBe(3);
    // 无长边 → 无 dummy 节点
    expect(result.dummyNodes).toHaveLength(0);
  });
});

// ─── useConnectionRender ────────────────────────────────────────────────

function renderOpts(style: "bezier" | "orthogonal" | "straight" | "manhattan") {
  return {
    activeRoutingStyle: ref(style),
    bezierRouteData: computed(() => [
      { path: "M 120 30 C 160 30, 160 30, 200 30", labelX: 160, labelY: 20, exitX: 120, exitY: 30 },
      { path: "M 60 30 C 60 70, 60 70, 60 100", labelX: 60, labelY: 50, exitX: 60, exitY: 30 },
    ]),
  };
}

describe("useConnectionRender — 补充边界", () => {
  test("bezier 样式按可见连接过滤", () => {
    const displayNodes = computed(() => [rect("a", 0, 0), rect("b", 200, 0)]);
    const allConns: FlowConnection[] = [
      { id: "c1", from: "a", to: "b" },
      { id: "c2", from: "b", to: "a" },
    ];
    const displayConnections = computed(() => allConns.slice(0, 1));
    const connectionsRef = computed(() => allConns);

    const { api } = withSetup(() =>
      useConnectionRender(
        displayNodes,
        displayConnections,
        connectionsRef,
        allConns,
        renderOpts("bezier"),
      ),
    );

    expect(api.connectionRenderData.value.length).toBe(1);
    expect(api.connectionRenderData.value[0].path).toContain("C");
  });

  test("straight 样式生成直线", () => {
    const displayNodes = computed(() => [rect("a", 0, 0), rect("b", 200, 0)]);
    const conns = [{ id: "c1", from: "a", to: "b" }];
    const displayConnections = computed(() => conns);
    const connectionsRef = computed(() => conns);

    const { api } = withSetup(() =>
      useConnectionRender(
        displayNodes,
        displayConnections,
        connectionsRef,
        conns,
        renderOpts("straight"),
      ),
    );

    const [d] = api.connectionRenderData.value;
    expect(d.path).toContain("L");
    expect(d.path).not.toContain("C");
  });

  test("orthogonal 样式生成 L 形路径", () => {
    const displayNodes = computed(() => [rect("a", 0, 0), rect("b", 200, 0)]);
    const conns = [{ id: "c1", from: "a", to: "b" }];
    const displayConnections = computed(() => conns);
    const connectionsRef = computed(() => conns);

    const { api } = withSetup(() =>
      useConnectionRender(
        displayNodes,
        displayConnections,
        connectionsRef,
        conns,
        renderOpts("orthogonal"),
      ),
    );

    expect(api.connectionRenderData.value[0].path.split("L").length).toBe(3);
  });

  test("manhattan 样式绕开障碍物", () => {
    const displayNodes = computed(() => [
      rect("a", 0, 0),
      rect("obs", 200, 90),
      rect("b", 400, 200),
    ]);
    const conns = [{ id: "c1", from: "a", to: "b" }];
    const displayConnections = computed(() => conns);
    const connectionsRef = computed(() => conns);

    const { api } = withSetup(() =>
      useConnectionRender(
        displayNodes,
        displayConnections,
        connectionsRef,
        conns,
        renderOpts("manhattan"),
      ),
    );

    const [d] = api.connectionRenderData.value;
    expect(d.path).toContain("L");
  });

  test("缺失端点节点时返回空路径", () => {
    const displayNodes = computed(() => [rect("a", 0, 0)]);
    const conns = [{ id: "c1", from: "a", to: "ghost" }];
    const displayConnections = computed(() => conns);
    const connectionsRef = computed(() => conns);

    const { api } = withSetup(() =>
      useConnectionRender(
        displayNodes,
        displayConnections,
        connectionsRef,
        conns,
        renderOpts("orthogonal"),
      ),
    );

    expect(api.connectionRenderData.value[0].path).toBe("");
  });

  test("branchFromNodes 标记多出边节点", () => {
    const displayNodes = computed(() => [rect("a", 0, 0), rect("b", 200, 0)]);
    const conns: FlowConnection[] = [
      { id: "c1", from: "a", to: "b" },
      { id: "c2", from: "a", to: "b" },
    ];
    const displayConnections = computed(() => conns);
    const connectionsRef = computed(() => conns);

    const { api } = withSetup(() =>
      useConnectionRender(
        displayNodes,
        displayConnections,
        connectionsRef,
        conns,
        renderOpts("straight"),
      ),
    );

    expect(api.branchFromNodes.value.has("a")).toBe(true);
    expect(api.branchFromNodes.value.has("b")).toBe(false);
  });

  test("diamondPointsMap 为菱形与网关节点生成多边形点串", () => {
    const displayNodes = computed(() => [
      { ...rect("d", 0, 0, 80, 80), type: "diamond" as const },
      { ...rect("g", 0, 0, 60, 60), type: "gateway" as const },
      rect("r", 0, 0),
    ]);
    const conns: FlowConnection[] = [];
    const displayConnections = computed(() => conns);
    const connectionsRef = computed(() => conns);

    const { api } = withSetup(() =>
      useConnectionRender(
        displayNodes,
        displayConnections,
        connectionsRef,
        conns,
        renderOpts("straight"),
      ),
    );

    expect(api.diamondPointsMap.value["d"]).toBe("40,0 80,40 40,80 0,40");
    expect(api.diamondPointsMap.value["g"]).toBe("30,0 60,30 30,60 0,30");
    expect(api.diamondPointsMap.value["r"]).toBeUndefined();
  });

  test("diamondPointsMap 对脏宽高回落默认值，不产出 NaN/Infinity", () => {
    const displayNodes = computed(() => [
      { ...rect("d", 0, 0), type: "diamond" as const, width: Number.NaN, height: Infinity },
      { ...rect("g", 0, 0), type: "gateway" as const, width: -5, height: -5 },
    ]);
    const conns: FlowConnection[] = [];
    const { api } = withSetup(() =>
      useConnectionRender(
        displayNodes,
        computed(() => conns),
        computed(() => conns),
        conns,
        renderOpts("straight"),
      ),
    );
    expect(api.diamondPointsMap.value["d"]).toBe("40,0 80,40 40,80 0,40");
    expect(api.diamondPointsMap.value["g"]).toBe("30,0 60,30 30,60 0,30");
  });

  test("非 bezier 路由的连线端点使用归一后的节点尺寸", () => {
    const mkNodes = (width: number | undefined) => [
      { ...rect("a", 0, 0), width },
      rect("b", 300, 200),
    ];
    const conns: FlowConnection[] = [{ id: "c1", from: "a", to: "b" }];
    const pathFor = (width: number | undefined) => {
      const displayNodes = computed(() => mkNodes(width));
      const { api } = withSetup(() =>
        useConnectionRender(
          displayNodes,
          computed(() => conns),
          computed(() => conns),
          conns,
          renderOpts("straight"),
        ),
      );
      return api.connectionRenderData.value[0]!.path;
    };
    // 正对照：显式 120 宽与未提供宽高必须逐字节相同
    const baseline = pathFor(undefined);
    expect(pathFor(120)).toBe(baseline);
    // 脏值不得把端点算成 Infinity / 负数
    expect(pathFor(Infinity)).toBe(baseline);
    expect(pathFor(-30)).toBe(baseline);
    expect(pathFor(Number.NaN)).toBe(baseline);
  });

  test("gatewaySymbolPath 覆盖 and / or / xor", () => {
    expect(gatewaySymbolPath("and", 100, 60)).toContain("M");
    expect(gatewaySymbolPath("and", 100, 60)).toContain("L");
    expect(gatewaySymbolPath("or", 100, 60)).toContain("A");
    const xor = gatewaySymbolPath("xor", 100, 60);
    expect(xor).toContain("L");
    expect(xor).toContain("M");
    // 未知类型回退 xor
    expect(gatewaySymbolPath("nope" as any, 100, 60)).toBe(xor);
  });

  test("jumpover 连接在交叉处改写路径", () => {
    const displayNodes = computed(() => [
      rect("a", 0, 100, 120, 60),
      rect("b", 200, 100, 120, 60),
      rect("c", 100, 0, 120, 60),
      rect("d", 100, 200, 120, 60),
    ]);
    const conns: FlowConnection[] = [
      { id: "h", from: "a", to: "b" },
      { id: "v", from: "c", to: "d" },
    ];
    const connRef = ref(conns);
    const displayConnections = computed(() => connRef.value);
    const connectionsRef = computed(() => connRef.value);

    const plain = withSetup(() =>
      useConnectionRender(
        displayNodes,
        displayConnections,
        connectionsRef,
        conns,
        renderOpts("orthogonal"),
      ),
    );
    const plainPaths = plain.api.connectionRenderData.value.map((d: any) => d.path);

    connRef.value = conns.map((c) => ({ ...c, jumpover: "smooth" }));
    const jump = withSetup(() =>
      useConnectionRender(
        displayNodes,
        displayConnections,
        connectionsRef,
        conns,
        renderOpts("orthogonal"),
      ),
    );
    const jumpPaths = jump.api.connectionRenderData.value.map((d: any) => d.path);

    expect(jumpPaths[0]).not.toBe(plainPaths[0]);
    expect(jumpPaths[1]).not.toBe(plainPaths[1]);
  });

  test("jumpover 连接无交叉时路径不变", () => {
    const displayNodes = computed(() => [
      rect("a", 0, 0, 120, 60),
      rect("b", 300, 0, 120, 60),
      rect("c", 100, 300, 120, 60),
      rect("d", 100, 500, 120, 60),
    ]);
    const conns: FlowConnection[] = [
      { id: "h", from: "a", to: "b" },
      { id: "v", from: "c", to: "d" },
    ];
    const connRef = ref(conns.map((c) => ({ ...c, jumpover: true })));
    const displayConnections = computed(() => connRef.value);
    const connectionsRef = computed(() => connRef.value);

    const plain = withSetup(() =>
      useConnectionRender(
        displayNodes,
        displayConnections,
        connectionsRef,
        conns,
        renderOpts("orthogonal"),
      ),
    );
    const plainPaths = plain.api.connectionRenderData.value.map((d: any) => d.path);

    connRef.value = conns;
    const jump = withSetup(() =>
      useConnectionRender(
        displayNodes,
        displayConnections,
        connectionsRef,
        conns,
        renderOpts("orthogonal"),
      ),
    );
    const jumpPaths = jump.api.connectionRenderData.value.map((d: any) => d.path);

    expect(jumpPaths).toEqual(plainPaths);
  });
});

// ─── useMinimap ─────────────────────────────────────────────────────────

function makeViewport(overrides: Record<string, any> = {}) {
  return ref({
    panX: 0,
    panY: 0,
    zoom: 1,
    containerWidth: 800,
    containerHeight: 600,
    ...overrides,
  });
}

describe("useMinimap — 补充边界", () => {
  test("空节点时使用回退边界并返回空节点列表", () => {
    const nodes = ref<FlowNode[]>([]);
    const connections = ref<FlowConnection[]>([]);
    const viewport = makeViewport();
    const { api } = withSetup(() => useMinimap(nodes, connections, viewport));

    expect(api.contentBounds.value).toEqual({
      minX: 0,
      minY: 0,
      maxX: 800,
      maxY: 600,
      width: 800,
      height: 600,
    });
    expect(api.scale.value).toBe(0.15);
    expect(api.minimapNodes.value.length).toBe(0);
    expect(api.minimapResult.value.nodes.length).toBe(0);
  });

  test("节点缩放与居中偏移计算", () => {
    const nodes = ref([rect("a", 0, 0), rect("b", 200, 0)]);
    const connections = ref<FlowConnection[]>([]);
    const viewport = makeViewport();
    const { api } = withSetup(() => useMinimap(nodes, connections, viewport));

    // 内容边界：padding 20 → x[-20,340] y[-20,80] → 360x100
    const s = api.scale.value;
    expect(s).toBeCloseTo(120 / 360, 5);
    const o = api.offset.value;
    expect(o.x).toBeCloseTo(0, 5);
    expect(o.y).toBeCloseTo((90 - 100 * s) / 2, 5);

    const first = api.minimapNodes.value[0];
    expect(first.x).toBeCloseTo((0 - -20) * s + o.x, 5);
    expect(first.width).toBeCloseTo(120 * s, 5);
    expect(first.height).toBeCloseTo(60 * s, 5);
  });

  test("圆形节点按半径计算尺寸", () => {
    const nodes = ref<FlowNode[]>([
      { id: "c", type: "circle", x: 0, y: 0, radius: 30, label: "C" },
    ]);
    const connections = ref<FlowConnection[]>([]);
    const viewport = makeViewport();
    const { api } = withSetup(() => useMinimap(nodes, connections, viewport));

    const node = api.minimapNodes.value[0];
    const s = api.scale.value;
    expect(node.width).toBeCloseTo(Math.max(60 * s, 4), 5);
    expect(node.height).toBeCloseTo(Math.max(60 * s, 3), 5);
  });

  test("缺失端点的连接返回空路径与默认颜色", () => {
    const nodes = ref([rect("a", 0, 0)]);
    const connections = ref<FlowConnection[]>([{ id: "c1", from: "a", to: "ghost" }]);
    const viewport = makeViewport();
    const { api } = withSetup(() => useMinimap(nodes, connections, viewport));

    expect(api.minimapConnections.value[0]).toEqual({
      path: "",
      color: "var(--yd-flow-chart-border, #d9d9d9)",
    });
  });

  test("正常连接生成直线路径并使用连接颜色", () => {
    const nodes = ref([rect("a", 0, 0), rect("b", 200, 0)]);
    const connections = ref<FlowConnection[]>([{ id: "c1", from: "a", to: "b", color: "#ff0000" }]);
    const viewport = makeViewport();
    const { api } = withSetup(() => useMinimap(nodes, connections, viewport));

    const [conn] = api.minimapConnections.value;
    expect(conn.path.startsWith("M")).toBe(true);
    expect(conn.path).toContain("L");
    expect(conn.color).toBe("#ff0000");
  });

  test("autoFit 模式视口覆盖整个内容", () => {
    const nodes = ref([rect("a", 0, 0), rect("b", 200, 0)]);
    const connections = ref<FlowConnection[]>([]);
    const viewport = makeViewport({
      autoFit: true,
      contentBBox: { x: 0, y: 0, width: 320, height: 60 },
    });
    const { api } = withSetup(() => useMinimap(nodes, connections, viewport));

    const vp = api.minimapViewport.value;
    const { minX, minY } = api.contentBounds.value;
    const s = api.scale.value;
    const o = api.offset.value;
    expect(vp.x).toBeCloseTo((0 - minX) * s + o.x, 5);
    expect(vp.y).toBeCloseTo((0 - minY) * s + o.y, 5);
    expect(vp.width).toBeCloseTo(320 * s, 5);
    expect(vp.height).toBeCloseTo(60 * s, 5);
  });

  test("普通模式视口按 pan/zoom 换算", () => {
    const nodes = ref([rect("a", 0, 0), rect("b", 200, 0)]);
    const connections = ref<FlowConnection[]>([]);
    const viewport = makeViewport({
      panX: -100,
      panY: -50,
      zoom: 2,
      containerWidth: 400,
      containerHeight: 300,
    });
    const { api } = withSetup(() => useMinimap(nodes, connections, viewport));

    const vp = api.minimapViewport.value;
    const s = api.scale.value;
    const o = api.offset.value;
    const { minX, minY } = api.contentBounds.value;
    const worldX = 100 / 2;
    const worldY = 50 / 2;
    expect(vp.x).toBeCloseTo((worldX - minX) * s + o.x, 5);
    expect(vp.y).toBeCloseTo((worldY - minY) * s + o.y, 5);
    expect(vp.width).toBeCloseTo((400 / 2) * s, 5);
    expect(vp.height).toBeCloseTo((300 / 2) * s, 5);
  });

  test("handleMinimapClick 返回居中 pan 值", () => {
    const nodes = ref([rect("a", 0, 0), rect("b", 200, 0)]);
    const connections = ref<FlowConnection[]>([]);
    const viewport = makeViewport({ zoom: 2, containerWidth: 400, containerHeight: 300 });
    const { api } = withSetup(() => useMinimap(nodes, connections, viewport));

    const { minX, minY } = api.contentBounds.value;
    const s = api.scale.value;
    const o = api.offset.value;
    const clickX = 60;
    const clickY = 45;
    const worldX = (clickX - o.x) / s + minX;
    const worldY = (clickY - o.y) / s + minY;
    const pan = api.handleMinimapClick(clickX, clickY);
    expect(pan.panX).toBeCloseTo(-(worldX * 2 - 200), 5);
    expect(pan.panY).toBeCloseTo(-(worldY * 2 - 150), 5);
  });

  test("handleMinimapDrag 按缩放换算增量", () => {
    const nodes = ref([rect("a", 0, 0), rect("b", 200, 0)]);
    const connections = ref<FlowConnection[]>([]);
    const viewport = makeViewport({ panX: 10, panY: 20, zoom: 2 });
    const { api } = withSetup(() => useMinimap(nodes, connections, viewport));

    const s = api.scale.value;
    const pan = api.handleMinimapDrag(0, 0, 30, 15);
    expect(pan.panX).toBeCloseTo(10 + (30 / s) * 2, 5);
    expect(pan.panY).toBeCloseTo(20 + (15 / s) * 2, 5);
  });

  /**
   * 同一手势内的多次 mousemove 必须**都相对按下时的 pan** 计算。
   *
   * 旧实现每次都用「当前 pan」加「相对起点的总位移」，而组件在每帧都会把
   * 结果写回 viewport.panX —— 位移被逐帧重复累加。实测三次移动（10/20/30px）
   * 产出 30/90/180（正确值 30/60/90），手感超灵敏约 3~6 倍。
   */
  test("同一手势内的连续拖动不重复累加位移", () => {
    const nodes = ref([rect("a", 0, 0), rect("b", 200, 0)]);
    const connections = ref<FlowConnection[]>([]);
    const viewport = makeViewport({ panX: 0, panY: 0, zoom: 2 });
    const { api } = withSetup(() => useMinimap(nodes, connections, viewport));

    const s = api.scale.value;
    const step = (currentX: number) => {
      const res = api.handleMinimapDrag(0, 0, currentX, 0);
      // 组件真实行为：每帧把结果写回 viewport
      viewport.value = { ...viewport.value, panX: res.panX, panY: res.panY };
      return res.panX;
    };

    expect(step(10)).toBeCloseTo((10 / s) * 2, 5);
    expect(step(20)).toBeCloseTo((20 / s) * 2, 5);
    expect(step(30)).toBeCloseTo((30 / s) * 2, 5);
  });

  test("新一次手势换了起点后重新锚定到当时 pan", () => {
    const nodes = ref([rect("a", 0, 0), rect("b", 200, 0)]);
    const connections = ref<FlowConnection[]>([]);
    const viewport = makeViewport({ panX: 0, panY: 0, zoom: 2 });
    const { api } = withSetup(() => useMinimap(nodes, connections, viewport));

    const s = api.scale.value;
    // 第一次手势：起点 (0,0)，拖到 30
    const first = api.handleMinimapDrag(0, 0, 30, 0);
    viewport.value = { ...viewport.value, panX: first.panX, panY: first.panY };
    const afterFirst = first.panX;
    expect(afterFirst).toBeCloseTo((30 / s) * 2, 5);

    // 第二次手势：按下点换到 (5,5)，位移仍按新起点计算，且基于当前 pan
    const second = api.handleMinimapDrag(5, 5, 25, 5);
    expect(second.panX).toBeCloseTo(afterFirst + (20 / s) * 2, 5);
  });

  test("endMinimapDrag 后重新锚定", () => {
    const nodes = ref([rect("a", 0, 0), rect("b", 200, 0)]);
    const connections = ref<FlowConnection[]>([]);
    const viewport = makeViewport({ panX: 0, panY: 0, zoom: 2 });
    const { api } = withSetup(() => useMinimap(nodes, connections, viewport));

    const s = api.scale.value;
    const first = api.handleMinimapDrag(0, 0, 30, 0);
    viewport.value = { ...viewport.value, panX: first.panX, panY: first.panY };
    api.endMinimapDrag();

    // 同一起点坐标，但因为是新手势，基准换成当前 pan
    viewport.value = { ...viewport.value, panX: 100, panY: 0 };
    const again = api.handleMinimapDrag(0, 0, 30, 0);
    expect(again.panX).toBeCloseTo(100 + (30 / s) * 2, 5);
  });

  test("节点颜色/边框/标签透传并回退默认色", () => {
    const nodes = ref<FlowNode[]>([
      { ...rect("a", 0, 0), color: "#123456", borderColor: "#000", radius: 4, label: "LBL" },
      rect("b", 200, 0),
    ]);
    const connections = ref<FlowConnection[]>([]);
    const viewport = makeViewport();
    const { api } = withSetup(() => useMinimap(nodes, connections, viewport));

    const [na, nb] = api.minimapNodes.value;
    expect(na.color).toBe("#123456");
    expect(na.borderColor).toBe("#000");
    expect(na.radius).toBe(4 * api.scale.value);
    expect(na.label).toBe("LBL");
    expect(nb.color).toBe("var(--yd-flow-chart-primary, #3b82f6)");
    expect(api.config.value.draggable).toBe(true);
  });

  test("自定义配置生效", () => {
    const nodes = ref([rect("a", 0, 0), rect("b", 200, 0)]);
    const connections = ref<FlowConnection[]>([]);
    const viewport = makeViewport();
    const { api } = withSetup(() =>
      useMinimap(nodes, connections, viewport, {
        width: 240,
        height: 180,
        viewportColor: "red",
        nodeColor: "blue",
        draggable: false,
      }),
    );

    expect(api.config.value).toEqual({
      width: 240,
      height: 180,
      viewportColor: "red",
      nodeColor: "blue",
      draggable: false,
    });
    expect(api.scale.value).toBeCloseTo(Math.min(240 / 360, 180 / 80), 5);
  });
});
