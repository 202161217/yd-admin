/**
 * YdTable 列宽一致性回归测试
 *
 * 钉死四件事（此前全部缺失，导致两个缺陷长期漏网）：
 * 1. **拖拽调宽真的进入渲染链路** —— th 与 td 的宽度同步变化，且两者一致；
 * 2. **表头与表体的固定列偏移同源** —— `%` / px / 拖拽后三种情形下必须相等
 *    （历史缺陷：表头用 `parseFloat(width.replace("px",""))`、表体用
 *    `parseColumnWidthToPx`，同一个 `"50%"` 列在表头按 50px、表体按 100px 累加）；
 * 3. **未声明宽度的列不设置宽度** —— 保持「交给浏览器 auto」的既有语义；
 * 4. **`isNonPixelColumnWidth` 的三类豁免** —— 横向虚拟滚动「渲染优化」的
 *    安全判定（B8）：`undefined` / `auto` / 数字与 px 字符串**不算**不安全，
 *    只有真正解析不出像素的取值（`%` / `rem` / `calc()` …）才降级。
 *    豁免条件写错会**静默把虚拟滚动对绝大多数表格关掉**，故正反两侧都要钉。
 */
import { describe, test, expect, vi } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdTable from "../src/components/data-display/table/table.vue";
import { isNonPixelColumnWidth } from "../src/composables/table-column-width";
import type { Column } from "../src/components/data-display/table/types";

const data = [
  { a: "a", b: "b", c: "c" },
  { a: "a2", b: "b2", c: "c2" },
];

const mouse = (type: string, clientX: number) =>
  new MouseEvent(type, { clientX, cancelable: true, bubbles: true });

async function mountTable(columns: Column[], extra: Record<string, unknown> = {}) {
  const wrapper = mount(YdTable, { props: { columns, data, ...extra } });
  await nextTick();
  return wrapper;
}

/** 从行内样式串里取出某条声明的值（`width: 100px; min-width: 100px;` → `100px`） */
function styleValue(style: string | undefined, prop: string): string | undefined {
  const match = new RegExp(`(?:^|;)\\s*${prop}:\\s*([^;]+)`).exec(style ?? "");
  return match?.[1]?.trim();
}

function ths(wrapper: ReturnType<typeof mount>) {
  return wrapper.findAll("th");
}
function firstRowTds(wrapper: ReturnType<typeof mount>) {
  return wrapper.findAll("tbody tr")[0]!.findAll("td");
}

/** 拖拽某一列的调宽手柄：起点 0 → 目标位置 */
async function dragResize(
  wrapper: ReturnType<typeof mount>,
  thIndex: number,
  toClientX: number,
): Promise<void> {
  const handle = ths(wrapper)[thIndex]!.find(".yd-table__resize-handle");
  handle.element.dispatchEvent(mouse("mousedown", 0));
  document.dispatchEvent(mouse("mousemove", toClientX));
  document.dispatchEvent(mouse("mouseup", toClientX));
  await nextTick();
}

// ===========================================================================
// 1. 拖拽调宽进入渲染链路
// ===========================================================================
describe("YdTable 列宽 — 拖拽真的改变渲染宽度", () => {
  test("拖拽后 th 与 td 的宽度同步变化，且两者一致", async () => {
    const wrapper = await mountTable([
      { key: "a", title: "A", width: 100, resizable: true },
      { key: "b", title: "B", width: 80 },
    ]);

    const before = styleValue(ths(wrapper)[0]!.attributes("style"), "width");
    expect(before).toBe("100px");

    await dragResize(wrapper, 0, 120); // 100 → 220

    const thAfter = styleValue(ths(wrapper)[0]!.attributes("style"), "width");
    const tdAfter = styleValue(firstRowTds(wrapper)[0]!.attributes("style"), "width");
    expect(thAfter).toBe("220px");
    expect(tdAfter).toBe("220px");
    // 事件仍照常上报，供父组件持久化
    expect(wrapper.emitted("column-resize")).toEqual([["a", "220px"]]);
  });

  test("未拖拽的列宽度不受影响", async () => {
    const wrapper = await mountTable([
      { key: "a", title: "A", width: 100, resizable: true },
      { key: "b", title: "B", width: 80 },
    ]);
    await dragResize(wrapper, 0, 120);
    expect(styleValue(ths(wrapper)[1]!.attributes("style"), "width")).toBe("80px");
    expect(styleValue(firstRowTds(wrapper)[1]!.attributes("style"), "width")).toBe("80px");
  });

  test("未声明宽度的列不设置宽度（保持 auto 语义）", async () => {
    const wrapper = await mountTable([
      { key: "a", title: "A", width: 100 },
      { key: "b", title: "B" },
    ]);
    expect(styleValue(ths(wrapper)[1]!.attributes("style"), "width")).toBeUndefined();
    expect(styleValue(firstRowTds(wrapper)[1]!.attributes("style"), "width")).toBeUndefined();
  });
});

// ===========================================================================
// 1b. 宽度样式单一来源：minWidth / maxWidth 在所有消费者上一致
// ===========================================================================
describe("YdTable 列宽 — minWidth / maxWidth 全链路一致", () => {
  test("minWidth 在表头与表体一致（历史缺陷：表头忽略 col.minWidth）", async () => {
    const wrapper = await mountTable([{ key: "a", title: "A", width: 100, minWidth: 200 }]);
    expect(styleValue(ths(wrapper)[0]!.attributes("style"), "min-width")).toBe("200px");
    expect(styleValue(firstRowTds(wrapper)[0]!.attributes("style"), "min-width")).toBe("200px");
  });

  test("maxWidth 渲染到表头与表体", async () => {
    const wrapper = await mountTable([{ key: "a", title: "A", width: 100, maxWidth: 150 }]);
    expect(styleValue(ths(wrapper)[0]!.attributes("style"), "max-width")).toBe("150px");
    expect(styleValue(firstRowTds(wrapper)[0]!.attributes("style"), "max-width")).toBe("150px");
  });

  test("未声明 maxWidth 时不写入 max-width", async () => {
    const wrapper = await mountTable([{ key: "a", title: "A", width: 100 }]);
    expect(styleValue(ths(wrapper)[0]!.attributes("style"), "max-width")).toBeUndefined();
  });

  test("普通模式汇总行单元格带宽度样式（历史缺陷：完全没有 width）", async () => {
    const wrapper = await mountTable(
      [
        { key: "a", title: "A", width: 120 },
        { key: "b", title: "B", width: 80 },
      ],
      { showSummary: true, summaryMethod: () => ["合计", "x"] },
    );
    const cells = wrapper.findAll("tfoot .yd-table__summary-cell");
    expect(cells.length).toBe(2);
    expect(styleValue(cells[0]!.attributes("style"), "width")).toBe("120px");
    expect(styleValue(cells[1]!.attributes("style"), "width")).toBe("80px");
  });
});

// ===========================================================================
// 2. 表头 / 表体固定列偏移同源
// ===========================================================================
describe("YdTable 固定列 — 表头与表体偏移必须一致", () => {
  test("px 宽度：表头与表体偏移相同", async () => {
    const wrapper = await mountTable([
      { key: "a", title: "A", width: 100, fixed: "left" },
      { key: "b", title: "B", width: 80, fixed: "left" },
      { key: "c", title: "C", width: 60 },
    ]);
    expect(styleValue(ths(wrapper)[1]!.attributes("style"), "inset-inline-start")).toBe("100px");
    expect(styleValue(firstRowTds(wrapper)[1]!.attributes("style"), "inset-inline-start")).toBe(
      "100px",
    );
  });

  test("`%` 宽度：两侧都按回落值 100px 累加（历史缺陷：表头按 50px）", async () => {
    const wrapper = await mountTable([
      { key: "a", title: "A", width: "50%", fixed: "left" },
      { key: "b", title: "B", width: 80, fixed: "left" },
      { key: "c", title: "C", width: 60 },
    ]);
    const thLeft = styleValue(ths(wrapper)[1]!.attributes("style"), "inset-inline-start");
    const tdLeft = styleValue(firstRowTds(wrapper)[1]!.attributes("style"), "inset-inline-start");
    expect(thLeft).toBe("100px");
    expect(tdLeft).toBe("100px");
  });

  test("右侧固定列：表头与表体偏移相同", async () => {
    const wrapper = await mountTable([
      { key: "a", title: "A", width: 60 },
      { key: "b", title: "B", width: 80, fixed: "right" },
      { key: "c", title: "C", width: 50, fixed: "right" },
    ]);
    const thB = styleValue(ths(wrapper)[1]!.attributes("style"), "inset-inline-end");
    const tdB = styleValue(firstRowTds(wrapper)[1]!.attributes("style"), "inset-inline-end");
    expect(thB).toBe("50px");
    expect(tdB).toBe("50px");
  });

  test("拖拽固定列后，表头与表体的后续固定列偏移同步且一致", async () => {
    const wrapper = await mountTable([
      { key: "a", title: "A", width: 100, fixed: "left", resizable: true },
      { key: "b", title: "B", width: 80, fixed: "left" },
      { key: "c", title: "C", width: 60 },
    ]);
    await dragResize(wrapper, 0, 120); // a: 100 → 220

    const thLeft = styleValue(ths(wrapper)[1]!.attributes("style"), "inset-inline-start");
    const tdLeft = styleValue(firstRowTds(wrapper)[1]!.attributes("style"), "inset-inline-start");
    // 两侧都按**新宽度** 220 计算（历史缺陷：表体 220 / 表头仍 100，错位 120px）
    expect(thLeft).toBe("220px");
    expect(tdLeft).toBe("220px");
    // 被拖列自身宽度也同步
    expect(styleValue(ths(wrapper)[0]!.attributes("style"), "width")).toBe("220px");
    expect(styleValue(firstRowTds(wrapper)[0]!.attributes("style"), "width")).toBe("220px");
  });

  test("多级表头（分组列）下偏移仍一致", async () => {
    const wrapper = await mountTable([
      {
        title: "G",
        key: "g",
        children: [
          { key: "a", title: "A", width: 100, fixed: "left" },
          { key: "b", title: "B", width: 80, fixed: "left" },
        ],
      },
      { key: "c", title: "C", width: 60 },
    ]);
    const leafThs = ths(wrapper).filter((t) => t.classes().includes("yd-table__th"));
    const thB = leafThs.find((t) => t.text() === "B")!;
    const tdB = firstRowTds(wrapper)[1]!;
    expect(styleValue(thB.attributes("style"), "inset-inline-start")).toBe("100px");
    expect(styleValue(tdB.attributes("style"), "inset-inline-start")).toBe("100px");
  });
});

// ===========================================================================
// 3. 虚拟模式汇总行的宽度
// ===========================================================================
describe("YdTable 虚拟模式汇总行 — 宽度合法", () => {
  test("字符串宽度不被拼成非法值（历史缺陷：`50%` → `50%px` 整条失效）", async () => {
    const wrapper = await mountTable(
      [
        { key: "a", title: "A", width: "50%" },
        { key: "b", title: "B", width: 80 },
      ],
      {
        virtualScroll: true,
        height: 200,
        rowHeight: 40,
        showSummary: true,
        summaryMethod: () => ["s1", "s2"],
      },
    );
    const cells = wrapper.findAll(".yd-table__summary-cell");
    expect(cells.length).toBe(2);
    expect(styleValue(cells[0]!.attributes("style"), "width")).toBe("50%");
    expect(styleValue(cells[1]!.attributes("style"), "width")).toBe("80px");
  });
});

// ===========================================================================
// 4. 骨架屏 / 汇总行 / 表尾 的固定列也必须钉住
//
// 这三处此前**没有** sticky 偏移 —— 横向滚动时它们的固定列会跟着滚走，
// 而表体 td 的固定列钉住不动 → 错位。现补 `*-cell--fixed-*` 类 + `left` / `right`。
// ===========================================================================
describe("YdTable 固定列 — 骨架屏 / 汇总行 / 表尾 同样钉住", () => {
  const FIXED_COLS: Column[] = [
    { key: "a", title: "A", width: 100, fixed: "left" },
    { key: "b", title: "B", width: 80, fixed: "left" },
    { key: "c", title: "C", width: 60 },
  ];

  test("骨架屏：固定列带 fixed 类与累加偏移，非固定列不带", async () => {
    const wrapper = await mountTable(FIXED_COLS, { loading: true, skeleton: true });
    const cells = wrapper.findAll(".yd-table__skeleton-cell");
    expect(cells[0]!.classes()).toContain("yd-table__skeleton-cell--fixed-left");
    expect(styleValue(cells[0]!.attributes("style"), "inset-inline-start")).toBe("0px");
    expect(styleValue(cells[1]!.attributes("style"), "inset-inline-start")).toBe("100px");
    // 第三列非固定 → 既无类、也无偏移
    expect(cells[2]!.classes()).not.toContain("yd-table__skeleton-cell--fixed-left");
    expect(styleValue(cells[2]!.attributes("style"), "inset-inline-start")).toBeUndefined();
  });

  test("普通模式汇总行：固定列带 fixed 类与累加偏移", async () => {
    const wrapper = await mountTable(FIXED_COLS, {
      showSummary: true,
      summaryMethod: () => ["s1", "s2", "s3"],
    });
    const cells = wrapper.findAll("tfoot .yd-table__summary-cell");
    expect(cells.length).toBe(3);
    expect(cells[0]!.classes()).toContain("yd-table__summary-cell--fixed-left");
    expect(styleValue(cells[0]!.attributes("style"), "inset-inline-start")).toBe("0px");
    expect(styleValue(cells[1]!.attributes("style"), "inset-inline-start")).toBe("100px");
    expect(cells[2]!.classes()).not.toContain("yd-table__summary-cell--fixed-left");
  });

  test("普通模式表尾：固定列带 fixed 类与累加偏移", async () => {
    const wrapper = await mountTable(FIXED_COLS, {
      footerData: [{ a: "合计", b: "—", c: "—" }],
    });
    const cells = wrapper.findAll("tfoot .yd-table__footer-cell");
    expect(cells.length).toBe(3);
    expect(cells[0]!.classes()).toContain("yd-table__footer-cell--fixed-left");
    expect(styleValue(cells[0]!.attributes("style"), "inset-inline-start")).toBe("0px");
    expect(styleValue(cells[1]!.attributes("style"), "inset-inline-start")).toBe("100px");
    expect(cells[2]!.classes()).not.toContain("yd-table__footer-cell--fixed-left");
  });
});

/**
 * `auto` 是**受支持**的列宽声明（实测自适应，见 `table-column-auto-width.ts`）：
 * 像素值要等渲染后测量，测量就绪前按默认列宽回落是**预期行为**，
 * 不得打印「无法解析为像素值」告警 —— 否则等于把一个正常用法报成配置错误。
 *
 * ⚠️ 必须 `vi.resetModules()` 取全新模块实例：`warnedWidths` 是模块级去重表，
 * 复用旧实例会让「第二次调用本就不告警」冒充成「auto 不告警」（假绿）。
 */
describe("列宽解析告警（auto 豁免）", () => {
  test("auto 静默回落，而真正无法解析的取值仍必须告警（正反对照）", async () => {
    vi.resetModules();
    const fresh = await import("../src/composables/table-column-width");
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    // 正：`auto` 有明确语义（稍后由实测覆盖）→ 静默回落
    expect(fresh.parseColumnWidthToPx("auto")).toBe(fresh.DEFAULT_COLUMN_WIDTH_PX);
    expect(warn).not.toHaveBeenCalled();

    // 反：真正无法解析的取值仍必须告警 —— 否则「不告警」可能只是告警机制坏了
    expect(fresh.parseColumnWidthToPx("50%")).toBe(fresh.DEFAULT_COLUMN_WIDTH_PX);
    expect(warn).toHaveBeenCalledTimes(1);

    warn.mockRestore();
  });
});

/**
 * `isNonPixelColumnWidth` —— 横向虚拟滚动「渲染优化」的安全判定（B8）。
 *
 * ⚠️ 这是**豁免型**判据：判错的方向性后果不对称。
 * 把「安全」误判成「不安全」⇒ 虚拟滚动被静默关掉（性能退化、但界面正确）；
 * 把「不安全」误判成「安全」⇒ 折叠后总宽算错、滚动条长度漂移（**布局错误**）。
 * 因此必须**正反两侧成对**断言，且「三类豁免」要逐类单列 —— 只测一个 `"50%"` 会漏掉
 * 「顺手把 `auto` 也并进来」这类改动。
 *
 * ⚠️ 本组只关心**布尔判据**：`isNonPixelColumnWidth` 走的是
 * `parseOptionalColumnWidthToPx`（**不告警**的那一个），故此处无需静音。
 * 「无法解析要告警」是 `parseColumnWidthToPx` 的职责，由上一组用例负责。
 */
describe("isNonPixelColumnWidth — 渲染优化的安全判定（B8）", () => {
  test("三类豁免：未声明 / auto / 数字与 px 字符串 → 不算不安全", () => {
    // ⚠️ 本条的对照是下一条（「是 true」的那组）：本组全 `false`，
    //    单看它用 `() => false` 也能全绿，两条合起来才钉死。
    // ① 未声明：与固定列偏移同一取舍（按默认列宽参与累加）
    expect(isNonPixelColumnWidth(undefined)).toBe(false);
    // ② `auto`：受支持的特性，由实测回填像素值（`table-column-auto-width.ts`）
    expect(isNonPixelColumnWidth("auto")).toBe(false);
    // ③ 数字与 px 字符串：本就可解析
    expect(isNonPixelColumnWidth(100)).toBe(false);
    expect(isNonPixelColumnWidth(0)).toBe(false);
    expect(isNonPixelColumnWidth("100")).toBe(false);
    expect(isNonPixelColumnWidth("100px")).toBe(false);
    expect(isNonPixelColumnWidth(" 100.5PX ")).toBe(false);
    // 空串等价于「未声明」（`toCssWidth` 也把它归一成 `undefined`）
    expect(isNonPixelColumnWidth("")).toBe(false);
    expect(isNonPixelColumnWidth("   ")).toBe(false);
  });

  test("真正解析不出像素的取值 → 不安全（触发降级）", () => {
    // ⚠️ 必须至少有一条「是 true」的断言 —— 否则整组用 `() => false` 实现也能全绿
    //    （本判据最危险的错误形态就是「恒 false = 永不降级」）。
    for (const width of ["50%", "10rem", "2em", "5vw", "calc(100% - 10px)", "min-content"]) {
      expect(isNonPixelColumnWidth(width)).toBe(true);
    }
  });

  test("豁免的 `auto` 判据必须与自动列宽模块**同源**（不得各写一份）", async () => {
    // `table-column-auto-width.ts` 是 `isAutoColumnWidth` 的**再导出**，不是副本。
    // 若哪天有人为了「解耦」把它复制一份，两处对 `auto` 的理解会各自漂移：
    // 本判据放行 `auto`、而自动列宽模块不认它 ⇒ B7 实测回填的那条路悄悄断掉。
    const autoWidthModule = await import("../src/composables/table-column-auto-width");
    const widthModule = await import("../src/composables/table-column-width");
    expect(autoWidthModule.isAutoColumnWidth).toBe(widthModule.isAutoColumnWidth);
    // 正对照：确认拿到的确实是能判 `auto` 的那个函数（引用相等也可能是两个都坏了）
    expect(autoWidthModule.isAutoColumnWidth("auto")).toBe(true);
    expect(autoWidthModule.isAutoColumnWidth("50%")).toBe(false);
  });
});
