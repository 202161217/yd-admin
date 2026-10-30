/**
 * Base Types / 基础类型
 */

/** 组件尺寸 */
export type ComponentSize = "mini" | "small" | "medium" | "large";

/** 组件变体 */
export type ComponentVariant =
  | "default"
  | "primary"
  | "success"
  | "warning"
  | "error"
  | "info"
  | "outline"
  | "dashed"
  | "text"
  | "link";

/** 对齐方式 */
export type Alignment = "start" | "center" | "end" | "stretch";

/** 方向 */
export type Direction = "horizontal" | "vertical";

/**
 * 书写方向（RTL 支持）
 *
 * 对应 HTML 的 `dir` 属性。**不复用 `Direction`** —— 后者在库内表示
 * 「横向/纵向」布局方向（`Split` / `Stepper` / `Space` / `Divider`），
 * 语义完全不同，混用会让 `direction` prop 的含义随组件漂移。
 */
export type TextDirection = "ltr" | "rtl";

/** 基础组件 Props 接口 - 所有组件可继承的基础属性 */
export interface BaseComponentProps {
  /** 尺寸 */
  size?: ComponentSize;
  /** 是否禁用 */
  disabled?: boolean;
}

/** 变体组件 Props 接口 - 支持 variant 属性的组件 */
export interface VariantComponentProps extends BaseComponentProps {
  /** 变体 */
  variant?: ComponentVariant;
}

/** 事件处理函数 */
export type EventHandler<T = Event> = (event: T) => void | Promise<void>;

/** 可选的 Promise */
export type MaybePromise<T> = T | Promise<T>;
