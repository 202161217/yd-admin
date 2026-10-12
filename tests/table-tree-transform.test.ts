/**
 * 树形**扁平转树**（A18 · `treeConfig.transform`）测试。
 *
 * 语义：`transform: true` 表示 `data` 是**扁平**结构（靠 `parentField` 指向父行），
 * 组件先按 `rowField` + `parentField` 构建成树再渲染；默认 `false`（数据已是
 * `childrenField` 嵌套结构）。**纯增量**：关闭时行为与历史完全一致（下方正对照组钉死）。
 *
 * ⚠️ 构建过程**不得修改用户数据** —— 节点是浅拷贝（否则「传进来一份扁平数组，
 * 出去时每行都长了 children」会污染调用方的数据）。
 * ⚠️ 坏数据（父字段缺失 / 父行不存在 / 自引用 / 父链成环）不能让组件卡死：
 * 前三种归为根，成环则断一条边（否则展开后 DFS 死循环 = 页面假死）。
 */
import { afterEach, describe, expect, test, vi } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick, ref } from "vue";
import { useTableTree } from "../src/composables/use-table-tree";
import type { TreeConfig } from "../src/components/data-display/table/types";
import YdTable from "../src/components/data-display/table/table.vue";

type Row = Record<string, unknown>;

/** 扁平数据：11 → 1，21 → 2，211 → 21 */
const FLAT: Row[] = [
  { id: 1, name: "root-1" },
  { id: 11, name: "child-1", parentId: 1 },
  { id: 2, name: "root-2" },
  { id: 21, name: "child-2", parentId: 2 },
  { id: 211, name: "leaf", parentId: 21 },
];

function setup(rows: Row[], config?: TreeConfig) {
  const emit = vi.fn();
  const data = ref<Row[]>(rows);
  const treeConfig = ref<TreeConfig | undefined>(config);
  const api = useTableTree(data as never, treeConfig, emit);
  return { api, data, treeConfig, emit };
}

const ids = (api: ReturnType<typeof setup>["api"]) => api.flatData.value.map((r) => r.id);

// ===========================================================================
// 正对照：默认关闭，行为与历史一致
// ===========================================================================

describe("useTableTree — transform 关闭（正对照）", () => {
  test("扁平数据不被转换：每行都是根、层级全 0、无 children", () => {
    const { api } = setup(FLAT);
    expect(ids(api)).toEqual([1, 11, 2, 21, 211]);
    expect(api.flatData.value.every((r) => r._treeLevel === 0)).toBe(true);
    expect(api.flatData.value.every((r) => r._treeIsLeaf === true)).toBe(true);
  });

  test("关闭时 expandAll 无事可做（没有父节点）", () => {
    const { api } = setup(FLAT);
    api.expandAll();
    expect(api.expandedKeys.value.size).toBe(0);
    expect(ids(api)).toEqual([1, 11, 2, 21, 211]);
  });
});

// ===========================================================================
// transform: true — 构建与展开
// ===========================================================================

describe("useTableTree — transform: true 构建", () => {
  test("折叠态只渲染根节点（父字段指向的行被挂到父下）", () => {
    const { api } = setup(FLAT, { transform: true });
    expect(ids(api)).toEqual([1, 2]);
  });

  test("展开后按层级输出，且 _treeLevel / _treeParentKey 正确", () => {
    const { api } = setup(FLAT, { transform: true });
    api.expandAll();
    const flat = api.flatData.value;
    expect(flat.map((r) => r.id)).toEqual([1, 11, 2, 21, 211]);
    const byId = new Map(flat.map((r) => [r.id, r]));
    expect(byId.get(11)!._treeLevel).toBe(1);
    expect(byId.get(11)!._treeParentKey).toBe(1);
    expect(byId.get(211)!._treeLevel).toBe(2);
    expect(byId.get(211)!._treeParentKey).toBe(21);
    expect(byId.get(1)!._treeIsLeaf).toBe(false);
    expect(byId.get(11)!._treeIsLeaf).toBe(true);
  });

  test("expandAll 收集的是**构建后**树的父 key（collectAllParentKeys 走 treeRoots）", () => {
    const { api } = setup(FLAT, { transform: true });
    api.expandAll();
    expect(api.expandedKeys.value).toEqual(new Set([1, 2, 21]));
  });

  test("尊重自定义 rowField / parentField / childrenField", () => {
    const rows: Row[] = [{ k: 1 }, { k: 11, pid: 1 }];
    const { api } = setup(rows, {
      transform: true,
      rowField: "k",
      parentField: "pid",
      childrenField: "kids",
    });
    expect(api.flatData.value.map((r) => r.k)).toEqual([1]);
    api.expandAll();
    expect(api.flatData.value.map((r) => r.k)).toEqual([1, 11]);
    expect(api.flatData.value[1]!._treeParentKey).toBe(1);
  });

  test("不改用户数据：原行不新增 children，渲染行是拷贝", () => {
    const { api, data } = setup(FLAT, { transform: true });
    const flat = api.flatData.value;
    expect(flat.length).toBeGreaterThan(0);
    expect("children" in data.value[0]!).toBe(false);
    expect("children" in data.value[1]!).toBe(false);
    // ⚠️ 渲染行**确实带上了**构建出的 children（证明转换跑过了，而非「没转换所以没污染」）
    expect(Array.isArray(flat[0]!.children)).toBe(true);
    expect(flat[0]).not.toBe(data.value[0]);
  });
});

// ===========================================================================
// 容错：坏数据不卡死
// ===========================================================================

describe("useTableTree — transform 容错", () => {
  test("父字段缺失 / 指向不存在的行 → 归为根", () => {
    const { api } = setup([{ id: 1 }, { id: 11, parentId: 1 }, { id: 3, parentId: 999 }], {
      transform: true,
    });
    // 11 挂在 1 下（折叠不可见），3 的父不存在 → 自己当根
    expect(ids(api)).toEqual([1, 3]);
  });

  test("自引用（parentId === 自身）→ 归为根，不死循环", () => {
    const { api } = setup(
      [
        { id: 4, parentId: 4 },
        { id: 41, parentId: 4 },
      ],
      { transform: true },
    );
    expect(ids(api)).toEqual([4]);
    api.expandAll();
    expect(ids(api)).toEqual([4, 41]);
  });

  test("父链成环 → 断一条边，全部行仍可见且不卡死", () => {
    const rows: Row[] = [
      { id: 5, parentId: 6 },
      { id: 6, parentId: 5 },
      { id: 7, parentId: 5 },
    ];
    const { api } = setup(rows, { transform: true });
    // 破环后 5 成为根（6 / 7 挂在它下面）→ 折叠态只剩 1 行；未转换时会是 3 个根
    expect(ids(api)).toEqual([5]);
    api.expandAll();
    const out = ids(api);
    expect(out).toHaveLength(3);
    expect(new Set(out).size).toBe(3);
  });
});

// ===========================================================================
// 与既有展开语义的交互
// ===========================================================================

describe("useTableTree — transform 与展开语义交互", () => {
  test("defaultExpandAll 在 transform 下正常落定", () => {
    const { api, emit } = setup(FLAT, { transform: true, defaultExpandAll: true });
    api.initExpandState();
    expect(api.expandedKeys.value).toEqual(new Set([1, 2, 21]));
    expect(ids(api)).toEqual([1, 11, 2, 21, 211]);
    expect(emit).not.toHaveBeenCalled();
  });

  test("expandRowKeys 受控 + transform：受控优先，组件不改状态", () => {
    const { api, emit } = setup(FLAT, { transform: true, expandRowKeys: [1] });
    expect(api.isExpandControlled.value).toBe(true);
    expect(ids(api)).toEqual([1, 11, 2]);
    api.toggleExpand(FLAT[0]!);
    expect(ids(api)).toEqual([1, 11, 2]); // 内部不动
    expect(emit.mock.calls[0]).toEqual([
      "tree-expand-change",
      { row: FLAT[0], expanded: false, expandedKeys: [] },
    ]);
  });
});

// ===========================================================================
// 端到端接线：真实 YdTable + 扁平数据
// ===========================================================================

const COLUMNS = [{ key: "name", title: "Name" }];

const FLAT_DATA = [
  { id: 1, name: "root-1" },
  { id: 11, name: "child-1", parentId: 1 },
  { id: 2, name: "root-2" },
];

let wrapper: ReturnType<typeof mount> | undefined;

afterEach(() => {
  wrapper?.unmount();
  wrapper = undefined;
});

const rowCount = (w: ReturnType<typeof mount>) => w.findAll("tbody tr").length;

describe("YdTable transform — 端到端", () => {
  test("扁平数据 + transform：只渲染根行，点图标展开出子行", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: COLUMNS,
        data: FLAT_DATA,
        treeConfig: { rowField: "id", parentField: "parentId", transform: true },
      },
    });
    await nextTick();
    expect(rowCount(wrapper)).toBe(2);

    await wrapper.find(".yd-table__tree-toggle").trigger("click");
    await nextTick();
    expect(rowCount(wrapper)).toBe(3);
  });

  test("正对照：不开 transform 时扁平数据被当成 3 个根行", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: COLUMNS,
        data: FLAT_DATA,
        treeConfig: { rowField: "id", childrenField: "children" },
      },
    });
    await nextTick();
    expect(rowCount(wrapper)).toBe(3);
  });
});
