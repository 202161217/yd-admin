import type { FlowConnection } from "./types";

/**
 * A single line segment（跳线检测与路径重建的基本单位）
 */
interface Segment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

/**
 * Crossing point info
 */
interface CrossingPoint {
  /** X coordinate of crossing */
  x: number;
  /** Y coordinate of crossing */
  y: number;
  /** Index of segment in this connection where crossing occurs */
  segmentIndex: number;
  /** Parameter t along the segment (0-1) */
  t: number;
}

/** 曲线展平：按控制多边形长度取样，段数上限避免路径膨胀 */
const FLATTEN_STEP = 8;
const FLATTEN_MAX_STEPS = 16;

const COMMAND_RE = /([MmZzLlHhVvCcSsQqTtAa])([^MmZzLlHhVvCcSsQqTtAa]*)/g;
const NUMBER_RE = /[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/g;

function parseNumbers(args: string): number[] {
  return (args.match(NUMBER_RE) ?? []).map(Number);
}

/** 三次贝塞尔曲线上 t 参数对应的点 */
function cubicPoint(
  p0x: number,
  p0y: number,
  c1x: number,
  c1y: number,
  c2x: number,
  c2y: number,
  p1x: number,
  p1y: number,
  t: number,
): { x: number; y: number } {
  const mt = 1 - t;
  const a = mt * mt * mt;
  const b = 3 * mt * mt * t;
  const c = 3 * mt * t * t;
  const d = t * t * t;
  return {
    x: a * p0x + b * c1x + c * c2x + d * p1x,
    y: a * p0y + b * c1y + c * c2y + d * p1y,
  };
}

/** 二次贝塞尔升为三次（控制点 2/3 法则），统一走曲线展平 */
function quadToCubic(
  p0x: number,
  p0y: number,
  qx: number,
  qy: number,
  p1x: number,
  p1y: number,
): [number, number, number, number] {
  return [
    p0x + (2 / 3) * (qx - p0x),
    p0y + (2 / 3) * (qy - p0y),
    p1x + (2 / 3) * (qx - p1x),
    p1y + (2 / 3) * (qy - p1y),
  ];
}

/**
 * Check if two line segments intersect
 * Returns the intersection point and parameters if they do
 */
function segmentsIntersect(
  a: Segment,
  b: Segment,
): { x: number; y: number; t1: number; t2: number } | null {
  const dx1 = a.x2 - a.x1;
  const dy1 = a.y2 - a.y1;
  const dx2 = b.x2 - b.x1;
  const dy2 = b.y2 - b.y1;

  const cross = dx1 * dy2 - dy1 * dx2;
  if (Math.abs(cross) < 1e-10) {
    return null; // Parallel or coincident
  }

  const t1 = ((b.x1 - a.x1) * dy2 - (b.y1 - a.y1) * dx2) / cross;
  const t2 = ((b.x1 - a.x1) * dy1 - (b.y1 - a.y1) * dx1) / cross;

  // Check if intersection is within both segments (with small tolerance)
  if (t1 >= 0.001 && t1 <= 0.999 && t2 >= 0.001 && t2 <= 0.999) {
    return {
      x: a.x1 + t1 * dx1,
      y: a.y1 + t1 * dy1,
      t1,
      t2,
    };
  }

  return null;
}

/**
 * Detect crossing points between two sets of segments
 * Returns crossing points for each connection.
 *
 * 交叉是两条连线的几何属性，因此两条都记录；是否画跳弧由调用方按 `jumpover` 开关决定
 * （只有开启跳线的那条凸起，避免同一交叉点出现双向弧）。
 */
export function detectCrossings(
  allSegments: Array<{
    connectionId: string;
    segments: Segment[];
    jumpover: boolean | "smooth" | "arc" | undefined;
  }>,
): Map<string, CrossingPoint[]> {
  const crossingsMap = new Map<string, CrossingPoint[]>();

  // Initialize map
  for (const conn of allSegments) {
    crossingsMap.set(conn.connectionId, []);
  }

  // Check each pair of connections
  for (let i = 0; i < allSegments.length; i++) {
    const connA = allSegments[i]!;

    for (let j = i + 1; j < allSegments.length; j++) {
      const connB = allSegments[j]!;

      // Check each pair of segments
      for (let segIdxA = 0; segIdxA < connA.segments.length; segIdxA++) {
        const segA = connA.segments[segIdxA]!;

        for (let segIdxB = 0; segIdxB < connB.segments.length; segIdxB++) {
          const segB = connB.segments[segIdxB]!;

          const intersection = segmentsIntersect(segA, segB);
          if (intersection) {
            const crossingA: CrossingPoint = {
              x: intersection.x,
              y: intersection.y,
              segmentIndex: segIdxA,
              t: intersection.t1,
            };

            const crossingB: CrossingPoint = {
              x: intersection.x,
              y: intersection.y,
              segmentIndex: segIdxB,
              t: intersection.t2,
            };

            crossingsMap.get(connA.connectionId)!.push(crossingA);
            crossingsMap.get(connB.connectionId)!.push(crossingB);
          }
        }
      }
    }
  }

  return crossingsMap;
}

/**
 * Jump 几何：交叉点沿线段的起止位置。
 * 端点沿线段（切线）偏移而不是沿法线，保证弧的两端落在被跨越的线上；
 * 半宽夹到线段长度内，避免交叉点靠近顶点时弧越界到相邻段。
 */
function jumpSpan(segment: Segment, crossing: CrossingPoint, radius: number) {
  const dx = segment.x2 - segment.x1;
  const dy = segment.y2 - segment.y1;
  const len = Math.hypot(dx, dy);
  if (len === 0) return null;

  const ux = dx / len;
  const uy = dy / len;
  const halfWidth = Math.min(radius, len / 2);
  const center = crossing.t * len;
  const startDist = Math.max(0, Math.min(len, center - halfWidth));
  const endDist = Math.max(0, Math.min(len, center + halfWidth));

  return {
    len,
    // 法线：弧的鼓起方向
    nx: -uy,
    ny: ux,
    ux,
    uy,
    halfWidth,
    startDist,
    endDist,
    startX: segment.x1 + ux * startDist,
    startY: segment.y1 + uy * startDist,
    endX: segment.x1 + ux * endDist,
    endY: segment.y1 + uy * endDist,
  };
}

/**
 * Generate a jump arc SVG path at a crossing point
 * 弧的两端落在线段上，鼓包垂直于线段；返回值自带 `M`（与前一点重合，不产生位移跳变）
 */
export function generateJumpArc(
  crossing: CrossingPoint,
  segment: Segment,
  style: "smooth" | "arc" = "smooth",
  radius: number = 8,
): string {
  const span = jumpSpan(segment, crossing, radius);
  if (!span) return "";

  const { startX, startY, endX, endY, ux, uy, nx, ny, halfWidth } = span;
  const bulge = radius * (style === "arc" ? 2 : 1.5);
  // 控制点沿线方向退让半个弧宽，使弧与线段相切进出（避免尖角）
  const inset = halfWidth * 0.4;

  if (style === "arc") {
    const cpX = (startX + endX) / 2 + nx * bulge;
    const cpY = (startY + endY) / 2 + ny * bulge;
    return `M ${startX} ${startY} Q ${cpX} ${cpY} ${endX} ${endY}`;
  }

  const cp1X = startX + ux * inset + nx * bulge;
  const cp1Y = startY + uy * inset + ny * bulge;
  const cp2X = endX - ux * inset + nx * bulge;
  const cp2Y = endY - uy * inset + ny * bulge;

  return `M ${startX} ${startY} C ${cp1X} ${cp1Y} ${cp2X} ${cp2Y} ${endX} ${endY}`;
}

/**
 * Modify a path to include jump arcs at crossing points
 *
 * 重建整条折线（而不是只写被跨越的那一段），按沿路径的行进距离排序插入弧，
 * 并抑制间距小于一个弧宽的交叉点，避免弧互相重叠。
 */
export function addJumpsToPath(
  originalPath: string,
  crossings: CrossingPoint[],
  segments: Segment[],
  style: "smooth" | "arc" = "smooth",
  radius: number = 8,
): string {
  if (crossings.length === 0 || segments.length === 0) {
    return originalPath;
  }

  // 累计长度：crossing 的 (segmentIndex, t) → 沿路径距离
  const lengths = segments.map((s) => Math.hypot(s.x2 - s.x1, s.y2 - s.y1));
  const cumulative: number[] = [];
  let total = 0;
  for (const len of lengths) {
    cumulative.push(total);
    total += len;
  }
  const distanceOf = (c: CrossingPoint) =>
    c.segmentIndex >= 0 && c.segmentIndex < segments.length
      ? cumulative[c.segmentIndex]! + c.t * lengths[c.segmentIndex]!
      : Number.NaN;

  const minGap = radius * 2;
  const kept: Array<{ crossing: CrossingPoint; distance: number }> = [];
  for (const crossing of [...crossings].sort((a, b) => distanceOf(a) - distanceOf(b))) {
    const distance = distanceOf(crossing);
    if (!Number.isFinite(distance)) continue;
    const prev = kept[kept.length - 1];
    if (prev && distance - prev.distance < minGap) continue;
    kept.push({ crossing, distance });
  }
  if (kept.length === 0) return originalPath;

  const parts: string[] = [`M ${segments[0]!.x1} ${segments[0]!.y1}`];
  let currentSegment = 0;
  let currentDist = 0;

  /** 从当前位置沿折线走到 (segmentIndex, distWithinSegment) */
  function emitUpTo(segmentIndex: number, distWithinSegment: number) {
    while (currentSegment < segmentIndex) {
      const s = segments[currentSegment]!;
      parts.push(`L ${s.x2} ${s.y2}`);
      currentSegment++;
      currentDist = 0;
    }
    if (distWithinSegment > currentDist) {
      const s = segments[currentSegment]!;
      const len = lengths[currentSegment]!;
      const ratio = len > 0 ? Math.min(1, distWithinSegment / len) : 0;
      parts.push(`L ${s.x1 + (s.x2 - s.x1) * ratio} ${s.y1 + (s.y2 - s.y1) * ratio}`);
      currentDist = distWithinSegment;
    }
  }

  for (const { crossing } of kept) {
    const segment = segments[crossing.segmentIndex]!;
    const span = jumpSpan(segment, crossing, radius);
    if (!span) continue;

    emitUpTo(crossing.segmentIndex, span.startDist);
    parts.push(generateJumpArc(crossing, segment, style, radius));
    // 弧自带终点（落在同一线段上），从弧末继续
    currentDist = span.endDist;
  }

  emitUpTo(segments.length - 1, lengths[lengths.length - 1]!);

  return parts.join(" ");
}

/**
 * Parse an SVG path string into segments
 *
 * 支持 M/L/H/V/Z（绝对 + 相对）、负坐标与科学计数法；C/S/Q/T 曲线按控制多边形长度
 * 展平为折线——默认 bezier 路由产出的是 `M … C …`，不展平则一条交叉也检测不到。
 * 无法归属的命令（如 A）整体跳过，避免其参数被误读成坐标。
 */
export function parsePathToSegments(path: string): Segment[] {
  const segments: Segment[] = [];
  if (!path) return segments;

  const push = (x1: number, y1: number, x2: number, y2: number) => {
    if (x1 !== x2 || y1 !== y2) segments.push({ x1, y1, x2, y2 });
  };
  const flattenCubic = (
    p0x: number,
    p0y: number,
    c1x: number,
    c1y: number,
    c2x: number,
    c2y: number,
    p1x: number,
    p1y: number,
  ) => {
    const polygon =
      Math.hypot(c1x - p0x, c1y - p0y) +
      Math.hypot(c2x - c1x, c2y - c1y) +
      Math.hypot(p1x - c2x, p1y - c2y);
    const steps = Math.max(2, Math.min(FLATTEN_MAX_STEPS, Math.ceil(polygon / FLATTEN_STEP)));
    let px = p0x;
    let py = p0y;
    for (let i = 1; i <= steps; i++) {
      const pt = cubicPoint(p0x, p0y, c1x, c1y, c2x, c2y, p1x, p1y, i / steps);
      push(px, py, pt.x, pt.y);
      px = pt.x;
      py = pt.y;
    }
  };

  let cx = 0;
  let cy = 0;
  let subpathX = 0;
  let subpathY = 0;
  // S/T 需要上一段曲线的最后一个控制点做反射
  let lastC2x = 0;
  let lastC2y = 0;
  let prevCurve: "none" | "cubic" | "quad" = "none";

  for (const match of path.matchAll(COMMAND_RE)) {
    const command = match[1]!;
    const nums = parseNumbers(match[2] ?? "");
    const relative = command === command.toLowerCase();
    const kind = command.toUpperCase();
    // 相对命令的每一组参数都以上一组参数到达的点为基准，须在循环内逐组取
    let bx = 0;
    let by = 0;
    const nextBase = () => {
      bx = relative ? cx : 0;
      by = relative ? cy : 0;
    };

    switch (kind) {
      case "M": {
        let moved = false;
        for (let i = 0; i + 1 < nums.length; i += 2) {
          nextBase();
          const x = bx + nums[i]!;
          const y = by + nums[i + 1]!;
          if (!moved) {
            cx = x;
            cy = y;
            subpathX = x;
            subpathY = y;
            moved = true;
          } else {
            // 多余的 M 参数按规范视为隐式 L
            push(cx, cy, x, y);
            cx = x;
            cy = y;
          }
        }
        prevCurve = "none";
        break;
      }
      case "L": {
        for (let i = 0; i + 1 < nums.length; i += 2) {
          nextBase();
          const x = bx + nums[i]!;
          const y = by + nums[i + 1]!;
          push(cx, cy, x, y);
          cx = x;
          cy = y;
        }
        prevCurve = "none";
        break;
      }
      case "H": {
        for (const n of nums) {
          nextBase();
          const x = bx + n;
          push(cx, cy, x, cy);
          cx = x;
        }
        prevCurve = "none";
        break;
      }
      case "V": {
        for (const n of nums) {
          nextBase();
          const y = by + n;
          push(cx, cy, cx, y);
          cy = y;
        }
        prevCurve = "none";
        break;
      }
      case "Z": {
        push(cx, cy, subpathX, subpathY);
        cx = subpathX;
        cy = subpathY;
        prevCurve = "none";
        break;
      }
      case "C": {
        for (let i = 0; i + 5 < nums.length; i += 6) {
          nextBase();
          const c1x = bx + nums[i]!;
          const c1y = by + nums[i + 1]!;
          const c2x = bx + nums[i + 2]!;
          const c2y = by + nums[i + 3]!;
          const x = bx + nums[i + 4]!;
          const y = by + nums[i + 5]!;
          flattenCubic(cx, cy, c1x, c1y, c2x, c2y, x, y);
          lastC2x = c2x;
          lastC2y = c2y;
          cx = x;
          cy = y;
        }
        prevCurve = "cubic";
        break;
      }
      case "S": {
        for (let i = 0; i + 3 < nums.length; i += 4) {
          nextBase();
          const reflect = prevCurve === "cubic" || prevCurve === "quad";
          const c1x = reflect ? 2 * cx - lastC2x : cx;
          const c1y = reflect ? 2 * cy - lastC2y : cy;
          const c2x = bx + nums[i]!;
          const c2y = by + nums[i + 1]!;
          const x = bx + nums[i + 2]!;
          const y = by + nums[i + 3]!;
          flattenCubic(cx, cy, c1x, c1y, c2x, c2y, x, y);
          lastC2x = c2x;
          lastC2y = c2y;
          cx = x;
          cy = y;
        }
        prevCurve = "cubic";
        break;
      }
      case "Q": {
        for (let i = 0; i + 3 < nums.length; i += 4) {
          nextBase();
          const qx = bx + nums[i]!;
          const qy = by + nums[i + 1]!;
          const x = bx + nums[i + 2]!;
          const y = by + nums[i + 3]!;
          const [c1x, c1y, c2x, c2y] = quadToCubic(cx, cy, qx, qy, x, y);
          flattenCubic(cx, cy, c1x, c1y, c2x, c2y, x, y);
          lastC2x = qx;
          lastC2y = qy;
          cx = x;
          cy = y;
        }
        prevCurve = "quad";
        break;
      }
      case "T": {
        for (let i = 0; i + 1 < nums.length; i += 2) {
          nextBase();
          const reflect = prevCurve === "cubic" || prevCurve === "quad";
          const qx = reflect ? 2 * cx - lastC2x : cx;
          const qy = reflect ? 2 * cy - lastC2y : cy;
          const x = bx + nums[i]!;
          const y = by + nums[i + 1]!;
          const [c1x, c1y, c2x, c2y] = quadToCubic(cx, cy, qx, qy, x, y);
          flattenCubic(cx, cy, c1x, c1y, c2x, c2y, x, y);
          lastC2x = qx;
          lastC2y = qy;
          cx = x;
          cy = y;
        }
        prevCurve = "quad";
        break;
      }
      default:
        // A（椭圆弧）等命令不参与跳线检测：整体跳过，当前点不前移
        prevCurve = "none";
        break;
    }
  }

  return segments;
}

/**
 * Create jumpover data for all connections
 * Returns modified paths with jump arcs
 */
export function computeJumpoverPaths(
  connections: FlowConnection[],
  renderData: Array<{
    path: string;
    labelX: number;
    labelY: number;
    exitX: number;
    exitY: number;
  }>,
): Map<string, string> {
  const modifiedPaths = new Map<string, string>();

  // Build segments for each connection
  const connectionSegments = connections.map((conn, i) => ({
    connectionId: conn.id,
    segments: parsePathToSegments(renderData[i]?.path || ""),
    jumpover: conn.jumpover,
  }));

  // Detect crossings
  const crossingsMap = detectCrossings(connectionSegments);

  // Modify paths for connections with jumpover
  for (const [index, conn] of connections.entries()) {
    // 只有开启跳线的连线凸起，被跨的那条保持原样
    if (!conn.jumpover) continue;

    const crossings = crossingsMap.get(conn.id) || [];
    if (crossings.length === 0) continue;

    const render = renderData[index];
    const connData = connectionSegments[index];
    if (!render?.path || !connData || connData.segments.length === 0) continue;

    const style = conn.jumpover === true ? "smooth" : conn.jumpover;
    const modifiedPath = addJumpsToPath(render.path, crossings, connData.segments, style, 8);

    modifiedPaths.set(conn.id, modifiedPath);
  }

  return modifiedPaths;
}
