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
  /** 键盘导航当前高亮的菜单项下标（-1 = 无）；跳过分隔线与禁用项 */
  contextMenuIndex: Ref<number>;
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
    contextMenuIndex.value = -1;
  }

  function handleContextMenuItemClick(item: ContextMenuItem) {
    emit("context-menu", {
      item,
      row: contextMenuState.value.row,
      column: contextMenuState.value.column,
      rowIndex: contextMenuState.value.rowIndex,
    });
    contextMenuState.value.visible = false;
    contextMenuIndex.value = -1;
  }

  function closeContextMenu() {
    contextMenuState.value.visible = false;
    contextMenuIndex.value = -1;
  }

  /** 可交互（非分隔线、未禁用）菜单项在 resolvedMenuItems 中的下标 */
  const interactableIndexes = computed(() =>
    resolvedMenuItems.value.reduce<number[]>((acc, item, i) => {
      if (!item.divider && !item.disabled) acc.push(i);
      return acc;
    }, []),
  );

  function step(delta: 1 | -1) {
    const pool = interactableIndexes.value;
    if (pool.length === 0) return;
    const at = pool.indexOf(contextMenuIndex.value);
    if (at === -1) {
      contextMenuIndex.value = delta === 1 ? pool[0]! : pool[pool.length - 1]!;
    } else {
      const next = at + delta;
      contextMenuIndex.value =
        next < 0 ? pool[pool.length - 1]! : next >= pool.length ? pool[0]! : pool[next]!;
    }
  }

  function handleContextMenuKeydown(event: KeyboardEvent) {
    if (!contextMenuState.value.visible) return;
    switch (event.key) {
      case "Escape":
        event.preventDefault();
        closeContextMenu();
        break;
      case "ArrowDown":
        event.preventDefault();
        step(1);
        break;
      case "ArrowUp":
        event.preventDefault();
        step(-1);
        break;
      case "Home":
        event.preventDefault();
        contextMenuIndex.value = interactableIndexes.value[0] ?? -1;
        break;
      case "End":
        event.preventDefault();
        contextMenuIndex.value =
          interactableIndexes.value[interactableIndexes.value.length - 1] ?? -1;
        break;
      case "Enter":
      case " ": {
        const idx = contextMenuIndex.value;
        const item = resolvedMenuItems.value[idx];
        if (item && !item.divider && !item.disabled) {
          event.preventDefault();
          handleContextMenuItemClick(item);
        }
        break;
      }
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

  const contextMenuIndex = ref(-1);

  return {
    contextMenuState,
    handleContextMenu,
    handleContextMenuItemClick,
    closeContextMenu,
    handleContextMenuKeydown,
    resolvedMenuItems,
    contextMenuIndex,
  };
}
