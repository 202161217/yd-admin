/**
 * R18 — 上下文窗口纯函数表征测试
 *
 * 这层是 token-counter / knowledge-chip / model-selector 的唯一换算与分档来源，
 * 因此边界必须逐个钉死：单位（千 token）、夹紧、阈值端点、非法值。
 */
import { describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import YdKnowledgeChip from "../src/components/base/knowledge-chip/knowledge-chip.vue";
import YdTokenCounter from "../src/components/base/token-counter/token-counter.vue";
import {
  CONTEXT_LENGTH_UNIT,
  CONTEXT_USAGE_DANGER_PERCENT,
  CONTEXT_USAGE_WARNING_PERCENT,
  clampPercent,
  contextUsageLevel,
  contextUsagePercent,
  formatTokenCount,
  resolveContextWindow,
} from "../src/utils/context-window";

describe("resolveContextWindow — 千 token → token", () => {
  test("context_length 的单位是千 token（128 ⇒ 128000）", () => {
    expect(CONTEXT_LENGTH_UNIT).toBe(1000);
    expect(resolveContextWindow(128)).toBe(128_000);
    expect(resolveContextWindow(200)).toBe(200_000);
    expect(resolveContextWindow(1)).toBe(1_000);
    expect(resolveContextWindow(1.5)).toBe(1_500);
  });

  test("非法值一律返回 0（调用方据此判定窗口未知）", () => {
    expect(resolveContextWindow(undefined)).toBe(0);
    expect(resolveContextWindow(null)).toBe(0);
    expect(resolveContextWindow(0)).toBe(0);
    expect(resolveContextWindow(-8)).toBe(0);
    expect(resolveContextWindow(Number.NaN)).toBe(0);
    expect(resolveContextWindow(Number.POSITIVE_INFINITY)).toBe(0);
  });
});

describe("clampPercent", () => {
  test("夹紧到 0~100", () => {
    expect(clampPercent(-1)).toBe(0);
    expect(clampPercent(0)).toBe(0);
    expect(clampPercent(42.5)).toBe(42.5);
    expect(clampPercent(100)).toBe(100);
    expect(clampPercent(200)).toBe(100);
  });

  test("非有限值视为 0", () => {
    expect(clampPercent(Number.NaN)).toBe(0);
    expect(clampPercent(Number.POSITIVE_INFINITY)).toBe(0);
  });
});

describe("contextUsagePercent", () => {
  test("按窗口归一", () => {
    expect(contextUsagePercent(64_000, 128_000)).toBe(50);
    expect(contextUsagePercent(128_000, 128_000)).toBe(100);
  });

  test("超窗夹紧到 100，而不是给出 >100 的原始值", () => {
    expect(contextUsagePercent(200_000, 128_000)).toBe(100);
  });

  test("窗口未知 / 用量非法 → 0", () => {
    expect(contextUsagePercent(1_000, 0)).toBe(0);
    expect(contextUsagePercent(1_000, Number.NaN)).toBe(0);
    expect(contextUsagePercent(0, 128_000)).toBe(0);
    expect(contextUsagePercent(-5, 128_000)).toBe(0);
    expect(contextUsagePercent(Number.NaN, 128_000)).toBe(0);
  });
});

describe("contextUsageLevel — 阈值端点", () => {
  test("阈值常量与函数同源（端点归属更高一档）", () => {
    expect(contextUsageLevel(CONTEXT_USAGE_WARNING_PERCENT - 0.1)).toBe("normal");
    expect(contextUsageLevel(CONTEXT_USAGE_WARNING_PERCENT)).toBe("warning");
    expect(contextUsageLevel(CONTEXT_USAGE_DANGER_PERCENT - 0.1)).toBe("warning");
    expect(contextUsageLevel(CONTEXT_USAGE_DANGER_PERCENT)).toBe("danger");
  });

  test("越界值先夹紧再分档", () => {
    expect(contextUsageLevel(-10)).toBe("normal");
    expect(contextUsageLevel(1000)).toBe("danger");
    expect(contextUsageLevel(Number.NaN)).toBe("normal");
  });

  test("阈值是 75 / 90", () => {
    expect(CONTEXT_USAGE_WARNING_PERCENT).toBe(75);
    expect(CONTEXT_USAGE_DANGER_PERCENT).toBe(90);
  });
});

describe("formatTokenCount", () => {
  test("千 / 百万分档，整数不保留 .0", () => {
    expect(formatTokenCount(0)).toBe("0");
    expect(formatTokenCount(999)).toBe("999");
    expect(formatTokenCount(1000)).toBe("1k");
    expect(formatTokenCount(1234)).toBe("1.2k");
    expect(formatTokenCount(2000)).toBe("2k");
    expect(formatTokenCount(128_000)).toBe("128k");
    expect(formatTokenCount(1_500_000)).toBe("1.5M");
  });

  test("非有限值与非正数统一为 0", () => {
    expect(formatTokenCount(-5)).toBe("0");
    expect(formatTokenCount(Number.NaN)).toBe("0");
    expect(formatTokenCount(Number.POSITIVE_INFINITY)).toBe("0");
  });

  test("舍入跨档时让给下一档，不渲染不存在的刻度 1000k", () => {
    // k 档 toFixed(1) 后 999950 会舍成 "1000.0"，若仍留在 k 档就是 "1000k"
    expect(formatTokenCount(999_949)).toBe("999.9k");
    expect(formatTokenCount(999_950)).toBe("1M");
    expect(formatTokenCount(999_999)).toBe("1M");
    // 与真正的 100 万逐字符一致 —— 同值不能有两种写法
    expect(formatTokenCount(999_950)).toBe(formatTokenCount(1_000_000));
    // 下限同理：999.6 舍入成 1000 时应进 k 档而不是显示 "1000"
    expect(formatTokenCount(999.4)).toBe("999");
    expect(formatTokenCount(999.6)).toBe("1k");
    // M 档跨 G 档：999950000 舍成 "1000.0" 时同样不能渲染 "1000M"
    expect(formatTokenCount(999_949_999)).toBe("999.9M");
    expect(formatTokenCount(999_950_000)).toBe("1G");
  });
});

describe("端到端：model meta ⇒ 占用档位", () => {
  test("128k 窗口用掉 100k ⇒ 78.1% ⇒ warning", () => {
    const window = resolveContextWindow(128);
    const percent = contextUsagePercent(100_000, window);
    expect(percent).toBeCloseTo(78.125, 3);
    expect(contextUsageLevel(percent)).toBe("warning");
  });

  test("占用率单调不减：用量越大档位只升不降", () => {
    const rank = { normal: 0, warning: 1, danger: 2 } as const;
    const window = resolveContextWindow(200);
    let previous = -1;
    for (const used of [0, 1_000, 100_000, 150_000, 199_999, 500_000]) {
      const level = contextUsageLevel(contextUsagePercent(used, window));
      expect(rank[level], `used=${used}`).toBeGreaterThanOrEqual(previous);
      previous = rank[level];
    }
    expect(previous).toBe(rank.danger);
  });
});

describe("R18 — 占条档位跨组件一致（同一份 model meta）", () => {
  const CASES: Array<[number, number, string]> = [
    [10_000, 128, "normal"],
    [96_000, 128, "warning"],
    [120_000, 128, "danger"],
  ];

  test.each(CASES)(
    "usedTokens=%s / contextLength=%s ⇒ 两端都是 %s",
    (usedTokens, contextLength, expected) => {
      const counter = mount(YdTokenCounter, { props: { count: usedTokens, contextLength } });
      const chip = mount(YdKnowledgeChip, {
        props: { label: "知识库", usedTokens, contextLength },
      });

      const counterBar = counter.find(".yd-token-counter__usage");
      const chipBar = chip.find(".yd-knowledge-chip__usage");

      expect(counterBar.exists()).toBe(true);
      expect(chipBar.exists()).toBe(true);
      expect(counterBar.classes()).toContain(`yd-token-counter__usage--${expected}`);
      expect(chipBar.classes()).toContain(`yd-knowledge-chip__usage--${expected}`);

      // 条宽也必须是同一个数，而不是只碰巧档位相同
      const counterWidth = counterBar.find(".yd-token-counter__usage-fill").attributes("style");
      const chipWidth = chipBar.attributes("style");
      const percent = contextUsagePercent(usedTokens, resolveContextWindow(contextLength));
      expect(counterWidth).toContain(`width: ${percent}%`);
      expect(chipWidth).toContain(`--usage-width: ${percent}%`);

      counter.unmount();
      chip.unmount();
    },
  );

  test("窗口未知时两端都不渲染占条（而不是画一根 0% 的条）", () => {
    const counter = mount(YdTokenCounter, { props: { count: 10_000 } });
    const chip = mount(YdKnowledgeChip, {
      props: { label: "知识库", usedTokens: 10_000, contextLength: 0 },
    });
    expect(counter.find(".yd-token-counter__usage").exists()).toBe(false);
    expect(chip.find(".yd-knowledge-chip__usage").exists()).toBe(false);
    counter.unmount();
    chip.unmount();
  });
});
