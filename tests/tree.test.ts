/**
 * YdTree renderMode tests
 * Verifies that the double-rendering defect is fixed:
 * - 'flat' mode: parent iterates displayNodes, YdTreeNode skips recursive children
 * - 'recursive' mode: parent renders root nodes only, YdTreeNode renders children
 */
import { expect, test, describe } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import YdTree from "../src/components/data-display/tree/tree.vue";
import type { TreeNodeType } from "../src/components/data-display/tree/tree-node";

const sampleData: TreeNodeType[] = [
  {
    key: "1",
    title: "Parent 1",
    children: [
      {
        key: "1-1",
        title: "Child 1-1",
        children: [
          { key: "1-1-1", title: "Grandchild 1-1-1" },
          { key: "1-1-2", title: "Grandchild 1-1-2" },
        ],
      },
      { key: "1-2", title: "Child 1-2" },
    ],
  },
  {
    key: "2",
    title: "Parent 2",
    children: [{ key: "2-1", title: "Child 2-1" }],
  },
];

describe("YdTree renderMode", () => {
  describe("recursive mode (default for non-virtual)", () => {
    test("renders only root nodes in the flat v-for (parent template)", () => {
      const wrapper = mount(YdTree, {
        props: {
          data: sampleData,
          expandConfig: { defaultExpandedKeys: ["1", "1-1", "2"] },
        },
      });

      // In recursive mode, only root nodes (key=1, key=2) are rendered by the parent.
      // Children are rendered recursively by YdTreeNode itself.
      // Expanded: 1 → children 1-1, 1-2; 1-1 → children 1-1-1, 1-1-2; 2 → child 2-1
      // Total visible: Parent 1, Child 1-1, Grandchild 1-1-1, Grandchild 1-1-2, Child 1-2, Parent 2, Child 2-1 = 7
      const treeNodes = wrapper.findAll(".yd-tree-node");
      expect(treeNodes.length).toBe(7);
    });

    test("child nodes appear inside parent's .yd-tree-node__children", () => {
      const wrapper = mount(YdTree, {
        props: {
          data: sampleData,
          expandConfig: { defaultExpandedKeys: ["1"] },
        },
      });

      // Parent 1 should have a .yd-tree-node__children container
      const childrenContainers = wrapper.findAll(".yd-tree-node__children");
      expect(childrenContainers.length).toBe(1);

      // The children container should contain Child 1-1 and Child 1-2
      expect(childrenContainers[0].text()).toContain("Child 1-1");
      expect(childrenContainers[0].text()).toContain("Child 1-2");
    });
  });

  describe("flat mode", () => {
    test("renders all visible nodes as flat list items", () => {
      const wrapper = mount(YdTree, {
        props: {
          data: sampleData,
          treeConfig: { renderMode: "flat" },
          expandConfig: { defaultExpandedKeys: ["1", "1-1", "2"] },
        },
      });

      // In flat mode, ALL visible nodes appear as independent .yd-tree-node items
      // Parent 1, Child 1-1, Grandchild 1-1-1, Grandchild 1-1-2, Child 1-2, Parent 2, Child 2-1
      const treeNodes = wrapper.findAll(".yd-tree-node");
      expect(treeNodes.length).toBe(7);
    });

    test("NO .yd-tree-node__children containers in flat mode", () => {
      const wrapper = mount(YdTree, {
        props: {
          data: sampleData,
          treeConfig: { renderMode: "flat" },
          expandConfig: { defaultExpandedKeys: ["1", "1-1"] },
        },
      });

      // In flat mode, YdTreeNode must NOT render nested children containers
      const childrenContainers = wrapper.findAll(".yd-tree-node__children");
      expect(childrenContainers.length).toBe(0);
    });

    test("collapsed nodes hide their children in flat mode", () => {
      const wrapper = mount(YdTree, {
        props: {
          data: sampleData,
          treeConfig: { renderMode: "flat" },
          // Only expand root parent 1, NOT child 1-1
          expandConfig: { defaultExpandedKeys: ["1"] },
        },
      });

      // Visible: Parent 1, Child 1-1, Child 1-2, Parent 2
      // Child 1-1 is visible (it's in displayNodes), but its children (1-1-1, 1-1-2) are NOT
      // because 1-1 is not expanded
      const treeNodes = wrapper.findAll(".yd-tree-node");
      const texts = treeNodes.map((n) => n.text());
      expect(texts).toContain("Parent 1");
      expect(texts).toContain("Child 1-1");
      expect(texts).toContain("Child 1-2");
      expect(texts).toContain("Parent 2");
      // Grandchildren should NOT be visible
      expect(texts).not.toContain("Grandchild 1-1-1");
      expect(texts).not.toContain("Grandchild 1-1-2");
    });
  });

  describe("auto-detection", () => {
    test("defaults to recursive mode when virtualConfig is not enabled", () => {
      const wrapper = mount(YdTree, {
        props: { data: sampleData },
      });
      // Recursive mode: YdTreeNode renders nested children
      // At least one .yd-tree-node__children should NOT exist (no expanded nodes by default)
      const treeNodes = wrapper.findAll(".yd-tree-node");
      // Only root nodes rendered by parent (no expand = no children visible)
      expect(treeNodes.length).toBe(2);
    });

    test("uses explicit renderMode over auto-detection", () => {
      const wrapper = mount(YdTree, {
        props: {
          data: sampleData,
          treeConfig: { renderMode: "flat" },
          expandConfig: { defaultExpandedKeys: ["1"] },
        },
      });

      // Explicit flat mode: no nested children containers
      const childrenContainers = wrapper.findAll(".yd-tree-node__children");
      expect(childrenContainers.length).toBe(0);

      // All visible nodes rendered as flat items
      const treeNodes = wrapper.findAll(".yd-tree-node");
      // Parent 1, Child 1-1, Child 1-2, Parent 2
      expect(treeNodes.length).toBe(4);
    });
  });

  describe("no double rendering", () => {
    test("each node appears exactly once in flat mode when expanded", () => {
      const wrapper = mount(YdTree, {
        props: {
          data: sampleData,
          treeConfig: { renderMode: "flat" },
          expandConfig: { defaultExpandedKeys: ["1", "1-1"] },
        },
      });

      const treeNodes = wrapper.findAll(".yd-tree-node");
      const keys = treeNodes.map((n) => n.attributes("data-node-key"));
      // Each key should appear exactly once
      const uniqueKeys = new Set(keys);
      expect(keys.length).toBe(uniqueKeys.size);
    });

    test("each node appears exactly once in recursive mode when expanded", () => {
      const wrapper = mount(YdTree, {
        props: {
          data: sampleData,
          expandConfig: { defaultExpandedKeys: ["1", "1-1"] },
        },
      });

      const treeNodes = wrapper.findAll(".yd-tree-node");
      const keys = treeNodes.map((n) => n.attributes("data-node-key"));
      // Each key should appear exactly once
      const uniqueKeys = new Set(keys);
      expect(keys.length).toBe(uniqueKeys.size);
    });
  });
});
