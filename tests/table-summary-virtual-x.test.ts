/**
 * 横向虚拟滚动下的汇总行：列源必须与表头 / 表体同源（切片列 + 占位列）。
 *
 * 表头 / 表体拿的是 `virtualX.columns`（切片），而汇总行此前固定遍历
 * `visibleLeafColumns`（全量）⇒ 宽表滚到中间时，汇总行仍是全部列的单元格，
 * 首格还会错位到固定列上方。
 *
 * ⚠️ 横向虚拟的激活条件是 `containerWidth > 0`，happy-dom 不做布局、`clientWidth` 恒 0。
 *    必须打桩 `clientWidth` 的 getter，否则整条分支在测试里根本不会执行
 *    （「跳过与查过没问题长得一模一样」）。
 */
import { describe, test, expect, beforeEach, afterEach } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import YdTable from "../src/components/data-display/table/table.vue";

const COLS = 20;
const COL_W = 120;
const VIEW_W = 400;

const columns = Array.from({ length: COLS }, (_, i) => ({
  key: `c${i}`,
  title: `列${i}`,
  width: COL_W,
}));
const data = [
  Object.fromEntries(columns.map((c, i) => [c.key, i + 1])),
  Object.fromEntries(columns.map((c, i) => [c.key, (i + 1) * 2])),
];

let restore = null;

beforeEach(() => {
  const proto = HTMLElement.prototype;
  const desc = Object.getOwnPropertyDescriptor(proto, "clientWidth");
  Object.defineProperty(proto, "clientWidth", {
    configurable: true,
    get() {
      return VIEW_W;
    },
  });
  restore = () => {
    if (desc) Object.defineProperty(proto, "clientWidth", desc);
    else delete proto.clientWidth;
  };
});

afterEach(() => {
  restore?.();
  restore = null;
});

async function mountTable(props = {}) {
  const wrapper = mount(YdTable, {
    props: {
      data,
      columns,
      showSummary: true,
      rowKey: "c0",
      height: 300,
      virtualScroll: true,
      virtualXConfig: { enabled: true, threshold: 3, overscan: 1 },
      ...props,
    },
    attachTo: document.body,
  });
  await new Promise((r) => setTimeout(r, 60));
  return wrapper;
}

function cellCounts(wrapper) {
  return {
    head: wrapper.findAll(".yd-table__virtual-header .yd-table__th").length,
    body: wrapper.findAll(".yd-table__tr").at(0)?.findAll(".yd-table__td").length ?? 0,
    summary: wrapper.findAll(".yd-table__summary-row .yd-table__summary-cell").length,
  };
}

describe("YdTable 横向虚拟滚动下的汇总行列源", () => {
  test("列数较少时不切片：三处列数一致（正对照）", async () => {
    const wrapper = await mountTable({
      columns: columns.slice(0, 3),
      data: [Object.fromEntries(columns.slice(0, 3).map((c, i) => [c.key, i + 1]))],
      virtualXConfig: { enabled: true, threshold: 10, overscan: 1 },
    });
    const c = cellCounts(wrapper);
    expect(c.head).toBe(3);
    expect(c.summary).toBe(3);
    wrapper.unmount();
  });

  test("横向虚拟生效：汇总行列数与表头 / 表体一致（切片后）", async () => {
    const wrapper = await mountTable();
    const c = cellCounts(wrapper);
    // 表格宽度 20×120 = 2400px，视口 400px ⇒ 必然切片；三处必须同为切片后的列数
    expect(c.head).toBeGreaterThan(0);
    expect(c.head).toBeLessThan(COLS);
    expect(c.summary).toBe(c.head);
    expect(c.body).toBe(c.head);
    wrapper.unmount();
  });

  test("切片后汇总值按列 key 对齐，不因下标错位而串列", async () => {
    const wrapper = await mountTable();
    const cells = wrapper.findAll(".yd-table__summary-row .yd-table__summary-cell");
    // 每个数据列的汇总是两行之和 = (i+1) * 3；占位列没有对应 key、渲染为空
    for (const cell of cells) {
      const key = cell.attributes("data-col-key") ?? "";
      const text = cell.text().trim();
      const m = /^c(\d+)$/.exec(key);
      if (m) {
        const i = Number(m[1]);
        expect(text).toBe(String((i + 1) * 3));
      }
    }
    wrapper.unmount();
  });

  test("滚动到中段：汇总值与所在列 key 仍一一对应（下标 ≠ 全量下标）", async () => {
    const wrapper = await mountTable();
    // happy-dom 的 scrollLeft 恒为 0，必须打桩成可写，否则「滚到中间」不成立、
    // 切片起点永远是 0，按下标取值与按 key 取值会给出相同结果（假绿）。
    const scroller = wrapper.find(".yd-table__wrapper").element as HTMLElement;
    let sl = 1200;
    Object.defineProperty(scroller, "scrollLeft", { configurable: true, get: () => sl });
    scroller.dispatchEvent(new Event("scroll"));
    await new Promise((r) => setTimeout(r, 80));
    void sl;

    const cells = wrapper.findAll(".yd-table__summary-row .yd-table__summary-cell");
    const dataCells = cells.filter((c) => /^c\d+$/.test(c.attributes("data-col-key") ?? ""));
    // 空集合会让下面的循环变成空验证，先钉住数量
    expect(dataCells.length).toBeGreaterThanOrEqual(3);
    // 精确断言切片起点：scrollLeft=1200 → viewLeft=1200 → start=10 → overscan 后 9
    expect(dataCells.map((c) => c.attributes("data-col-key"))).toEqual([
      "c9",
      "c10",
      "c11",
      "c12",
      "c13",
      "c14",
    ]);

    for (const cell of dataCells) {
      const key = cell.attributes("data-col-key")!;
      const i = Number(key.slice(1));
      expect(cell.text().trim()).toBe(String((i + 1) * 3));
    }
    wrapper.unmount();
  });
});
