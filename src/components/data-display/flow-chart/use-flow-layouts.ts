/**
 * useFlowLayouts — YdFlowChart 布局算法分发（自 flow-chart.vue 拆分，P3.6）
 *
 * 职责：布局切换器（tree / dag / circular）的算法选择与位置回传。
 * tree / dag 复用 Sugiyama 分层布局（useLayout），circular 走环形布局。
 */
import type { Ref } from "vue";
import type { FlowNode, FlowConnection } from "./types";

interface FlowLayoutsDeps {
  nodes: Ref<FlowNode[]>;
  connections: Ref<FlowConnection[]>;
  /** Sugiyama 分层布局（tree / dag 共用） */
  applyLayout: (nodes: FlowNode[], connections: FlowConnection[]) => FlowNode[];
  /** 环形布局 */
  runCircularLayout: () => FlowNode[];
  emitPositionChange: (id: string, x: number, y: number) => void;
}

export function useFlowLayouts(deps: FlowLayoutsDeps) {
  /**
   * 切换自动布局算法；布局完成后逐节点回传位置，供父组件更新响应式数据。
   */
  function handleLayoutSwitch(lt: "tree" | "dag" | "circular") {
    let result: FlowNode[] = [];
    switch (lt) {
      case "circular":
        result = deps.runCircularLayout();
        break;
      case "dag":
      case "tree":
      default:
        // Tree and dag re-run the Sugiyama-based layered layout
        result = deps.applyLayout(deps.nodes.value, deps.connections.value);
        break;
    }
    if (result.length > 0) {
      for (const node of result) {
        deps.emitPositionChange(node.id, node.x, node.y);
      }
    }
  }

  return { handleLayoutSwitch };
}
