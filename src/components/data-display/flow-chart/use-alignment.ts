import type { ComputedRef, Ref } from "vue";
import type { FlowNode } from "./types";
import { getNodeWidth, getNodeHeight, getNodeX, getNodeY } from "./utils";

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
      // `|| 120` 兜不住 `Infinity` / 负数：包围盒会被撑到 ±Infinity 或缩成负宽。
      // 坐标同理：`Math.min(0, NaN)` 原样返回 `NaN`，一个坏坐标让整次对齐 emit 出 NaN。
      const w = getNodeWidth(node);
      const h = getNodeHeight(node);
      const x = getNodeX(node);
      const y = getNodeY(node);
      minX = Math.min(minX, x);
      minY = Math.min(minY, y);
      maxX = Math.max(maxX, x + w);
      maxY = Math.max(maxY, y + h);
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
      // `|| 120` 兜不住 `Infinity` / 负数：包围盒会被撑到 ±Infinity 或缩成负宽。
      // 未参与对齐的那一轴也要归一：emit 的载荷是两轴一起送出去的，留原始值等于把坏坐标外泄。
      const w = getNodeWidth(node);
      const h = getNodeHeight(node);
      let newX = getNodeX(node);
      let newY = getNodeY(node);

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
