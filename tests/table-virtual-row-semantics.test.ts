/**
 * 虚拟表格的结构角色与行号（第二百轮）。
 *
 * `role="table"` 的子元素按 ARIA 规范必须是 `row` 或 `rowgroup`。修复前实测，
 * 容器的 4 个直接子元素里只有表头带 `role="row"`：
 *
 * ```
 * children of role=table:
 *   ["virtual-header[role=row]", "virtual-container[role=-]",
 *    "summary-row[role=-]", "footer[role=-]"]
 * ```
 *
 * 三个裸 `<div>` 会让读屏把表体、汇总行与表尾当成**表格之外**的内容 ——
 * 数据行虽在 `table-body` 内部写了 `role="row"`，但父级没有 `rowgroup`，
 * 中间隔着一层无语义元素，树结构是断的。
 *
 * 补角色后行号必须同时成立：`aria-rowcount` 是所有行（含汇总 / 表尾）的总数，
 * 且每条 `aria-rowindex` 不超出它。
 */
import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdTable from "../src/components/data-display/table/table.vue";

let wrapper: ReturnType<typeof mount> | undefined;

afterEach(() => {
  wrapper?.unmount();
  wrapper = undefined;
  document.body.innerHTML = "";
  localStorage.clear();
});

const columns = [
  { key: "name", title: "Name", width: 100 },
  { key: "age", title: "Age", width: 100 },
];
const data = Array.from({ length: 20 }, (_, i) => ({ id: i, name: `n${i}`, age: i }));

async function mountVirtual(extra: Record<string, unknown> = {}) {
  wrapper = mount(YdTable, {
    props: { columns, data, rowKey: "id", height: 300, virtualScrollThreshold: 1, ...extra },
    attachTo: document.body,
  });
  await nextTick();
  await nextTick();
  const table = document.body.querySelector<HTMLElement>("[role='table']");
  expect(table, "虚拟分支必须渲染 role=table 容器").not.toBeNull();
  return table!;
}

const summaryProps = {
  showSummary: true,
  summaryMethod: ({ columns: cols }: { columns: { key: string }[] }) =>
    cols.map((c) => ({ key: c.key, value: "s" })),
};

describe("YdTable 虚拟模式的结构角色", () => {
  test("role=table 的直接子元素只能是 row / rowgroup", async () => {
    const table = await mountVirtual({
      ...summaryProps,
      footerData: [{ name: "t1", age: 0 }],
    });

    const children = Array.from(table.children).map((el) => el.getAttribute("role"));
    // 反向对照：子元素数量必须是 4（表头 / 表体 / 汇总 / 表尾），
    // 否则「全部合法」可能只是因为没有子元素。
    expect(children.length, "四类行容器都应渲染").toBe(4);
    expect(children, "裸 <div> 会让读屏把整段内容排除在表格之外").toEqual([
      "row",
      "rowgroup",
      "row",
      "rowgroup",
    ]);
  });

  test("汇总行的单元格是 role=cell，数量与列数一致", async () => {
    const table = await mountVirtual(summaryProps);
    const summary = table.querySelector<HTMLElement>(".yd-table__summary-row");
    expect(summary, "开启 showSummary 后必须渲染汇总行").not.toBeNull();
    expect(summary!.getAttribute("role")).toBe("row");

    const cells = summary!.querySelectorAll("[role='cell']");
    // 列数 2 + 无特殊列；同时断言集合非空，避免选择器失效时恒真
    expect(cells.length, "单元格必须全部带 role=cell").toBe(2);
    expect(summary!.children.length, "行内不得有未标角色的子元素（否则单元格数对不上）").toBe(
      cells.length,
    );
  });

  test("表尾每行是 role=row、单元格是 role=cell", async () => {
    const table = await mountVirtual({ footerData: [{ name: "t1", age: 0 }] });
    const footer = table.querySelector<HTMLElement>(".yd-table__footer");
    expect(footer, "传入 footerData 后必须渲染表尾").not.toBeNull();
    expect(footer!.getAttribute("role")).toBe("rowgroup");

    const rows = footer!.querySelectorAll("[role='row']");
    expect(rows.length, "一条 footerData 对应一行").toBe(1);
    expect(rows[0]!.querySelectorAll("[role='cell']").length).toBe(2);
  });
});

describe("YdTable 虚拟模式的行号口径", () => {
  test("rowcount 计入汇总行与表尾行", async () => {
    // 20 条数据 + 表头 1 + 汇总 1 + 表尾 2 = 24
    const table = await mountVirtual({
      ...summaryProps,
      footerData: [
        { name: "t1", age: 0 },
        { name: "t2", age: 1 },
      ],
    });
    expect(table.getAttribute("aria-rowcount")).toBe("24");
  });

  test("每条 aria-rowindex 都落在 [1, rowcount] 内且互不重复", async () => {
    const table = await mountVirtual({
      ...summaryProps,
      footerData: [{ name: "t1", age: 0 }],
    });
    const rowcount = Number(table.getAttribute("aria-rowcount"));
    expect(rowcount).toBe(23);

    const indices = Array.from(table.querySelectorAll("[role='row']")).map((el) =>
      Number(el.getAttribute("aria-rowindex")),
    );
    // 反向对照：虚拟窗口至少渲染出表头 + 若干数据行 + 汇总 + 表尾
    expect(indices.length, "行集合不能为空，否则后续断言是空验证").toBeGreaterThan(5);
    for (const idx of indices) {
      expect(Number.isInteger(idx), "aria-rowindex 必须是整数").toBe(true);
      expect(idx).toBeGreaterThanOrEqual(1);
      expect(idx, "行号不得超出 aria-rowcount").toBeLessThanOrEqual(rowcount);
    }
    expect(new Set(indices).size, "行号不得重复").toBe(indices.length);
  });

  test("汇总行接在全部数据行之后", async () => {
    const table = await mountVirtual(summaryProps);
    // 20 条数据（行号 2..21）⇒ 汇总行是 22
    const summary = table.querySelector<HTMLElement>(".yd-table__summary-row");
    expect(summary!.getAttribute("aria-rowindex")).toBe("22");
    expect(table.getAttribute("aria-rowcount")).toBe("22");
  });

  test("无汇总无表尾时 rowcount 只含表头与数据行（与既有行为一致）", async () => {
    const table = await mountVirtual();
    expect(table.getAttribute("aria-rowcount")).toBe("21");
    expect(table.querySelector(".yd-table__summary-row")).toBeNull();
    expect(table.querySelector(".yd-table__footer")).toBeNull();
  });
});
