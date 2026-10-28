/**
 * 共享费用格式化测试（I4 / W5-4）—— 锁定与 token-counter 旧内联实现的
 * USD 输出逐字符兼容，以及新币种行为。
 */
import { describe, test, expect } from "vite-plus/test";
import { currencySymbol, formatTokenCost } from "../src/utils/format-currency";

describe("formatTokenCost", () => {
  test("USD 输出与旧实现逐字符一致", () => {
    expect(formatTokenCost(500, 0.02)).toBe("$0.01"); // 0.5 * 0.02 = 0.01
    expect(formatTokenCost(1500, 0.02)).toBe("$0.03");
    expect(formatTokenCost(0, 0.02)).toBe("$0.01"); // < 0.01 → 0.01 起步（旧行为）
  });

  test("price <= 0 时不计费返回空串", () => {
    expect(formatTokenCost(1500, 0)).toBe("");
    expect(formatTokenCost(1500, -1)).toBe("");
  });

  test("币种符号映射", () => {
    expect(formatTokenCost(1500, 0.02, "CNY")).toBe("¥0.03");
    expect(formatTokenCost(1500, 0.02, "EUR")).toBe("€0.03");
    expect(currencySymbol("GBP")).toBe("£");
  });
});
