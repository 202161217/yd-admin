/**
 * 树形**受控展开**（A21 · `treeConfig.expandRowKeys`）测试。
 *
 * 语义：
 * - `expandRowKeys` **不传**（`undefined`）→ 非受控，展开状态由组件内部维护（历史行为）；
 * - **传数组**（含 `[]`）→ 受控：展开集只由该 prop 决定，组件不写内部状态，
 *   所有变更通过 `tree-expand-change` 上报。
 *
 * ⚠️ 判据必须是 `!== undefined`：`[]`（受控且全折叠）与「没传」（非受控）是两种语义，
 * 真值判断会把 `[]` 误判成「没传」。下面的用例专门钉死这一条。
 *
 * ⚠️ 受控是**接线类**改动（prop → composable → 模板事件），单元测试全绿不代表功能可用
 * （`prop-drift` 不查事件名、`vue-tsc` 不报「监听不存在的组件事件」），
 * 故末尾必须挂真实 `YdTable` 走完「点击图标 → 派发事件 → 回写 prop → 行数变化」。
 */
import { afterEach, describe, expect, test, vi } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick, ref } from "vue";
import { useTableTree } from "../src/composables/use-table-tree";
import type { TreeConfig } from "../src/components/data-display/table/types";
import YdTable from "../src/components/data-display/table/table.vue";

type Row = Record<string, unknown> & { children?: Row[] };

const TREE: Row[] = [
  { id: 1, name: "root-1", children: [{ id: 11, name: "child-1" }] },
  {
    id: 2,
    name: "root-2",
    children: [{ id: 21, name: "child-2", children: [{ id: 211, name: "leaf" }] }],
  },
  { id: 3, name: "leaf-3" },
];

function setup(config?: TreeConfig) {
  const emit = vi.fn();
  const data = ref<Row[]>(TREE);
  const treeConfig = ref<TreeConfig | undefined>(config);
  const api = useTableTree(data as never, treeConfig, emit);
  return { api, data, treeConfig, emit };
}

const ids = (api: ReturnType<typeof setup>["api"]) => api.flatData.value.map((r) => r.id);

describe("useTableTree — 受控展开（expandRowKeys）", () => {
  test("不传 expandRowKeys = 非受控，toggleExpand 生效（正对照）", () => {
    const { api } = setup();
    expect(api.isExpandControlled.value).toBe(false);
    expect(ids(api)).toEqual([1, 2, 3]);
    api.toggleExpand(TREE[0]!);
    expect(ids(api)).toEqual([1, 11, 2, 3]);
  });

  test("显式传 [] = 受控且全折叠（判据是 !== undefined，不是真值判断）", () => {
    const { api } = setup({ expandRowKeys: [] });
    expect(api.isExpandControlled.value).toBe(true);
    expect(ids(api)).toEqual([1, 2, 3]);
  });

  test("受控：toggleExpand 不改内部状态，只派发 tree-expand-change", () => {
    const { api, emit } = setup({ expandRowKeys: [] });
    api.toggleExpand(TREE[0]!);
    expect(ids(api)).toEqual([1, 2, 3]); // 行不变
    expect(api.expandedKeys.value.size).toBe(0); // 内部状态未被写入
    expect(emit).toHaveBeenCalledTimes(1);
    expect(emit.mock.calls[0]).toEqual([
      "tree-expand-change",
      { row: TREE[0], expanded: true, expandedKeys: [1] },
    ]);
  });

  test("受控：父组件回写 prop 后展开集才变化（外部驱动）", async () => {
    const { api, treeConfig } = setup({ expandRowKeys: [] });
    expect(ids(api)).toEqual([1, 2, 3]);
    treeConfig.value = { expandRowKeys: [1] };
    await nextTick();
    expect(ids(api)).toEqual([1, 11, 2, 3]);
    // 再收回
    treeConfig.value = { expandRowKeys: [] };
    await nextTick();
    expect(ids(api)).toEqual([1, 2, 3]);
  });

  test("受控：折叠一条已展开的行 → expanded:false 且集合去掉该 key", () => {
    const { api, emit } = setup({ expandRowKeys: [1, 2] });
    // ⚠️ 只展开 1 / 2 → 21 未展开，故 211 不可见
    expect(ids(api)).toEqual([1, 11, 2, 21, 3]);
    api.toggleExpand(TREE[0]!);
    expect(emit.mock.calls[0]).toEqual([
      "tree-expand-change",
      { row: TREE[0], expanded: false, expandedKeys: [2] },
    ]);
  });

  test("受控：defaultExpandAll 不生效（避免两个来源打架）", () => {
    const { api } = setup({ expandRowKeys: [], defaultExpandAll: true });
    api.initExpandState();
    expect(api.expandedKeys.value.size).toBe(0);
    expect(ids(api)).toEqual([1, 2, 3]);
  });

  test("受控：expandAll / collapseAll 只派发事件、不改内部状态", () => {
    const { api, emit } = setup({ expandRowKeys: [] });
    api.expandAll();
    expect(ids(api)).toEqual([1, 2, 3]); // 内部不动
    expect(emit.mock.calls.at(-1)).toEqual([
      "tree-expand-change",
      { row: null, expanded: true, expandedKeys: [1, 2, 21] },
    ]);
    api.collapseAll();
    expect(emit.mock.calls.at(-1)).toEqual([
      "tree-expand-change",
      { row: null, expanded: false, expandedKeys: [] },
    ]);
  });
});

describe("useTableTree — 非受控行为保持不变（回归护栏）", () => {
  test("expandAll / collapseAll 仍改内部状态并派发事件", () => {
    const { api, emit } = setup();
    api.expandAll();
    expect(ids(api)).toEqual([1, 11, 2, 21, 211, 3]);
    expect(emit).toHaveBeenCalledTimes(1);
    api.collapseAll();
    expect(api.expandedKeys.value.size).toBe(0);
    expect(emit).toHaveBeenCalledTimes(2);
  });

  test("initExpandState 落定但**不**派发事件（初始化不是用户操作）", () => {
    const { api, emit } = setup({ defaultExpandAll: true });
    api.initExpandState();
    expect(api.expandedKeys.value.size).toBe(3);
    expect(emit).not.toHaveBeenCalled();
  });

  test("toggleExpand 派发事件且不改引用语义（内部状态是新 Set）", () => {
    const { api, emit } = setup();
    const before = api.expandedKeys.value;
    api.toggleExpand(TREE[0]!);
    expect(api.expandedKeys.value).not.toBe(before);
    expect(api.expandedKeys.value.has(1)).toBe(true);
    expect(emit.mock.calls[0]![1]).toEqual({
      row: TREE[0],
      expanded: true,
      expandedKeys: [1],
    });
  });
});

// ===========================================================================
// 端到端接线：真实 YdTable + 点击展开图标
// ===========================================================================

const COLUMNS = [{ key: "name", title: "Name" }];

const TREE_DATA = [
  { id: 1, name: "root-1", children: [{ id: 11, name: "child-1" }] },
  { id: 2, name: "root-2", children: [{ id: 21, name: "child-2" }] },
];

let wrapper: ReturnType<typeof mount> | undefined;

afterEach(() => {
  wrapper?.unmount();
  wrapper = undefined;
});

const rowCount = (w: ReturnType<typeof mount>) => w.findAll("tbody tr").length;

describe("YdTable 树形受控展开 — 端到端", () => {
  test("受控：点图标只派发事件、行数不变；回写 prop 后才展开", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: COLUMNS,
        data: TREE_DATA,
        treeConfig: { rowField: "id", childrenField: "children", expandRowKeys: [] },
      },
    });
    await nextTick();
    expect(rowCount(wrapper)).toBe(2);

    const toggle = wrapper.find(".yd-table__tree-toggle");
    expect(toggle.exists()).toBe(true);
    await toggle.trigger("click");
    await nextTick();

    // 受控：组件不改内部状态 → 行数不变
    expect(rowCount(wrapper)).toBe(2);
    const events = wrapper.emitted("tree-expand-change");
    expect(events).toHaveLength(1);
    expect(events![0]![0]).toEqual({ row: expect.anything(), expanded: true, expandedKeys: [1] });

    // 父组件回写 → 才展开
    await wrapper.setProps({
      treeConfig: { rowField: "id", childrenField: "children", expandRowKeys: [1] },
    });
    await nextTick();
    expect(rowCount(wrapper)).toBe(3);
  });

  test("非受控：点图标直接生效（正对照，证明上面的「不变」不是没接线）", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: COLUMNS,
        data: TREE_DATA,
        treeConfig: { rowField: "id", childrenField: "children" },
      },
    });
    await nextTick();
    expect(rowCount(wrapper)).toBe(2);

    await wrapper.find(".yd-table__tree-toggle").trigger("click");
    await nextTick();
    expect(rowCount(wrapper)).toBe(3);
    expect(wrapper.emitted("tree-expand-change")).toHaveLength(1);
  });
});
