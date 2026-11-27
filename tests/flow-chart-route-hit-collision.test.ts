/**
 * flow-chart 连线「命中检测 / 碰撞检测」对**路由样式与线段方向**的覆盖。
 *
 * 背景：`useOrthogonalRoute` 的 `findConnectionAtPoint` 与 `connectionHasCollision`
 * 都只读 `route.segments`，而 bezier 分支此前只 push `waypoints`、从不填 `segments` ——
 * 于是 bezier 风格的连线既点不中、也永远判「不碰撞」。同时 `segmentIntersectsObstacle`
 * 只认水平/垂直线段，两节点不同高时的斜线（`straight` 风格、bezier 展平后的弦）
 * 一律返回 false，遮挡节点压在线上也检测不到。
 */
import { describe, test, expect } from "vite-plus/test";
import { ref } from "vue";
import { useOrthogonalRoute } from "../src/components/data-display/flow-chart/use-orthogonal-route";
import { useBezierRoute } from "../src/components/data-display/flow-chart/use-bezier-route";
import type { FlowNode, FlowConnection } from "../src/components/data-display/flow-chart/types";

const A: FlowNode = { id: "a", label: "A", type: "rect", x: 0, y: 0 };
const B_SAME_ROW: FlowNode = { id: "b", label: "B", type: "rect", x: 300, y: 0 };
const B_DIAG: FlowNode = { id: "b", label: "B", type: "rect", x: 300, y: 200 };

describe("useOrthogonalRoute — bezier 风格参与命中与碰撞检测", () => {
  test("bezier segments are flattened from the curve, not left empty", () => {
    const nodes = ref<FlowNode[]>([{ ...A }, { ...B_SAME_ROW }]);
    const conns = ref<FlowConnection[]>([{ id: "e1", from: "a", to: "b", style: "bezier" }]);
    const route = useOrthogonalRoute(nodes, conns);

    const r = route.routeData.value[0]!;
    expect(r.path).toBe("M 120 30 C 192 30, 228 30, 300 30");
    expect(r.segments.length).toBeGreaterThan(0);
  });

  test("findConnectionAtPoint hits a bezier connection on the curve", () => {
    const nodes = ref<FlowNode[]>([{ ...A }, { ...B_SAME_ROW }]);
    const conns = ref<FlowConnection[]>([{ id: "e1", from: "a", to: "b", style: "bezier" }]);
    const route = useOrthogonalRoute(nodes, conns);

    // 同高度平直曲线：曲线本身就是 y = 30 的直线
    expect(route.findConnectionAtPoint(210, 30)).toBe("e1");
    // 负对照：偏离曲线 10px 以外不命中
    expect(route.findConnectionAtPoint(210, 45)).toBeNull();
  });

  test("findConnectionAtPoint hits a diagonal bezier at its arc midpoint", () => {
    const nodes = ref<FlowNode[]>([{ ...A }, { ...B_DIAG }]);
    const conns = ref<FlowConnection[]>([{ id: "e1", from: "a", to: "b", style: "bezier" }]);
    const route = useOrthogonalRoute(nodes, conns);

    const r = route.routeData.value[0]!;
    expect(r.path).toBe("M 120 30 C 192 30, 228 230, 300 230");
    // t = 0.5 的曲线点：(210, 130)
    expect(route.findConnectionAtPoint(210, 130)).toBe("e1");
    // 负对照：端点包围盒的远端角点 (300, 30) 离曲线约 200px，不得命中
    expect(route.findConnectionAtPoint(300, 30)).toBeNull();
  });

  test("connectionHasCollision detects an obstacle on a bezier curve", () => {
    const nodes = ref<FlowNode[]>([
      { ...A },
      { ...B_DIAG },
      { id: "c", label: "C", type: "rect", x: 180, y: 110, width: 60, height: 40 },
    ]);
    const conns = ref<FlowConnection[]>([{ id: "e1", from: "a", to: "b", style: "bezier" }]);
    const route = useOrthogonalRoute(nodes, conns);

    expect(route.connectionHasCollision("e1")).toBe(true);
  });

  test("connectionHasCollision stays false for a bezier curve with clear space", () => {
    const nodes = ref<FlowNode[]>([
      { ...A },
      { ...B_DIAG },
      { id: "c", label: "C", type: "rect", x: 900, y: 900, width: 60, height: 40 },
    ]);
    const conns = ref<FlowConnection[]>([{ id: "e1", from: "a", to: "b", style: "bezier" }]);
    const route = useOrthogonalRoute(nodes, conns);

    expect(route.connectionHasCollision("e1")).toBe(false);
  });
});

describe("useOrthogonalRoute — 斜线段参与碰撞检测", () => {
  test("straight style between different rows is a diagonal segment", () => {
    const nodes = ref<FlowNode[]>([{ ...A }, { ...B_DIAG }]);
    const conns = ref<FlowConnection[]>([{ id: "e2", from: "a", to: "b", style: "straight" }]);
    const route = useOrthogonalRoute(nodes, conns);

    expect(route.routeData.value[0]!.path).toBe("M 120 30 L 300 230");
  });

  test("connectionHasCollision detects an obstacle sitting on a diagonal line", () => {
    const nodes = ref<FlowNode[]>([
      { ...A },
      { ...B_DIAG },
      { id: "c", label: "C", type: "rect", x: 160, y: 80, width: 60, height: 40 },
    ]);
    const conns = ref<FlowConnection[]>([{ id: "e2", from: "a", to: "b", style: "straight" }]);
    const route = useOrthogonalRoute(nodes, conns);

    expect(route.connectionHasCollision("e2")).toBe(true);
  });

  test("connectionHasCollision stays false for a clear diagonal line", () => {
    const nodes = ref<FlowNode[]>([
      { ...A },
      { ...B_DIAG },
      { id: "c", label: "C", type: "rect", x: 160, y: 320, width: 60, height: 40 },
    ]);
    const conns = ref<FlowConnection[]>([{ id: "e2", from: "a", to: "b", style: "straight" }]);
    const route = useOrthogonalRoute(nodes, conns);

    // 遮挡节点在斜线下方 150px，包围盒与线段投影不重叠
    expect(route.connectionHasCollision("e2")).toBe(false);
  });
});

describe("useBezierRoute — 命中检测按真实曲线距离判定", () => {
  test("bbox corner far from a diagonal curve is not a hit", () => {
    const nodes = ref<FlowNode[]>([{ ...A }, { ...B_DIAG }]);
    const conns = ref<FlowConnection[]>([{ id: "e1", from: "a", to: "b", style: "bezier" }]);
    const api = useBezierRoute(nodes, conns);

    // (300, 30) 是起终点包围盒的远端角点，离真实曲线约 200px
    expect(api.findConnectionAtPoint(300, 30)).toBeNull();
  });

  test("point on the curve is still a hit", () => {
    const nodes = ref<FlowNode[]>([{ ...A }, { ...B_DIAG }]);
    const conns = ref<FlowConnection[]>([{ id: "e1", from: "a", to: "b", style: "bezier" }]);
    const api = useBezierRoute(nodes, conns);

    expect(api.findConnectionAtPoint(210, 130)).toBe("e1");
  });

  test("flat bezier hits at midpoint but not 20px above", () => {
    const nodes = ref<FlowNode[]>([{ ...A }, { ...B_SAME_ROW }]);
    const conns = ref<FlowConnection[]>([{ id: "e1", from: "a", to: "b", style: "bezier" }]);
    const api = useBezierRoute(nodes, conns);

    expect(api.findConnectionAtPoint(210, 30)).toBe("e1");
    expect(api.findConnectionAtPoint(210, 50)).toBeNull();
  });
});
