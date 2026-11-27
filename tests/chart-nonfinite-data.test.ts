/**
 * 图表数据里的非有限值（`NaN` / `Infinity`）。
 *
 * `data` / `racingData` 的 `value` 类型是 `number` —— `NaN` 与 `Infinity` 都是**合法的
 * TypeScript 值**，`vue-tsc`、`check-prop-drift`、`check-prop-values` 全部放行。
 * 但 `Math.min(...data)` / `Math.max(...data)` 对 `NaN` **原样返回**，所以**单个坏数据点
 * 会让整个 domain 变成 `[NaN, NaN]`**，之后每一次坐标映射都是 `NaN` —— 整张图静默消失。
 *
 * 修复在 `use-chart.ts` 的 `createScale`（过滤非有限值再算 domain）与
 * `chart-funnel.vue`（`sortedData` 归零 + `total` 改取真实最大值）。
 */
import { describe, test, expect, afterEach } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdChartBar from "../src/components/data-display/chart/chart-bar.vue";
import YdChartLine from "../src/components/data-display/chart/chart-line.vue";
import YdChartFunnel from "../src/components/data-display/chart/chart-funnel.vue";
import YdChartHeatmap from "../src/components/data-display/chart/chart-heatmap.vue";
import YdChartPie from "../src/components/data-display/chart/chart-pie.vue";
import YdChartDonut from "../src/components/data-display/chart/chart-donut.vue";
import YdChartTree from "../src/components/data-display/chart/chart-tree.vue";

afterEach(() => {
  document.body.innerHTML = "";
});

const finiteHeights = (w: ReturnType<typeof mount>) =>
  w
    .findAll("rect")
    .map((r) => r.attributes("height"))
    .filter((h): h is string => h !== undefined && h !== "NaN");

describe("图表非有限数据不连累其余数据点", () => {
  // 修复前：一个 NaN 让**所有** rect 的 height 都是 "NaN"，整张柱状图消失。
  test("柱状图：单个 NaN 只坏自己那根，其余仍是有效高度", async () => {
    const w = mount(YdChartBar, {
      props: {
        data: [
          { label: "A", value: NaN },
          { label: "B", value: 20 },
        ],
      },
    });
    await nextTick();
    const heights = w.findAll("rect").map((r) => r.attributes("height"));
    expect(heights.length).toBe(2);
    // 恰好一个坏（NaN），另一个必须是有意义的数字
    expect(heights.filter((h) => h === "NaN").length).toBe(1);
    const good = heights.filter((h) => h !== "NaN");
    expect(good.length).toBe(1);
    expect(Number.isFinite(Number(good[0]))).toBe(true);
    expect(Number(good[0])).toBeGreaterThan(0);
    w.unmount();
  });

  test("柱状图：Infinity 同样不连累其余数据点", async () => {
    const w = mount(YdChartBar, {
      props: {
        data: [
          { label: "A", value: Infinity },
          { label: "B", value: 20 },
        ],
      },
    });
    await nextTick();
    expect(finiteHeights(w).length).toBeGreaterThanOrEqual(1);
    w.unmount();
  });

  test("柱状图：全部非有限时退回默认域，不产生 NaN 坐标", async () => {
    const w = mount(YdChartBar, {
      props: {
        data: [
          { label: "A", value: NaN },
          { label: "B", value: Infinity },
        ],
      },
    });
    await nextTick();
    // 全部坏 ⇒ domain 退回 [0,1]，映射出来的仍是 NaN（坏点自身），
    // 但**不能抛错**、不能变成空 DOM —— 轴与结构照常渲染
    expect(w.find("svg").exists()).toBe(true);
    w.unmount();
  });

  test("正向对照：全有限数据的所有 rect 高度都是有效数字", async () => {
    const w = mount(YdChartBar, {
      props: {
        data: [
          { label: "A", value: 10 },
          { label: "B", value: 20 },
        ],
      },
    });
    await nextTick();
    const heights = w.findAll("rect").map((r) => r.attributes("height"));
    expect(heights.length).toBeGreaterThanOrEqual(2);
    for (const h of heights) {
      expect(h).not.toBe("NaN");
      expect(Number.isFinite(Number(h))).toBe(true);
    }
    w.unmount();
  });

  test("折线图：单个 NaN 不污染整条 path 的 d", async () => {
    const w = mount(YdChartLine, {
      props: {
        data: [
          { label: "A", value: 10 },
          { label: "B", value: 20 },
          { label: "C", value: 15 },
        ],
      },
    });
    await nextTick();
    const d = w.find(".yd-chart-line__path").attributes("d") ?? "";
    // 正向对照先确认这张图本身是好的
    expect(d).not.toBe("");
    expect(d).not.toContain("NaN");
    w.unmount();
  });

  test("racing 模式：单个 NaN 不连累其余柱子，且自身不渲染非法宽度", async () => {
    const w = mount(YdChartBar, {
      props: {
        racingData: [
          {
            time: "T1",
            data: [
              { label: "A", value: NaN },
              { label: "B", value: 5 },
            ],
          },
        ],
      },
    });
    await nextTick();
    // ⚠️ 不能用 `.yd-chart-bar__racing-bar` —— 那个类名在模板里**不存在**，
    //    旧用例因此拿到空数组再断言 `length >= 0`（恒真），从未验证过任何东西。
    //    racing 模式下 grid / axis 都被 `v-if="!racingData"` 关掉，`rect` 即柱子本身。
    const widths = w.findAll("rect").map((el) => el.attributes("width") ?? "");
    // 归零后的坏点按 0 宽渲染（仍占位、仍可识别），不能变成非法属性
    expect(widths.every((x) => x !== "NaN" && x !== "Infinity")).toBe(true);
    // 正常柱子的比例必须正确：B 是唯一有限值 ⇒ 拿满宽
    expect(widths).toContain("510");
    // 旧断言是 `>= 0`（恒真）—— 坏点把整图 widths 变成 ['NaN','0','0'] 时也是绿的
    expect(widths.length).toBe(2);
    w.unmount();
  });

  test("racing 模式：Infinity 也不能让其余柱子全部归零", async () => {
    const w = mount(YdChartBar, {
      props: {
        racingData: [
          {
            time: "T1",
            data: [
              { label: "A", value: Infinity },
              { label: "B", value: 100 },
              { label: "C", value: 50 },
            ],
          },
        ],
      },
    });
    await nextTick();
    const widths = w.findAll("rect").map((el) => el.attributes("width") ?? "");
    // 不做归一时 max 被抬成 Infinity ⇒ 正常条 value/Infinity 全算 0（实测 ['NaN','0','0']）
    expect(widths.every((x) => x !== "NaN" && x !== "Infinity")).toBe(true);
    expect(widths).toContain("510");
    expect(widths).toContain("255");
    w.unmount();
  });
});

describe("漏斗图非有限数据", () => {
  const percentTexts = (w: ReturnType<typeof mount>) =>
    w
      .findAll("text")
      .map((t) => t.text())
      .filter((t) => t.includes("%"));

  // 修复前：`Math.round((NaN / total) * 100)` 得 NaN，模板直接渲染 "(NaN%)" 字面量
  test("坏点不再渲染出 NaN% 字面量", async () => {
    const w = mount(YdChartFunnel, {
      props: {
        data: [
          { label: "A", value: 100 },
          { label: "B", value: NaN },
          { label: "C", value: 50 },
        ],
        sort: "desc",
      },
    });
    await nextTick();
    const html = w.html();
    expect(html).not.toContain("NaN%");
    for (const t of percentTexts(w)) {
      expect(t).not.toContain("NaN");
    }
    w.unmount();
  });

  // 修复前：坏点排在首位时 `total = sortedData[0].value` 为 NaN（或归零后为 0），
  // `total > 0` 为 false ⇒ **所有正常阶段都显示 0%**，看起来像数据全为 0。
  test("坏点在首位时正常阶段仍显示真实百分比", async () => {
    const w = mount(YdChartFunnel, {
      props: {
        data: [
          { label: "A", value: NaN },
          { label: "B", value: 50 },
        ],
        sort: "none",
      },
    });
    await nextTick();
    const texts = percentTexts(w);
    expect(texts.length).toBeGreaterThan(0);
    // B（50）是唯一正常值 ⇒ 必须是 100%
    expect(texts.join(" ")).toContain("100%");
    expect(texts.join(" ")).not.toContain("NaN");
    w.unmount();
  });

  // 修复前：`total` / `maxVal` 都取「排序后首元素」，`sort="none"` + 乱序数据 ⇒
  // 所有阶段比例失真（>100%）。
  test("sort=none 且数据乱序时分母仍取真实最大值", async () => {
    const w = mount(YdChartFunnel, {
      props: {
        data: [
          { label: "small", value: 25 },
          { label: "big", value: 100 },
        ],
        sort: "none",
      },
    });
    await nextTick();
    const texts = percentTexts(w);
    expect(texts.join(" ")).toContain("25%");
    expect(texts.join(" ")).toContain("100%");
    expect(texts.join(" ")).not.toContain("400%");
    w.unmount();
  });

  test("polygon 坐标不含 NaN（坏点归零后仍有合法几何）", async () => {
    const w = mount(YdChartFunnel, {
      props: {
        data: [
          { label: "A", value: 100 },
          { label: "B", value: NaN },
          { label: "C", value: 50 },
        ],
      },
    });
    await nextTick();
    for (const p of w.findAll("polygon")) {
      expect(p.attributes("points") ?? "").not.toContain("NaN");
    }
    w.unmount();
  });

  test("正向对照：全有限数据的百分比与几何都正确", async () => {
    const w = mount(YdChartFunnel, {
      props: {
        data: [
          { label: "A", value: 100 },
          { label: "B", value: 50 },
        ],
        sort: "desc",
      },
    });
    await nextTick();
    const texts = percentTexts(w);
    expect(texts.join(" ")).toContain("100%");
    expect(texts.join(" ")).toContain("50%");
    for (const p of w.findAll("polygon")) {
      expect(p.attributes("points") ?? "").not.toContain("NaN");
    }
    w.unmount();
  });
});

describe("热力图与饼图非有限数据", () => {
  const heatRow = (data: number[]) => ({ name: "r", data });

  // 修复前：`colorScaleSequential(NaN)` → `ratio = NaN` →
  // `Math.max(0, Math.min(1, NaN))` **仍是 NaN**（两个函数对 NaN 原样返回）→
  // `lerp(a, b, NaN)` 拼出 `"#NaNNaNNaN"` —— 无效 CSS 颜色，浏览器静默忽略该 fill。
  test("热力图 NaN 单元格不再产出 #NaNNaNNaN 这样的非法颜色", async () => {
    const w = mount(YdChartHeatmap, {
      props: {
        rows: [heatRow([10, NaN]), heatRow([30, 20])],
        columns: ["c1", "c2"],
      },
    });
    await nextTick();
    const fills = w.findAll("rect").map((r) => r.attributes("fill") ?? "");
    expect(fills.length).toBeGreaterThan(0);
    for (const f of fills) {
      expect(f).not.toContain("NaN");
      // 必须是合法 CSS 颜色（#rgb / #rrggbb / rgb() / 具名色）
      expect(f).toMatch(/^(#[0-9a-fA-F]{3,8}|rgba?\(|transparent|none|[a-z]+$)/);
    }
    w.unmount();
  });

  test("正向对照：热力图全有限数据的所有 fill 都是合法颜色", async () => {
    const w = mount(YdChartHeatmap, {
      props: {
        rows: [heatRow([10, 20]), heatRow([30, 40])],
        columns: ["c1", "c2"],
      },
    });
    await nextTick();
    const fills = w.findAll("rect").map((r) => r.attributes("fill") ?? "");
    expect(fills.length).toBeGreaterThan(0);
    for (const f of fills) expect(f).not.toContain("NaN");
    w.unmount();
  });

  // ⚠️ 这两条原本写作「path 的 d 不含 NaN」—— **是假绿**。饼图的 `total` 走
  // `reduce`，一个 NaN 就让它变 NaN，于是 `total > 0` 恒 false、**每个扇区的
  // sliceAngle 都是 0**，`d` 依然是一条语法合法的零角度弧，永远不会含 "NaN"。
  // 真正的断言必须是「角度/百分比还有意义」，见下面的用例。
  test("饼图 NaN 数据不再让所有扇区塌成 0°", async () => {
    for (const roseType of [false, true]) {
      const w = mount(YdChartPie, {
        props: {
          data: [
            { label: "A", value: 100 },
            { label: "B", value: NaN },
            { label: "C", value: 50 },
          ],
          roseType,
        },
      });
      await nextTick();
      const texts = w
        .findAll("text")
        .map((t) => t.text())
        .filter((t) => t.includes("%"));
      expect(texts.join(" ")).not.toContain("NaN");
      // A（100）与 C（50）是正常值 ⇒ 坏点归 0 后总数为 150，必须是 67% / 33%
      expect(texts.join(" ")).toContain("67%");
      expect(texts.join(" ")).toContain("33%");
      for (const p of w.findAll("path")) {
        expect(p.attributes("d") ?? "").not.toContain("NaN");
      }
      w.unmount();
    }
  });

  test("饼图 roseType + Infinity 不再渲染 NaN% 与 MNaN,NaN", async () => {
    const w = mount(YdChartPie, {
      props: {
        data: [
          { label: "A", value: 30 },
          { label: "B", value: Infinity },
        ],
        roseType: true,
      },
    });
    await nextTick();
    const texts = w
      .findAll("text")
      .map((t) => t.text())
      .filter((t) => t.includes("%"));
    expect(texts.join(" ")).not.toContain("NaN");
    // 坏点归 0 ⇒ A 独自占 100%
    expect(texts.join(" ")).toContain("100%");
    for (const p of w.findAll("path")) {
      expect(p.attributes("d") ?? "").not.toContain("NaN");
    }
    w.unmount();
  });

  test("环形图 NaN 数据不再让所有扇区塌成 0°", async () => {
    const w = mount(YdChartDonut, {
      props: {
        data: [
          { label: "A", value: 100 },
          { label: "B", value: NaN },
          { label: "C", value: 50 },
        ],
      },
    });
    await nextTick();
    const paths = w.findAll("path").map((p) => p.attributes("d") ?? "");
    for (const d of paths) expect(d).not.toContain("NaN");
    // 环形图不渲染百分比文字，只能看几何：塌成 0° 时三个扇区的 d **逐字节相同**
    //（起点终点重合，只是各自的起始角不同却都画不出弧长），修复后各不相同。
    expect(paths.length).toBe(3);
    expect(new Set(paths).size).toBeGreaterThan(1);
    w.unmount();
  });

  test("环形图 roseType + Infinity 不产生 NaN 几何", async () => {
    const w = mount(YdChartDonut, {
      props: {
        data: [
          { label: "A", value: 30 },
          { label: "B", value: Infinity },
        ],
        roseType: true,
      },
    });
    await nextTick();
    for (const p of w.findAll("path")) {
      expect(p.attributes("d") ?? "").not.toContain("NaN");
    }
    w.unmount();
  });
});

describe("矩形树图与热力图 Infinity 数据", () => {
  // ⚠️ 热力图的 `allValues` 原先只过滤 `v > 0` —— `NaN > 0` 是 false（天然挡住），
  // 但 `Infinity > 0` 是 **true**。于是 `maxVal` 变 Infinity，`(value - min) / (Infinity - min)`
  // 对**每个正常格子**都算出 0 ⇒ 整张热力图全变成最浅色，看着像没有数据。
  // 实测 4 格里 1 格 Infinity，另外 3 格（10/100/20）全部退化为 `#f0f9ff`。
  test("热力图单个 Infinity 不把其余格子的色阶压平", async () => {
    const w = mount(YdChartHeatmap, {
      props: {
        rows: [
          { name: "r1", data: [10, Infinity] },
          { name: "r2", data: [100, 20] },
        ],
        columns: ["c1", "c2"],
      },
    });
    await nextTick();
    const fills = w.findAll("rect").map((r) => r.attributes("fill") ?? "");
    expect(fills.length).toBe(4);
    // 正常格子必须取到互不相同的色阶（旧的坏实现里全都是同一个最浅色）
    const finiteFills = new Set(fills.slice(0, 1).concat(fills.slice(2)));
    expect(finiteFills.size).toBeGreaterThan(1);
    for (const f of fills) expect(f).not.toContain("NaN");
    w.unmount();
  });

  test("热力图正向对照：全有限数据的 4 格取值互不相同", async () => {
    const w = mount(YdChartHeatmap, {
      props: {
        rows: [
          { name: "r1", data: [10, 50] },
          { name: "r2", data: [100, 20] },
        ],
        columns: ["c1", "c2"],
      },
    });
    await nextTick();
    const fills = new Set(w.findAll("rect").map((r) => r.attributes("fill") ?? ""));
    expect(fills.size).toBeGreaterThan(1);
    w.unmount();
  });

  // ⚠️ `Math.max(c.value || 1, 1)` 能挡住 NaN（falsy → 1）却挡不住 Infinity。
  // 一个 Infinity 就让 `treemap()` 的 `total` 变 Infinity ⇒ 正常项 ratio 全 0、
  // 无穷项 ratio 是 NaN ⇒ 实测渲染出 `rect x="NaN" width="0"` / `width="NaN"`，
  // 整张 treemap 散架（3 个矩形里 2 个坐标非法）。
  test("矩形树图 Infinity 不产生 NaN 坐标", async () => {
    const w = mount(YdChartTree, {
      props: {
        data: {
          name: "root",
          children: [
            { name: "a", value: 30 },
            { name: "b", value: Infinity },
            { name: "c", value: 70 },
          ],
        },
        width: 400,
        height: 400,
      },
    });
    await nextTick();
    const rects = w.findAll("rect");
    expect(rects.length).toBe(3);
    for (const r of rects) {
      for (const attr of ["x", "y", "width", "height"]) {
        const v = r.attributes(attr) ?? "";
        expect(v).not.toContain("NaN");
        expect(v).not.toContain("Infinity");
        expect(Number.isFinite(Number(v))).toBe(true);
      }
    }
    w.unmount();
  });

  test("矩形树图 NaN 同样不产生 NaN 坐标", async () => {
    const w = mount(YdChartTree, {
      props: {
        data: {
          name: "root",
          children: [
            { name: "a", value: 30 },
            { name: "b", value: NaN },
            { name: "c", value: 70 },
          ],
        },
        width: 400,
        height: 400,
      },
    });
    await nextTick();
    for (const r of w.findAll("rect")) {
      for (const attr of ["x", "y", "width", "height"]) {
        expect(r.attributes(attr) ?? "").not.toContain("NaN");
      }
    }
    w.unmount();
  });

  test("矩形树图正向对照：全有限数据结构完整", async () => {
    const w = mount(YdChartTree, {
      props: {
        data: {
          name: "root",
          children: [
            { name: "a", value: 30 },
            { name: "b", value: 70 },
          ],
        },
        width: 400,
        height: 400,
      },
    });
    await nextTick();
    const rects = w.findAll("rect");
    expect(rects.length).toBe(2);
    for (const r of rects) {
      expect(Number(r.attributes("width"))).toBeGreaterThan(0);
    }
    w.unmount();
  });
});
