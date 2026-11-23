/**
 * 费用格式化（I4 / W5-4，I6 / C5 补零小数币种）—— 币种可配，取代
 * token-counter 内联的 `$` 硬编码。
 *
 * 输出对 USD 与旧实现逐字符兼容：`< 0.01 → "$0.01"` 起步、其余两位小数。
 *
 * I6/C5：JPY 等**零小数币种**此前也统一两位（`¥1.50`），与货币惯例冲突。
 * 现按币种声明小数位：零小数币种取整，且最小显示值同为单位（JPY 是 `¥1`，
 * 不是 `¥0.01`）——否则「起步价」本身就是一个不存在的金额。
 */

export type CurrencyCode = "USD" | "CNY" | "EUR" | "JPY" | "GBP";

const CURRENCY_SYMBOLS: Record<CurrencyCode, string> = {
  USD: "$",
  CNY: "¥",
  EUR: "€",
  JPY: "¥",
  GBP: "£",
};

/** 各币种的法定小数位（ISO 4217：JPY 为 0 位，其余 2 位） */
const CURRENCY_DECIMALS: Record<CurrencyCode, number> = {
  USD: 2,
  CNY: 2,
  EUR: 2,
  JPY: 0,
  GBP: 2,
};

export function currencySymbol(currency: CurrencyCode): string {
  return CURRENCY_SYMBOLS[currency] ?? `${currency} `;
}

export function currencyDecimals(currency: CurrencyCode): number {
  return CURRENCY_DECIMALS[currency] ?? 2;
}

/**
 * 按每 1k token 单价计算费用并格式化；price 非正时返回空串（不计费语义）。
 *
 * 最小显示值为该币种的**最小货币单位**：两位小数币种 `0.01`、零小数币种 `1`。
 */
export function formatTokenCost(
  tokens: number,
  pricePer1kTokens: number,
  currency: CurrencyCode = "USD",
): string {
  // 单价与 token 数都必须先过有限性：`NaN <= 0` 是 false，`Infinity <= 0` 也是 false，
  // 两个非有限单价都会穿透旧守卫，一路 `.toFixed()` 成字面量 "$NaN" / "$Infinity"。
  if (!Number.isFinite(pricePer1kTokens) || pricePer1kTokens <= 0) return "";
  // 非有限 token 数同理算不出费用：`Math.max(0, Infinity)` 仍是 Infinity。
  // 按 0 token 处理，与「不计费」语义一致。
  const safeTokens = Number.isFinite(tokens) ? Math.max(0, tokens) : 0;
  const decimals = currencyDecimals(currency);
  const minUnit = decimals === 0 ? 1 : Number(`0.${"0".repeat(decimals - 1)}1`);
  const cost = (safeTokens / 1000) * pricePer1kTokens;
  const symbol = currencySymbol(currency);
  if (cost < minUnit) return `${symbol}${minUnit.toFixed(decimals)}`;
  return `${symbol}${cost.toFixed(decimals)}`;
}
