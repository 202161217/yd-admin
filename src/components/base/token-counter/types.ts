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
  /** 尺寸 */
  size?: ComponentSize;
}
