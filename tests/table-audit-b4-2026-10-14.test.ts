/**
 * 2026-10-14 综合审计 B4 批次复现/回归测试（P3）。
 *
 * 覆盖：
 *   B4-1 `skeletonRows || 5` → 显式传 0 被回落成 5 行（optional-value 反模式）
 *   B4-2 虚拟模式汇总行 `aria-rowindex="summary"` 非法取值（必须是 ≥1 的整数）
 *   B4-3 虚拟模式展开行把 `colspan` 写在 `<div>` 上（HTML 里 colspan 仅对 td/th 有效）
 *   B4-4 filterType 类型收紧后的运行时回归（未知取值仍回落 text 分支）
 *
 * 每条用例都**先红后绿**：B4-1/2/3 修复前必红（当时的错误行为被写进期望的反面）。
 */
import { describe, test, expect, afterEach } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdTable from "../src/components/data-display/table/table.vue";

const columns = [
  { key: "name", title: "Name" },
  { key: "age", title: "Age" },
];
const data = [
  { name: "Alice", age: 25 },
  { name: "Bob", age: 30 },
];

/** 全表所有 `aria-rowindex` 取值必须合法（WAI-ARIA：≥1 的整数） */
function collectInvalidAriaRowIndex(root: ReturnType<typeof mount>): string[] {
  const invalid: string[] = [];
  root.findAll("[aria-rowindex]").forEach((el) => {
    const value = el.element.getAttribute("aria-rowindex");
    if (value === null || !/^[1-9]\d*$/.test(value)) invalid.push(String(value));
  });
  return invalid;
}

describe("B4-1 骨架屏 skeletonRows 显式 0", () => {
  let wrapper: ReturnType<typeof mount>;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("显式传 0 应渲染 0 行骨架（曾经的缺陷：`|| 5` 回落成 5 行）", async () => {
    wrapper = mount(YdTable, {
      props: { columns, data: [], skeleton: true, skeletonRows: 0 },
    });
    await nextTick();
    const rows = wrapper.findAll(".yd-table__skeleton-row");
    expect(rows.length).toBe(0);
  });

  test("缺省仍渲染 5 行（props 默认值保持）", async () => {
    wrapper = mount(YdTable, {
      props: { columns, data: [], skeleton: true },
    });
    await nextTick();
    expect(wrapper.findAll(".yd-table__skeleton-row").length).toBe(5);
  });

  test("正数行数仍按给定值渲染", async () => {
    wrapper = mount(YdTable, {
      props: { columns, data: [], skeleton: true, skeletonRows: 3 },
    });
    await nextTick();
    expect(wrapper.findAll(".yd-table__skeleton-row").length).toBe(3);
  });
});

describe("B4-2 虚拟模式汇总行 aria-rowindex", () => {
  let wrapper: ReturnType<typeof mount>;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("汇总行不得带非法 aria-rowindex，且汇总内容照常渲染", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns,
        data,
        showSummary: true,
        summaryMethod: () => ["合计", 55],
        virtualScroll: true,
        height: 300,
        rowHeight: 32,
        rowKey: "name",
      },
    });
    await nextTick();

    const summaryRow = wrapper.find(".yd-table__summary-row");
    expect(summaryRow.exists()).toBe(true);
    expect(summaryRow.text()).toContain("合计");
    expect(collectInvalidAriaRowIndex(wrapper)).toEqual([]);
  });
});

describe("B4-3 虚拟模式展开行不得在 div 上写 colspan", () => {
  let wrapper: ReturnType<typeof mount>;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("点击展开图标后：展开行渲染 + 插槽内容可见 + 无 colspan 属性", async () => {
    const rows = Array.from({ length: 10 }, (_, i) => ({ id: i, name: `R${i}` }));
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name" }],
        data: rows,
        virtualScroll: true,
        expandable: true,
        rowHeight: 32,
        height: 320,
        rowKey: "id",
      },
      slots: {
        expand: `<div class="b4-expand-content">ROW-DETAIL</div>`,
      },
    });
    await nextTick();

    // 前置自证：展开图标存在（否则后面全部空过）
    const icon = wrapper.find(".yd-table__expand-icon");
    expect(icon.exists()).toBe(true);
    await icon.trigger("click");
    await nextTick();

    const expandRow = wrapper.find(".yd-table__expand-row");
    expect(expandRow.exists()).toBe(true);
    // 强断言：插槽内容真的渲染出来了（不是占位块）
    expect(wrapper.find(".b4-expand-content").exists()).toBe(true);
    expect(wrapper.text()).toContain("ROW-DETAIL");

    // colspan 只对 <td>/<th> 有效，写在 div 上是无效属性
    const cell = expandRow.find(".yd-table__expand-cell");
    expect(cell.exists()).toBe(true);
    expect(cell.element.getAttribute("colspan")).toBeNull();
    expect(cell.element.tagName).toBe("DIV");
  });

  test("非虚拟模式展开行的 td 仍带合法 colspan（两分支都不退化）", async () => {
    wrapper = mount(YdTable, {
      props: { columns, data, expandable: true },
      slots: { expand: `<div class="b4-normal-expand">DETAIL</div>` },
    });
    await nextTick();
    const icon = wrapper.find(".yd-table__expand-icon");
    expect(icon.exists()).toBe(true);
    await icon.trigger("click");
    await nextTick();

    const cell = wrapper.find(".yd-table__expand-row .yd-table__expand-cell");
    expect(cell.element.tagName).toBe("TD");
    // expandColSpan = 可见数据列(2) + 展开列(1) = 3（table-body.vue 的算法）
    expect(cell.element.getAttribute("colspan")).toBe("3");
    expect(wrapper.find(".b4-normal-expand").exists()).toBe(true);
  });
});

describe("B4-4 filterType 运行时回归", () => {
  let wrapper: ReturnType<typeof mount>;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("未声明 filterType 走 text 分支（输入框 + 运算符下拉）", async () => {
    const TableFilterDropdown = (
      await import("../src/components/data-display/table/table-filter-dropdown.vue")
    ).default;
    wrapper = mount(TableFilterDropdown, {
      props: { column: { key: "name", title: "Name" } },
    });
    await nextTick();
    expect(wrapper.find("select.yd-table__filter-select").exists()).toBe(true);
    expect(wrapper.find("input.yd-table__filter-input").exists()).toBe(true);
  });

  test("未知 filterType 不得渲染出任何分支控件（回落 text 分支）", async () => {
    const TableFilterDropdown = (
      await import("../src/components/data-display/table/table-filter-dropdown.vue")
    ).default;
    wrapper = mount(TableFilterDropdown, {
      props: {
        column: { key: "name", title: "Name", filterType: "bogus-type" },
      },
    });
    await nextTick();
    // `v-if="filterType === 'text' || !filterType"` 之后没有任何 else 命中 →
    // 只有footer；等价于 text 分支的输入结构（select + input）必须存在
    expect(wrapper.find("select.yd-table__filter-select").exists()).toBe(true);
  });
});
