/**
 * 右键菜单项类型
 *
 * ⚠️ `label` 用 `separator` 做**判别联合**，不是简单可选：
 * 分隔线不渲染文字（`context-menu.vue` 里 `v-if="item.separator"` 只输出一个 `<div>`），
 * 若写成 `label?: string`，普通菜单项就会漏掉必填的 `label` 而不报错
 * （「声明了但没渲染」类静默缺陷的反面：该报的不报）。
 * 联合形式下，`{ key: "x", separator: true }` 合法、`{ key: "x" }` 非法。
 */
export type ContextMenuItem = ContextMenuActionItem | ContextMenuSeparatorItem;

/** 普通菜单项 —— `label` 必填 */
export interface ContextMenuActionItem {
  key?: string;
  label: string;
  icon?: string;
  shortcut?: string;
  disabled?: boolean;
  active?: boolean;
  /** 为 `true` 时**不应**与 `label` 同用，请改用 `ContextMenuSeparatorItem` */
  separator?: false;
  children?: ContextMenuItem[];
}

/** 分隔线 —— 不需要 `label` */
export interface ContextMenuSeparatorItem {
  key?: string;
  separator: true;
}
