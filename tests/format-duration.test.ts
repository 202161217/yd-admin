/**
 * 共享耗时 / token 格式化测试 — 锁定收敛后与四个组件旧内联实现的逐字符兼容。
 */
import { describe, test, expect } from "vite-plus/test";
import { formatDuration, formatTokens } from "../src/utils/format-duration";

describe("formatDuration", () => {
  test("毫秒档", () => {
    expect(formatDuration(0)).toBe("0ms");
    expect(formatDuration(999)).toBe("999ms");
  });

  test("秒档（一位小数）", () => {
    expect(formatDuration(1000)).toBe("1.0s");
    expect(formatDuration(1500)).toBe("1.5s");
    expect(formatDuration(59999)).toBe("60.0s");
  });

  test("分钟档（agent-status-bar / agent-workflow 行为）", () => {
    expect(formatDuration(60000)).toBe("1m 0s");
    expect(formatDuration(90000)).toBe("1m 30s");
  });

  test("minutes:false 时秒档无上限（tool-call / reasoning 行为）", () => {
    expect(formatDuration(90000, { minutes: false })).toBe("90.0s");
    expect(formatDuration(999, { minutes: false })).toBe("999ms");
  });
});

describe("formatTokens", () => {
  test("三档与默认单位 tok", () => {
    expect(formatTokens(999)).toBe("999 tok");
    expect(formatTokens(1500)).toBe("1.5k tok");
    expect(formatTokens(1500000)).toBe("1.50M tok");
  });

  test("单位参数（agent-workflow 的 tokens 单位）", () => {
    expect(formatTokens(1500, "tokens")).toBe("1.5k tokens");
    expect(formatTokens(1500000, "tokens")).toBe("1.50M tokens");
  });
});
