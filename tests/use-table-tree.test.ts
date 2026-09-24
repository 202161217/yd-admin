/**
 * useTableTree 测试 — 树形拍平(DFS)、展开/折叠、默认配置合并与缩进。
 */
import { describe, test, expect } from "vite-plus/test";
import { ref } from "vue";
import { useTableTree } from "../src/composables/use-table-tree";
import type { TreeConfig } from "../src/components/data-display/table/types";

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
  const data = ref<Row[]>(TREE);
  const treeConfig = ref<TreeConfig | undefined>(config);
  const api = useTableTree(data as never, treeConfig);
  return { api, data, treeConfig };
}

describe("useTableTree — config & flatten", () => {
  test("resolvedConfig merges defaults with provided values", () => {
    const { api } = setup({ indent: 32, rowField: "id", childrenField: "children" });
    expect(api.treeConfig.value).toEqual(
      expect.objectContaining({
        indent: 32,
        childrenField: "children",
        rowField: "id",
        defaultExpandAll: false,
      }),
    );
  });

  test("flatData only contains roots when collapsed", () => {
    const { api } = setup();
    expect(api.flatData.value.map((r) => r.id)).toEqual([1, 2, 3]);
  });

  test("expanded parents reveal children with level and parent info", () => {
    const { api } = setup();
    api.expandAll();
    const flat = api.flatData.value;
    expect(flat.map((r) => r.id)).toEqual([1, 11, 2, 21, 211, 3]);
    expect(flat[1]!._treeLevel).toBe(1);
    expect(flat[1]!._treeParentKey).toBe(1);
    expect(flat[1]!._treeIsLeaf).toBe(true);
    expect(flat[0]!._treeIsLeaf).toBe(false);
    expect(flat[0]!._treeExpanded).toBe(true);
  });

  test("honors custom childrenField and rowField", () => {
    const { api } = setup({ childrenField: "kids", rowField: "key" });
    api.expandAll();
    expect(api.flatData.value.map((r) => r.id)).toEqual([1, 2, 3]);
  });
});

describe("useTableTree — expand/collapse", () => {
  test("toggleExpand adds and removes keys", () => {
    const { api } = setup();
    api.toggleExpand(TREE[0]!);
    expect(api.expandedKeys.value.has(1)).toBe(true);
    expect(api.flatData.value.map((r) => r.id)).toEqual([1, 11, 2, 3]);
    api.toggleExpand(TREE[0]!);
    expect(api.expandedKeys.value.has(1)).toBe(false);
  });

  test("expandAll expands every parent key", () => {
    const { api } = setup();
    api.expandAll();
    expect(api.expandedKeys.value).toEqual(new Set([1, 2, 21]));
  });

  test("collapseAll clears all keys", () => {
    const { api } = setup();
    api.expandAll();
    api.collapseAll();
    expect(api.expandedKeys.value.size).toBe(0);
  });

  test("initExpandState expands all when defaultExpandAll is set", () => {
    const { api } = setup({ defaultExpandAll: true });
    api.initExpandState();
    expect(api.expandedKeys.value.size).toBe(3);
  });

  test("initExpandState is a no-op otherwise", () => {
    const { api } = setup();
    api.initExpandState();
    expect(api.expandedKeys.value.size).toBe(0);
  });

  test("getIndent scales by level and indent", () => {
    const { api } = setup({ indent: 24 });
    expect(api.getIndent(0)).toBe(0);
    expect(api.getIndent(2)).toBe(48);
  });
});
