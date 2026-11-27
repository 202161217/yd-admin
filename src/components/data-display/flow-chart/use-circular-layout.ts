import { ref, type Ref } from "vue";
import type { FlowNode, FlowConnection, CircularLayoutConfig } from "./types";
import { finiteCoord, finiteOr, getNodeWidth, getNodeHeight } from "./utils";

/**
 * Circular/radial layout composable.
 * Arranges nodes in concentric rings based on their distance from root nodes.
 *
 * Usage:
 * 1. Call `runCircularLayout()` to compute positions
 * 2. Access `positionedNodes` for the result
 * 3. Call `applyLayout()` to update original node positions
 */
export function useCircularLayout(
  nodes: Ref<FlowNode[]>,
  connections: Ref<FlowConnection[]>,
  config?: CircularLayoutConfig,
) {
  /**
   * 每次调用时解析，而非在 setup 期快照 —— 原实现 `const radius = config?.radius` 让
   * 消费者后续修改配置对象后再调 `runCircularLayout()` 仍走旧值（实测 radius 100 → 400
   * 输出逐字节相同）。
   *
   * ⚠️ `radius` / `startAngle` 此前完全没有归一：`radius: NaN` 让 `cx` / `cy` 变 `NaN`
   * ⇒ **所有节点坐标 `NaN`**，`flow-chart` 的 `applyPositionChanges` 再把它们写回消费者
   * `v-model`；`Infinity` 同理（`Infinity * Math.cos()` 是 `NaN`）。
   */
  function resolvedConfig() {
    const raw = config ?? {};
    const radius = raw.radius;
    return {
      // 非法半径视为「未配置」→ 回落到自动计算，与 `radius` 省略时同义。
      // 0 / 负数会让整圈塌到圆心，与「没有布局」不可区分，一并归入非法。
      radius:
        typeof radius === "number" && Number.isFinite(radius) && radius > 0 ? radius : undefined,
      startAngle: finiteCoord(raw.startAngle, -Math.PI / 2),
      // 文档承诺「Minimum spacing between nodes」—— 原实现是硬编码 `ARC_SPACING = 100`，
      // 该字段从未被读取（实测配 60 与配 400 输出逐字节相同）。默认值取 100 而非文档
      // 写的 60：让字段生效不应连带改变既有图形的排布（见 AGENTS.md 第一百四十六轮）。
      nodeSpacing: finiteOr(raw.nodeSpacing, 100),
    };
  }

  const positionedNodes = ref<FlowNode[]>([]);

  /**
   * Build adjacency list and find root nodes (no incoming edges).
   */
  function buildGraph() {
    const adj = new Map<string, string[]>();
    const inDegree = new Map<string, number>();

    for (const node of nodes.value) {
      adj.set(node.id, []);
      inDegree.set(node.id, 0);
    }

    for (const conn of connections.value) {
      const existing = adj.get(conn.from);
      if (existing) {
        existing.push(conn.to);
      }
      inDegree.set(conn.to, (inDegree.get(conn.to) ?? 0) + 1);
    }

    const roots = nodes.value.filter((n) => (inDegree.get(n.id) ?? 0) === 0).map((n) => n.id);

    return { adj, roots };
  }

  /**
   * BFS to assign levels (distance from root).
   */
  function assignLevels(adj: Map<string, string[]>, roots: string[]) {
    const levels = new Map<string, number>();
    const queue: string[] = [];

    for (const root of roots) {
      levels.set(root, 0);
      queue.push(root);
    }

    // If no roots (cycle), start from first node
    if (roots.length === 0 && nodes.value.length > 0) {
      const first = nodes.value[0]!;
      levels.set(first.id, 0);
      queue.push(first.id);
    }

    while (queue.length > 0) {
      const current = queue.shift()!;
      const currentLevel = levels.get(current) ?? 0;
      const neighbors = adj.get(current) ?? [];

      for (const neighbor of neighbors) {
        if (!levels.has(neighbor)) {
          levels.set(neighbor, currentLevel + 1);
          queue.push(neighbor);
        }
      }
    }

    // Assign level 0 to any unvisited nodes
    for (const node of nodes.value) {
      if (!levels.has(node.id)) {
        levels.set(node.id, 0);
      }
    }

    return levels;
  }

  /**
   * Run the circular layout.
   */
  function runCircularLayout(): FlowNode[] {
    if (nodes.value.length === 0) {
      positionedNodes.value = [];
      return [];
    }

    const { adj, roots } = buildGraph();
    const levels = assignLevels(adj, roots);
    const { radius, startAngle, nodeSpacing } = resolvedConfig();

    // Group nodes by level
    const levelGroups = new Map<number, FlowNode[]>();
    let maxLevel = 0;

    for (const node of nodes.value) {
      const level = levels.get(node.id) ?? 0;
      maxLevel = Math.max(maxLevel, level);
      const group = levelGroups.get(level) ?? [];
      group.push(node);
      levelGroups.set(level, group);
    }

    // Calculate center
    const centerX = 400;
    const centerY = 300;

    // Calculate ring radii
    const numRings = maxLevel + 1;
    const baseRadius = radius ?? Math.max(centerX, centerY) * 0.8;

    // Per-level radius: proportional to level, but never smaller than the
    // radius needed to fit that level's nodes around the circumference.
    // Without this, multiple level-0 roots would all land at r=0 (center).
    const ringRadii: number[] = [];
    for (let level = 0; level < numRings; level++) {
      const count = levelGroups.get(level)?.length ?? 0;
      const proportional = numRings === 1 ? 0 : (level / (numRings - 1)) * baseRadius;
      const minRadius = count > 1 ? (count * nodeSpacing) / (2 * Math.PI) : 0;
      const prevRadius = level > 0 ? ringRadii[level - 1]! : 0;
      ringRadii.push(Math.max(proportional, minRadius, prevRadius));
    }

    const result: FlowNode[] = [];

    for (let level = 0; level < numRings; level++) {
      const group = levelGroups.get(level) ?? [];
      if (group.length === 0) continue;

      const r = ringRadii[level]!;

      const angleStep = group.length > 0 ? (2 * Math.PI) / group.length : 0;

      for (let i = 0; i < group.length; i++) {
        const node = group[i]!;
        const angle = startAngle + i * angleStep;

        const cx = centerX + r * Math.cos(angle);
        const cy = centerY + r * Math.sin(angle);

        const w = getNodeWidth(node);
        const h = getNodeHeight(node);

        result.push({
          ...node,
          x: cx - w / 2,
          y: cy - h / 2,
        });
      }
    }

    positionedNodes.value = result;
    return result;
  }

  /**
   * Apply circular layout to the original nodes array.
   */
  function applyLayout() {
    const result = runCircularLayout();
    nodes.value = result;
  }

  return {
    positionedNodes,
    runCircularLayout,
    applyLayout,
  };
}
