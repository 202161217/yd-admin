import type { ComponentSize } from "../../../types";
import type { CurrencyCode } from "../../../utils/format-currency";

/**
 * YdTokenCounter 属性
 */
export interface Props {
  /**
   * Token 数量。与 `text` 二选一：
   * 传 `count` 表示「已知真实用量」（后端 `usage`），优先级最高。
   */
  count?: number;
  /**
   * 待估算的文本。未传 `count` 时用它估算 token 数（结果会带「估算」标记）。
   */
  text?: string;
  /**
   * 外部真分词器钩子：给了就用它替代内置启发式（`tokenizer(text) => token 数`）。
   * 抛错或返回非法值时回退到启发式估算，并仍然标记为估算值。
   */
  tokenizer?: (text: string) => number;
  /** 标签文本 */
  label?: string;
  /** 是否显示**预估费用**（与 token 数本身的估算无关） */
  showEstimate?: boolean;
  /** 每1000 token 的价格（美元） */
  pricePer1kTokens?: number;
  /** 费用币种，默认 USD（沿用旧 $ 输出） */
  currency?: CurrencyCode;
  /**
   * 模型上下文窗口，单位**千 token** —— 与 `ModelMeta.context_length` 同单位，
   * 可直接 `:context-length="option.meta?.context_length"` 透传，无需自己换算。
   * 缺省 / 非法值不渲染占用条。
   */
  contextLength?: number;
  /** 尺寸 */
  size?: ComponentSize;
}
