/**
 * Theme type definitions for YdConfigProvider.
 * 主题类型定义（全局主题控制中心的权威来源）。
 *
 * 该文件是 ThemeTokens 的唯一真实来源（single source of truth），供
 * config-provider.vue、use-config.ts、injection-keys.ts 等共享，
 * 避免 .vue 普通脚本块的导出无法被 .ts 模块解析的问题。
 */

import type { ComponentSize } from "../../types";

/** Theme token configuration for custom theming / 主题令牌配置 */
export interface ThemeTokens {
  /** Primary color / 主色 */
  colorPrimary?: string;
  /** Success color / 成功色 */
  colorSuccess?: string;
  /** Warning color / 警告色 */
  colorWarning?: string;
  /** Error color / 错误色 */
  colorError?: string;
  /** Info color / 信息色 */
  colorInfo?: string;
  /** Background color / 背景色 */
  colorBg?: string;
  /** Border color / 边框色 */
  colorBorder?: string;
  /** Text color / 文本色 */
  colorFg?: string;
  /** Sidebar background / 侧边栏背景 */
  sidebarBg?: string;
  /** Sidebar foreground / 侧边栏前景 */
  sidebarFg?: string;
  /** Sidebar hover background / 侧边栏悬浮背景 */
  sidebarHoverBg?: string;
  /** Sidebar active background / 侧边栏选中背景 */
  sidebarActiveBg?: string;
  /** Sidebar active foreground / 侧边栏选中前景 */
  sidebarActiveFg?: string;
  /** Sidebar active border / 侧边栏选中边框 */
  sidebarActiveBorder?: string;
  /** Sidebar muted foreground / 侧边栏次要文本 */
  sidebarFgMuted?: string;
  /** Header background / 顶栏背景 */
  headerBg?: string;
  /** Header border / 顶栏边框 */
  headerBorder?: string;
  /** Font size / 字号 */
  fontSize?: string | number;
  /** Line height / 行高 */
  lineHeight?: string | number;
  /** Border radius / 圆角 */
  borderRadius?: string | number;
  /** Scrollbar thumb color / 滚动条滑块颜色 */
  scrollbarThumb?: string;
  /** Scrollbar thumb hover color / 滚动条滑块悬浮颜色 */
  scrollbarThumbHover?: string;
  /** Scrollbar track color / 滚动条轨道颜色 */
  scrollbarTrack?: string;
  /** Scrollbar width (number → px) / 滚动条宽度（数字按 px 处理） */
  scrollbarWidth?: string | number;
  /** Additional custom CSS variables / 额外自定义 CSS 变量 */
  [key: string]: string | number | undefined;
}

/**
 * 表格全局默认配置（`YdConfigProvider` 的 `table` 域）。
 *
 * 语义 = **默认值**，不是强制值：仅在对应 prop **未被显式传入**时生效。
 * 「显式传 `false`」与「没传」由 `table.vue` 用 `instance.vnode.props`
 * 的 `hasOwnProperty` 区分（`withDefaults` 之后 `props.x` 无法区分这两者）。
 *
 * ⚠️ 每个字段都必须在 `table.vue` 有**真实读取点**，否则 `check-config-consumers`
 * 守卫直接报错 —— 这正是它要防的「声明了但不生效」。
 */
export interface TableConfig {
  /** 默认尺寸 */
  size?: ComponentSize;
  /** 默认行高（虚拟滚动） */
  rowHeight?: number;
  /** 默认预渲染行数（虚拟滚动） */
  overscan?: number;
  /** 默认虚拟滚动自动启用阈值 */
  virtualScrollThreshold?: number;
  /** 默认是否按内容实测行高（变高行；仅虚拟滚动模式） */
  autoRowHeight?: boolean;
  /** 默认空数据文案 */
  emptyText?: string;
  /** 默认是否显示斑马纹 */
  stripe?: boolean;
  /** 默认是否显示边框 */
  bordered?: boolean;
  /** 默认是否对所有单元格启用溢出提示 */
  showOverflowTooltip?: boolean;
}
