/**
 * 声明式表尾合并（A30 · `mergeFooterItems`）测试。
 *
 * `mergeFooterItems` 是 `mergeCells`（A29）的**表尾版**，算法同源
 * （`src/components/data-display/table/merge-layout.ts`），差别只在行下标口径：
 * `mergeCells.row` = 当前渲染数据的行下标，`mergeFooterItems.row` = `footerData` 的下标。
 *
 * 关键不变式：
 *  - 锚点单元格渲染 `colspan`，被覆盖的表尾单元格**不出现在 DOM**；
 *  - **只有 `colspan`，没有 `rowspan`** —— 类型层就没有该字段（虚拟模式表尾是 flex 的
 *    div 行，结构上无法表达跨行），因此不存在「虚拟模式下静默失效」的字段；
 *  - 前导特殊列（序号 / 多选 / 单选 / 展开）**不参与**合并（它们不属于 `leafColumns`）；
 *  - 锚点列不存在 / 跨度为 1 → 视为无合并，**静默忽略**（与 `mergeCells` 同口径）；
 *  - 虚拟滚动模式下没有真实 `colspan` 可用 → 锚点宽度 = **各跨列宽度之和**；
 *  - 运行时改 `mergeFooterItems` → 渲染随之更新。
 */
import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdTable from "../src/components/data-display/table/table.vue";
import type { Column } from "../src/components/data-display/table/types";

const COLS: Column[] = [
  { key: "label", title: "Label", width: 100 },
  { key: "amount", title: "Amount", width: 80 },
  { key: "tax", title: "Tax", width: 60 },
];
const DATA = [{ label: "A", amount: 1, tax: 0.1 }];
const FOOTER = [{ label: "合计", amount: 300, tax: 30 }];

type Wrapper = ReturnType<typeof mount>;

let wrapper: Wrapper | undefined;
afterEach(() => {
  wrapper?.unmount();
  wrapper = undefined;
});

async function mountTable(extra: Record<string, unknown> = {}): Promise<Wrapper> {
  wrapper = mount(YdTable, {
    props: { columns: COLS, data: DATA, footerData: FOOTER, ...extra },
  });
  await nextTick();
  return wrapper;
}

/** 从行内样式串里取出某条声明的值（按 `;` 切分后按**属性名全等**取，不做子串匹配） */
function styleValue(style: string | undefined, prop: string): string | undefined {
  for (const part of (style ?? "").split(";")) {
    const i = part.indexOf(":");
    if (i < 0) continue;
    if (part.slice(0, i).trim() !== prop) continue;
    return part.slice(i + 1).trim();
  }
  return undefined;
}

/** 第 index 条表尾行（普通模式是 `<tr>`、虚拟模式是 `div`，都用同一个 class 定位） */
const footerRow = (w: Wrapper, index: number) => w.findAll(".yd-table__footer-row")[index]!;
/** 第 index 条表尾行里的数据格（不含前导特殊列 —— 它们没有 `footer-cell` 之外的信息） */
const footerCells = (w: Wrapper, index: number) =>
  footerRow(w, index).findAll(".yd-table__footer-cell");

describe("YdTable mergeFooterItems — 声明式表尾合并（普通模式）", () => {
  test("横向合并：锚点 td 带 colspan，被覆盖列不渲染", async () => {
    const w = await mountTable({ mergeFooterItems: [{ row: 0, col: "label", colspan: 2 }] });
    const cells = footerCells(w, 0);
    expect(cells.length).toBe(2); // amount 被覆盖 → 不渲染
    expect(cells[0]!.attributes("colspan")).toBe("2");
    expect(cells[0]!.text()).toContain("合计");
    // 未被覆盖的列照常渲染，且内容来自 footerData
    expect(cells[1]!.text()).toContain("30");
  });

  test("正对照：不传 mergeFooterItems → 三格都在（历史行为不变）", async () => {
    const w = await mountTable();
    const cells = footerCells(w, 0);
    expect(cells.length).toBe(3);
    expect(cells[0]!.attributes("colspan")).toBe("1");
    expect(cells.map((c) => c.text())).toEqual(["合计", "300", "30"]);
  });

  test("多行表尾：row 只作用于指定的那一行", async () => {
    const w = await mountTable({
      footerData: [
        { label: "小计", amount: 100, tax: 10 },
        { label: "合计", amount: 300, tax: 30 },
      ],
      mergeFooterItems: [{ row: 1, col: "label", colspan: 3 }],
    });
    expect(footerCells(w, 0).length).toBe(3); // 第 0 行不受影响
    const row1 = footerCells(w, 1);
    expect(row1.length).toBe(1); // 整行被一个格覆盖
    expect(row1[0]!.attributes("colspan")).toBe("3");
    expect(row1[0]!.text()).toContain("合计");
  });

  test("跨度为 1 的项视为无合并（显式 colspan: 1 同样忽略）", async () => {
    const w = await mountTable({
      mergeFooterItems: [
        { row: 0, col: "label" }, // 未给 colspan → 默认 1 → 忽略
        { row: 0, col: "amount", colspan: 1 }, // 显式 1 → 忽略
      ],
    });
    const cells = footerCells(w, 0);
    expect(cells.length).toBe(3);
    expect(cells[1]!.attributes("colspan")).toBe("1");
  });

  test("锚点列不存在 → 静默忽略（全部照常渲染）", async () => {
    const w = await mountTable({ mergeFooterItems: [{ row: 0, col: "nope", colspan: 2 }] });
    expect(footerCells(w, 0).length).toBe(3);
  });

  test("越界 colspan：锚点保留声明的跨度，超出的部分不产生覆盖", async () => {
    const w = await mountTable({ mergeFooterItems: [{ row: 0, col: "label", colspan: 9 }] });
    const cells = footerCells(w, 0);
    // 只有 label 是锚点，amount / tax 被覆盖（第 3 列起不存在 → 不产生额外覆盖）
    expect(cells.length).toBe(1);
    expect(cells[0]!.attributes("colspan")).toBe("9");
  });

  test("前导特殊列不参与合并（seqColumn 的格照常在锚点之前渲染）", async () => {
    const w = await mountTable({
      seqColumn: true,
      mergeFooterItems: [{ row: 0, col: "label", colspan: 2 }],
    });
    const cells = footerCells(w, 0);
    // 序号格 + label(2) + tax = 3 个格；若前导格被当成列参与合并，这里会是 2
    expect(cells.length).toBe(3);
    expect(cells[0]!.text()).toBe(""); // 序号格无内容
    expect(cells[1]!.attributes("colspan")).toBe("2");
    expect(cells[2]!.text()).toContain("30");
  });

  test("运行时改 mergeFooterItems → 渲染随之更新", async () => {
    const w = await mountTable({ mergeFooterItems: [{ row: 0, col: "label", colspan: 2 }] });
    expect(footerCells(w, 0).length).toBe(2);

    await w.setProps({ mergeFooterItems: [{ row: 0, col: "amount", colspan: 2 }] });
    await nextTick();
    const cells = footerCells(w, 0);
    expect(cells.length).toBe(2); // 现在被覆盖的是 tax
    expect(cells[0]!.text()).toContain("合计"); // label 恢复渲染
    expect(cells[0]!.attributes("colspan")).toBe("1");
    expect(cells[1]!.attributes("colspan")).toBe("2");
    expect(cells[1]!.text()).toContain("300");
  });

  test("清空配置 → 合并完全撤销", async () => {
    const w = await mountTable({ mergeFooterItems: [{ row: 0, col: "label", colspan: 2 }] });
    expect(footerCells(w, 0).length).toBe(2);

    await w.setProps({ mergeFooterItems: [] });
    await nextTick();
    expect(footerCells(w, 0).length).toBe(3);
  });
});

describe("YdTable mergeFooterItems — 虚拟滚动模式", () => {
  const virtualProps = { virtualScroll: true, height: 300, rowHeight: 40 };

  test("被覆盖格不出现在 DOM，锚点宽度 = 各跨列宽度之和", async () => {
    const w = await mountTable({
      ...virtualProps,
      mergeFooterItems: [{ row: 0, col: "label", colspan: 2 }],
    });
    const cells = footerCells(w, 0);
    expect(cells.length).toBe(2); // amount 被覆盖
    // 虚拟模式没有 `colspan`，宽度只能求和：label(100) + amount(80) = 180
    expect(styleValue(cells[0]!.attributes("style"), "width")).toBe("180px");
    expect(styleValue(cells[0]!.attributes("style"), "min-width")).toBe("180px");
    // 未合并的列仍走 `columnWidthStyle`（唯一列宽实现）
    expect(styleValue(cells[1]!.attributes("style"), "width")).toBe("60px");
  });

  test("正对照：虚拟模式不传 mergeFooterItems → 每格宽度 = 各自列宽", async () => {
    const w = await mountTable({ ...virtualProps });
    const cells = footerCells(w, 0);
    expect(cells.length).toBe(3);
    expect(styleValue(cells[0]!.attributes("style"), "width")).toBe("100px");
    expect(styleValue(cells[1]!.attributes("style"), "width")).toBe("80px");
    expect(styleValue(cells[2]!.attributes("style"), "width")).toBe("60px");
  });

  test("普通模式与虚拟模式渲染出**同样数量**的表尾格", async () => {
    const mergeFooterItems = [{ row: 0, col: "label", colspan: 2 }];
    // 普通模式单独挂载（不走 helper，避免与 `afterEach` 的卸载重复）
    const normal = mount(YdTable, {
      props: { columns: COLS, data: DATA, footerData: FOOTER, mergeFooterItems },
    });
    await nextTick();
    const normalCount = footerCells(normal, 0).length;
    normal.unmount();

    // ⚠️ 必须先钉住「确实发生了合并」（3 列 → 2 格），否则两条分支都渲染 3 格时
    //    这个「数量一致」的断言在任何实现下都成立 —— 是一条永远绿的假测试。
    expect(normalCount).toBe(2);

    const w = await mountTable({ ...virtualProps, mergeFooterItems });
    expect(footerCells(w, 0).length).toBe(normalCount);
  });
});
