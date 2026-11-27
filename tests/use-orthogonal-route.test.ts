/**
 * use-orthogonal-route 测试 — 正交路由、障碍绕行、样式分支、缓存、命中检测与碰撞检测。
 */
import { describe, test, expect } from "vite-plus/test";
import { ref } from "vue";
import { useOrthogonalRoute } from "../src/components/data-display/flow-chart/use-orthogonal-route";
import type { FlowNode, FlowConnection } from "../src/components/data-display/flow-chart/types";

const A: FlowNode = { id: "a", label: "A", type: "rect", x: 0, y: 0 };
const B: FlowNode = { id: "b", label: "B", type: "rect", x: 300, y: 0 };

function makeNodes(): FlowNode[] {
  return [{ ...A }, { ...B }];
}

function makeConns(): FlowConnection[] {
  return [{ id: "c1", from: "a", to: "b" }];
}

describe("useOrthogonalRoute — node maps and obstacles", () => {
  test("nodeMap / nodeBounds / obstacles computeds reflect nodes", () => {
    const nodes = ref<FlowNode[]>(makeNodes());
    const conns = ref<FlowConnection[]>(makeConns());
    const route = useOrthogonalRoute(nodes, conns);

    expect(route.nodeMap.value.get("a")).toBe(nodes.value[0]);
    expect(route.nodeMap.value.size).toBe(2);

    const bounds = route.nodeBounds.value.get("b");
    expect(bounds).toEqual({ id: "b", x: 300, y: 0, width: 120, height: 60, cx: 360, cy: 30 });

    const obstacles = route.obstacles.value;
    expect(obstacles).toHaveLength(2);
    expect(obstacles[0]).toEqual({ x: -8, y: -8, width: 136, height: 76, padding: 8 });
  });

  test("obstaclePadding option is applied to obstacles", () => {
    const nodes = ref<FlowNode[]>(makeNodes());
    const conns = ref<FlowConnection[]>(makeConns());
    const route = useOrthogonalRoute(nodes, conns, {
      obstaclePadding: 20,
      defaultStyle: "straight",
    });
    expect(route.obstacles.value[0]).toEqual({
      x: -20,
      y: -20,
      width: 160,
      height: 100,
      padding: 20,
    });
  });

  test("circle nodes use radius * 2 for bounds", () => {
    const nodes = ref<FlowNode[]>([{ id: "a", label: "A", type: "circle", x: 0, y: 0 }]);
    const conns = ref<FlowConnection[]>([]);
    const route = useOrthogonalRoute(nodes, conns);
    expect(route.nodeBounds.value.get("a")).toMatchObject({
      width: 60,
      height: 60,
      cx: 30,
      cy: 30,
    });
  });
});

describe("useOrthogonalRoute — routeData styles", () => {
  test("default orthogonal style produces 3-segment path", () => {
    const nodes = ref<FlowNode[]>(makeNodes());
    const conns = ref<FlowConnection[]>(makeConns());
    const route = useOrthogonalRoute(nodes, conns);

    const data = route.routeData.value;
    expect(data).toHaveLength(1);
    const r = data[0];
    expect(r!.path).toMatch(/^M 120 30/);
    expect(r!.path).toContain("L 300 30");
    expect(r!.segments).toHaveLength(3);
    expect(r!.exitX).toBe(120);
    expect(r!.exitY).toBe(30);
    expect(r!.entryX).toBe(300);
    expect(r!.entryY).toBe(30);
    expect(r!.labelX).toBe(210);
    expect(r!.labelY).toBe(20);
    expect(r!.waypoints).toHaveLength(4);
  });

  test("straight style renders a single line segment", () => {
    const nodes = ref<FlowNode[]>(makeNodes());
    const conns = ref<FlowConnection[]>(makeConns());
    const route = useOrthogonalRoute(nodes, conns, { defaultStyle: "straight" });

    const r = route.routeData.value[0];
    expect(r!.path).toBe("M 120 30 L 300 30");
    expect(r!.segments).toHaveLength(1);
    expect(r!.waypoints).toEqual([
      { x: 120, y: 30 },
      { x: 300, y: 30 },
    ]);
  });

  test("explicit connection style overrides default", () => {
    const nodes = ref<FlowNode[]>(makeNodes());
    const conns = ref<FlowConnection[]>([{ id: "c1", from: "a", to: "b", style: "bezier" }]);
    const route = useOrthogonalRoute(nodes, conns, { defaultStyle: "straight" });

    const r = route.routeData.value[0];
    expect(r!.path).toBe("M 120 30 C 192 30, 228 30, 300 30");
    expect(r!.waypoints).toHaveLength(4);
  });

  test("bezier style computes control points for horizontal direction", () => {
    const nodes = ref<FlowNode[]>(makeNodes());
    const conns = ref<FlowConnection[]>([{ id: "c1", from: "a", to: "b", style: "bezier" }]);
    const route = useOrthogonalRoute(nodes, conns);

    const r = route.routeData.value[0];
    expect(r!.path).toBe("M 120 30 C 192 30, 228 30, 300 30");
  });

  test("manhattan style routes through the A* router", () => {
    const nodes = ref<FlowNode[]>(makeNodes());
    const conns = ref<FlowConnection[]>([{ id: "c1", from: "a", to: "b", style: "manhattan" }]);
    const route = useOrthogonalRoute(nodes, conns);

    const r = route.routeData.value[0];
    expect(r!.path.length).toBeGreaterThan(0);
    expect(r!.waypoints.length).toBeGreaterThanOrEqual(2);
    expect(r!.segments.length).toBeGreaterThan(0);
  });

  test("connection referencing a missing node yields empty result", () => {
    const nodes = ref<FlowNode[]>(makeNodes());
    const conns = ref<FlowConnection[]>([
      { id: "c1", from: "a", to: "b" },
      { id: "cMissing", from: "a", to: "nope" },
    ]);
    const route = useOrthogonalRoute(nodes, conns);

    const missing = route.getConnectionRoute("cMissing");
    expect(missing!.path).toBe("");
    expect(missing!.segments).toEqual([]);
    expect(missing!.waypoints).toEqual([]);
  });

  test("branch alternation flips effective direction for second branch", () => {
    const nodes = ref<FlowNode[]>([
      { ...A },
      { ...B },
      { id: "d", label: "D", type: "rect", x: 0, y: 300 },
    ]);
    const conns = ref<FlowConnection[]>([
      { id: "c1", from: "a", to: "b" },
      { id: "c2", from: "a", to: "d" },
    ]);
    const route = useOrthogonalRoute(nodes, conns);

    const [r1, r2] = route.routeData.value;
    expect(r1!.path.length).toBeGreaterThan(0);
    expect(r2!.path.length).toBeGreaterThan(0);
    expect(r1!.path).not.toBe(r2!.path);
    expect(r2!.exitY).toBe(60);
  });
});

describe("useOrthogonalRoute — path cache", () => {
  test("re-computation reuses cached result for unchanged connection", () => {
    const nodes = ref<FlowNode[]>(makeNodes());
    const conns = ref<FlowConnection[]>(makeConns());
    const route = useOrthogonalRoute(nodes, conns);

    const before = route.getConnectionRoute("c1");
    expect(before).toBeDefined();

    conns.value.push({ id: "c2", from: "b", to: "a" });
    const after = route.getConnectionRoute("c1");
    expect(after).toBe(before);
    expect(route.getConnectionRoute("c2")).toBeDefined();
  });

  test("cache eviction keeps memory bounded under 500+ connections", () => {
    const nodes = ref<FlowNode[]>(makeNodes());
    const conns = ref<FlowConnection[]>(
      Array.from({ length: 501 }, (_, i) => ({ id: `c${i}`, from: "a", to: "b" })),
    );
    const route = useOrthogonalRoute(nodes, conns);

    expect(route.routeData.value).toHaveLength(501);
    expect(route.getConnectionRoute("c500")).toBeDefined();
    expect(route.getConnectionRoute("c0")).toBeDefined();
  });
});

describe("useOrthogonalRoute — generatePath", () => {
  test("generates a single path with each style", () => {
    const nodes = ref<FlowNode[]>(makeNodes());
    const conns = ref<FlowConnection[]>([]);
    const route = useOrthogonalRoute(nodes, conns);

    const from = nodes.value[0];
    const to = nodes.value[1];

    const ortho = route.generatePath(from, to, "orthogonal");
    expect(ortho.path).toMatch(/^M 120 30/);
    expect(ortho.segments).toHaveLength(3);

    const straight = route.generatePath(from, to, "straight");
    expect(straight.path).toBe("M 120 30 L 300 30");

    const manhattan = route.generatePath(from, to, "manhattan");
    expect(manhattan.path.length).toBeGreaterThan(0);

    const bezier = route.generatePath(from, to, "bezier");
    expect(bezier.path).toBe("M 120 30 C 192 30, 228 30, 300 30");

    const bezierVertical = route.generatePath(to, from, "bezier");
    expect(bezierVertical.path).toBe("M 300 30 C 228 30, 192 30, 120 30");
  });

  test("generatePath uses default style when style omitted", () => {
    const nodes = ref<FlowNode[]>(makeNodes());
    const conns = ref<FlowConnection[]>([]);
    const route = useOrthogonalRoute(nodes, conns, { defaultStyle: "straight" });

    const r = route.generatePath(nodes.value[0], nodes.value[1]);
    expect(r.path).toBe("M 120 30 L 300 30");
  });
});

describe("useOrthogonalRoute — rank-aware port selection", () => {
  const rankMap = new Map<string, number>([
    ["a", 0],
    ["b", 1],
  ]);

  test("TB forward edge exits bottom of source, enters top of target", () => {
    const nodes = ref<FlowNode[]>([
      { id: "a", label: "A", type: "rect", x: 0, y: 0 },
      { id: "b", label: "B", type: "rect", x: 200, y: 300 },
    ]);
    const conns = ref<FlowConnection[]>([{ id: "c1", from: "a", to: "b" }]);
    const route = useOrthogonalRoute(nodes, conns, { rankMap, direction: "TB" });

    const r = route.routeData.value[0];
    // 源 a(0,0,120x60) 底边中心 (60,60)；目标 b(200,300) 顶边中心 (260,300)
    expect(r!.exitX).toBe(60);
    expect(r!.exitY).toBe(60);
    expect(r!.entryX).toBe(260);
    expect(r!.entryY).toBe(300);
    expect(r!.segments).toHaveLength(3);
  });

  test("TB reverse edge exits top of source, enters bottom of target", () => {
    const nodes = ref<FlowNode[]>([
      { id: "a", label: "A", type: "rect", x: 0, y: 0 },
      { id: "b", label: "B", type: "rect", x: 200, y: 300 },
    ]);
    const conns = ref<FlowConnection[]>([{ id: "c1", from: "b", to: "a" }]);
    const route = useOrthogonalRoute(nodes, conns, { rankMap, direction: "TB" });

    const r = route.routeData.value[0];
    expect(r!.exitX).toBe(260);
    expect(r!.exitY).toBe(300);
    expect(r!.entryX).toBe(60);
    expect(r!.entryY).toBe(60);
  });

  test("LR forward edge exits right of source, enters left of target", () => {
    const nodes = ref<FlowNode[]>([
      { id: "a", label: "A", type: "rect", x: 0, y: 0 },
      { id: "b", label: "B", type: "rect", x: 300, y: 200 },
    ]);
    const conns = ref<FlowConnection[]>([{ id: "c1", from: "a", to: "b" }]);
    const route = useOrthogonalRoute(nodes, conns, { rankMap, direction: "LR" });

    const r = route.routeData.value[0];
    // a 右边中心 (120,30)；b(300,200) 左边中心 (300,230)
    expect(r!.exitX).toBe(120);
    expect(r!.exitY).toBe(30);
    expect(r!.entryX).toBe(300);
    expect(r!.entryY).toBe(230);
  });

  test("rankMap falls back to geometric ports for same-rank edges", () => {
    const nodes = ref<FlowNode[]>(makeNodes());
    const conns = ref<FlowConnection[]>(makeConns());
    const sameRank = new Map<string, number>([
      ["a", 0],
      ["b", 0],
    ]);
    const route = useOrthogonalRoute(nodes, conns, { rankMap: sameRank, direction: "TB" });

    const r = route.routeData.value[0];
    // 同层 → 退化为几何计算：A(0,0) 右出 B(300,0) 左入
    expect(r!.exitX).toBe(120);
    expect(r!.exitY).toBe(30);
    expect(r!.entryX).toBe(300);
    expect(r!.entryY).toBe(30);
  });
});

describe("useOrthogonalRoute — hit testing", () => {
  test("findConnectionAtPoint hits straight segment midpoint", () => {
    const nodes = ref<FlowNode[]>([
      { ...A },
      { ...B },
      { id: "s", label: "S", type: "rect", x: 500, y: 500 },
    ]);
    const conns = ref<FlowConnection[]>([
      { id: "miss", from: "a", to: "nope", style: "straight" },
      { id: "self", from: "s", to: "s", style: "straight" },
      { id: "ab", from: "a", to: "b", style: "straight" },
    ]);
    const route = useOrthogonalRoute(nodes, conns);

    expect(route.findConnectionAtPoint(210, 30)).toBe("ab");
    expect(route.findConnectionAtPoint(210, 33)).toBe("ab");
    expect(route.findConnectionAtPoint(210, 40)).toBeNull();
    expect(route.findConnectionAtPoint(0, 0)).toBeNull();
  });

  test("findConnectionAtPoint honors threshold and degenerate segments", () => {
    const nodes = ref<FlowNode[]>([
      { ...A },
      { ...B },
      { id: "s", label: "S", type: "rect", x: 500, y: 500 },
    ]);
    const conns = ref<FlowConnection[]>([
      { id: "self", from: "s", to: "s", style: "straight" },
      { id: "ab", from: "a", to: "b", style: "straight" },
    ]);
    const route = useOrthogonalRoute(nodes, conns);

    expect(route.findConnectionAtPoint(560, 560)).toBe("self");
    expect(route.findConnectionAtPoint(560, 562)).toBe("self");
    expect(route.findConnectionAtPoint(210, 36, 10)).toBe("ab");
    expect(route.findConnectionAtPoint(210, 36, 1)).toBeNull();
  });
});

describe("useOrthogonalRoute — collision detection", () => {
  test("connectionHasCollision is false for unknown ids and empty routes", () => {
    const nodes = ref<FlowNode[]>(makeNodes());
    const conns = ref<FlowConnection[]>([
      { id: "c1", from: "a", to: "b" },
      { id: "cMissing", from: "a", to: "nope" },
    ]);
    const route = useOrthogonalRoute(nodes, conns);

    expect(route.connectionHasCollision("nope")).toBe(false);
    expect(route.connectionHasCollision("cMissing")).toBe(false);
  });

  // ⚠️ 这两条用例原先只放 a、b 两个节点就断言「碰撞」，实际固定的是
  // 「端点自身障碍框也算障碍」这个缺陷（出口点落在自己的 padding 边界上，
  // 必然相交）。真正的碰撞必须有第三方节点挡住路径 —— 见下方 c。
  test("connectionHasCollision flags real connections whose route overlaps a node", () => {
    const nodes = ref<FlowNode[]>([
      ...makeNodes(),
      { id: "c", label: "C", type: "rect", x: 180, y: -300, width: 80, height: 700 },
    ]);
    const conns = ref<FlowConnection[]>([{ id: "c1", from: "a", to: "b" }]);
    const route = useOrthogonalRoute(nodes, conns);

    expect(route.connectionHasCollision("c1")).toBe(true);
  });

  test("connectionHasCollision is false when nothing blocks the route", () => {
    const nodes = ref<FlowNode[]>(makeNodes());
    const conns = ref<FlowConnection[]>([{ id: "c1", from: "a", to: "b" }]);
    const route = useOrthogonalRoute(nodes, conns);

    expect(route.connectionHasCollision("c1")).toBe(false);
  });

  test("getCollidingConnections returns only colliding ids", () => {
    const nodes = ref<FlowNode[]>([
      ...makeNodes(),
      { id: "c", label: "C", type: "rect", x: 180, y: -300, width: 80, height: 700 },
    ]);
    const conns = ref<FlowConnection[]>([
      { id: "c1", from: "a", to: "b" },
      { id: "cMissing", from: "a", to: "nope" },
    ]);
    const route = useOrthogonalRoute(nodes, conns);

    expect(route.getCollidingConnections()).toEqual(["c1"]);
  });
});
