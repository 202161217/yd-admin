/**
 * 共享费用格式化测试（I4 / W5-4）—— 锁定与 token-counter 旧内联实现的
 * USD 输出逐字符兼容，以及新币种行为。
 */
import { describe, test, expect } from "vite-plus/test";
import { currencyDecimals, currencySymbol, formatTokenCost } from "../src/utils/format-currency";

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

describe("formatTokenCost — 零小数币种（I6/C5）", () => {
  test("JPY 取整、不出现小数位", () => {
    // 1500 tokens * 0.02/1k = 0.03 円 → 低于最小单位，显示 ¥1
    expect(formatTokenCost(1500, 0.02, "JPY")).toBe("¥1");
    // 100000 tokens * 0.5/1k = 50 円
    expect(formatTokenCost(100000, 0.5, "JPY")).toBe("¥50");
    // 有小数时四舍五入到整円
    expect(formatTokenCost(1000, 1.6, "JPY")).toBe("¥2");
  });

  test("两位小数币种行为不变（回归）", () => {
    expect(formatTokenCost(1500, 0.02)).toBe("$0.03");
    expect(formatTokenCost(500, 0.02)).toBe("$0.01");
    expect(formatTokenCost(1500, 0.02, "CNY")).toBe("¥0.03");
    expect(formatTokenCost(1500, 0.02, "EUR")).toBe("€0.03");
  });

  test("currencyDecimals 暴露 ISO 4217 位数", () => {
    expect(currencyDecimals("JPY")).toBe(0);
    expect(currencyDecimals("USD")).toBe(2);
    expect(currencyDecimals("CNY")).toBe(2);
  });
});
