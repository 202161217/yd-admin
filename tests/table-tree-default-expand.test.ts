/**
 * YdTable 树形 —— `defaultExpandAll` 的生效时机。
 *
 * 既有实现只在 `onMounted` 里调一次 `initExpandState()`，而 `expandAll()` 是
 * 「按当时的数据收集所有父节点 key」。因此：
 * - 同步数据（挂载时已有）→ 正常展开；
 * - **异步数据（挂载后才 `setProps` / 请求回来）→ 收集到空集合 → 静默不展开**。
 *
 * 异步加载才是树形表格的常态，故这里钉死「树数据首次非空时生效」的语义，
 * 并用负对照锁住「不能反过来变成每次数据变更都强行展开」。
 */
import { describe, test, expect } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdTable from "../src/components/data-display/table/table.vue";

const COLUMNS = [{ key: "name", title: "Name" }];

function makeTree() {
  return [
    {
      id: 1,
      name: "Parent",
      children: [
        { id: 2, name: "Child 1" },
        { id: 3, name: "Child 2" },
      ],
    },
  ];
}

function mountTable(data: unknown[], defaultExpandAll: boolean) {
  return mount(YdTable, {
    props: {
      columns: COLUMNS,
      data,
      treeConfig: { childrenField: "children", defaultExpandAll },
      rowKey: "id",
    },
  });
}

describe("YdTable 树形 — defaultExpandAll 生效时机", () => {
  test("同步数据：挂载即展开（既有行为回归护栏）", async () => {
    const wrapper = mountTable(makeTree(), true);
    await nextTick();
    expect(wrapper.findAll("tbody tr")).toHaveLength(3);
  });

  test("异步数据：数据到达后才展开，而不是静默不展开", async () => {
    const wrapper = mountTable([], true);
    await nextTick();
    expect(wrapper.findAll("tbody tr")).toHaveLength(0);

    await wrapper.setProps({ data: makeTree() });
    await nextTick();
    expect(wrapper.findAll("tbody tr")).toHaveLength(3);
  });

  test("负对照：defaultExpandAll 为 false 时，异步数据到达也不自动展开", async () => {
    const wrapper = mountTable([], false);
    await nextTick();
    await wrapper.setProps({ data: makeTree() });
    await nextTick();
    // 只有根节点可见
    expect(wrapper.findAll("tbody tr")).toHaveLength(1);
  });

  test("负对照：用户手动折叠后刷新数据，不会被重新展开", async () => {
    const wrapper = mountTable(makeTree(), true);
    await nextTick();
    expect(wrapper.findAll("tbody tr")).toHaveLength(3);

    await wrapper.find(".yd-table__tree-toggle").trigger("click");
    await nextTick();
    expect(wrapper.findAll("tbody tr")).toHaveLength(1);

    // 结构相同的新数组（模拟一次数据刷新）
    await wrapper.setProps({ data: makeTree() });
    await nextTick();
    expect(wrapper.findAll("tbody tr")).toHaveLength(1);
  });
});
