/**
 * 行拖拽把手列：表头 / 表尾 / 汇总行都必须与表体同列。
 *
 * 表体在 `rowDrag.enabled` 时于序号列之后渲染一个 40px 的把手列，
 * 而表头、表尾、汇总行此前**都没有**这一列 —— 表体比表头多 1 列，
 * 整张表的列标题相对数据整体左移一格。DOM 完全合法、控制台无报错，
 * 只能靠「三处列数必须相等」这类结构断言发现。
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
  return {
    head: wrapper.findAll("thead th").length,
    body: wrapper.findAll("tbody tr").at(0)?.findAll("td").length ?? 0,
    summary: wrapper.find(".yd-table__summary-row").findAll("td").length,
  };
}

function summaryTexts(wrapper: ReturnType<typeof mount>) {
  return wrapper
    .find(".yd-table__summary-row")
    .findAll("td")
    .map((n) => n.text().trim());
}

describe("YdTable 行拖拽把手列与表头 / 汇总行对齐", () => {
  test("未开启拖拽：三处列数一致（正对照）", async () => {
    const wrapper = await mountTable({});
    expect(counts(wrapper)).toEqual({ head: 2, body: 2, summary: 2 });
    expect(summaryTexts(wrapper)).toEqual(["", "30"]);
    wrapper.unmount();
  });

  test("开启行拖拽：表头补出 40px 占位，三处列数一致", async () => {
    const wrapper = await mountTable({ rowDrag: { enabled: true } });
    // 表体为「把手 + 名称 + 金额」= 3 列；表头与汇总行必须同为 3
    expect(counts(wrapper)).toEqual({ head: 3, body: 3, summary: 3 });
    wrapper.unmount();
  });

  test("行拖拽 + 序号列：列数一致且汇总数值落在金额列", async () => {
    const wrapper = await mountTable({ rowDrag: { enabled: true }, seqColumn: true });
    expect(counts(wrapper)).toEqual({ head: 4, body: 4, summary: 4 });
    // 序号 / 把手 / 名称 / 金额 —— 汇总只该在最后一列有值
    expect(summaryTexts(wrapper)).toEqual(["", "", "", "30"]);
    wrapper.unmount();
  });

  test("行拖拽 + 复选框列：列数一致", async () => {
    const wrapper = await mountTable({ rowDrag: { enabled: true }, checkboxColumn: true });
    expect(counts(wrapper)).toEqual({ head: 4, body: 4, summary: 4 });
    wrapper.unmount();
  });

  test("行拖拽 + 四个特殊列：仍保持列数一致", async () => {
    const wrapper = await mountTable({
      rowDrag: { enabled: true },
      seqColumn: true,
      checkboxColumn: true,
      radioColumn: true,
      expandable: true,
    });
    // 把手 + 序号 + 勾选 + 单选 + 展开 + 2 数据列 = 7
    expect(counts(wrapper)).toEqual({ head: 7, body: 7, summary: 7 });
    expect(summaryTexts(wrapper)).toEqual(["", "", "", "", "", "", "30"]);
    wrapper.unmount();
  });

  test("表尾（footerData）也补出把手占位", async () => {
    const wrapper = await mountTable({
      rowDrag: { enabled: true },
      footerData: [{ name: "合计", amount: 30 }],
    });
    const footerRow = wrapper.findAll("tfoot.yd-table__footer tr").at(0);
    expect(footerRow).toBeTruthy();
    const footerCells = footerRow!.findAll("td");
    // 把手 + 名称 + 金额
    expect(footerCells.length).toBe(3);
    wrapper.unmount();
  });
});
