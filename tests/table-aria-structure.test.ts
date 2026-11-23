import { describe, test, expect, afterEach, vi } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdTable from "../src/components/data-display/table/table.vue";

/**
 * 表格的 `role="table"` 必须落在**真正包含行**的元素上。
 *
 * 曾经的缺陷（2026-11-22 探针确认）：根 `div` 挂 `role="table"`，
 * 而它的**直接子树里没有任何 `role="row"` / `role="rowgroup"`** ——
 * 非虚拟模式把行放在内层原生 `<table>` 里，虚拟模式放在更深的
 * `virtual-container` 里。读屏按 `role="table"` 取子结构，看到的是
 * 一张空表 + 一段无关内容：行数 0、列名缺失、无表格导航。
 *
 * 现在：非虚拟模式语义由原生 `<table>` 承担（浏览器自带 table 语义，
 * 不需要显式 role），虚拟模式由 `virtual-container` 承担。
 */

const makeRows = (n: number) => Array.from({ length: n }, (_, i) => ({ name: `U${i}` }));
const COLUMNS = [{ key: "name", title: "Name" }];

describe("table aria structure", () => {
  let wrapper: ReturnType<typeof mount> | undefined;
  afterEach(() => {
    wrapper?.unmount();
    wrapper = undefined;
  });

  test("normal mode: no role=table on root, native table carries the semantics", async () => {
    wrapper = mount(YdTable, {
      props: { columns: COLUMNS, data: makeRows(3), ariaLabel: "Users" },
    });
    await nextTick();
    const root = wrapper.element as HTMLElement;

    // 根不得再声明 role="table"：它不包含任何 row/rowgroup 后代
    expect(root.getAttribute("role")).toBeNull();

    const table = root.querySelector("table") as HTMLElement;
    expect(table).toBeTruthy();
    expect(table.getAttribute("aria-label")).toBe("Users");
    // 行确实在这张表里（语义载体与行同属一棵子树）
    expect(table.querySelectorAll("tr").length).toBeGreaterThan(0);
  });

  test("normal mode: aria-busy sits on the native table", async () => {
    wrapper = mount(YdTable, {
      props: { columns: COLUMNS, data: makeRows(2), loading: true },
    });
    await nextTick();
    const table = (wrapper.element as HTMLElement).querySelector("table") as HTMLElement;
    expect(table.getAttribute("aria-busy")).toBe("true");
  });

  test("virtual mode: aria table container owns the rows", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: COLUMNS,
        data: makeRows(50),
        virtualScroll: true,
        rowHeight: 30,
        maxHeight: 200,
        ariaLabel: "Users",
      },
    });
    await nextTick();
    const root = wrapper.element as HTMLElement;
    const ariaTable = root.querySelector("[role='table']") as HTMLElement | null;

    expect(ariaTable).toBeTruthy();
    expect(ariaTable!.getAttribute("aria-label")).toBe("Users");
    // 语义容器内部必须真的有行
    expect(ariaTable!.querySelectorAll("[role='row']").length).toBeGreaterThan(0);
  });

  test("virtual mode: aria-rowcount reports full size, not the rendered window", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: COLUMNS,
        data: makeRows(50),
        virtualScroll: true,
        rowHeight: 30,
        maxHeight: 200,
      },
    });
    await nextTick();
    const ariaTable = (wrapper.element as HTMLElement).querySelector(
      "[role='table']",
    ) as HTMLElement;

    // 50 数据行 + 1 表头行
    expect(ariaTable.getAttribute("aria-rowcount")).toBe("51");
    // 窗口内只挂了部分行 —— 这正是需要 aria-rowcount 的原因
    const rendered = ariaTable.querySelectorAll("[role='row']").length;
    expect(rendered).toBeLessThan(51);
  });

  test("virtual mode: every rendered row is numbered from the global index", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: COLUMNS,
        data: makeRows(50),
        virtualScroll: true,
        rowHeight: 30,
        maxHeight: 200,
      },
    });
    await nextTick();
    const ariaTable = (wrapper.element as HTMLElement).querySelector(
      "[role='table']",
    ) as HTMLElement;
    const rows = Array.from(ariaTable.querySelectorAll("[role='row']"));
    const indices = rows.map((r) => Number(r.getAttribute("aria-rowindex")));

    // 表头 = 1；数据行从 2 起连续递增，且全部是 ≥1 的整数（WAI-ARIA 要求）
    expect(indices[0]).toBe(1);
    for (let i = 0; i < indices.length; i++) {
      expect(Number.isInteger(indices[i])).toBe(true);
      expect(indices[i]!).toBeGreaterThanOrEqual(1);
      if (i > 0) expect(indices[i]).toBe(indices[i - 1]! + 1);
    }
    expect(indices[1]).toBe(2);
  });

  test("virtual mode: rowindex follows the scroll window offset", async () => {
    // 滚动状态经 rAF 节流后才落地；happy-dom 的 rAF 是异步的，这里换成同步执行
    const rafSpy = vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb) => {
      cb(0);
      return 1;
    });
    try {
      wrapper = mount(YdTable, {
        props: {
          columns: COLUMNS,
          data: makeRows(100),
          virtualScroll: true,
          rowHeight: 30,
          maxHeight: 200,
        },
      });
      await nextTick();
      const root = wrapper.element as HTMLElement;
      const ariaTable = root.querySelector("[role='table']") as HTMLElement;
      const firstBefore = Number(
        ariaTable.querySelectorAll("[role='row']")[1]?.getAttribute("aria-rowindex"),
      );
      expect(firstBefore).toBe(2);

      // 滚过 10 行（300px / rowHeight 30）后，首个数据行应带上窗口偏移
      const scroller = root.querySelector(".yd-table__wrapper") as HTMLElement;
      Object.defineProperty(scroller, "scrollTop", { value: 300, configurable: true });
      scroller.dispatchEvent(new Event("scroll"));
      await nextTick();
      await nextTick();

      const firstAfter = Number(
        ariaTable.querySelectorAll("[role='row']")[1]?.getAttribute("aria-rowindex"),
      );
      // overscan 默认 5：窗口起点 = 10 - 5 = 5，故首个数据行 = 5 + 2 = 7
      expect(firstAfter).toBeGreaterThan(firstBefore);
    } finally {
      rafSpy.mockRestore();
    }
  });
});
