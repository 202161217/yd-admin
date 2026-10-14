/**
 * A13 树深度筛选（`TreeConfig.filterDeep`）
 *
 * 对齐 vxe-table 4.22.3 的 `filterConfig.isDeep` + `XEUtils.searchTree`：
 * 默认（`false`）筛选只作用于**根层级**；开启后**深入每一层** ——
 * 节点保留 ⟺ 自身命中 **或** 有任一后代命中（祖先作为路径保留），
 * 且自身命中的节点其**整棵子树**一并保留（vxe 默认 `isEvery: false`）。
 *
 * 实现落在 `useTableDataPipeline.filteredData`（而非树渲染层）—— 一处改动即可让
 * `total` / `displayData` / 树 / 展开态 watch 全部保持一致。
 */
import { afterEach, describe, expect, test, vi } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { computed, nextTick, ref } from "vue";
import { useTableDataPipeline } from "../src/composables/use-table-data-pipeline";
import type { FilterState, TreeConfig } from "../src/components/data-display/table/types";
import YdTable from "../src/components/data-display/table/table.vue";

type Row = Record<string, unknown>;

/** 嵌套结构（`transform: false`） */
const NESTED: Row[] = [
  {
    id: 1,
    name: "Alpha",
    children: [
      { id: 11, name: "Alpha-1" },
      { id: 12, name: "Alpha-2" },
    ],
  },
  { id: 2, name: "Beta", children: [{ id: 21, name: "Beta-1" }] },
  { id: 3, name: "Gamma", children: [] },
];

/** 同一棵树，扁平结构（`transform: true`） */
const FLAT: Row[] = [
  { id: 1, name: "Alpha", parentId: null },
  { id: 11, name: "Alpha-1", parentId: 1 },
  { id: 12, name: "Alpha-2", parentId: 1 },
  { id: 2, name: "Beta", parentId: null },
  { id: 21, name: "Beta-1", parentId: 2 },
  { id: 3, name: "Gamma", parentId: null },
];

const nameFilter = (value: string): Record<string, FilterState> => ({
  name: { key: "name", type: "text", value, operator: "contains" },
});

/**
 * 精确匹配版。
 *
 * ⚠️ 验「自身命中 ⇒ 整棵子树保留」必须用**精确匹配**：用 `contains` 时
 * 「Alpha」会把子节点「Alpha-1」「Alpha-2」也一并命中，于是「子树被保留」
 * 这个结论**不依赖**子树规则也成立 —— 用例会假绿（实测踩过）。
 */
const exactNameFilter = (value: string): Record<string, FilterState> => ({
  name: { key: "name", type: "text", value, operator: "equals" },
});

function setup(opts: {
  treeConfig: TreeConfig;
  filterStates: Record<string, FilterState>;
  data?: Row[];
}) {
  const data = opts.data ?? NESTED;
  const treeCfgRef = ref<TreeConfig | undefined>(opts.treeConfig);
  const filterStatesRef = ref<Record<string, FilterState>>(opts.filterStates);
  const api = useTableDataPipeline(
    {
      internalData: ref<Row[]>(data),
      remote: computed(() => false),
      pagination: computed(() => false),
      pageSize: 10,
      treeConfig: computed(() => treeCfgRef.value),
      treeFlatData: computed<Row[]>(() => []),
      sortedData: computed<Row[]>(() => data),
      filterStates: computed(() => filterStatesRef.value),
      remoteTotal: ref(0),
    },
    vi.fn() as never,
    vi.fn() as never,
  );
  return { api, treeCfgRef, filterStatesRef };
}

const namesOf = (rows: Row[]) => rows.map((r) => r.name);
const idsOf = (rows: Row[]) => rows.map((r) => r.id);
const childNames = (row: Row) => (row.children as Row[]).map((c) => c.name);

// ── 嵌套结构 ──────────────────────────────────────────────────────────────

describe("filterDeep — 嵌套结构", () => {
  test("默认关闭：筛选只看根，后代命中不保留祖先（历史行为正对照）", () => {
    const { api } = setup({ treeConfig: {}, filterStates: nameFilter("Alpha-1") });
    // 根 Alpha 自身不命中 → 整棵子树消失；没有任何根命中
    expect(api.filteredData.value).toEqual([]);
  });

  test("开启后：后代命中 → 祖先作为路径保留，未命中的兄弟被剪掉", () => {
    const { api } = setup({
      treeConfig: { filterDeep: true },
      filterStates: nameFilter("Alpha-1"),
    });
    const roots = api.filteredData.value;
    expect(namesOf(roots)).toEqual(["Alpha"]);
    expect(childNames(roots[0]!)).toEqual(["Alpha-1"]);
  });

  test("自身命中 → 整棵子树保留（与关闭时「命中即保子树」语义一致）", () => {
    const { api } = setup({
      treeConfig: { filterDeep: true },
      // 精确匹配：只有根 Alpha 命中，子节点靠**子树规则**保留
      filterStates: exactNameFilter("Alpha"),
    });
    const roots = api.filteredData.value;
    expect(namesOf(roots)).toEqual(["Alpha"]);
    expect(childNames(roots[0]!)).toEqual(["Alpha-1", "Alpha-2"]);
  });

  test("两种模式在「根自身命中」时结果一致（不是各筛各的）", () => {
    const deep = setup({
      treeConfig: { filterDeep: true },
      filterStates: nameFilter("Alpha"),
    });
    const shallow = setup({ treeConfig: {}, filterStates: nameFilter("Alpha") });
    expect(idsOf(deep.api.filteredData.value)).toEqual(idsOf(shallow.api.filteredData.value));
    expect(idsOf((deep.api.filteredData.value[0]!.children as Row[]) ?? [])).toEqual(
      idsOf((shallow.api.filteredData.value[0]!.children as Row[]) ?? []),
    );
  });

  test("不修改用户数据：剪枝返回浅拷贝，原 children 数组原封不动", () => {
    const { api } = setup({
      treeConfig: { filterDeep: true },
      filterStates: nameFilter("Alpha-1"),
    });
    const roots = api.filteredData.value;
    expect(roots[0]).not.toBe(NESTED[0]); // 剪过枝 → 拷贝
    expect(childNames(roots[0]!)).toEqual(["Alpha-1"]);
    // 用户数据未被改动
    expect(childNames(NESTED[0]!)).toEqual(["Alpha-1", "Alpha-2"]);
  });

  test("自身命中的节点返回原对象（零拷贝）", () => {
    const { api } = setup({
      treeConfig: { filterDeep: true },
      filterStates: nameFilter("Beta"),
    });
    expect(api.filteredData.value[0]).toBe(NESTED[1]);
  });

  test("命中的是中间层节点 → 它的子树整棵保留（不只是「命中 + 祖先」）", () => {
    // ⚠️ 孙节点名故意**不含**筛选词：否则「它命中」与「它被祖先带进来」无法区分
    const data: Row[] = [
      {
        id: 1,
        name: "Alpha",
        children: [{ id: 11, name: "Target", children: [{ id: 111, name: "Gamma-x" }] }],
      },
    ];
    const { api } = setup({
      treeConfig: { filterDeep: true },
      filterStates: nameFilter("Target"),
      data,
    });
    const roots = api.filteredData.value;
    expect(namesOf(roots)).toEqual(["Alpha"]);
    const mid = (roots[0]!.children as Row[])[0]!;
    expect(mid.name).toBe("Target");
    expect((mid.children as Row[]).map((c) => c.name)).toEqual(["Gamma-x"]);
  });

  test("没有任何节点命中 → 空数组", () => {
    const { api } = setup({
      treeConfig: { filterDeep: true },
      filterStates: nameFilter("zzz-no-such"),
    });
    expect(api.filteredData.value).toEqual([]);
  });

  test("没有激活筛选 → 原样返回（深度开关不改变「无筛选」语义）", () => {
    const { api } = setup({ treeConfig: { filterDeep: true }, filterStates: {} });
    expect(api.filteredData.value).toBe(NESTED);
  });
});

// ── 扁平结构（transform: true）─────────────────────────────────────────────

describe("filterDeep — 扁平结构（transform）", () => {
  const flatCfg = (extra: Partial<TreeConfig> = {}): TreeConfig => ({
    transform: true,
    rowField: "id",
    parentField: "parentId",
    filterDeep: true,
    ...extra,
  });

  test("后代命中 → 祖先链保留，输出保持输入顺序", () => {
    const { api } = setup({
      treeConfig: flatCfg(),
      filterStates: nameFilter("Alpha-1"),
      data: FLAT,
    });
    expect(idsOf(api.filteredData.value)).toEqual([1, 11]);
  });

  test("自身命中 → 整棵子树保留", () => {
    const { api } = setup({
      treeConfig: flatCfg(),
      // 精确匹配：只有根 Alpha 命中，子节点靠**子树规则**保留
      filterStates: exactNameFilter("Alpha"),
      data: FLAT,
    });
    expect(idsOf(api.filteredData.value)).toEqual([1, 11, 12]);
  });

  test("命中的是中间层节点 → 它的子树整棵保留", () => {
    const data: Row[] = [
      { id: 1, name: "Alpha", parentId: null },
      { id: 11, name: "Target", parentId: 1 },
      { id: 111, name: "Gamma-x", parentId: 11 },
    ];
    const { api } = setup({
      treeConfig: flatCfg(),
      filterStates: nameFilter("Target"),
      data,
    });
    expect(idsOf(api.filteredData.value)).toEqual([1, 11, 111]);
  });

  test("默认关闭时只筛根：后代命中不会把祖先拉进来", () => {
    const { api } = setup({
      treeConfig: flatCfg({ filterDeep: false }),
      filterStates: nameFilter("Alpha-1"),
      data: FLAT,
    });
    // 扁平行自身命中就保留（浅层语义在扁平数据上退化为「逐行匹配」）
    expect(idsOf(api.filteredData.value)).toEqual([11]);
  });

  test("parentField 成环不死循环", () => {
    const cyclic: Row[] = [
      { id: "a", name: "A-node", parentId: "b" },
      { id: "b", name: "B-node", parentId: "a" },
    ];
    const { api } = setup({
      treeConfig: flatCfg(),
      filterStates: nameFilter("A-node"),
      data: cyclic,
    });
    expect(idsOf(api.filteredData.value)).toEqual(["a", "b"]);
  });

  test("自引用（parentId === 自身 id）不成边，不死循环", () => {
    const selfRef: Row[] = [
      { id: "x", name: "X-node", parentId: "x" },
      { id: "y", name: "Y-node", parentId: "x" },
    ];
    const { api } = setup({
      treeConfig: flatCfg(),
      filterStates: nameFilter("Y-node"),
      data: selfRef,
    });
    expect(idsOf(api.filteredData.value)).toEqual(["x", "y"]);
  });
});

// ── 缓存键口径 ────────────────────────────────────────────────────────────

describe("filterDeep — 结果缓存口径", () => {
  test("运行期把 filterDeep 从 false 改成 true → 结果必须随之变化（不命中旧缓存）", () => {
    const { api, treeCfgRef } = setup({
      treeConfig: {},
      filterStates: nameFilter("Alpha-1"),
    });
    expect(api.filteredData.value).toEqual([]);

    treeCfgRef.value = { filterDeep: true };
    // ⚠️ 筛选值没变、sortedData 引用没变 —— 若 filterDeep 没进缓存键，这里会拿到上一次的空数组
    expect(namesOf(api.filteredData.value)).toEqual(["Alpha"]);
  });

  test("运行期把 transform 从 false 改成 true → 结果必须随之变化", () => {
    const { api, treeCfgRef } = setup({
      treeConfig: { filterDeep: true },
      filterStates: nameFilter("Alpha-1"),
      data: FLAT,
    });
    // 非 transform：每一行都是根 → 只有自身命中的行保留
    expect(idsOf(api.filteredData.value)).toEqual([11]);

    treeCfgRef.value = {
      filterDeep: true,
      transform: true,
      rowField: "id",
      parentField: "parentId",
    };
    expect(idsOf(api.filteredData.value)).toEqual([1, 11]);
  });

  test("运行期改 childrenField → 结果必须随之变化", () => {
    const data: Row[] = [{ id: 1, name: "Root", kids: [{ id: 11, name: "Kid-1" }] }];
    const { api, treeCfgRef } = setup({
      treeConfig: { filterDeep: true, childrenField: "children" },
      filterStates: nameFilter("Kid-1"),
      data,
    });
    // 默认字段 `children` 不存在 → 无子节点 → 不保留
    expect(api.filteredData.value).toEqual([]);

    treeCfgRef.value = { filterDeep: true, childrenField: "kids" };
    expect(namesOf(api.filteredData.value)).toEqual(["Root"]);
  });
});

// ── 端到端 ────────────────────────────────────────────────────────────────

describe("YdTable — 树深度筛选端到端", () => {
  let wrapper: ReturnType<typeof mount> | undefined;

  afterEach(() => {
    wrapper?.unmount();
    wrapper = undefined;
  });

  const TREE: Row[] = [
    {
      id: 1,
      name: "Alpha",
      children: [
        { id: 11, name: "Alpha-1" },
        { id: 12, name: "Alpha-2" },
      ],
    },
    { id: 2, name: "Beta", children: [{ id: 21, name: "Beta-1" }] },
  ];
  const COLUMNS = [{ key: "name", title: "Name", filterable: true }];

  async function mountTree(filterDeep: boolean) {
    const w = mount(YdTable, {
      props: {
        columns: COLUMNS,
        data: TREE,
        // 受控展开：筛选后仍保持展开，避免「筛选改了 expandedKeys 之外的展开态」
        treeConfig: {
          rowField: "id",
          childrenField: "children",
          expandRowKeys: [1, 2],
          filterDeep,
        },
      } as never,
    });
    await nextTick();
    return w;
  }

  async function typeFilter(w: ReturnType<typeof mount>, value: string) {
    const btn = w.find(".yd-table__filter-btn");
    expect(btn.exists()).toBe(true);
    await btn.trigger("click");
    await nextTick();
    const input = w.find("input[type='text']");
    expect(input.exists()).toBe(true);
    await input.setValue(value);
    await nextTick();
  }

  const rowCount = (w: ReturnType<typeof mount>) => w.findAll("tbody tr").length;

  test("filterDeep: true → 后代命中时保留祖先路径", async () => {
    wrapper = await mountTree(true);
    expect(rowCount(wrapper)).toBe(5); // Alpha / Alpha-1 / Alpha-2 / Beta / Beta-1

    await typeFilter(wrapper, "Alpha-1");
    expect(rowCount(wrapper)).toBe(2);
    expect(wrapper.text()).toContain("Alpha-1");
    expect(wrapper.text()).not.toContain("Beta");
  });

  test("正对照：filterDeep: false → 同一筛选下后代命中不保留祖先", async () => {
    wrapper = await mountTree(false);
    await typeFilter(wrapper, "Alpha-1");
    expect(rowCount(wrapper)).toBe(0);
  });

  test("两种模式在「根自身命中」时行数一致", async () => {
    wrapper = await mountTree(true);
    await typeFilter(wrapper, "Alpha");
    expect(rowCount(wrapper)).toBe(3); // Alpha / Alpha-1 / Alpha-2
    wrapper.unmount();

    wrapper = await mountTree(false);
    await typeFilter(wrapper, "Alpha");
    expect(rowCount(wrapper)).toBe(3);
  });

  test("深度筛选不改动用户传入的数据", async () => {
    wrapper = await mountTree(true);
    await typeFilter(wrapper, "Alpha-1");
    expect((TREE[0]!.children as Row[]).map((c) => c.name)).toEqual(["Alpha-1", "Alpha-2"]);
    expect((TREE[1]!.children as Row[]).map((c) => c.name)).toEqual(["Beta-1"]);
  });
});
