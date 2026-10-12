/**
 * A4：`sortConfig.chronological` —— **端到端**接线测试。
 *
 * 为什么必须有它：`useTableSort` 的单元测试只能证明 composable 自己正确；
 * 「`table.vue` 有没有把 `sortConfig` 接到 composable 上、表头点击有没有走这条链路」
 * 是**另一回事**（本仓既有硬规则：接线类改动必须补组件级测试 ——
 * 纯函数正确但没接线 = 静默失效）。
 *
 * 判别力：列左右顺序是 `[name, age]`，而**点击顺序相反**（先点右侧 `age`、再点左侧 `name`）。
 * - 默认（按点击先后）→ `age` 主序 → `b1, a2, b2`
 * - `chronological: false`（按列左右顺序）→ `name` 主序 → `a2, b1, b2`
 * 两条路径结果**不同** → 用例具备判别力（关掉机制必红）。
 */
import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdTable from "../src/components/data-display/table/table.vue";

const DATA = [
  { name: "b", age: 1 },
  { name: "b", age: 2 },
  { name: "a", age: 2 },
];

const COLUMNS = [
  { key: "name", title: "Name", sortable: true },
  { key: "age", title: "Age", sortable: true },
];

let wrapper: ReturnType<typeof mount> | undefined;

afterEach(() => {
  wrapper?.unmount();
  wrapper = undefined;
});

/** 渲染出的 `姓名+年龄` 序列（按 `tbody` 行序） */
function renderedCells(w: ReturnType<typeof mount>): string[] {
  return w.findAll("tbody tr").map((tr) => {
    const tds = tr.findAll("td");
    return `${tds[0]?.text() ?? ""}${tds[1]?.text() ?? ""}`;
  });
}

/** 渲染出的单元格矩阵（按 `tbody` 行序 / **DOM 列序**）—— 列被重排后期望值随之变化 */
function rowCells(w: ReturnType<typeof mount>): string[][] {
  return w.findAll("tbody tr").map((tr) => tr.findAll("td").map((td) => td.text()));
}

/** 按列索引点排序按钮（每次重新查询，避免复用已失效的 DOM 包装） */
async function clickSortButton(w: ReturnType<typeof mount>, index: number) {
  const buttons = w.findAll(".yd-table__sort-btn");
  expect(buttons.length).toBe(2);
  await buttons[index]!.trigger("click");
  await nextTick();
}

describe("YdTable sortConfig.chronological — 端到端", () => {
  test("chronological:false → 优先级按列左右顺序（name 在左 → name 主序）", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: COLUMNS,
        data: DATA,
        sortConfig: { multiple: true, chronological: false },
      },
    });
    await nextTick();
    await clickSortButton(wrapper, 1); // age（右）
    await clickSortButton(wrapper, 0); // name（左）
    expect(renderedCells(wrapper)).toEqual(["a2", "b1", "b2"]);
  });

  test("默认（按点击先后）→ age 先点 → age 主序", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: COLUMNS,
        data: DATA,
        sortConfig: { multiple: true },
      },
    });
    await nextTick();
    await clickSortButton(wrapper, 1); // age（右）
    await clickSortButton(wrapper, 0); // name（左）
    expect(renderedCells(wrapper)).toEqual(["b1", "a2", "b2"]);
  });

  test("列被重排（受控 columns）后 chronological:false 的优先级立即跟随", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: COLUMNS,
        data: DATA,
        sortConfig: { multiple: true, chronological: false },
      },
    });
    await nextTick();
    await clickSortButton(wrapper, 1); // age（右）
    await clickSortButton(wrapper, 0); // name（左）
    // 列序 [name, age] → name 主序 → a2, b1, b2
    expect(rowCells(wrapper)).toEqual([
      ["a", "2"],
      ["b", "1"],
      ["b", "2"],
    ]);

    // 父组件把列拖成 [age, name] —— 与点击先后一致，优先级应翻过来
    await wrapper.setProps({ columns: [COLUMNS[1]!, COLUMNS[0]!] });
    await nextTick();
    // 列序 [age, name] → age 主序 → b1, a2, b2（DOM 列序也已变成 age, name）
    expect(rowCells(wrapper)).toEqual([
      ["1", "b"],
      ["2", "a"],
      ["2", "b"],
    ]);
  });
});
