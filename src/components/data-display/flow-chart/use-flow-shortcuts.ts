/**
 * useFlowShortcuts — YdFlowChart 快捷键装配（自 flow-chart.vue 拆分，P3.6）
 *
 * 职责：把选择/剪贴板/历史/对齐/分组等图编辑动作装配进 useKeyboardShortcuts
 * 的回调表，并在可编辑态注册对齐 / 成组 / 搜索等运行时快捷键。
 * 本文件只做「动作 → 快捷键」的装配，不实现具体图编辑逻辑。
 */
import { toValue, watch, type MaybeRefOrGetter, type Ref, type ComputedRef } from "vue";
import type { FlowNode, FlowConnection } from "./types";
import { useKeyboardShortcuts } from "./use-keyboard-shortcuts";
import type { useSelection } from "./use-selection";
import type { useClipboard } from "./use-clipboard";
import type { useHistory } from "./use-history";

/** clipboard.cut 的返回与 useClipboard 一致（此处仅透传调用） */
interface FlowShortcutDeps {
  // Props（动作回调与注册时机中读取，一律支持响应式传入：ComputedRef / getter / 字面量）
  readonly: MaybeRefOrGetter<boolean>;
  editable: MaybeRefOrGetter<boolean>;
  copyable: MaybeRefOrGetter<boolean>;
  selection: ReturnType<typeof useSelection>;
  clipboard: ReturnType<typeof useClipboard>;
  history: ReturnType<typeof useHistory>;
  displayNodes: ComputedRef<FlowNode[]>;
  connections: Ref<FlowConnection[]>;
  /** 画布上正在进行连线创建的状态 */
  createConnectionState: { readonly value: { active: boolean; fromNodeId: string | null } };
  cancelCreateConnection: () => void;
  connectionTargetNodeId: Ref<string | null>;
  /** 框选状态（Escape 时取消） */
  selectionBox: Ref<unknown>;
  isSelectionBoxActive: Ref<boolean>;
  handleDeleteSelected: () => void;
  handleUndo: () => void;
  handleRedo: () => void;
  selectAllNodes: () => void;
  alignSelectedNodes: (dir: "left" | "right" | "centerH" | "top" | "bottom" | "centerV") => void;
  handleGroupSelected: () => void;
  handleUngroupSelected: () => void;
  emitPositionChange: (id: string, x: number, y: number) => void;
  t: (key: string, params?: Record<string, unknown>) => string;
}

export function useFlowShortcuts(deps: FlowShortcutDeps) {
  const {
    selection,
    clipboard,
    history,
    displayNodes,
    createConnectionState,
    connectionTargetNodeId,
    selectionBox,
    isSelectionBoxActive,
  } = deps;

  const keyboardShortcuts = useKeyboardShortcuts({
    // getter 而非快照：readonly prop 运行时切换需即时接管全部内置快捷键
    enabled: () => !toValue(deps.readonly),
    callbacks: {
      onSelectAll: deps.selectAllNodes,
      onDuplicate: () => {
        if (!toValue(deps.editable) || !toValue(deps.copyable)) return;
        const selectedIds = [...selection.selectedNodeIds.value];
        if (selectedIds.length > 0) {
          clipboard.copy(selectedIds);
          const newIds = clipboard.paste();
          if (newIds && newIds.length > 0) {
            selection.clearSelection();
            for (const id of newIds) selection.selectNode(id, true);
          }
        }
      },
      onNudge: (dx: number, dy: number) => {
        if (!toValue(deps.editable) || !selection.hasSelection.value) return;
        if (dx === 0 && dy === 0) return;
        history.pushState();
        for (const nodeId of selection.selectedNodeIds.value) {
          const node = displayNodes.value.find((n) => n.id === nodeId);
          if (node) {
            deps.emitPositionChange(node.id, node.x + dx, node.y + dy);
          }
        }
      },
      onUndo: deps.handleUndo,
      onRedo: deps.handleRedo,
      onCopy: () => {
        if (!toValue(deps.copyable)) return;
        const selectedIds = [...selection.selectedNodeIds.value];
        if (selectedIds.length > 0) {
          clipboard.copy(selectedIds);
        }
      },
      onCut: () => {
        if (!toValue(deps.copyable)) return;
        const selectedIds = [...selection.selectedNodeIds.value];
        if (selectedIds.length > 0) {
          clipboard.cut(selectedIds);
          selection.clearSelection();
        }
      },
      onPaste: () => {
        if (!toValue(deps.copyable)) return;
        const newNodeIds = clipboard.paste();
        if (newNodeIds && newNodeIds.length > 0) {
          selection.clearSelection();
          for (const id of newNodeIds) {
            selection.selectNode(id, true);
          }
        }
      },
      onDelete: () => {
        if (!toValue(deps.editable) || !selection.hasSelection.value) return;
        deps.handleDeleteSelected();
      },
      onEscape: () => {
        // Cancel connection creation if active
        if (createConnectionState.value.active) {
          deps.cancelCreateConnection();
          connectionTargetNodeId.value = null;
          return;
        }
        // Cancel rubber band selection if active
        if (isSelectionBoxActive.value) {
          selectionBox.value = null;
          isSelectionBoxActive.value = false;
          return;
        }
        selection.clearSelection();
      },
    },
  });

  // ---- Alignment / group / search shortcuts (registered at runtime) ----
  function registerEditShortcuts(): () => void {
    const alignDirs = [
      ["1", "left", deps.t("flowChart.alignLeft")],
      ["2", "right", deps.t("flowChart.alignRight")],
      ["3", "centerH", deps.t("flowChart.alignCenterH")],
      ["4", "top", deps.t("flowChart.alignTop")],
      ["5", "bottom", deps.t("flowChart.alignBottom")],
      ["6", "centerV", deps.t("flowChart.alignCenterV")],
    ] as const;
    const offs: (() => void)[] = [];
    for (const [key, dir, desc] of alignDirs) {
      offs.push(
        keyboardShortcuts.register({
          key: `align-${dir}`,
          combo: `ctrl+shift+${key}`,
          description: desc,
          handler: () => deps.alignSelectedNodes(dir),
        }),
      );
    }
    offs.push(
      keyboardShortcuts.register({
        key: "group",
        combo: "ctrl+g",
        description: deps.t("flowChart.groupSelected"),
        handler: () => deps.handleGroupSelected(),
      }),
    );
    offs.push(
      keyboardShortcuts.register({
        key: "ungroup",
        combo: "ctrl+shift+g",
        description: deps.t("flowChart.ungroupSelected"),
        handler: () => deps.handleUngroupSelected(),
      }),
    );
    offs.push(
      keyboardShortcuts.register({
        key: "search",
        combo: "ctrl+f",
        description: deps.t("flowChart.searchNodes"),
        handler: () => {
          document
            .querySelector<HTMLElement>(
              ".yd-flow-chart__toolbar-search .yd-flow-chart__toolbar-btn",
            )
            ?.click();
        },
      }),
    );
    return () => {
      for (const off of offs) off();
    };
  }

  // 编辑态运行时切换需即时挂/摘这组快捷键：只在 setup 判一次会让非编辑态挂载后切成可编辑时永久缺失
  let unregisterEditShortcuts: (() => void) | null = null;
  watch(
    () => toValue(deps.editable),
    (editable) => {
      unregisterEditShortcuts?.();
      unregisterEditShortcuts = editable ? registerEditShortcuts() : null;
    },
    { immediate: true },
  );

  return { keyboardShortcuts };
}
