import type { ComponentSize } from "../../../types";

/**
 * YdTokenCounter 属性
 */
export interface Props {
  /** Token 数量 */
  count: number;
  /** 标签文本 */
  label?: string;
  /** 是否显示预估费用 */
  showEstimate?: boolean;
  /** 每1000 token 的价格（美元） */
  pricePer1kTokens?: number;
  /**
   * 模型上下文窗口，单位**千 token** —— 与 `ModelMeta.context_length` 同单位，
   * 可直接 `:context-length="option.meta?.context_length"` 透传，无需自己换算。
   * 缺省 / 非法值不渲染占用条。
   */
  contextLength?: number;
  /** 尺寸 */
  size?: ComponentSize;
}
