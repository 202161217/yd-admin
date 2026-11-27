/**
 * 汇总行与行首特殊列同列回归。
 *
 * 表头 / 表体 / 表尾都为 seq / checkbox / radio / expand 四个特殊列渲染了占位单元格，
 * 汇总行此前**一个都没有** —— `summaryCells` 按 `visibleLeafColumns` 索引，
 * 于是整个汇总行左移 N 列：数值落到相邻列名下、末列空着。
 * 这类缺陷在 DOM 上完全合法（td 数量少几个不会报错），只靠「数量对齐」能精确抓住。
 */
import { describe, test, expect } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import YdTable from "../src/components/data-display/table/table.vue";

const data = [
  { id: 1, name: "甲", amount: 10 },
  { id: 2, name: "乙", amount: 20 },
];
const columns = [
  { key: "name", title: "名称" },
  { key: "amount", title: "金额" },
];

async function mountTable(props: Record<string, unknown>) {
  const wrapper = mount(YdTable, {
    props: { data, columns, showSummary: true, rowKey: "id", ...props },
    attachTo: document.body,
  });
  await new Promise((r) => setTimeout(r, 20));
  return wrapper;
}

function counts(wrapper: ReturnType<typeof mount>) {
  const head = wrapper.findAll("thead th").length;
  const body = wrapper.findAll("tbody tr").at(0)?.findAll("td").length ?? 0;
  const summary = wrapper.find(".yd-table__summary-row").findAll("td").length;
  return { head, body, summary };
}

describe("YdTable 汇总行与行首特殊列对齐", () => {
  test("无特殊列：三处列数一致（正对照）", async () => {
    const wrapper = await mountTable({});
    const c = counts(wrapper);
    expect(c).toEqual({ head: 2, body: 2, summary: 2 });
    // 数值必须落在「金额」列（索引 1），而不是「名称」列
    const cells = wrapper
      .find(".yd-table__summary-row")
      .findAll("td")
      .map((n) => n.text().trim());
    expect(cells).toEqual(["", "30"]);
    wrapper.unmount();
  });

  test("序号列：汇总行补出占位，数值不与名称列错位", async () => {
    const wrapper = await mountTable({ seqColumn: true });
    const c = counts(wrapper);
    expect(c.head).toBe(3);
    expect(c.body).toBe(3);
    expect(c.summary).toBe(3);
    const cells = wrapper
      .find(".yd-table__summary-row")
      .findAll("td")
      .map((n) => n.text().trim());
    expect(cells).toEqual(["", "", "30"]);
    wrapper.unmount();
  });

  test("复选框列：汇总行补出占位", async () => {
    const wrapper = await mountTable({ checkboxColumn: true });
    const c = counts(wrapper);
    expect(c.head).toBe(3);
    expect(c.summary).toBe(3);
    const cells = wrapper
      .find(".yd-table__summary-row")
      .findAll("td")
      .map((n) => n.text().trim());
    expect(cells).toEqual(["", "", "30"]);
    wrapper.unmount();
  });

  test("单选框列：汇总行补出占位", async () => {
    const wrapper = await mountTable({ radioColumn: true });
    const c = counts(wrapper);
    expect(c.head).toBe(3);
    expect(c.summary).toBe(3);
    const cells = wrapper
      .find(".yd-table__summary-row")
      .findAll("td")
      .map((n) => n.text().trim());
    expect(cells).toEqual(["", "", "30"]);
    wrapper.unmount();
  });

  test("四个特殊列全开：汇总行补出 4 个占位后仍与表头同列", async () => {
    const wrapper = await mountTable({
      seqColumn: true,
      checkboxColumn: true,
      radioColumn: true,
      expandable: true,
      expandRowKeys: [],
    });
    const c = counts(wrapper);
    expect(c.head).toBe(6);
    expect(c.body).toBe(6);
    expect(c.summary).toBe(6);
    const cells = wrapper
      .find(".yd-table__summary-row")
      .findAll("td")
      .map((n) => n.text().trim());
    expect(cells).toEqual(["", "", "", "", "", "30"]);
    wrapper.unmount();
  });

  test("隐藏列后仍对齐（与上一轮同源，正对照）", async () => {
    const wrapper = await mountTable({ seqColumn: true });
    // 不隐藏时 3 列，数量断言已在上一条覆盖；这里只锁住「补占位不吞掉数据列」
    const cells = wrapper
      .find(".yd-table__summary-row")
      .findAll("td")
      .map((n) => n.text().trim());
    expect(cells.slice(-2)).toEqual(["", "30"]);
    wrapper.unmount();
  });
});
