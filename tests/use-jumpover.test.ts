/**
 * Jumpover 单元测试 — crossing detection, arc generation, path parsing, computeJumpoverPaths
 */
import { expect, test, describe } from "vite-plus/test";
import type { FlowConnection } from "../src/components/data-display/flow-chart/types";
import {
  detectCrossings,
  generateJumpArc,
  addJumpsToPath,
  parsePathToSegments,
  computeJumpoverPaths,
} from "../src/components/data-display/flow-chart/use-jumpover";

// ─── parsePathToSegments ───────────────────────────────────────────────

describe("parsePathToSegments", () => {
  test("parses simple M and L commands", () => {
    const path = "M 0 0 L 100 0 L 100 100";
    const segments = parsePathToSegments(path);

    expect(segments.length).toBe(2);
    expect(segments[0]).toEqual({ x1: 0, y1: 0, x2: 100, y2: 0 });
    expect(segments[1]).toEqual({ x1: 100, y1: 0, x2: 100, y2: 100 });
  });

  test("parses multi-segment path", () => {
    const path = "M 0 0 L 50 0 L 50 50 L 200 50";
    const segments = parsePathToSegments(path);

    expect(segments.length).toBe(3);
    expect(segments[0]).toEqual({ x1: 0, y1: 0, x2: 50, y2: 0 });
    expect(segments[1]).toEqual({ x1: 50, y1: 0, x2: 50, y2: 50 });
    expect(segments[2]).toEqual({ x1: 50, y1: 50, x2: 200, y2: 50 });
  });

  test("returns empty for single-point path", () => {
    const path = "M 0 0";
    const segments = parsePathToSegments(path);
    expect(segments.length).toBe(0);
  });

  test("returns empty for empty string", () => {
    const segments = parsePathToSegments("");
    expect(segments.length).toBe(0);
  });

  test("curves are flattened into polyline segments", () => {
    const path = "M 0 0 L 100 0 C 50 0 50 100 100 100";
    const segments = parsePathToSegments(path);

    // 直线段保持原样
    expect(segments[0]).toEqual({ x1: 0, y1: 0, x2: 100, y2: 0 });
    // 曲线展平为多段，首尾与曲线端点精确衔接
    expect(segments.length).toBeGreaterThan(2);
    const last = segments[segments.length - 1]!;
    expect(last.x2).toBeCloseTo(100);
    expect(last.y2).toBeCloseTo(100);
    for (let i = 1; i < segments.length; i++) {
      expect(segments[i]!.x1).toBeCloseTo(segments[i - 1]!.x2);
      expect(segments[i]!.y1).toBeCloseTo(segments[i - 1]!.y2);
    }
  });

  test("bezier-only path yields segments (default routing style)", () => {
    const segments = parsePathToSegments("M 10 20 C 60 20 60 80 110 80");
    expect(segments.length).toBeGreaterThan(1);
  });

  test("parses negative and decimal coordinates", () => {
    const segments = parsePathToSegments("M -40.5 -10 L -100.25 60");
    expect(segments.length).toBe(1);
    expect(segments[0]).toEqual({ x1: -40.5, y1: -10, x2: -100.25, y2: 60 });
  });

  test("parses relative commands and implicit repetition", () => {
    // m 起点 → l 相对直线 ×2 → h/v 相对
    const segments = parsePathToSegments("m 10 10 l 20 0 0 20 h 30 v -10");
    expect(segments.length).toBe(4);
    expect(segments[0]).toEqual({ x1: 10, y1: 10, x2: 30, y2: 10 });
    expect(segments[1]).toEqual({ x1: 30, y1: 10, x2: 30, y2: 30 });
    expect(segments[2]).toEqual({ x1: 30, y1: 30, x2: 60, y2: 30 });
    expect(segments[3]).toEqual({ x1: 60, y1: 30, x2: 60, y2: 20 });
  });

  test("zero-length segments are dropped", () => {
    expect(parsePathToSegments("M 5 5 L 5 5 L 15 5").length).toBe(1);
  });

  test("handles decimal coordinates", () => {
    const path = "M 0.5 1.5 L 100.1 200.9";
    const segments = parsePathToSegments(path);
    expect(segments.length).toBe(1);
    expect(segments[0]!.x1).toBeCloseTo(0.5);
    expect(segments[0]!.y1).toBeCloseTo(1.5);
    expect(segments[0]!.x2).toBeCloseTo(100.1);
    expect(segments[0]!.y2).toBeCloseTo(200.9);
  });
});

// ─── detectCrossings ──────────────────────────────────────────────────

describe("detectCrossings", () => {
  test("detects crossing between two perpendicular segments", () => {
    const segA = {
      connectionId: "a",
      segments: [{ x1: 0, y1: 50, x2: 100, y2: 50 }], // horizontal
      jumpover: true as const,
    };
    const segB = {
      connectionId: "b",
      segments: [{ x1: 50, y1: 0, x2: 50, y2: 100 }], // vertical
      jumpover: true as const,
    };

    const crossings = detectCrossings([segA, segB]);

    expect(crossings.get("a")!.length).toBe(1);
    expect(crossings.get("b")!.length).toBe(1);
    expect(crossings.get("a")![0]!.x).toBeCloseTo(50);
    expect(crossings.get("a")![0]!.y).toBeCloseTo(50);
  });

  test("returns empty map for non-crossing segments", () => {
    const segA = {
      connectionId: "a",
      segments: [{ x1: 0, y1: 0, x2: 100, y2: 0 }],
      jumpover: true as const,
    };
    const segB = {
      connectionId: "b",
      segments: [{ x1: 0, y1: 50, x2: 100, y2: 50 }],
      jumpover: true as const,
    };

    const crossings = detectCrossings([segA, segB]);

    expect(crossings.get("a")!.length).toBe(0);
    expect(crossings.get("b")!.length).toBe(0);
  });

  test("records the crossing on both sides regardless of the jumpover flag", () => {
    const segA = {
      connectionId: "a",
      segments: [{ x1: 0, y1: 50, x2: 100, y2: 50 }],
      jumpover: false,
    };
    const segB = {
      connectionId: "b",
      segments: [{ x1: 50, y1: 0, x2: 50, y2: 100 }],
      jumpover: true as const,
    };

    // 交叉是几何属性：两侧都记录，是否画弧由 apply 阶段按 jumpover 过滤
    const crossings = detectCrossings([segA, segB]);
    expect(crossings.get("a")!.length).toBe(1);
    expect(crossings.get("b")!.length).toBe(1);
  });

  test("handles parallel segments (no crossing)", () => {
    const segA = {
      connectionId: "a",
      segments: [{ x1: 0, y1: 0, x2: 100, y2: 0 }],
      jumpover: true as const,
    };
    const segB = {
      connectionId: "b",
      segments: [{ x1: 0, y1: 10, x2: 100, y2: 10 }],
      jumpover: true as const,
    };

    const crossings = detectCrossings([segA, segB]);
    expect(crossings.get("a")!.length).toBe(0);
  });

  test("initializes empty arrays for all connections", () => {
    const segA = {
      connectionId: "a",
      segments: [{ x1: 0, y1: 0, x2: 10, y2: 10 }],
      jumpover: true as const,
    };
    const segB = {
      connectionId: "b",
      segments: [{ x1: 10, y1: 0, x2: 0, y2: 10 }],
      jumpover: true as const,
    };
    const segC = {
      connectionId: "c",
      segments: [{ x1: 5, y1: -10, x2: 5, y2: 20 }],
      jumpover: undefined,
    };

    const crossings = detectCrossings([segA, segB, segC]);
    expect(crossings.has("a")).toBe(true);
    expect(crossings.has("b")).toBe(true);
    expect(crossings.has("c")).toBe(true);
  });

  test("detects multiple crossings in multi-segment paths", () => {
    const segA = {
      connectionId: "a",
      segments: [
        { x1: 0, y1: 25, x2: 100, y2: 25 }, // horizontal at y=25
        { x1: 100, y1: 25, x2: 100, y2: 75 }, // vertical down
        { x1: 100, y1: 75, x2: 200, y2: 75 }, // horizontal at y=75
      ],
      jumpover: true as const,
    };
    const segB = {
      connectionId: "b",
      segments: [
        { x1: 50, y1: 0, x2: 50, y2: 50 }, // crosses segA[0] at (50,25)
        { x1: 150, y1: 50, x2: 150, y2: 100 }, // crosses segA[2] at (150,75)
      ],
      jumpover: true as const,
    };

    const crossings = detectCrossings([segA, segB]);
    // segA has 2 crossings: (50,25) on segment 0, (150,75) on segment 2
    expect(crossings.get("a")!.length).toBe(2);
    expect(crossings.get("b")!.length).toBe(2);
  });
});

// ─── generateJumpArc ──────────────────────────────────────────────────

describe("generateJumpArc", () => {
  test("generates smooth arc path", () => {
    const crossing = { x: 50, y: 50, segmentIndex: 0, t: 0.5 };
    const segment = { x1: 0, y1: 50, x2: 100, y2: 50 };

    const arc = generateJumpArc(crossing, segment, "smooth", 8);

    expect(arc).toMatch(/^M/);
    expect(arc).toContain("C"); // cubic bezier for smooth
  });

  test("generates arc style path", () => {
    const crossing = { x: 50, y: 50, segmentIndex: 0, t: 0.5 };
    const segment = { x1: 0, y1: 50, x2: 100, y2: 50 };

    const arc = generateJumpArc(crossing, segment, "arc", 8);

    expect(arc).toMatch(/^M/);
    expect(arc).toContain("Q"); // quadratic bezier for arc
  });

  test("returns empty string for zero-length segment", () => {
    const crossing = { x: 50, y: 50, segmentIndex: 0, t: 0.5 };
    const segment = { x1: 50, y1: 50, x2: 50, y2: 50 };

    const arc = generateJumpArc(crossing, segment, "smooth", 8);
    expect(arc).toBe("");
  });

  test("default radius is 8", () => {
    const crossing = { x: 50, y: 50, segmentIndex: 0, t: 0.5 };
    const segment = { x1: 0, y1: 50, x2: 100, y2: 50 };

    const arc = generateJumpArc(crossing, segment, "smooth");
    expect(arc).toBeTruthy();
  });

  test("arc endpoints sit on the segment and the bulge is perpendicular", () => {
    const crossing = { x: 50, y: 50, segmentIndex: 0, t: 0.5 };
    // Horizontal segment: the hop must travel along x, bulging off y=50
    const segment = { x1: 0, y1: 50, x2: 100, y2: 50 };
    const arc = generateJumpArc(crossing, segment, "smooth", 10);

    const nums = (arc.match(/-?[\d.]+/g) || []).map(Number);
    // M startX startY C c1x c1y c2x c2y endX endY
    expect(nums).toHaveLength(8);
    const [startX, startY, c1x, c1y, c2x, c2y, endX, endY] = nums as number[];
    expect(startY).toBe(50);
    expect(endY).toBe(50);
    expect(startX).toBeCloseTo(40);
    expect(endX).toBeCloseTo(60);
    // 控制点离开线段，形成鼓包
    expect(c1y).not.toBe(50);
    expect(c2y).not.toBe(50);
    expect(c1x).toBeGreaterThan(startX);
    expect(c2x).toBeLessThan(endX);
  });

  test("clamps the hop inside a short segment instead of overshooting the vertex", () => {
    const crossing = { x: 2, y: 50, segmentIndex: 0, t: 0.4 };
    const segment = { x1: 0, y1: 50, x2: 5, y2: 50 };
    const arc = generateJumpArc(crossing, segment, "smooth", 10);

    const nums = (arc.match(/-?[\d.]+/g) || []).map(Number);
    const [startX, , , , , , endX] = nums as number[];
    expect(startX).toBeGreaterThanOrEqual(0);
    expect(endX).toBeLessThanOrEqual(5);
  });

  test("vertical segments bulge horizontally", () => {
    const crossing = { x: 50, y: 50, segmentIndex: 0, t: 0.5 };
    const arc = generateJumpArc(crossing, { x1: 50, y1: 0, x2: 50, y2: 100 }, "smooth", 10);
    const nums = (arc.match(/-?[\d.]+/g) || []).map(Number);
    expect(nums[1]).toBe(40); // startY
    expect(nums[7]).toBe(60); // endY
    expect(nums[0]).toBe(50); // startX on the line
    expect(nums[2]).not.toBe(50); // control points off the line
  });
});

// ─── addJumpsToPath ───────────────────────────────────────────────────

describe("addJumpsToPath", () => {
  test("returns original path when no crossings", () => {
    const path = "M 0 0 L 100 0 L 100 100";
    const result = addJumpsToPath(path, [], []);
    expect(result).toBe(path);
  });

  test("inserts jump arc at crossing point", () => {
    const path = "M 0 50 L 100 50";
    const crossings = [{ x: 50, y: 50, segmentIndex: 0, t: 0.5 }];
    const segments = [{ x1: 0, y1: 50, x2: 100, y2: 50 }];

    const result = addJumpsToPath(path, crossings, segments, "smooth", 8);

    expect(result).not.toBe(path);
    expect(result).toContain("C");
    // 弧两端落在 42 / 58（交叉点两侧各退半个弧宽），交叉点本身不再走直线
    expect(result).toContain("42");
    expect(result).toContain("58");
    expect(result).not.toMatch(/L 50 50/);
    // 端点保持原路径起止
    expect(result.startsWith("M 0 50")).toBe(true);
    expect(result.endsWith("58 50 L 100 50")).toBe(true);
  });

  test("keeps the full route and never travels backwards", () => {
    const segments = [
      { x1: 0, y1: 25, x2: 100, y2: 25 },
      { x1: 100, y1: 25, x2: 100, y2: 75 },
      { x1: 100, y1: 75, x2: 200, y2: 75 },
    ];
    const crossings = [
      { x: 50, y: 25, segmentIndex: 0, t: 0.5 },
      { x: 150, y: 75, segmentIndex: 2, t: 0.5 },
    ];
    const result = addJumpsToPath("", crossings, segments, "smooth", 8);

    expect(result.startsWith("M 0 25")).toBe(true);
    expect(result.endsWith("L 200 75")).toBe(true);
    expect((result.match(/C /g) || []).length).toBe(2);

    // 顶点 (100,25) → (100,75) 只出现一次，且沿线前进不回折
    const xs = [...result.matchAll(/[MLCQ] ((-?[\d.]+) (-?[\d.]+))/g)].map((m) => Number(m[2]));
    for (let i = 1; i < xs.length; i++) {
      expect(xs[i]).toBeGreaterThanOrEqual(xs[i - 1]! - 1e-6);
    }
    expect(xs).toContain(100);
  });

  test("collapses crossings closer than one hop width", () => {
    const path = "M 0 50 L 100 50";
    const crossings = [
      { x: 50, y: 50, segmentIndex: 0, t: 0.5 },
      { x: 53, y: 50, segmentIndex: 0, t: 0.53 },
    ];
    const segments = [{ x1: 0, y1: 50, x2: 100, y2: 50 }];

    const result = addJumpsToPath(path, crossings, segments, "smooth", 8);
    expect((result.match(/C /g) || []).length).toBe(1);
  });

  test("handles multiple crossings", () => {
    const path = "M 0 50 L 100 50";
    const crossings = [
      { x: 25, y: 50, segmentIndex: 0, t: 0.25 },
      { x: 75, y: 50, segmentIndex: 0, t: 0.75 },
    ];
    const segments = [{ x1: 0, y1: 50, x2: 100, y2: 50 }];

    const result = addJumpsToPath(path, crossings, segments, "smooth", 8);

    expect(result).not.toBe(path);
    // Should contain multiple jump arcs
    const arcCount = (result.match(/C /g) || []).length;
    expect(arcCount).toBe(2);
  });

  test("returns original path for empty segments", () => {
    const path = "M 0 0 L 100 0";
    const crossings = [{ x: 50, y: 0, segmentIndex: 0, t: 0.5 }];
    const result = addJumpsToPath(path, crossings, [], "smooth", 8);
    expect(result).toBe(path);
  });
});

// ─── computeJumpoverPaths ──────────────────────────────────────────────

describe("computeJumpoverPaths", () => {
  test("returns empty map for no crossing connections", () => {
    const connections: FlowConnection[] = [{ id: "a", from: "n1", to: "n2", jumpover: true }];
    const renderData = [{ path: "M 0 0 L 100 0", labelX: 50, labelY: 0, exitX: 0, exitY: 0 }];

    const result = computeJumpoverPaths(connections, renderData);
    expect(result.size).toBe(0); // no crossings = no modified paths
  });

  test("modifies paths for crossing connections with jumpover", () => {
    const connections: FlowConnection[] = [
      { id: "a", from: "n1", to: "n2", jumpover: true },
      { id: "b", from: "n3", to: "n4", jumpover: true },
    ];
    const renderData = [
      { path: "M 0 50 L 100 50", labelX: 50, labelY: 50, exitX: 0, exitY: 50 }, // horizontal
      { path: "M 50 0 L 50 100", labelX: 50, labelY: 50, exitX: 50, exitY: 0 }, // vertical (crosses a)
    ];

    const result = computeJumpoverPaths(connections, renderData);

    expect(result.size).toBeGreaterThan(0);
    // At least one path should be modified
    const modifiedPathA = result.get("a");
    const modifiedPathB = result.get("b");
    expect(modifiedPathA || modifiedPathB).toBeTruthy();
  });

  test("only the jumpover-enabled connection hops, whatever its array order", () => {
    const horizontal = {
      path: "M 0 50 L 100 50",
      labelX: 50,
      labelY: 50,
      exitX: 0,
      exitY: 50,
    };
    const vertical = { path: "M 50 0 L 50 100", labelX: 50, labelY: 50, exitX: 50, exitY: 0 };

    const withFlagFirst: FlowConnection[] = [
      { id: "a", from: "n1", to: "n2", jumpover: true },
      { id: "b", from: "n3", to: "n4" },
    ];
    let result = computeJumpoverPaths(withFlagFirst, [horizontal, vertical]);
    expect(result.size).toBe(1);
    expect(result.has("a")).toBe(true);

    // 开关在后的那条同样要凸起（旧实现在此漏判）
    const withFlagLast: FlowConnection[] = [
      { id: "b", from: "n3", to: "n4" },
      { id: "a", from: "n1", to: "n2", jumpover: "arc" },
    ];
    result = computeJumpoverPaths(withFlagLast, [horizontal, vertical]);
    expect(result.size).toBe(1);
    expect(result.get("a")).toContain("Q");
  });

  test("handles empty connections", () => {
    const result = computeJumpoverPaths([], []);
    expect(result.size).toBe(0);
  });

  test("handles connections with empty renderData gracefully", () => {
    const connections: FlowConnection[] = [{ id: "a", from: "n1", to: "n2", jumpover: true }];
    const result = computeJumpoverPaths(connections, []);
    expect(result.size).toBe(0);
  });
});
