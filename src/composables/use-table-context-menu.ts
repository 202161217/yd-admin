import { computed, type ComputedRef, ref, type Ref } from "vue";
import type { Column, ContextMenuItem, MenuConfig } from "../components/data-display/table/types";
import type { TableRow } from "../types";

export interface UseTableContextMenuOptions {
  menuConfig: ComputedRef<MenuConfig | undefined>;
  emit: (event: string, ...args: unknown[]) => void;
}

interface ContextMenuState {
  visible: boolean;
  x: number;
  y: number;
  row: TableRow;
  column?: Column;
  rowIndex: number;
}

export interface UseTableContextMenuReturn {
  contextMenuState: Ref<ContextMenuState>;
  handleContextMenu: (event: MouseEvent, row: TableRow, column?: Column, rowIndex?: number) => void;
  handleContextMenuItemClick: (item: ContextMenuItem) => void;
  closeContextMenu: () => void;
  handleContextMenuKeydown: (event: KeyboardEvent) => void;
  resolvedMenuItems: ComputedRef<ContextMenuItem[]>;
}

export function useTableContextMenu(
  options: UseTableContextMenuOptions,
): UseTableContextMenuReturn {
  const { menuConfig, emit } = options;

  const contextMenuState = ref<{
    visible: boolean;
    x: number;
    y: number;
    row: TableRow;
    column?: Column;
    rowIndex: number;
  }>({ visible: false, x: 0, y: 0, row: {}, rowIndex: 0 });

  function handleContextMenu(event: MouseEvent, row: TableRow, column?: Column, rowIndex?: number) {
    if (!menuConfig.value) return;
    event.preventDefault();
    event.stopPropagation();
    contextMenuState.value = {
      visible: true,
      x: event.clientX,
      y: event.clientY,
      row,
      column,
      rowIndex: rowIndex ?? 0,
    };
  }

  function handleContextMenuItemClick(item: ContextMenuItem) {
    emit("context-menu", {
      item,
      row: contextMenuState.value.row,
      column: contextMenuState.value.column,
      rowIndex: contextMenuState.value.rowIndex,
    });
    contextMenuState.value.visible = false;
  }

  function closeContextMenu() {
    contextMenuState.value.visible = false;
  }

  function handleContextMenuKeydown(event: KeyboardEvent) {
    if (event.key === "Escape" && contextMenuState.value.visible) {
      contextMenuState.value.visible = false;
    }
  }

  const resolvedMenuItems = computed<ContextMenuItem[]>(() => {
    if (!menuConfig.value) return [];
    const items = menuConfig.value.items;
    if (typeof items === "function") {
      return items({
        row: contextMenuState.value.row,
        column: contextMenuState.value.column,
        rowIndex: contextMenuState.value.rowIndex,
      });
    }
    return items;
  });

  return {
    contextMenuState,
    handleContextMenu,
    handleContextMenuItemClick,
    closeContextMenu,
    handleContextMenuKeydown,
    resolvedMenuItems,
  };
}
