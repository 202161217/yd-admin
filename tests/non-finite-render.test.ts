/**
 * 非有限数（NaN / ±Infinity）不得以字面量形式出现在 UI 文本里。
 *
 * 这是一类**同源缺陷**：数值经 `toString()` / `toFixed()` / 模板插值
 * 直接变成字符串时，`NaN` 与 `Infinity` 不会被任何显式格式化逻辑拦下 ——
 * 它们各自穿过一条不同的守卫：
 *
 *  - `formatTokenCost`：旧的 `pricePer1kTokens <= 0` 对 `NaN` / `Infinity` 都是 false。
 *  - `YdStatistic`：`animatedValue || Number(value) || 0` 的 `||` 链只兜住 falsy 的 NaN，
 *    ±Infinity 是 truthy，直接 `toString()` 成 `"Infinity"` 上屏。
 *  - `YdAttachmentPreview`：`!fileSize` 同理，truthy 的 ±Infinity 拼成 `"-Infinity B"`。
 *  - `use-chart` 的 `format()`：`Math.abs(NaN) >= x` 恒 false 落到 `toFixed(4)`，
 *    `Math.abs(Infinity) >= 1e8` 恒 true 落到 `toFixed(1)`。
 *
 * 断言方式是**搜索文本里是否出现这些字面量**，而不是逐站点比对期望值 ——
 * 后者会随格式化策略调整而失效，前者锁的正是「用户不该看见这个词」这个事实。
 */
import { describe, test, expect } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { ref } from "vue";
import Statistic from "../src/components/data-display/statistic/statistic.vue";
import AttachmentPreview from "../src/components/base/attachment-preview/attachment-preview.vue";
import { formatTokenCost } from "../src/utils/format-currency";
import { formatDuration, formatTokens } from "../src/utils/format-duration";
import {
  useChart,
  formatChartValue,
} from "../src/components/data-display/chart/composables/use-chart";
import ChartBar from "../src/components/data-display/chart/chart-bar.vue";

/** UI 上绝不该出现的非有限数字面量 */
const FORBIDDEN = ["NaN", "Infinity"];

function expectClean(text: string, label: string): void {
  for (const word of FORBIDDEN) {
    // 只比对渲染文本本身：label 里含 "NaN" / "Infinity" 是测试的参数说明，
    // 拼进断言的 subject 会让每条用例恒失败。
    expect(text, `${label} 渲染出了非有限数字面量`).not.toContain(word);
  }
}

const BAD = [
  ["NaN", Number.NaN],
  ["Infinity", Number.POSITIVE_INFINITY],
  ["-Infinity", Number.NEGATIVE_INFINITY],
] as const;

describe("非有限数不上屏", () => {
  describe("formatTokenCost", () => {
    test("非有限单价返回空串（不计费），而非 $NaN / $Infinity", () => {
      for (const [, v] of BAD) {
        expect(formatTokenCost(1000, v, "USD")).toBe("");
      }
    });

    test("非有限 token 数按 0 计费，落到最小货币单位", () => {
      for (const [, v] of BAD) {
        const out = formatTokenCost(v, 0.01, "USD");
        expect(out).toBe("$0.01");
        expectClean(out, "formatTokenCost");
      }
    });

    test("零小数币种同样不受污染（JPY 最小单位是 ¥1）", () => {
      for (const [, v] of BAD) {
        expect(formatTokenCost(v, 1, "JPY")).toBe("¥1");
        expect(formatTokenCost(1000, v, "JPY")).toBe("");
      }
    });

    test("正常输入不受影响（对照组）", () => {
      expect(formatTokenCost(1000, 0.01, "USD")).toBe("$0.01");
      expect(formatTokenCost(1000, 3, "USD")).toBe("$3.00");
      // 低于最小单位的费用抬到起步价，而不是显示成 $0.00
      expect(formatTokenCost(1, 0.01, "USD")).toBe("$0.01");
    });
  });

  describe("formatDuration / formatTokens", () => {
    test("非有限与负值统一归零", () => {
      for (const [, v] of BAD) {
        expect(formatDuration(v)).toBe("0ms");
        expect(formatTokens(v)).toBe("0 tok");
      }
      // 负耗时来自时钟回拨 / 计时器归零前的抖动
      expect(formatDuration(-5000)).toBe("0ms");
      expect(formatTokens(-10)).toBe("0 tok");
    });

    test("正常输入不受影响（对照组）", () => {
      expect(formatDuration(1500)).toBe("1.5s");
      expect(formatTokens(1500)).toBe("1.5k tok");
    });
  });

  describe("YdStatistic", () => {
    test("主数值不渲染 Infinity / NaN", () => {
      for (const [, v] of BAD) {
        const w = mount(Statistic, { props: { value: v, animation: false } });
        expectClean(w.text(), `value=${v}`);
        expect(w.text()).toContain("0");
      }
    });

    test("指定 precision 时同样不渲染 Infinity", () => {
      // `Infinity.toFixed(2)` 返回 "Infinity"，旧实现会原样上屏
      for (const [, v] of BAD) {
        const w = mount(Statistic, { props: { value: v, precision: 2, animation: false } });
        expectClean(w.text(), `value=${v} precision=2`);
        expect(w.text()).toContain("0.00");
      }
    });

    test("subTotal 与主数值同一规则", () => {
      for (const [, v] of BAD) {
        const w = mount(Statistic, { props: { value: 1, subTotal: v, animation: false } });
        expectClean(w.text(), `subTotal=${v}`);
      }
    });

    test("正常数值保持千分位（对照组）", () => {
      const w = mount(Statistic, { props: { value: 1234.5, animation: false } });
      expect(w.text()).toContain("1,234.5");
    });
  });

  describe("YdAttachmentPreview", () => {
    test("非有限文件大小不渲染成 -Infinity B / Infinity MB", () => {
      for (const [, v] of BAD) {
        const w = mount(AttachmentPreview, { props: { name: "a.txt", fileSize: v } });
        expectClean(w.text(), `fileSize=${v}`);
      }
    });

    test("正常大小仍格式化（对照组）", () => {
      expect(
        mount(AttachmentPreview, { props: { name: "a.txt", fileSize: 1500 } }).text(),
      ).toContain("1.5 KB");
    });
  });

  describe("图表比例尺 format()", () => {
    test("坐标轴 / tooltip 标签不渲染 NaN / Infinity", () => {
      const chart = useChart(ref(null), ref(null));
      // createScale 走 niceRange：data 全是 ±Infinity 时 niceMin/niceMax 也是非有限
      const scale = chart.createScale(
        [Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY],
        [0, 100],
      );
      for (const [, v] of BAD) {
        expectClean(scale.format(v), `scale.format(${v})`);
      }
    });

    test("正常数值格式化不变（对照组）", () => {
      const chart = useChart(ref(null), ref(null));
      const scale = chart.createScale([0, 100], [0, 100]);
      expect(scale.format(42)).toBe("42");
      expect(scale.format(1.5)).toBe("1.50");
      // 万分位 / 亿分位分支依赖 i18n 后缀，这里只锁数字前缀未被污染
      expect(scale.format(20000).startsWith("2.0")).toBe(true);
      expectClean(scale.format(20000), "scale.format(20000)");
    });
  });

  describe("图表数值标签 / tooltip（formatChartValue）", () => {
    test("非有限值归一为 '0'，不是 'NaN' / '∞'", () => {
      for (const [, v] of BAD) {
        expect(formatChartValue(v)).toBe("0");
      }
    });

    test("正常值保留千分位（对照组）", () => {
      expect(formatChartValue(1234.5)).toBe((1234.5).toLocaleString());
    });

    test("数据数组里的单个脏值不污染整条标注（端到端）", () => {
      // 修复前条形图的数值标签会渲染成 "10NaN∞20"
      const w = mount(ChartBar, {
        props: {
          data: [
            { label: "a", value: 10 },
            { label: "b", value: Number.NaN },
            { label: "c", value: Number.POSITIVE_INFINITY },
            { label: "d", value: 20 },
          ],
          showBarLabel: true,
          showLabel: true,
          height: 300,
        },
      });
      const labels = w.findAll("text").map((n) => n.text());
      for (const label of labels) expectClean(label, "bar label");
      expect(labels.join("")).toContain("10");
      expect(labels.join("")).toContain("20");
    });
  });
});
