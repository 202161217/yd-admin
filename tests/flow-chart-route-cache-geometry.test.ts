/**
 * 路由缓存键必须覆盖完整几何 —— 中心点是有损投影。
 *
 * 两处缺陷（第一百一十轮审计，2026-11-24）：
 * - `useBezierRoute` / `useOrthogonalRoute` 的 `getPathKey` 只记 `cx/cy`；
 * - `useOrthogonalRoute` 的避障与碰撞检测未剔除 from/to 自身障碍框。
 */
import { describe, test, expect } from "vite-plus/test";
import { ref } from "vue";
import { useBezierRoute } from "../src/components/data-display/flow-chart/use-bezier-route";
import { useOrthogonalRoute } from "../src/components/data-display/flow-chart/use-orthogonal-route";
import type { FlowNode, FlowConnection } from "../src/components/data-display/flow-chart/types";

function nodesOf(list: FlowNode[]) {
  return ref<FlowNode[]>(list.map((n) => ({ ...n })));
}
function connsOf(from = "a", to = "b") {
  return ref<FlowConnection[]>([{ id: "e1", from, to }]);
}

const A_SMALL: FlowNode = { id: "a", x: 100, y: 100, width: 120, height: 60, label: "A" };
const A_BIG: FlowNode = { id: "a", x: 40, y: 70, width: 240, height: 120, label: "A" };
const B: FlowNode = { id: "b", x: 400, y: 100, width: 120, height: 60, label: "B" };

describe("bezier 路径缓存：中心不变但尺寸变化必须重算", () => {
  test("节点宽高翻倍（中心不变）后出口点跟随新宽度", () => {
    const nodes = nodesOf([A_SMALL, B]);
    const { routeData } = useBezierRoute(nodes, connsOf());

    expect(routeData.value[0]!.path).toBe("M 220 130 C 292 130, 328 130, 400 130");

    nodes.value = nodesOf([A_BIG, B]).value;
    // x=40, width=240 → 出口 280
    expect(routeData.value[0]!.exitX).toBe(280);
    expect(routeData.value[0]!.path).toBe("M 280 130 C 328 130, 352 130, 400 130");
  });

  test("对照：冷实例计算同一几何，结果一致（证明上一断言不是碰巧）", () => {
    const cold = useBezierRoute(nodesOf([A_BIG, B]), connsOf());
    expect(cold.routeData.value[0]!.path).toBe("M 280 130 C 328 130, 352 130, 400 130");
  });
});

describe("orthogonal 路径缓存：障碍位置变化必须重算", () => {
  // 障碍只挡中段（远离两端的出口/入口框），保证「绕得开」是可达状态
  const BLOCKER_AWAY: FlowNode = { id: "c", x: 280, y: -300, width: 60, height: 40, label: "C" };
  const BLOCKER_ON_PATH: FlowNode = { id: "c", x: 280, y: 120, width: 60, height: 40, label: "C" };

  test("第三方节点移入路径后必须绕行", () => {
    const nodes = nodesOf([A_SMALL, B, BLOCKER_AWAY]);
    const { routeData } = useOrthogonalRoute(nodes, connsOf());
    const before = routeData.value[0]!.path;

    nodes.value = nodesOf([A_SMALL, B, BLOCKER_ON_PATH]).value;
    const after = routeData.value[0]!.path;

    // 直穿路径 y=130 会穿过 blocker（112~168）；绕行后必然不同
    expect(after).not.toBe(before);
  });

  test("绕行确实避开障碍：所有线段都不与 blocker 相交", () => {
    const route = useOrthogonalRoute(nodesOf([A_SMALL, B, BLOCKER_ON_PATH]), connsOf());
    const segs = route.routeData.value[0]!.segments;
    const obs = { x: 272, y: 112, width: 76, height: 56 };
    const intersects = segs.some((s) => {
      const minX = Math.min(s.start.x, s.end.x);
      const maxX = Math.max(s.start.x, s.end.x);
      const minY = Math.min(s.start.y, s.end.y);
      const maxY = Math.max(s.start.y, s.end.y);
      return (
        maxX >= obs.x && minX <= obs.x + obs.width && maxY >= obs.y && minY <= obs.y + obs.height
      );
    });
    expect(intersects).toBe(false);
  });

  test("orthogonal 缓存键含完整几何：宽高变化后出口点跟随", () => {
    const nodes = nodesOf([A_SMALL, B]);
    const { routeData } = useOrthogonalRoute(nodes, connsOf());
    expect(routeData.value[0]!.exitX).toBe(220);

    nodes.value = nodesOf([A_BIG, B]).value;
    expect(routeData.value[0]!.exitX).toBe(280);
  });
});

describe("orthogonal 碰撞检测：端点自身的障碍框不算碰撞", () => {
  test("两节点相距 300px、中间无遮挡 → 无碰撞", () => {
    const route = useOrthogonalRoute(nodesOf([A_SMALL, B]), connsOf());
    expect(route.connectionHasCollision("e1")).toBe(false);
    expect(route.getCollidingConnections()).toEqual([]);
  });

  test("第三方节点确实压在路径上 → 报碰撞", () => {
    const route = useOrthogonalRoute(
      nodesOf([A_SMALL, B, { id: "c", x: 200, y: 120, width: 100, height: 40, label: "C" }]),
      connsOf(),
    );
    expect(route.connectionHasCollision("e1")).toBe(true);
    expect(route.getCollidingConnections()).toEqual(["e1"]);
  });

  test("对照：遮挡节点远离路径 → 无碰撞", () => {
    const route = useOrthogonalRoute(
      nodesOf([A_SMALL, B, { id: "c", x: 200, y: -400, width: 100, height: 40, label: "C" }]),
      connsOf(),
    );
    expect(route.connectionHasCollision("e1")).toBe(false);
  });
});
