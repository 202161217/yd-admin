/**
 * 表头「全部展开/收起」按钮的可访问名。
 *
 * 背景（第一百九十四轮，2026-11-25）：该按钮是**纯图标**的
 * `<span role="button" tabindex="0">`（内含一个 `YdIcon`），既无可见文本、
 * 也无 `aria-label`、无 `title` —— 读屏用户听到的只有「按钮」两个字，
 * 完全不知道它会展开还是收起。同文件的排序/筛选按钮都写了 `:aria-label`
 * （`table.sortBy` / `table.filterBy`），**同一文件内的不一致就是遗漏信号**。
 *
 * 判据落在真实渲染上，而不是「源码里有 aria-label 字样」：
 * 三处模板分支（普通表头 / 多级表头 / 横向虚拟滚动）都要覆盖，
 * 并断言**标签随 `allExpanded` 切换**（读屏需要知道点下去会发生什么）。
 */
import { describe, test, expect } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import YdTableHeader from "../src/components/data-display/table/table-header.vue";

const columns = [
  { key: "name", title: "Name", expandable: true },
  { key: "age", title: "Age" },
];

/** TableHeaderProps 的必填项集中在这里，用例只覆盖与本轮相关的部分 */
function baseProps(overrides = {}) {
  return {
    columns,
    virtualScroll: false,
    stickyHeader: false,
    expandable: true,
    allExpanded: false,
    sortedKeys: [],
    sortOrders: {},
    sortPriorities: {},
    sortStatesLength: 0,
    filteredKeys: [],
    activeFilterKey: null,
    filterStates: {},
    filterOptions: {},
    draggedColIndex: null,
    draggedOverColIndex: null,
    ...overrides,
  };
}

function mountHeader(overrides = {}) {
  // 不装 vue-i18n：`t()` 无实例时回落到 eager 的 zh-CN 语言包，
  // 断言的正是库自带文案（README 的默认语言）。
  return mount(YdTableHeader, { props: baseProps(overrides) });
}

describe("YdTableHeader 展开全部的 aria-label", () => {
  test("未展开时读作「全部展开」，展开后读作「全部收起」", async () => {
    const wrapper = mountHeader({ allExpanded: false });
    const btn = wrapper.find(".yd-table__expand-all");
    expect(btn.exists()).toBe(true);
    expect(btn.attributes("role")).toBe("button");
    expect(btn.attributes("aria-label")).toBe("全部展开");

    await wrapper.setProps({ allExpanded: true });
    expect(wrapper.find(".yd-table__expand-all").attributes("aria-label")).toBe("全部收起");
  });

  test("横向虚拟滚动分支同样带 aria-label（三处模板分支之一）", () => {
    const wrapper = mountHeader({ virtualScroll: true, allExpanded: true });
    const labels = wrapper
      .findAll(".yd-table__expand-all")
      .map((el) => el.attributes("aria-label"));
    expect(labels.length).toBeGreaterThan(0);
    expect(labels.every((l) => l === "全部收起")).toBe(true);
  });

  test("多级表头分支同样带 aria-label", () => {
    const wrapper = mountHeader({
      columns: [
        {
          key: "group",
          title: "Group",
          children: [
            { key: "a", title: "A" },
            { key: "b", title: "B" },
          ],
        },
      ],
      allExpanded: false,
    });
    const labels = wrapper
      .findAll(".yd-table__expand-all")
      .map((el) => el.attributes("aria-label"));
    expect(labels.length).toBeGreaterThan(0);
    expect(labels.every((l) => l === "全部展开")).toBe(true);
  });

  test("正对照：排序/筛选按钮的 aria-label 仍在（防止修一处坏一处）", () => {
    const wrapper = mountHeader({
      columns: [
        { key: "name", title: "Name", sortable: true, filterable: true },
        { key: "age", title: "Age" },
      ],
    });
    const sortBtn = wrapper.find(".yd-table__sort-btn");
    expect(sortBtn.exists()).toBe(true);
    expect(sortBtn.attributes("aria-label")).toContain("Name");
  });
});
