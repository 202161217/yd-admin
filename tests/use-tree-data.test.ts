/**
 * useTreeData 测试 — 扁平化、搜索过滤、祖先自动展开、isLeaf 判定。
 */
import { describe, test, expect } from "vite-plus/test";
import { ref } from "vue";
import { useTreeData, type TreeNode } from "../src/composables/use-tree-data";

const tree: TreeNode[] = [
  {
    key: "a",
    title: "Alpha",
    children: [
      { key: "a1", title: "Alpha One", children: [{ key: "a1x", title: "Nested" }] },
      { key: "a2", title: "Alpha Two" },
    ],
  },
  { key: "b", title: "Beta", children: [{ key: "b1", title: "Beta One" }] },
];

function setup(overrides?: Partial<{ search: string; expanded: string[]; filterable: boolean }>) {
  const treeData = ref<TreeNode[]>(tree);
  const expandedKeys = ref<string[]>(overrides?.expanded ?? []);
  const searchText = ref(overrides?.search ?? "");
  const filterable = ref(overrides?.filterable ?? true);
  const api = useTreeData(treeData, expandedKeys, searchText, filterable);
  return { ...api, treeData, expandedKeys, searchText, filterable };
}

describe("useTreeData — flatNodes", () => {
  test("collapses unexpanded nodes to level 0", () => {
    const { flatNodes } = setup();
    expect(flatNodes.value.map((n) => n.key)).toEqual(["a", "b"]);
  });

  test("expands expanded keys in pre-order with levels", () => {
    const { flatNodes } = setup({ expanded: ["a", "a1"] });
    expect(flatNodes.value.map((n) => [n.key, n.level])).toEqual([
      ["a", 0],
      ["a1", 1],
      ["a1x", 2],
      ["a2", 1],
      ["b", 0],
    ]);
  });
});

describe("useTreeData — filteredNodes", () => {
  test("returns flatNodes when filterable is false", () => {
    const { filteredNodes, flatNodes } = setup({ search: "Alpha", filterable: false });
    expect(filteredNodes.value).toBe(flatNodes.value);
  });

  test("returns flatNodes when search text is empty", () => {
    const { filteredNodes, flatNodes } = setup({ filterable: true });
    expect(filteredNodes.value).toBe(flatNodes.value);
  });

  test("keeps matching node and its ancestors visible", () => {
    const { filteredNodes } = setup({ search: "Nested" });
    const keys = filteredNodes.value.map((n) => n.key);
    expect(keys).toContain("a1x");
    expect(keys).toContain("a1");
    expect(keys).toContain("a");
    expect(keys).not.toContain("b");
  });

  test("auto-expands ancestor chain of matches", () => {
    const { filteredNodes } = setup({ search: "Nested" });
    expect(filteredNodes.value.map((n) => [n.key, n.level])).toEqual([
      ["a", 0],
      ["a1", 1],
      ["a1x", 2],
    ]);
  });

  test("merges user-expanded keys with ancestor keys", () => {
    const { filteredNodes } = setup({ search: "Alpha Two", expanded: ["b"] });
    const keys = filteredNodes.value.map((n) => n.key);
    expect(keys).toContain("a2");
    expect(keys).toContain("a");
  });

  test("filter is case-insensitive", () => {
    const { filteredNodes } = setup({ search: "beta one" });
    expect(filteredNodes.value.map((n) => n.key)).toEqual(["b", "b1"]);
  });
});

describe("useTreeData — hasChildren", () => {
  test("returns true only for non-leaf nodes with children", () => {
    const { hasChildren } = setup();
    expect(hasChildren(tree[0]!)).toBe(true);
    expect(hasChildren(tree[1]!.children![0]!)).toBe(false);
    const leaf = { key: "x", title: "X", children: [{ key: "y", title: "Y" }], isLeaf: true };
    expect(hasChildren(leaf)).toBe(false);
  });
});
