/**
 * 费用格式化（I4 / W5-4）—— 币种可配，取代 token-counter 内联的 `$` 硬编码。
 *
 * 输出与旧实现逐字符兼容（USD）：`< 0.01 → "$0.01"` 起步、其余两位小数。
 * JPY 等零小数币种此处仍统一两位（费用展示口径一致；如需本地化数字格式，
 * 后续可接 Intl.NumberFormat，属展示增强不属协议）。
 */

export type CurrencyCode = "USD" | "CNY" | "EUR" | "JPY" | "GBP";

const CURRENCY_SYMBOLS: Record<CurrencyCode, string> = {
  USD: "$",
  CNY: "¥",
  EUR: "€",
  JPY: "¥",
  GBP: "£",
};

export function currencySymbol(currency: CurrencyCode): string {
  return CURRENCY_SYMBOLS[currency] ?? `${currency} `;
}

/** 按每 1k token 单价计算费用并格式化；price 非正时返回空串（不计费语义） */
export function formatTokenCost(
  tokens: number,
  pricePer1kTokens: number,
  currency: CurrencyCode = "USD",
): string {
  if (pricePer1kTokens <= 0) return "";
  const cost = (Math.max(0, tokens) / 1000) * pricePer1kTokens;
  if (cost < 0.01) return `${currencySymbol(currency)}0.01`;
  return `${currencySymbol(currency)}${cost.toFixed(2)}`;
}
