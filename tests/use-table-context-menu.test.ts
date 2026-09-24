/**
 * useTableContextMenu 测试 — 右键状态、菜单项解析、点击发射与键盘关闭。
 */
import { describe, test, expect, vi } from "vite-plus/test";
import { computed, ref } from "vue";
import { useTableContextMenu } from "../src/composables/use-table-context-menu";
import type { ContextMenuItem } from "../src/components/data-display/table/types";

const STATIC_ITEMS: ContextMenuItem[] = [{ label: "编辑" }, { label: "删除" }];

function setup(
  menuItems:
    | ContextMenuItem[]
    | ((ctx: { row: Record<string, unknown> }) => ContextMenuItem[]) = STATIC_ITEMS,
) {
  const menuConfig = computed(() => (menuItems ? { items: menuItems } : undefined));
  const emit = vi.fn();
  const api = useTableContextMenu({ menuConfig, emit });
  return { api, emit };
}

function rightClick(x = 100, y = 200): MouseEvent {
  const e = new MouseEvent("contextmenu", { clientX: x, clientY: y, cancelable: true });
  return e;
}

describe("useTableContextMenu", () => {
  test("initial state is closed", () => {
    const { api } = setup();
    expect(api.contextMenuState.value.visible).toBe(false);
  });

  test("no-op when menuConfig is undefined", () => {
    const menuConfig = ref(undefined);
    const emit = vi.fn();
    const api = useTableContextMenu({ menuConfig, emit });
    const e = rightClick();
    api.handleContextMenu(e, { key: "r0" });
    expect(api.contextMenuState.value.visible).toBe(false);
  });

  test("opens with event coordinates and row data", () => {
    const { api } = setup();
    const e = rightClick(50, 60);
    api.handleContextMenu(e, { key: "r0" }, undefined, 3);
    expect(e.defaultPrevented).toBe(true);
    expect(api.contextMenuState.value).toEqual(
      expect.objectContaining({ visible: true, x: 50, y: 60, row: { key: "r0" }, rowIndex: 3 }),
    );
  });

  test("menu item click emits context-menu payload and closes", () => {
    const { api, emit } = setup();
    api.handleContextMenu(rightClick(), { key: "r0" }, { title: "name", key: "name" }, 1);
    api.handleContextMenuItemClick({ label: "编辑" });
    expect(emit).toHaveBeenCalledWith("context-menu", {
      item: { label: "编辑" },
      row: { key: "r0" },
      column: { title: "name", key: "name" },
      rowIndex: 1,
    });
    expect(api.contextMenuState.value.visible).toBe(false);
  });

  test("closeContextMenu hides the menu", () => {
    const { api } = setup();
    api.handleContextMenu(rightClick(), { key: "r0" });
    api.closeContextMenu();
    expect(api.contextMenuState.value.visible).toBe(false);
  });

  test("Escape closes only a visible menu", () => {
    const { api } = setup();
    api.handleContextMenu(rightClick(), { key: "r0" });
    api.handleContextMenuKeydown({ key: "Escape" } as KeyboardEvent);
    expect(api.contextMenuState.value.visible).toBe(false);
    api.handleContextMenuKeydown({ key: "Escape" } as KeyboardEvent);
    expect(api.contextMenuState.value.visible).toBe(false);
  });

  test("other keys do not close the menu", () => {
    const { api } = setup();
    api.handleContextMenu(rightClick(), { key: "r0" });
    api.handleContextMenuKeydown({ key: "Enter" } as KeyboardEvent);
    expect(api.contextMenuState.value.visible).toBe(true);
  });

  test("resolvedMenuItems returns the static array", () => {
    const { api } = setup();
    expect(api.resolvedMenuItems.value).toEqual(STATIC_ITEMS);
  });

  test("resolvedMenuItems calls a function with the current row context", () => {
    const fn = vi.fn(() => [{ label: "动态" }]);
    const { api } = setup(fn);
    api.handleContextMenu(rightClick(), { key: "r7" }, { title: "c", key: "c" }, 2);
    expect(api.resolvedMenuItems.value).toEqual([{ label: "动态" }]);
    expect(fn).toHaveBeenCalledWith({
      row: { key: "r7" },
      column: { title: "c", key: "c" },
      rowIndex: 2,
    });
  });
});
