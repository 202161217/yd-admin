/**
 * D-1 回归：列自定义隐藏列必须同时作用于
 * **表头 / 表尾 / 汇总行 / 骨架屏 / 固定列偏移** —— 而不只是表体。
 *
 * 修复前（红）的症状：
 * - 表头渲染**全量**列、表体渲染**可见**列 ⇒ 表头与表体**错列**（3 个 th vs 2 个 td）；
 * - 表尾 / 汇总行 / 骨架屏同样渲染全量列（表尾比表头多一格）；
 * - 分组表头不剪枝 ⇒ 隐藏叶子后组头 `colspan` 与表体列数不符；
 * - 固定列偏移按**全量**列累加 ⇒ 隐藏一个左侧固定列后，其后的固定列 `left` 多算一段。
 *
 * ⚠️ `useTableCustom` 的 `resolvedConfig.storageKey` **默认 `"default"`**
 *    ⇒ 列可见性真的写 `localStorage["yd-table-custom-default"]`，下次挂载 `initVisibility`
 *    会读回 ⇒ 用例之间会串状态。逐例清理。
 */
import { describe, test, expect, beforeEach, afterEach } from "vite-plus/test";
import { mount, type VueWrapper } from "@vue/test-utils";
import { nextTick } from "vue";
import YdTable from "../src/components/data-display/table/table.vue";

let wrapper: VueWrapper | null = null;

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  wrapper?.unmount();
  wrapper = null;
  document.body.innerHTML = "";
  localStorage.clear();
});

function mountTable(props: Record<string, unknown>): VueWrapper {
  wrapper = mount(YdTable, { props });
  return wrapper;
}

/** 取内联样式的某个属性值（按属性名取值 —— 不做「字符串包含」判定） */
function styleProp(el: Element | undefined, prop: string): string {
  return (el as HTMLElement | undefined)?.style?.getPropertyValue(prop) ?? "";
}

const threeColumns = [
  { key: "name", title: "Name", width: 100 },
  { key: "age", title: "Age", width: 100 },
  { key: "city", title: "City", width: 100 },
];
const threeRows = [{ name: "Alice", age: 25, city: "Beijing" }];

describe("D-1 列自定义隐藏列的作用面", () => {
  test("对照：未隐藏任何列时表头 / 表体 / 表尾同列（行为不变）", async () => {
    const w = mountTable({
      columns: threeColumns,
      data: threeRows,
      footerData: [{ name: "合计", age: 25, city: "-" }],
    });
    await nextTick();

    expect(w.findAll("thead th").map((t) => t.text())).toEqual(["Name", "Age", "City"]);
    expect(
      w
        .findAll("tbody tr")
        .at(0)!
        .findAll("td")
        .map((t) => t.text()),
    ).toEqual(["Alice", "25", "Beijing"]);
    expect(w.findAll("tfoot td").map((t) => t.text())).toEqual(["合计", "25", "-"]);
  });

  test("普通模式：隐藏列同时作用于表头与表体", async () => {
    const w = mountTable({
      columns: threeColumns,
      data: threeRows,
      customConfig: { defaultHidden: ["age"] },
    });
    await nextTick();

    // 表头不再渲染被隐藏的 Age 列
    expect(w.findAll("thead th").map((t) => t.text())).toEqual(["Name", "City"]);
    // 且与表体**同列同序**
    expect(
      w
        .findAll("tbody tr")
        .at(0)!
        .findAll("td")
        .map((t) => t.text()),
    ).toEqual(["Alice", "Beijing"]);
  });

  test("普通模式：汇总行与表尾都不渲染被隐藏的列", async () => {
    const w = mountTable({
      columns: [
        { key: "name", title: "Name" },
        { key: "n", title: "N" },
      ],
      data: [{ name: "A", n: 1 }],
      showSummary: true,
      footerData: [{ name: "合计", n: 1 }],
      customConfig: { defaultHidden: ["name"] },
    });
    await nextTick();

    expect(w.findAll("thead th").map((t) => t.text())).toEqual(["N"]);
    // 汇总行：只剩 N 列，值是数值求和
    const summary = w.findAll("tfoot.yd-table__summary-row td");
    expect(summary.map((t) => t.text())).toEqual(["1"]);
    // 表尾：同样只剩 N 列
    const footer = w.findAll("tfoot.yd-table__footer td");
    expect(footer.map((t) => t.text())).toEqual(["1"]);
  });

  test("分组表头：隐藏叶子后组头 colspan 与表体列数一致", async () => {
    const w = mountTable({
      columns: [
        {
          key: "g1",
          title: "G1",
          children: [
            { key: "a", title: "A" },
            { key: "b", title: "B" },
            { key: "d", title: "D" },
          ],
        },
        { key: "c", title: "C" },
      ],
      data: [{ a: 1, b: 2, d: 4, c: 3 }],
      customConfig: { defaultHidden: ["a"] },
    });
    await nextTick();

    const rows = w.findAll("thead tr");
    expect(rows.length).toBe(2);
    // 第一行：组头（跨 2 个可见叶子）+ C（跨 2 行）
    const groupRow = rows[0]!.findAll("th");
    expect(groupRow.map((t) => t.text())).toEqual(["G1", "C"]);
    expect(groupRow[0]!.attributes("colspan")).toBe("2");
    // 第二行：只剩 B / D
    expect(rows[1]!.findAll("th").map((t) => t.text())).toEqual(["B", "D"]);
    // 表体同列
    expect(
      w
        .findAll("tbody tr")
        .at(0)!
        .findAll("td")
        .map((t) => t.text()),
    ).toEqual(["2", "4", "3"]);
  });

  test("分组表头：整组叶子全隐藏时组头一并消失", async () => {
    const w = mountTable({
      columns: [
        {
          key: "g1",
          title: "G1",
          children: [
            { key: "a", title: "A" },
            { key: "b", title: "B" },
          ],
        },
        { key: "c", title: "C" },
      ],
      data: [{ a: 1, b: 2, c: 3 }],
      customConfig: { defaultHidden: ["a", "b"] },
    });
    await nextTick();

    // 组内无可见叶子 ⇒ 退回单层表头，且与表体同列
    expect(w.findAll("thead tr").length).toBe(1);
    expect(w.findAll("thead th").map((t) => t.text())).toEqual(["C"]);
    expect(
      w
        .findAll("tbody tr")
        .at(0)!
        .findAll("td")
        .map((t) => t.text()),
    ).toEqual(["3"]);
  });

  test("骨架屏：隐藏列不渲染骨架格", async () => {
    const w = mountTable({
      columns: threeColumns,
      data: [],
      skeleton: true,
      customConfig: { defaultHidden: ["age"] },
    });
    await nextTick();

    expect(w.findAll(".yd-table__skeleton-header-row th")).toHaveLength(2);
    expect(w.findAll(".yd-table__skeleton-row").at(0)!.findAll("td")).toHaveLength(2);
  });

  test("固定列偏移：按可见列累加，且表头与表体同源", async () => {
    const columns = [
      { key: "a", title: "A", width: 100, fixed: "left" as const },
      { key: "b", title: "B", width: 50, fixed: "left" as const },
      { key: "c", title: "C", width: 100 },
    ];
    const data = [{ a: 1, b: 2, c: 3 }];

    // 对照：不隐藏时 b 的 left = a 的宽度（证明偏移确实按列宽累加，而非恒 0）
    const wPlain = mountTable({ columns, data });
    await nextTick();
    expect(styleProp(wPlain.find('thead th[data-col-key="b"]').element, "inset-inline-start")).toBe(
      "100px",
    );
    expect(
      styleProp(wPlain.find('tbody tr td[data-col-key="b"]').element, "inset-inline-start"),
    ).toBe("100px");
    wPlain.unmount();

    // 隐藏 a 后：b 前面没有可见列 ⇒ left 归 0，且表头与表体一致
    const w = mountTable({ columns, data, customConfig: { defaultHidden: ["a"] } });
    await nextTick();
    const thB = w.find('thead th[data-col-key="b"]');
    const tdB = w.find('tbody tr td[data-col-key="b"]');
    expect(thB.exists()).toBe(true);
    expect(tdB.exists()).toBe(true);
    expect(styleProp(thB.element, "inset-inline-start")).toBe("0px");
    expect(styleProp(tdB.element, "inset-inline-start")).toBe("0px");
  });

  test("虚拟滚动模式：表头 / 汇总行 / 表尾与表体同列", async () => {
    const w = mountTable({
      columns: [
        { key: "name", title: "Name", width: 100 },
        { key: "n", title: "N", width: 100 },
      ],
      data: [
        { name: "A", n: 1 },
        { name: "B", n: 2 },
      ],
      virtualScroll: true,
      height: 200,
      showSummary: true,
      footerData: [{ name: "合计", n: 3 }],
      customConfig: { defaultHidden: ["name"] },
    });
    await nextTick();

    const headers = w.findAll(".yd-table__virtual-header [role='columnheader']");
    expect(headers.map((h) => h.text())).toEqual(["N"]);
    expect(w.findAll(".yd-table__summary-row > div").map((c) => c.text())).toEqual(["3"]);
    expect(w.findAll(".yd-table__footer-cell").map((c) => c.text())).toEqual(["3"]);
  });
});
