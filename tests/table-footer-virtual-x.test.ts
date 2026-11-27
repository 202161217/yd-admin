/**
 * 横向虚拟滚动下的表尾：列源必须与表头 / 表体同源（切片列 + 占位列）。
 *
 * 表头 / 表体拿 `virtualX.columns`（切片），而表尾此前固定遍历
 * `visibleLeafColumns`（全量）⇒ 宽表滚到中间时，表尾仍是全部列的单元格，
 * 整行宽度与滚动条对不上，且首个单元格错位到固定列上方。
 *
 * ⚠️ 与汇总行（`tests/table-summary-virtual-x.test.ts`）是同一族的第二处：
 *    汇总行的列源上一轮才修，表尾当时没有被一起检查 —— 同族里只修一处就是缺口。
 * ⚠️ 横向虚拟的激活条件是 `containerWidth > 0`，happy-dom 不做布局、`clientWidth` 恒 0，
 *    必须打桩 getter，否则整条分支在测试里根本不会执行。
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
const footerData = [Object.fromEntries(columns.map((c, i) => [c.key, `F${i}`]))];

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
      footerData,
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

function counts(wrapper) {
  return {
    head: wrapper.findAll(".yd-table__virtual-header .yd-table__th").length,
    body: wrapper.findAll(".yd-table__tr").at(0)?.findAll(".yd-table__td").length ?? 0,
    footer:
      wrapper.findAll(".yd-table__footer-row").at(0)?.findAll(".yd-table__footer-cell").length ?? 0,
  };
}

describe("YdTable 横向虚拟滚动下的表尾列源", () => {
  test("列数较少时不切片：三处列数一致（正对照）", async () => {
    const wrapper = await mountTable({
      columns: columns.slice(0, 3),
      data: [Object.fromEntries(columns.slice(0, 3).map((c, i) => [c.key, i + 1]))],
      footerData: [Object.fromEntries(columns.slice(0, 3).map((c, i) => [c.key, `F${i}`]))],
      virtualXConfig: { enabled: true, threshold: 10, overscan: 1 },
    });
    const c = counts(wrapper);
    expect(c.head).toBe(3);
    expect(c.footer).toBe(3);
    wrapper.unmount();
  });

  test("横向虚拟生效：表尾列数与表头 / 表体一致（切片后）", async () => {
    const wrapper = await mountTable();
    const c = counts(wrapper);
    expect(c.head).toBeGreaterThan(0);
    expect(c.head).toBeLessThan(COLS);
    expect(c.body).toBe(c.head);
    expect(c.footer).toBe(c.head);
    wrapper.unmount();
  });

  test("滚动到中段：表尾首格不再是 c0（列源随滚动切片）", async () => {
    const wrapper = await mountTable();
    // happy-dom 的 scrollLeft 不可写，必须打桩 + 派发 scroll + 等一帧（handleScroll 走 rAF）
    const scroller = wrapper.find(".yd-table__wrapper").element as HTMLElement;
    const sl = 1200;
    Object.defineProperty(scroller, "scrollLeft", { configurable: true, get: () => sl });
    scroller.dispatchEvent(new Event("scroll"));
    await new Promise((r) => setTimeout(r, 80));

    const cells =
      wrapper.findAll(".yd-table__footer-row").at(0)?.findAll(".yd-table__footer-cell") ?? [];
    // 空集合会让下面的断言变成空验证
    expect(cells.length).toBeGreaterThanOrEqual(3);
    // 首尾各一个**占位列**（只占宽度、无文字），与表头 / 表体同构；
    // 中间是切片列 —— scrollLeft=1200 → viewLeft=1200 → start=10 → overscan 后 9
    expect(cells.map((c) => c.text().trim())).toEqual([
      "",
      "F9",
      "F10",
      "F11",
      "F12",
      "F13",
      "F14",
      "",
    ]);
    wrapper.unmount();
  });
});
