import { ref, type Ref } from "vue";
import type { FlowNode } from "./types";
import { getNodeWidth, getNodeHeight, getNodeX, getNodeY } from "./utils";

export interface SnapLine {
  /** 'horizontal' or 'vertical' */
  type: "horizontal" | "vertical";
  /** Position of the snap line (x for vertical, y for horizontal) */
  position: number;
  /** Start of the line */
  start: number;
  /** End of the line */
  end: number;
}

export interface UseSnaplineOptions {
  /** Tolerance in pixels for snapping (default: 5) */
  tolerance?: number;
}

export function useSnapline(nodes: Ref<FlowNode[]>, options?: UseSnaplineOptions) {
  const tolerance = options?.tolerance ?? 5;
  const snapLines = ref<SnapLine[]>([]);

  /**
   * Compute snap lines for a node being dragged.
   * Returns the dx/dy offsets to snap to the nearest alignment.
   *
   * Performance optimizations:
   * - Early termination when exact match (dist=0) is found
   * - Pre-computed target arrays to avoid repeated object access
   * - Single-pass node iteration for both axes
   */
  function computeSnapLines(
    draggingNodeId: string,
    currentX: number,
    currentY: number,
    nodeWidth: number,
    nodeHeight: number,
  ) {
    const lines: SnapLine[] = [];
    let bestDx = 0;
    let bestDy = 0;
    let minDistX = tolerance + 1;
    let minDistY = tolerance + 1;

    // Pre-compute drag snap points
    const draggingCx = currentX + nodeWidth / 2;
    const draggingCy = currentY + nodeHeight / 2;
    const draggingRight = currentX + nodeWidth;
    const draggingBottom = currentY + nodeHeight;

    const snapXs = [draggingCx, currentX, draggingRight];
    const snapYs = [draggingCy, currentY, draggingBottom];

    // Single pass over all nodes
    for (const node of nodes.value) {
      if (node.id === draggingNodeId) continue;

      const w = getNodeWidth(node);
      const h = getNodeHeight(node);
      // 坐标与尺寸同源归一：`node.width || 120` 兜不住 `Infinity`，`node.x` 的 NaN
      // 则让所有 `Math.abs(sx - tx)` 比较恒 false —— 该节点从吸附目标里静默消失。
      const x = getNodeX(node);
      const y = getNodeY(node);
      const cx = x + w / 2;
      const cy = y + h / 2;
      const right = x + w;
      const bottom = y + h;

      // Check vertical alignment (x-axis) — 3 target × 3 snap points
      const targetXs = [cx, x, right];
      for (const tx of targetXs) {
        for (let i = 0; i < 3; i++) {
          const sx = snapXs[i]!;
          const dist = Math.abs(sx - tx);
          if (dist < minDistX) {
            minDistX = dist;
            bestDx = tx - sx;
            if (dist === 0) break; // Exact match — no better possible
          }
        }
        if (minDistX === 0) break;
      }

      // Check horizontal alignment (y-axis) — 3 target × 3 snap points
      const targetYs = [cy, y, bottom];
      for (const ty of targetYs) {
        for (let i = 0; i < 3; i++) {
          const sy = snapYs[i]!;
          const dist = Math.abs(sy - ty);
          if (dist < minDistY) {
            minDistY = dist;
            bestDy = ty - sy;
            if (dist === 0) break;
          }
        }
        if (minDistY === 0) break;
      }

      // Early termination: both axes found exact match
      if (minDistX === 0 && minDistY === 0) break;
    }

    // Apply offsets and generate visual guide lines
    const snappedCx = currentX + bestDx + nodeWidth / 2;
    const snappedCy = currentY + bestDy + nodeHeight / 2;
    const snappedTop = currentY + bestDy;
    const snappedBottom = currentY + bestDy + nodeHeight;
    const snappedLeft = currentX + bestDx;
    const snappedRight = currentX + bestDx + nodeWidth;

    if (minDistX <= tolerance) {
      let minY = snappedTop;
      let maxY = snappedBottom;
      for (const node of nodes.value) {
        if (node.id === draggingNodeId) continue;
        const h = getNodeHeight(node);
        const w = getNodeWidth(node);
        const x = getNodeX(node);
        const y = getNodeY(node);
        const nodeXs = [x + w / 2, x, x + w];
        const snapXFeatures = [snappedCx, snappedLeft, snappedRight];
        for (const nx of nodeXs) {
          for (const sx of snapXFeatures) {
            if (Math.abs(nx - sx) < 1) {
              // `Math.min(x, NaN)` 原样返回 NaN ⇒ 参考线 `y1/y2` 变 NaN 被浏览器丢弃，
              // 用户拖拽时看不到任何对齐提示（且该节点其实已被算进吸附偏移）。
              minY = Math.min(minY, y);
              maxY = Math.max(maxY, y + h);
            }
          }
        }
      }
      lines.push({
        type: "vertical",
        position: snappedCx,
        start: minY - 10,
        end: maxY + 10,
      });
    }

    if (minDistY <= tolerance) {
      let minX = snappedLeft;
      let maxX = snappedRight;
      for (const node of nodes.value) {
        if (node.id === draggingNodeId) continue;
        const h = getNodeHeight(node);
        const w = getNodeWidth(node);
        const x = getNodeX(node);
        const y = getNodeY(node);
        const nodeYs = [y + h / 2, y, y + h];
        const snapYFeatures = [snappedCy, snappedTop, snappedBottom];
        for (const ny of nodeYs) {
          for (const sy of snapYFeatures) {
            if (Math.abs(ny - sy) < 1) {
              minX = Math.min(minX, x);
              maxX = Math.max(maxX, x + w);
            }
          }
        }
      }
      lines.push({
        type: "horizontal",
        position: snappedCy,
        start: minX - 10,
        end: maxX + 10,
      });
    }

    snapLines.value = lines;
    return { dx: bestDx, dy: bestDy, lines };
  }

  function clearSnapLines() {
    snapLines.value = [];
  }

  return {
    snapLines,
    computeSnapLines,
    clearSnapLines,
  };
}
