import type { ComponentSize, ComponentVariant } from "../../../types";

/**
 * CRUD页面筛选条件配置
 */
export interface CrudPageFilter {
  /** 字段名 */
  field: string;
  /** 筛选类型 */
  type:
    | "input"
    | "select"
    | "checkbox"
    | "radio"
    | "date"
    | "daterange"
    | "time"
    | "timerange"
    | "custom";
  /** 标签文本 */
  label?: string;
  /** 占位符（字符串或数组，如daterange需要两个占位符） */
  placeholder?: string | string[];
  /** 选项 (select/checkbox/radio用) */
  options?: Array<{ label: string; value: unknown; disabled?: boolean }>;
  /** 是否可清除 */
  clearable?: boolean;
  /** 透传属性 */
  props?: Record<string, unknown>;
  /** 是否默认启用 (默认 true) */
  enabled?: boolean;
  /** 是否显示启用/禁用复选框 (默认 false) */
  showCheckbox?: boolean;
  /** 输入组件宽度（默认 '200px'），支持数字（px）或 CSS 字符串 */
  width?: string | number;
}

/**
 * CRUD页面按钮配置
 */
export interface CrudPageButtonConfig {
  /** 按钮文本 */
  text?: string;
  /** 按钮变体（标准名，对齐 YdButton 的 variant） */
  variant?: ComponentVariant;
  /** 按钮尺寸 */
  size?: ComponentSize;
}

/**
 * CRUD页面操作按钮配置（用于动态按钮组）
 */
export interface CrudPageAction {
  /** 按钮文本 */
  text: string;
  /** 按钮变体（标准名，对齐 YdButton 的 variant） */
  variant?: ComponentVariant;
  /** 按钮尺寸 */
  size?: ComponentSize;
  /** 图标名称 */
  icon?: string;
  /** 点击事件处理（接收选中行 key 数组和行数据数组） */
  onClick?: (selectedKeys: (string | number)[], selectedRows: Record<string, unknown>[]) => void;
  /** 是否禁用（支持函数，接收选中行 key 数组和行数据数组） */
  disabled?:
    | boolean
    | ((selectedKeys: (string | number)[], selectedRows: Record<string, unknown>[]) => boolean);
  /** 是否显示 */
  show?: boolean | (() => boolean);
  /** 额外的按钮属性 */
  props?: Record<string, unknown>;
}
