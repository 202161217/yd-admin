/**
 * 日期筛选端到端接线测试（O7）。
 *
 * 事件链有 4 段：`table-filter-dropdown` → `table-header`（两处模板）→ `table.vue`（两处绑定）
 * → `useTableFilterHandlers` → `useTableFilter.filterStates` → `useTableDataPipeline`。
 *
 * ⚠️ 断任何一段都是**静默 no-op**：`prop-drift` 守卫只查 prop 不查事件名，
 * `vue-tsc` 对「父组件监听了一个不存在的组件事件」也不报错（会退化成根元素上的原生监听器）。
 * 因此只有挂真实组件 + 断言行数变化才能证明它真的接通了。
 */
import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdTable from "../src/components/data-display/table/table.vue";

let wrapper: ReturnType<typeof mount> | undefined;

afterEach(() => {
  wrapper?.unmount();
  wrapper = undefined;
});

const COLUMNS = [
  { key: "created", title: "Created", filterable: true, filterType: "date" as const },
  { key: "name", title: "Name" },
];

const DATA = [
  { created: "2026-01-01", name: "row-A" },
  { created: "2026-1-1", name: "row-B" },
  { created: "2026-06-15", name: "row-C" },
];

async function mountTable() {
  const w = mount(YdTable, { props: { columns: COLUMNS, data: DATA } });
  await nextTick();
  return w;
}

function rowCount(w: ReturnType<typeof mount>): number {
  return w.findAll("tbody tr").length;
}

async function openDateFilter(w: ReturnType<typeof mount>) {
  const btn = w.find(".yd-table__filter-btn");
  expect(btn.exists()).toBe(true);
  await btn.trigger("click");
  await nextTick();
  const inputs = w.findAll("input[type='date']");
  expect(inputs.length).toBe(2);
  return inputs;
}

describe("YdTable 日期筛选端到端", () => {
  test("初始渲染全部行", async () => {
    wrapper = await mountTable();
    expect(rowCount(wrapper)).toBe(3);
    expect(wrapper.find(".yd-table__filter-toolbar").exists()).toBe(false);
  });

  test("下拉渲染两个日期输入（不是单值输入）", async () => {
    wrapper = await mountTable();
    const inputs = await openDateFilter(wrapper);
    expect(inputs[0]!.attributes("aria-label")).toBeTruthy();
    expect(inputs[1]!.attributes("aria-label")).toBeTruthy();
  });

  test("设置区间后行数变化，且字面不同但同一天的行一并命中", async () => {
    wrapper = await mountTable();
    const inputs = await openDateFilter(wrapper);

    await inputs[0]!.setValue("2026-01-01");
    await nextTick();
    await inputs[1]!.setValue("2026-01-01");
    await nextTick();

    // `2026-01-01` 与 `2026-1-1` 同一天 → 都命中；`2026-06-15` 落在区间外
    expect(rowCount(wrapper)).toBe(2);
    expect(wrapper.text()).toContain("row-A");
    expect(wrapper.text()).toContain("row-B");
    expect(wrapper.text()).not.toContain("row-C");
  });

  test("筛选生效后出现「已启用 N 个筛选条件」徽标", async () => {
    wrapper = await mountTable();
    const inputs = await openDateFilter(wrapper);
    await inputs[0]!.setValue("2026-01-01");
    await nextTick();
    expect(wrapper.find(".yd-table__filter-toolbar").exists()).toBe(true);
  });

  test("只填 start 只约束下界", async () => {
    wrapper = await mountTable();
    const inputs = await openDateFilter(wrapper);
    await inputs[0]!.setValue("2026-03-01");
    await nextTick();
    expect(rowCount(wrapper)).toBe(1);
    expect(wrapper.text()).toContain("row-C");
  });

  test("只填 end 只约束上界", async () => {
    wrapper = await mountTable();
    const inputs = await openDateFilter(wrapper);
    await inputs[1]!.setValue("2026-01-01");
    await nextTick();
    expect(rowCount(wrapper)).toBe(2);
    expect(wrapper.text()).not.toContain("row-C");
  });

  test("清空两端后恢复全部行且徽标消失", async () => {
    wrapper = await mountTable();
    const inputs = await openDateFilter(wrapper);
    // 注意：只填 start 只约束下界，`2026-01-01` 起三行全在范围内；
    // 用 `2026-03-01` 才能真的筛掉前两行。
    await inputs[0]!.setValue("2026-03-01");
    await nextTick();
    expect(rowCount(wrapper)).toBe(1);
    expect(wrapper.find(".yd-table__filter-toolbar").exists()).toBe(true);

    await inputs[0]!.setValue("");
    await nextTick();
    expect(rowCount(wrapper)).toBe(3);
    expect(wrapper.find(".yd-table__filter-toolbar").exists()).toBe(false);
  });

  test("下拉「清除」按钮恢复全部行", async () => {
    wrapper = await mountTable();
    const inputs = await openDateFilter(wrapper);
    await inputs[0]!.setValue("2026-03-01");
    await nextTick();
    expect(rowCount(wrapper)).toBe(1);

    await wrapper.find(".yd-table__filter-clear-btn").trigger("click");
    await nextTick();
    expect(rowCount(wrapper)).toBe(3);
  });

  test("日期输入框会丢弃非法值（垃圾值进不了筛选）", async () => {
    wrapper = await mountTable();
    const inputs = await openDateFilter(wrapper);
    // `<input type="date">` 对非法串会把 `.value` 归零，因此这里断言的是**浏览器行为**
    // 而非「非法边界被忽略」——后者由 table-date-value / data-pipeline 的用例覆盖。
    await inputs[0]!.setValue("not-a-date");
    await nextTick();
    expect((inputs[0]!.element as HTMLInputElement).value).toBe("");
    expect(rowCount(wrapper)).toBe(3);
  });
});
