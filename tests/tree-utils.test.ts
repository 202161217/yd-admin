/**
 * tree-utils 测试 — 树查找 / 路径 / 扁平化 / 父子映射。
 */
import { describe, test, expect } from "vite-plus/test";
import {
  buildNodeMap,
  findNode,
  findNodePath,
  flattenTree,
  buildParentMap,
} from "../src/utils/tree-utils";

type Node = { key: string; children?: Node[] };

const tree: Node[] = [
  { key: "a", children: [{ key: "a1", children: [{ key: "a1x" }] }, { key: "a2" }] },
  { key: "b", children: [{ key: "b1" }] },
];

describe("tree-utils — buildNodeMap", () => {
  test("maps every keyed node including nested ones", () => {
    const map = buildNodeMap(tree);
    expect(map.size).toBe(6);
    expect(map.get("a1x")?.key).toBe("a1x");
    expect(map.get("b1")?.key).toBe("b1");
  });

  test("skips nodes without a key", () => {
    const nodes: Node[] = [{ key: "a", children: [{ key: "" }, { key: "b" }] }];
    const map = buildNodeMap(nodes);
    expect(map.has("a")).toBe(true);
    expect(map.has("b")).toBe(true);
  });

  test("supports custom childrenKey", () => {
    const custom = [{ key: "x", items: [{ key: "x1" }] }, { key: "y" }] as unknown as Node[];
    const map = buildNodeMap(custom, "items" as keyof Node);
    expect(map.get("x1")?.key).toBe("x1");
    expect(map.get("y")?.key).toBe("y");
  });

  test("handles empty input", () => {
    expect(buildNodeMap([]).size).toBe(0);
  });
});

describe("tree-utils — findNode", () => {
  test("finds a deeply nested node", () => {
    expect(findNode(tree, "a1x")?.key).toBe("a1x");
  });

  test("returns undefined when key is missing", () => {
    expect(findNode(tree, "nope")).toBeUndefined();
  });

  test("supports custom childrenKey", () => {
    const custom = [{ key: "x", items: [{ key: "x1" }] }] as unknown as Node[];
    expect(findNode(custom, "x1", "items" as keyof Node)?.key).toBe("x1");
  });
});

describe("tree-utils — findNodePath", () => {
  test("returns root-to-node path for a nested node", () => {
    expect(findNodePath(tree, "a1x").map((n) => n.key)).toEqual(["a", "a1", "a1x"]);
  });

  test("returns single-node path for a root key", () => {
    expect(findNodePath(tree, "a").map((n) => n.key)).toEqual(["a"]);
  });

  test("returns empty array for a missing key", () => {
    expect(findNodePath(tree, "nope")).toEqual([]);
  });

  test("path stays correct across repeated lookups", () => {
    findNodePath(tree, "a1x");
    expect(findNodePath(tree, "b1").map((n) => n.key)).toEqual(["b", "b1"]);
    expect(findNodePath(tree, "a2").map((n) => n.key)).toEqual(["a", "a2"]);
  });
});

describe("tree-utils — flattenTree", () => {
  test("collapses everything at level 0 when nothing is expanded", () => {
    const flat = flattenTree(tree, new Set());
    expect(flat.map((n) => n.key)).toEqual(["a", "b"]);
    expect(flat.every((n) => n.level === 0)).toBe(true);
  });

  test("expands children of expanded keys in pre-order with levels", () => {
    const flat = flattenTree(tree, new Set(["a", "a1", "b"]));
    expect(flat.map((n) => [n.key, n.level])).toEqual([
      ["a", 0],
      ["a1", 1],
      ["a1x", 2],
      ["a2", 1],
      ["b", 0],
      ["b1", 1],
    ]);
  });

  test("does not descend into collapsed nodes", () => {
    const flat = flattenTree(tree, new Set(["b"]));
    expect(flat.map((n) => n.key)).toEqual(["a", "b", "b1"]);
  });
});

describe("tree-utils — buildParentMap", () => {
  test("maps each child to its parent, excluding roots", () => {
    const map = buildParentMap(tree);
    expect(map.get("a1")).toBe("a");
    expect(map.get("a1x")).toBe("a1");
    expect(map.get("b1")).toBe("b");
    expect(map.has("a")).toBe(false);
    expect(map.has("b")).toBe(false);
  });

  test("supports custom childrenKey", () => {
    const custom = [{ key: "x", items: [{ key: "x1" }] }] as unknown as Node[];
    const map = buildParentMap(custom, "items" as keyof Node);
    expect(map.get("x1")).toBe("x");
  });
});
