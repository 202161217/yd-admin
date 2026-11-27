import { ref, nextTick, toValue, type MaybeRefOrGetter, type Ref } from "vue";
import type { FlowNode, FlowConnection } from "./types";
import { getNodeWidth, getNodeX, getNodeY, worldToClient, IDENTITY_TRANSFORM } from "./utils";
import type { WorldTransform } from "./utils";

export interface InlineEditState {
  /** Whether editing is active */
  active: boolean;
  /** Type being edited */
  targetType: "node" | "connection" | null;
  /** ID of the item being edited */
  targetId: string | null;
  /** Current edit value */
  value: string;
  /** Position for the input overlay (screen x in px) */
  x: number;
  /** Position for the input overlay (screen y in px) */
  y: number;
  /** Width of the input */
  width: number;
}

export interface UseInlineEditOptions {
  /** Called when edit is confirmed with a changed value */
  onConfirm?: (targetType: "node" | "connection", targetId: string, newValue: string) => void;
  /**
   * 当前 pan/zoom：overlay 以 `position: fixed` 落在视口像素上，
   * 需把世界坐标（节点 x/y）换算到视口坐标。缺省按恒等变换处理（autoFit 亦应显式传 IDENTITY_TRANSFORM）。
   */
  worldTransform?: MaybeRefOrGetter<WorldTransform>;
}

export function useInlineEdit(
  nodes: Ref<FlowNode[]>,
  connections: Ref<FlowConnection[]>,
  options?: UseInlineEditOptions,
) {
  const editState = ref<InlineEditState>({
    active: false,
    targetType: null,
    targetId: null,
    value: "",
    x: 0,
    y: 0,
    width: 160,
  });

  /** 当前生效的 pan/zoom（缺省恒等） */
  function transform(): WorldTransform {
    return toValue(options?.worldTransform) ?? IDENTITY_TRANSFORM;
  }

  function startEditNode(node: FlowNode, svgElement?: SVGSVGElement | null) {
    if (!node) return;
    const w = getNodeWidth(node);
    // `Math.max(40, NaN)` 原样返回 NaN ⇒ 编辑框宽高与定位全失效、输入框落在视口外
    const x = getNodeX(node);
    const y = getNodeY(node);
    let screenX = x;
    let screenY = y;
    let screenWidth = w;
    if (svgElement) {
      const t = transform();
      const corner = worldToClient(svgElement, x, y, t);
      const cornerEnd = worldToClient(svgElement, x + w, y, t);
      screenX = corner.x;
      screenY = corner.y;
      screenWidth = Math.max(40, cornerEnd.x - corner.x);
    }
    editState.value = {
      active: true,
      targetType: "node",
      targetId: node.id,
      value: node.label,
      x: screenX,
      y: screenY,
      width: screenWidth,
    };
    focusInput();
  }

  function startEditConnection(
    conn: FlowConnection,
    labelX: number,
    labelY: number,
    svgElement?: SVGSVGElement | null,
  ) {
    if (!conn) return;
    let screenX = labelX;
    let screenY = labelY;
    if (svgElement) {
      const corner = worldToClient(svgElement, labelX, labelY, transform());
      screenX = corner.x;
      screenY = corner.y;
    }
    editState.value = {
      active: true,
      targetType: "connection",
      targetId: conn.id,
      value: conn.label || "",
      x: screenX - 60,
      y: screenY - 14,
      width: 120,
    };
    focusInput();
  }

  function focusInput() {
    void nextTick(() => {
      const input = document.querySelector(".yd-flow-chart__inline-input") as HTMLInputElement;
      if (input) {
        input.focus();
        input.select();
      }
    });
  }

  function confirmEdit() {
    if (!editState.value.active || !editState.value.targetId || !editState.value.targetType) return;
    const val = editState.value.value.trim();
    const original = getOriginalLabel();
    if (val && val !== original) {
      options?.onConfirm?.(editState.value.targetType, editState.value.targetId, val);
    }
    cancelEdit();
  }

  function cancelEdit() {
    editState.value = {
      active: false,
      targetType: null,
      targetId: null,
      value: "",
      x: 0,
      y: 0,
      width: 160,
    };
  }

  function getOriginalLabel(): string {
    if (!editState.value.targetId || !editState.value.targetType) return "";
    if (editState.value.targetType === "node") {
      return nodes.value.find((n) => n.id === editState.value.targetId)?.label || "";
    }
    return connections.value.find((c) => c.id === editState.value.targetId)?.label || "";
  }

  function handleKeydown(e: KeyboardEvent) {
    if (!editState.value.active) return;
    // ⚠️ 内联编辑框是真实的 `<input>`，中文/日文/韩文输入法用 Enter 确认候选词时
    // 同样派发 `key === "Enter"`。旧写法直接 confirmEdit —— 用户输入 `mingzi`
    // 按 Enter 选词，节点名当场被提交成半截拼音并退出编辑态。
    // `isComposing` 是标准判定；`keyCode === 229` 兜底个别旧版 IME / 浏览器。
    if (e.isComposing || e.keyCode === 229) return;
    if (e.key === "Enter") {
      e.preventDefault();
      confirmEdit();
    } else if (e.key === "Escape") {
      e.preventDefault();
      cancelEdit();
    }
  }

  return {
    editState,
    startEditNode,
    startEditConnection,
    confirmEdit,
    cancelEdit,
    handleKeydown,
  };
}
