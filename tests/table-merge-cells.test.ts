/**
 * 声明式单元格合并（A29 · `mergeCells`）测试。
 *
 * `mergeCells` 是 `spanMethod` 的**数据版**：每条描述一个合并区锚点（行下标 + 列 key）与跨度，
 * 组件据此自动隐藏被覆盖的单元格。与 `spanMethod` **二选一**，`spanMethod` 存在时优先。
 *
 * 关键不变式：
 *  - 锚点单元格渲染 `colspan` / `rowspan`，被覆盖的单元格**不出现在 DOM**（`isCellHidden`）；
 *  - `spanMethod` 与 `mergeCells` 同时提供 → 走 `spanMethod`（判别）；
 *  - 跨度为 1 的项被忽略（不产生合并）；
 *  - 运行时改 `mergeCells` → 跨度缓存失效，渲染随之更新。
 */
import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdTable from "../src/components/data-display/table/table.vue";

const COLS = [
  { key: "name", title: "Name" },
  { key: "age", title: "Age" },
];
const DATA = [
  { name: "Alice", age: 25 },
  { name: "Bob", age: 30 },
];

let wrapper: ReturnType<typeof mount> | undefined;
afterEach(() => {
  wrapper?.unmount();
  wrapper = undefined;
});

/** 第 index 行的 td 集合（index 从 0 起） */
const rowTds = (w: ReturnType<typeof mount>, index: number) =>
  w.findAll(`tbody tr:nth-child(${index + 1}) td`);

describe("YdTable mergeCells — 声明式合并", () => {
  test("横向合并（colspan）：锚点 td 带 colspan，被覆盖列不渲染", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: COLS,
        data: [{ name: "Alice", age: 25 }],
        mergeCells: [{ row: 0, col: "name", colspan: 2 }],
      },
    });
    await nextTick();
    const tds = rowTds(wrapper, 0);
    expect(tds.length).toBe(1); // age 列被覆盖 → 不渲染
    expect(tds[0]!.attributes("colspan")).toBe("2");
  });

  test("纵向合并（rowspan）：锚点 td 带 rowspan，被覆盖行不渲染该列", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: COLS,
        data: DATA,
        mergeCells: [{ row: 0, col: "name", rowspan: 2 }],
      },
    });
    await nextTick();
    // 第 0 行：name 带 rowspan=2，age 正常
    const row0 = rowTds(wrapper, 0);
    expect(row0.length).toBe(2);
    expect(row0[0]!.attributes("rowspan")).toBe("2");
    // 第 1 行：name 被覆盖 → 只剩 age 一个 td
    const row1 = rowTds(wrapper, 1);
    expect(row1.length).toBe(1);
    expect(row1[0]!.text()).toContain("30");
  });

  test("同时跨行跨列（rowspan + colspan）", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: COLS,
        data: DATA,
        mergeCells: [{ row: 0, col: "name", rowspan: 2, colspan: 2 }],
      },
    });
    await nextTick();
    // 第 0 行整行被一个 2×2 单元格覆盖
    const row0 = rowTds(wrapper, 0);
    expect(row0.length).toBe(1);
    expect(row0[0]!.attributes("rowspan")).toBe("2");
    expect(row0[0]!.attributes("colspan")).toBe("2");
    // 第 1 行两列都被覆盖 → 无 td
    expect(rowTds(wrapper, 1).length).toBe(0);
  });

  test("跨度为 1 的项被忽略（无实际合并）", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: COLS,
        data: [{ name: "Alice", age: 25 }],
        mergeCells: [
          { row: 0, col: "name" }, // 默认 1×1 → 忽略
          { row: 0, col: "age", rowspan: 1, colspan: 1 }, // 显式 1×1 → 忽略
        ],
      },
    });
    await nextTick();
    const tds = rowTds(wrapper, 0);
    // 无实际合并：两格都在，跨度回落为 1
    expect(tds.length).toBe(2);
    expect(tds[0]!.attributes("colspan")).toBe("1");
  });

  test("正对照：不传 mergeCells 时不合并（历史行为不变）", async () => {
    wrapper = mount(YdTable, {
      props: { columns: COLS, data: [{ name: "Alice", age: 25 }] },
    });
    await nextTick();
    expect(rowTds(wrapper, 0).length).toBe(2);
  });

  test("判别：spanMethod 与 mergeCells 同时提供 → 走 spanMethod（mergeCells 被忽略）", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: COLS,
        data: [{ name: "Alice", age: 25 }],
        // mergeCells 说合并 name 列两格
        mergeCells: [{ row: 0, col: "name", colspan: 2 }],
        // spanMethod 却返回 1×1（即「不合并」）→ 若它优先，则仍渲染 2 个 td
        spanMethod: () => ({ rowspan: 1, colspan: 1 }),
      },
    });
    await nextTick();
    expect(rowTds(wrapper, 0).length).toBe(2);
  });
});
