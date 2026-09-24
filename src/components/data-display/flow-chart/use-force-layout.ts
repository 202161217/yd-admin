import { ref, type Ref } from "vue";
import type { FlowNode, FlowConnection, ForceLayoutConfig } from "./types";
import { getNodeWidth, getNodeHeight } from "./utils";

interface ForceNode {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  fx: number | null;
  fy: number | null;
  width: number;
  height: number;
}

interface ForceLink {
  source: string;
  target: string;
}

/**
 * Force-directed layout composable.
 * Implements a simple Barnes-Hut-like force simulation.
 *
 * Usage:
 * 1. Call `runForceLayout()` to compute positions
 * 2. Access `positionedNodes` for the result
 * 3. Call `applyLayout()` to update original node positions
 */
export function useForceLayout(
  nodes: Ref<FlowNode[]>,
  connections: Ref<FlowConnection[]>,
  config?: ForceLayoutConfig,
) {
  const width = config?.width ?? 800;
  const height = config?.height ?? 600;
  const chargeStrength = config?.chargeStrength ?? -300;
  const linkDistance = config?.linkDistance ?? 100;
  const centerGravity = config?.centerGravity ?? 0.1;
  const velocityDecay = config?.velocityDecay ?? 0.4;
  const maxIterations = config?.maxIterations ?? 300;
  const alphaThreshold = config?.alphaThreshold ?? 0.01;

  const positionedNodes = ref<FlowNode[]>([]);
  const isRunning = ref(false);

  /**
   * Run the force simulation and return positioned nodes.
   */
  function runForceLayout(): FlowNode[] {
    if (nodes.value.length === 0) {
      positionedNodes.value = [];
      return [];
    }

    isRunning.value = true;

    // Initialize force nodes from current positions (or center if no positions)
    const forceNodes: ForceNode[] = nodes.value.map((n) => ({
      id: n.id,
      x: n.x || width / 2,
      y: n.y || height / 2,
      vx: 0,
      vy: 0,
      fx: null,
      fy: null,
      width: getNodeWidth(n),
      height: getNodeHeight(n),
    }));

    // Build links
    const nodeIdSet = new Set(forceNodes.map((n) => n.id));
    const links: ForceLink[] = connections.value
      .filter((c) => nodeIdSet.has(c.from) && nodeIdSet.has(c.to))
      .map((c) => ({ source: c.from, target: c.to }));

    const nodeMap = new Map(forceNodes.map((n) => [n.id, n]));

    // Simulation parameters
    let alpha = 1.0;

    // Run simulation
    for (let iter = 0; iter < maxIterations && alpha > alphaThreshold; iter++) {
      alpha *= 0.99; // Cool down

      // Repulsion between all node pairs (Coulomb's law)
      for (let i = 0; i < forceNodes.length; i++) {
        for (let j = i + 1; j < forceNodes.length; j++) {
          const a = forceNodes[i];
          const b = forceNodes[j];
          if (!a || !b) continue;
          let dx = b.x - a.x;
          let dy = b.y - a.y;
          let dist = Math.sqrt(dx * dx + dy * dy);
          if (dist < 1) dist = 1;

          // Add node sizes to distance
          const minDist = (a.width + b.width) / 2 + 20;
          const effectiveDist = Math.max(dist, minDist);

          const force = (chargeStrength * alpha) / (effectiveDist * effectiveDist);
          const fx = (dx / dist) * force;
          const fy = (dy / dist) * force;

          if (a.fx === null) {
            a.vx -= fx;
            a.vy -= fy;
          }
          if (b.fx === null) {
            b.vx += fx;
            b.vy += fy;
          }
        }
      }

      // Attraction along links (Hooke's law)
      for (const link of links) {
        const source = nodeMap.get(link.source);
        const target = nodeMap.get(link.target);
        if (!source || !target) continue;

        let dx = target.x - source.x;
        let dy = target.y - source.y;
        let dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < 1) dist = 1;

        const force = (dist - linkDistance) * alpha * 0.1;
        const fx = (dx / dist) * force;
        const fy = (dy / dist) * force;

        if (source.fx === null) {
          source.vx += fx;
          source.vy += fy;
        }
        if (target.fx === null) {
          target.vx -= fx;
          target.vy -= fy;
        }
      }

      // Center gravity
      for (const node of forceNodes) {
        if (node.fx === null) {
          node.vx += (width / 2 - node.x) * centerGravity * alpha;
          node.vy += (height / 2 - node.y) * centerGravity * alpha;
        }
      }

      // Apply velocities
      for (const node of forceNodes) {
        if (node.fx !== null) {
          node.x = node.fx;
          node.y = node.fy!;
          node.vx = 0;
          node.vy = 0;
        } else {
          node.vx *= velocityDecay;
          node.vy *= velocityDecay;
          node.x += node.vx;
          node.y += node.vy;

          // Boundary constraint
          node.x = Math.max(node.width / 2, Math.min(width - node.width / 2, node.x));
          node.y = Math.max(node.height / 2, Math.min(height - node.height / 2, node.y));
        }
      }
    }

    // Map back to FlowNode positions (top-left corner)
    positionedNodes.value = nodes.value.map((n) => {
      const fn = nodeMap.get(n.id);
      if (!fn) return n;
      return {
        ...n,
        x: fn.x - fn.width / 2,
        y: fn.y - fn.height / 2,
      };
    });

    isRunning.value = false;
    return positionedNodes.value;
  }

  /**
   * Apply force layout to the original nodes array.
   */
  function applyLayout() {
    const result = runForceLayout();
    nodes.value = result;
  }

  return {
    positionedNodes,
    isRunning,
    runForceLayout,
    applyLayout,
  };
}
