/**
 * 右键菜单项类型
 */
export interface ContextMenuItem {
  key?: string;
  label: string;
  icon?: string;
  shortcut?: string;
  disabled?: boolean;
  active?: boolean;
  separator?: boolean;
  children?: ContextMenuItem[];
}
