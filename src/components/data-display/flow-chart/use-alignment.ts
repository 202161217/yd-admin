import type { ComputedRef, Ref } from "vue";
import type { FlowNode } from "./types";

export interface AlignmentCallbacks {
  pushState: () => void;
  emit: (event: "position-change", id: string, x: number, y: number) => void;
}

export type AlignmentDirection = "left" | "right" | "centerH" | "top" | "bottom" | "centerV";

export function useAlignment(
  displayNodes: ComputedRef<FlowNode[]>,
  selectedNodeIds: ComputedRef<Set<string>> | Ref<Set<string>>,
  callbacks: AlignmentCallbacks,
) {
  function alignSelectedNodes(direction: AlignmentDirection) {
    const selectedIds = [...selectedNodeIds.value];
    if (selectedIds.length < 2) return;

    callbacks.pushState();

    const selectedNodes = selectedIds
      .map((id) => displayNodes.value.find((n) => n.id === id))
      .filter((n): n is FlowNode => !!n);

    if (selectedNodes.length < 2) return;

    // Calculate bounding box of all selected nodes
    let minX = Infinity,
      minY = Infinity,
      maxX = -Infinity,
      maxY = -Infinity;
    for (const node of selectedNodes) {
      const w = node.width || 120;
      const h = node.height || 60;
      minX = Math.min(minX, node.x);
      minY = Math.min(minY, node.y);
      maxX = Math.max(maxX, node.x + w);
      maxY = Math.max(maxY, node.y + h);
    }

    // Calculate target position based on alignment direction
    let targetX = 0;
    let targetY = 0;

    switch (direction) {
      case "left":
        targetX = minX;
        break;
      case "right":
        targetX = maxX;
        break;
      case "centerH":
        targetX = (minX + maxX) / 2;
        break;
      case "top":
        targetY = minY;
        break;
      case "bottom":
        targetY = maxY;
        break;
      case "centerV":
        targetY = (minY + maxY) / 2;
        break;
    }

    // Move each node to the target position
    for (const node of selectedNodes) {
      const w = node.width || 120;
      const h = node.height || 60;
      let newX = node.x;
      let newY = node.y;

      switch (direction) {
        case "left":
          newX = targetX;
          break;
        case "right":
          newX = targetX - w;
          break;
        case "centerH":
          newX = targetX - w / 2;
          break;
        case "top":
          newY = targetY;
          break;
        case "bottom":
          newY = targetY - h;
          break;
        case "centerV":
          newY = targetY - h / 2;
          break;
      }

      callbacks.emit("position-change", node.id, newX, newY);
    }
  }

  return {
    alignSelectedNodes,
  };
}
