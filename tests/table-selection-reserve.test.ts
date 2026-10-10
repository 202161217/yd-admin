/**
 * P1-c：`CheckboxConfig.reserve` —— 翻页时是否保留已选中的行。
 *
 * 语义（对齐 vxe-table / Element Plus）：
 * - `reserve: false`（**默认**）：翻页 / 改每页条数时清空选中；
 * - `reserve: true`：跨页保留，回到原页时原行仍处于勾选态。
 *
 * ⚠️ 断言落在 **DOM 的 `input.checked`** 上 —— 这是「因该行为而改变、且不因其它
 * 机制而改变」的可观察量（勾选态直接由 `isRowSelected(row)` 决定）。
 */
import { describe, it, expect, beforeAll } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import zhCN from "../src/locales/langs/zh-CN.json";
import { getI18nInstance } from "../src/locales";
import YdTable from "../src/components/data-display/table/table.vue";

beforeAll(() => {
  const i18n = getI18nInstance();
  if (i18n) {
    i18n.global.setLocaleMessage("zh-CN", zhCN);
  }
});

const columns = [
  { key: "id", title: "ID", width: 80 },
  { key: "name", title: "Name", width: 120 },
];

const DATA = Array.from({ length: 6 }, (_, i) => ({ id: i + 1, name: `Row ${i + 1}` }));

function mountTable(extra: Record<string, unknown> = {}) {
  return mount(YdTable, {
    props: {
      data: DATA,
      columns,
      // ⚠️ 必须显式指定 rowKey：默认 `__key` **不会**被自动写入行数据，
      //    于是 `row["__key"]` 恒为 undefined → 所有行共用一个 key，
      //    勾选任意一行会表现为「全选」。这是既有设计（DEV 下有告警），
      //    与本用例无关，故这里显式给真实唯一字段。
      rowKey: "id",
      checkboxColumn: true,
      pagination: true,
      pageSize: 3,
      currentPage: 1,
      ...extra,
    },
  });
}

/** 数据行的复选框（表头全选框用的是 `select-all-checkbox` 类，不会混进来） */
const rowCheckboxes = (w: ReturnType<typeof mount>) =>
  w.findAll(".yd-table__tr input[type='checkbox']");

const selectionChangeCount = (w: ReturnType<typeof mount>) =>
  w.emitted("selection-change")?.length ?? 0;

describe("YdTable — checkboxConfig.reserve（P1-c）", () => {
  it("前置校验：第一页渲染 3 行、每行一个复选框，勾选后 DOM 变为 checked", async () => {
    const wrapper = mountTable();
    expect(rowCheckboxes(wrapper)).toHaveLength(3);

    await rowCheckboxes(wrapper)[0].setValue(true);
    expect(rowCheckboxes(wrapper)[0].element.checked).toBe(true);
    // 正对照：同一页的其它行不受影响
    expect(rowCheckboxes(wrapper)[1].element.checked).toBe(false);
  });

  it("默认 reserve=false：翻页清空选中，且回到原页仍是未勾选", async () => {
    const wrapper = mountTable();

    await rowCheckboxes(wrapper)[0].setValue(true);
    expect(rowCheckboxes(wrapper)[0].element.checked).toBe(true);

    await wrapper.setProps({ currentPage: 2 });
    expect(rowCheckboxes(wrapper)[0].element.checked).toBe(false);

    await wrapper.setProps({ currentPage: 1 });
    expect(rowCheckboxes(wrapper)[0].element.checked).toBe(false);
  });

  it("reserve=true：跨页保留选中，回到原页仍勾选", async () => {
    const wrapper = mountTable({ checkboxConfig: { reserve: true } });

    await rowCheckboxes(wrapper)[0].setValue(true);
    await wrapper.setProps({ currentPage: 2 });
    await wrapper.setProps({ currentPage: 1 });

    expect(rowCheckboxes(wrapper)[0].element.checked).toBe(true);
  });

  it("reserve=false：翻页时派发一次 selection-change 空数组", async () => {
    const wrapper = mountTable();
    await rowCheckboxes(wrapper)[0].setValue(true);

    const before = selectionChangeCount(wrapper);
    await wrapper.setProps({ currentPage: 2 });

    const events = wrapper.emitted("selection-change") ?? [];
    expect(events.length).toBe(before + 1);
    expect(events[events.length - 1]).toEqual([[]]);
  });

  it("负对照：reserve=true 时翻页不额外派发 selection-change", async () => {
    const wrapper = mountTable({ checkboxConfig: { reserve: true } });
    await rowCheckboxes(wrapper)[0].setValue(true);

    const before = selectionChangeCount(wrapper);
    await wrapper.setProps({ currentPage: 2 });
    expect(selectionChangeCount(wrapper)).toBe(before);
  });

  it("改每页条数同样按 reserve 处理（默认清空）", async () => {
    // ⚠️ 必须用**受控** `currentPageSize`：非受控的 `pageSize` prop 只在 setup 时读一次，
    //    中途 setProps 不会生效（既有行为）。
    const wrapper = mountTable({ currentPageSize: 3 });
    await rowCheckboxes(wrapper)[0].setValue(true);
    expect(rowCheckboxes(wrapper)[0].element.checked).toBe(true);

    await wrapper.setProps({ currentPageSize: 6 });
    expect(rowCheckboxes(wrapper)[0].element.checked).toBe(false);
  });

  it("负对照：没有选中时翻页不派发 selection-change（不制造噪音）", async () => {
    const wrapper = mountTable();
    const before = selectionChangeCount(wrapper);

    await wrapper.setProps({ currentPage: 2 });
    expect(selectionChangeCount(wrapper)).toBe(before);
  });
});
