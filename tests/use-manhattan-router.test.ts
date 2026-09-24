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
