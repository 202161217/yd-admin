/**
 * 热力图 visualMap 的**单色调色板**除零（第十一批）。
 *
 * `customColors: string[]` 是文档允许的合法输入，长度没有约束。当它只有
 * 一个颜色时，渐变色条的 offset 计算 `i / (n - 1)` 是 `0 / 0` → `NaN`：
 *
 * ```html
 * <stop offset="NaN%" stop-color="#ff0000" />
 * ```
 *
 * SVG 规范要求 `offset` 是 0~1 的数值或百分比。**非法值会让该 stop 被整个忽略**
 * —— 浏览器不报错、不警告，只是这条渐变的颜色不显示。用户看到的是一条**空色带**
 * （外框、刻度文字都在，唯独没有颜色）。
 *
 * 同一文件里的 `interpolatePalette` 已经显式处理了 `palette.length === 1`
 * （直接返回该颜色），说明作者考虑过单色场景，`vmStops` 是遗漏。
 *
 * ## 实测（修复前）
 *
 * | `customColors`          | stop 数量 | offset                        | 渲染结果     |
 * | ----------------------- | --------- | ----------------------------- | ------------ |
 * | `["#ff0000"]`           | 1         | **`NaN%`** ← 非法，被忽略     | **空色带**   |
 * | `["#ff0000","#00ff00"]` | 2         | `0%` / `100%`                 | 正常         |
 *
 * 修复后单色的 offset 固定为 `0%`：一个 stop 铺满整条色带，
 * 与 `interpolatePalette` 的 `length === 1` 口径一致。
 *
 * 顺带确认：`customColors: []`（空数组）走 `activePalette` 的回落分支，
 * 取默认调色板，本身没有缺陷 —— 本文件用测试把它钉住。
 */
import { describe, test, expect } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdChartHeatmap from "../src/components/data-display/chart/chart-heatmap.vue";

function mountHeatmap(colors: string[]) {
  return mount(YdChartHeatmap, {
    props: {
      columns: ["c1", "c2"],
      rows: [
        { name: "r1", data: [1, 2] },
        { name: "r2", data: [3, 4] },
      ],
      showVisualMap: true,
      colorScale: "custom",
      customColors: colors,
    },
    attachTo: document.body,
  });
}

describe("YdChartHeatmap visualMap — 单色调色板不得产出 NaN offset", () => {
  test("单色：offset 是合法百分比，且不出现 NaN", async () => {
    const w = mountHeatmap(["#ff0000"]);
    await nextTick();

    const stops = w.findAll("stop");
    expect(stops).toHaveLength(1);
    const offset = stops[0]!.attributes("offset");
    expect(offset).not.toContain("NaN");
    expect(offset).toBe("0%");
    // 颜色本身仍要正确
    expect(stops[0]!.attributes("stop-color")).toBe("#ff0000");
    expect(w.html()).not.toContain("NaN");

    w.unmount();
  });

  test("双色：分档仍为 0% / 100%（回归）", async () => {
    const w = mountHeatmap(["#ff0000", "#00ff00"]);
    await nextTick();

    const stops = w.findAll("stop");
    expect(stops).toHaveLength(2);
    expect(stops[0]!.attributes("offset")).toBe("0%");
    expect(stops[1]!.attributes("offset")).toBe("100%");
    expect(w.html()).not.toContain("NaN");

    w.unmount();
  });

  test("三色：分档均匀分布 0% / 50% / 100%", async () => {
    const w = mountHeatmap(["#ff0000", "#00ff00", "#0000ff"]);
    await nextTick();

    const offsets = w.findAll("stop").map((s) => s.attributes("offset"));
    expect(offsets).toEqual(["0%", "50%", "100%"]);
    w.unmount();
  });

  test("空数组回落默认调色板（无缺陷，钉住行为）", async () => {
    const w = mountHeatmap([]);
    await nextTick();

    const stops = w.findAll("stop");
    // 默认调色板非空 ⇒ 一定有 stop
    expect(stops.length).toBeGreaterThan(0);
    expect(w.html()).not.toContain("NaN");
    // 所有 offset 都必须是合法百分比
    for (const s of stops) {
      expect(s.attributes("offset")).toMatch(/^\d+(\.\d+)?%$/);
    }

    w.unmount();
  });
});
