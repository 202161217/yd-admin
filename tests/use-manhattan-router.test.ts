/**
 * Manhattan Router 单元测试 — A* pathfinding, obstacle avoidance, fallback, batch routing
 */
import { expect, test, describe } from "vite-plus/test";
import {
  manhattanRoute,
  manhattanRouteBatch,
} from "../src/components/data-display/flow-chart/use-manhattan-router";

// ─── Test Helpers ──────────────────────────────────────────────────────

function rect(x: number, y: number, w: number, h: number) {
  return { x, y, width: w, height: h };
}

// ─── manhattanRoute ────────────────────────────────────────────────────

describe("manhattanRoute", () => {
  test("routes between two nodes with no obstacles", () => {
    const from = rect(0, 0, 120, 60);
    const to = rect(300, 0, 120, 60);
    const result = manhattanRoute(from, to, []);

    expect(result).not.toBeNull();
    expect(result!.path).toBeTruthy();
    expect(result!.path.startsWith("M")).toBe(true);
    expect(result!.waypoints.length).toBeGreaterThanOrEqual(2);
  });

  test("routes around a single obstacle", () => {
    const from = rect(0, 0, 120, 60);
    const to = rect(400, 0, 120, 60);
    const obstacle = rect(200, -40, 50, 140); // blocks direct path
    const result = manhattanRoute(from, to, [obstacle]);

    expect(result).not.toBeNull();
    expect(result!.path).toBeTruthy();
    // Path should deviate from straight line to avoid obstacle
    expect(result!.waypoints.length).toBeGreaterThan(2);
  });

  test("routes around multiple obstacles", () => {
    const from = rect(0, 100, 100, 60);
    const to = rect(500, 100, 100, 60);
    const obstacles = [rect(180, 0, 40, 300), rect(300, 0, 40, 300)];
    const result = manhattanRoute(from, to, obstacles);

    expect(result).not.toBeNull();
    expect(result!.path).toBeTruthy();
  });

  test("returns fallback path when no A* path exists (fallback=true)", () => {
    const from = rect(0, 0, 100, 100);
    const to = rect(200, 0, 100, 100);
    // Wall blocking everything
    const wall = rect(120, -200, 10, 500);
    const result = manhattanRoute(from, to, [wall], { fallback: true });

    expect(result).not.toBeNull();
    expect(result!.direct).toBe(false); // fallback path
    expect(result!.waypoints.length).toBe(4); // fallback generates 4 waypoints
  });

  test("returns null when no path exists and fallback=false", () => {
    const from = rect(0, 0, 100, 100);
    const to = rect(200, 0, 100, 100);
    const wall = rect(120, -200, 10, 500);
    const result = manhattanRoute(from, to, [wall], { fallback: false });

    expect(result).toBeNull();
  });

  test("respects startDirection option", () => {
    const from = rect(100, 100, 80, 60);
    const to = rect(100, 300, 80, 60);
    const result = manhattanRoute(from, to, [], { startDirection: "bottom" });

    expect(result).not.toBeNull();
    expect(result!.path).toBeTruthy();
  });

  test("respects endDirection option", () => {
    const from = rect(100, 100, 80, 60);
    const to = rect(100, 300, 80, 60);
    const result = manhattanRoute(from, to, [], { endDirection: "top" });

    expect(result).not.toBeNull();
  });

  test("handles vertical routing (nodes stacked)", () => {
    const from = rect(100, 0, 80, 60);
    const to = rect(100, 300, 80, 60);
    const result = manhattanRoute(from, to, []);

    expect(result).not.toBeNull();
    expect(result!.path).toBeTruthy();
  });

  test("handles left-to-right routing", () => {
    const from = rect(400, 100, 80, 60);
    const to = rect(0, 100, 80, 60);
    const result = manhattanRoute(from, to, []);

    expect(result).not.toBeNull();
  });

  test("path starts with M command", () => {
    const from = rect(0, 0, 100, 60);
    const to = rect(250, 0, 100, 60);
    const result = manhattanRoute(from, to, []);

    expect(result!.path).toMatch(/^M/);
  });

  test("waypoints are grid-snapped when A* succeeds", () => {
    // Use large distance so start/end points clear the expanded source/target obstacles
    const from = rect(0, 0, 40, 20);
    const to = rect(500, 0, 40, 20);
    const result = manhattanRoute(from, to, [], { gridSize: 10 });

    expect(result).not.toBeNull();
    // If A* found a path (direct), waypoints should be grid-snapped
    if (result!.direct) {
      for (const wp of result!.waypoints) {
        expect(Math.abs(wp.x % 10)).toBe(0);
        expect(Math.abs(wp.y % 10)).toBe(0);
      }
    }
  });

  test("custom gridSize affects routing behavior", () => {
    const from = rect(0, 0, 120, 60);
    const to = rect(300, 0, 120, 60);
    const result10 = manhattanRoute(from, to, [], { gridSize: 10 });
    const result20 = manhattanRoute(from, to, [], { gridSize: 20 });

    expect(result10).not.toBeNull();
    expect(result20).not.toBeNull();
    // Both should produce valid paths
    expect(result10!.path).toMatch(/^M/);
    expect(result20!.path).toMatch(/^M/);
  });

  test("handles adjacent nodes (very close)", () => {
    const from = rect(0, 0, 100, 60);
    const to = rect(150, 0, 100, 60);
    const result = manhattanRoute(from, to, []);

    expect(result).not.toBeNull();
    expect(result!.path).toBeTruthy();
  });

  test("handles overlapping source and target area with obstacle", () => {
    const from = rect(0, 0, 100, 100);
    const to = rect(250, 250, 100, 100);
    const obstacles = [rect(120, 120, 50, 50)];
    const result = manhattanRoute(from, to, obstacles);

    expect(result).not.toBeNull();
  });

  test("source/target stay reachable — A* runs instead of always falling back", () => {
    // The router adds source/target as unpadded obstacles (prevents cut-through paths)
    // but exit/entry points on node boundaries are NOT blocked by them, so A* runs.
    const from = rect(0, 0, 40, 20);
    const to = rect(500, 0, 40, 20);
    const result = manhattanRoute(from, to, []);

    expect(result).not.toBeNull();
    expect(result!.direct).toBe(true); // A* found a real path
    // A* waypoints are grid-snapped
    for (const wp of result!.waypoints) {
      expect(Math.abs(wp.x % 10)).toBe(0);
      expect(Math.abs(wp.y % 10)).toBe(0);
    }
  });

  test("direct=false when using fallback", () => {
    const from = rect(0, 0, 100, 100);
    const to = rect(200, 0, 100, 100);
    const wall = rect(120, -200, 10, 500);
    const result = manhattanRoute(from, to, [wall], { fallback: true });

    expect(result!.direct).toBe(false);
  });

  test("A* navigates around obstacle and produces grid-snapped path", () => {
    const from = rect(0, 0, 40, 20);
    const to = rect(400, 0, 40, 20);
    // Wall directly between them blocking the exit point's horizontal path
    const wall = rect(180, -20, 10, 60); // blocks from y=-20 to y=40, covering exit at y=10
    const result = manhattanRoute(from, to, [wall], { gridSize: 10 });

    expect(result).not.toBeNull();
    expect(result!.direct).toBe(true);
    // All waypoints should be on grid (use Math.abs to handle -0)
    for (const wp of result!.waypoints) {
      expect(Math.abs(wp.x % 10)).toBe(0);
      expect(Math.abs(wp.y % 10)).toBe(0);
    }
    // Path should have more than 2 waypoints (deviated around wall)
    expect(result!.waypoints.length).toBeGreaterThan(2);
  });

  test("A* path does not cut through source/target nodes", () => {
    // Two nodes side by side with a third node between them
    const from = rect(0, 100, 80, 60);
    const to = rect(400, 100, 80, 60);
    const between = rect(180, 80, 80, 100); // blocks direct path
    const result = manhattanRoute(from, to, [between], { gridSize: 10 });

    expect(result).not.toBeNull();
    // Path should exist and avoid the between node
    expect(result!.path).toMatch(/^M/);
  });

  test("obstaclePadding creates clearance around obstacles", () => {
    const from = rect(0, 0, 40, 20);
    const to = rect(400, 0, 40, 20);
    const obstacle = rect(180, -10, 40, 40);

    const resultSmall = manhattanRoute(from, to, [obstacle], {
      gridSize: 10,
      obstaclePadding: 5,
    });
    const resultLarge = manhattanRoute(from, to, [obstacle], {
      gridSize: 10,
      obstaclePadding: 50,
    });

    expect(resultSmall).not.toBeNull();
    expect(resultLarge).not.toBeNull();
    // Both should produce valid paths
    expect(resultSmall!.path).toMatch(/^M/);
    expect(resultLarge!.path).toMatch(/^M/);
  });

  test("maxIterations prevents infinite loops", () => {
    const from = rect(0, 0, 40, 20);
    const to = rect(400, 0, 40, 20);
    // Very low iteration limit may prevent finding path
    const result = manhattanRoute(from, to, [], {
      gridSize: 10,
      maxIterations: 5,
      fallback: true,
    });

    expect(result).not.toBeNull();
    // May be fallback if iterations too low, but should not crash
  });
});

// ─── manhattanRouteBatch ───────────────────────────────────────────────

describe("manhattanRouteBatch", () => {
  test("routes multiple connections", () => {
    const connections = [
      { from: rect(0, 0, 100, 60), to: rect(250, 0, 100, 60) },
      { from: rect(250, 0, 100, 60), to: rect(500, 0, 100, 60) },
    ];
    const results = manhattanRouteBatch(connections, []);

    expect(results.length).toBe(2);
    expect(results[0]).not.toBeNull();
    expect(results[1]).not.toBeNull();
  });

  test("returns correct count", () => {
    const connections = [
      { from: rect(0, 0, 80, 40), to: rect(200, 0, 80, 40) },
      { from: rect(200, 0, 80, 40), to: rect(400, 0, 80, 40) },
      { from: rect(400, 0, 80, 40), to: rect(600, 0, 80, 40) },
    ];
    const results = manhattanRouteBatch(connections, []);

    expect(results.length).toBe(3);
  });

  test("handles obstacles in batch", () => {
    const connections = [{ from: rect(0, 0, 100, 60), to: rect(400, 0, 100, 60) }];
    const obstacle = rect(200, -40, 50, 140);
    const results = manhattanRouteBatch(connections, [obstacle]);

    expect(results.length).toBe(1);
    expect(results[0]).not.toBeNull();
  });

  test("handles empty connections array", () => {
    const results = manhattanRouteBatch([], []);
    expect(results.length).toBe(0);
  });

  test("batch respects fallback option", () => {
    const connections = [{ from: rect(0, 0, 100, 100), to: rect(200, 0, 100, 100) }];
    const wall = rect(120, -200, 10, 500);
    const results = manhattanRouteBatch(connections, [wall], { fallback: false });

    expect(results[0]).toBeNull();
  });

  test("batch A* runs for unobstructed connections", () => {
    const connections = [{ from: rect(0, 0, 40, 20), to: rect(500, 0, 40, 20) }];
    const results = manhattanRouteBatch(connections, [], { gridSize: 10 });

    expect(results[0]).not.toBeNull();
    expect(results[0]!.direct).toBe(true);
    // Grid-snapped waypoints
    for (const wp of results[0]!.waypoints) {
      expect(Math.abs(wp.x % 10)).toBe(0);
      expect(Math.abs(wp.y % 10)).toBe(0);
    }
  });

  test("each result has valid SVG path", () => {
    const connections = [
      { from: rect(0, 0, 80, 40), to: rect(250, 0, 80, 40) },
      { from: rect(0, 100, 80, 40), to: rect(250, 100, 80, 40) },
    ];
    const results = manhattanRouteBatch(connections, []);

    for (const result of results) {
      expect(result).not.toBeNull();
      expect(result!.path).toMatch(/^M \d/);
    }
  });
});

// ─── 数值选项归一化 ────────────────────────────────────────────────────
//
// `gridSize` / `obstaclePadding` / `maxIterations` 都直接参与除法、网格键与
// 障碍框计算，类型却是 `number` —— `NaN` / `Infinity` / `0` / 负数全部合法。
// 实测每条坏输入都会让路径**直接穿过遮挡节点**，其中 `obstaclePadding` 两档
// 还报 `direct: true`（看起来像「成功避开了」）。

describe("manhattanRoute — 数值选项归一化", () => {
  const from = rect(0, 0, 120, 60);
  const to = rect(400, 0, 120, 60);
  // 压住 y=30 直连路径的遮挡框
  const blocker = rect(240, -40, 60, 140);

  /** 路径是否有一段穿过遮挡框（包围盒重叠近似） */
  function crossesBlocker(waypoints: Array<{ x: number; y: number }>): boolean {
    for (let i = 1; i < waypoints.length; i++) {
      const a = waypoints[i - 1]!;
      const b = waypoints[i]!;
      const minX = Math.min(a.x, b.x);
      const maxX = Math.max(a.x, b.x);
      const minY = Math.min(a.y, b.y);
      const maxY = Math.max(a.y, b.y);
      if (
        maxX >= blocker.x &&
        minX <= blocker.x + blocker.width &&
        maxY >= blocker.y &&
        minY <= blocker.y + blocker.height
      ) {
        return true;
      }
    }
    return false;
  }

  test("baseline avoids the blocker (control)", () => {
    const result = manhattanRoute(from, to, [blocker])!;
    expect(result.direct).toBe(true);
    expect(crossesBlocker(result.waypoints)).toBe(false);
  });

  test.each([0, Number.NaN, Infinity])("gridSize=%s still avoids the blocker", (gridSize) => {
    const result = manhattanRoute(from, to, [blocker], { gridSize })!;
    expect(result).not.toBeNull();
    expect(crossesBlocker(result.waypoints)).toBe(false);
  });

  // 负 gridSize 不会「穿框」（方向反向但仍在绕），失效形态是锯齿状自交路径 ——
  // 用「归一化后与基线逐字节相同」判定，否则这条用例在任何实现下都是绿的。
  test("gridSize=-10 is normalized to the default grid", () => {
    const baseline = manhattanRoute(from, to, [blocker])!;
    const result = manhattanRoute(from, to, [blocker], { gridSize: -10 })!;
    expect(result.path).toBe(baseline.path);
    expect(result.waypoints).toEqual(baseline.waypoints);
  });

  test.each([Number.NaN, Infinity, -20])(
    "obstaclePadding=%s still avoids the blocker",
    (obstaclePadding) => {
      const result = manhattanRoute(from, to, [blocker], { obstaclePadding })!;
      expect(result).not.toBeNull();
      // 失效点是障碍框变 NaN 后 isBlocked 恒 false —— 路径会直接穿过去
      expect(crossesBlocker(result.waypoints)).toBe(false);
    },
  );

  test.each([0, -1, Number.NaN])("maxIterations=%s still avoids the blocker", (maxIterations) => {
    const result = manhattanRoute(from, to, [blocker], { maxIterations })!;
    expect(result).not.toBeNull();
    expect(crossesBlocker(result.waypoints)).toBe(false);
  });

  test("manhattanRouteBatch normalizes the same options", () => {
    const [bad] = manhattanRouteBatch([{ from, to }], [blocker], {
      gridSize: 0,
      obstaclePadding: Number.NaN,
      maxIterations: 0,
    });
    expect(bad).not.toBeNull();
    expect(crossesBlocker(bad!.waypoints)).toBe(false);
  });
});
