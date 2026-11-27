/**
 * YdTree —— `treeConfig.defaultExpandAll` 的生效时机与 key 口径。
 *
 * 与 `YdTable` 的树形展开保持同一套语义（见 `tests/table-tree-default-expand.test.ts`）：
 * - 同步数据（挂载时已有）→ 挂载即展开；
 * - **异步数据（挂载后才 `setProps`）→ 数据到达后展开**；
 * - 只应用一次：用户手动折叠后刷新数据不会被强行重新展开。
 *
 * 另钉死「展开集只含**非叶子** key」：把叶子也塞进去会让 `getExpandedKeys()`
 * 返回一堆不可展开的 key，与 `YdTable` 的 `collectAllParentKeys` 口径不一致。
 */
import { describe, test, expect, afterEach } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdTree from "../src/components/data-display/tree/tree.vue";

const TREE = [
  {
    key: "1",
    title: "Parent",
    children: [
      { key: "1-1", title: "Child A" },
      {
        key: "1-2",
        title: "Child B",
        children: [{ key: "1-2-1", title: "Grandchild" }],
      },
    ],
  },
  { key: "2", title: "Leaf Root" },
];

function mountTree(data: unknown[], defaultExpandAll: boolean) {
  return mount(YdTree, {
    props: { data: data as never, treeConfig: { defaultExpandAll } },
  });
}

let wrapper: ReturnType<typeof mountTree> | undefined;

afterEach(() => {
  wrapper?.unmount();
  wrapper = undefined;
});

describe("YdTree — defaultExpandAll 生效时机", () => {
  test("同步数据：挂载即展开（既有行为回归护栏）", () => {
    wrapper = mountTree(TREE, true);
    expect(wrapper.vm.getExpandedKeys().sort()).toEqual(["1", "1-2"]);
  });

  test("异步数据：数据到达后才展开，而不是静默不展开", async () => {
    wrapper = mountTree([], true);
    await nextTick();
    expect(wrapper.vm.getExpandedKeys()).toEqual([]);

    await wrapper.setProps({ data: TREE });
    await nextTick();
    expect(wrapper.vm.getExpandedKeys().sort()).toEqual(["1", "1-2"]);
  });

  test("负对照：defaultExpandAll 为 false 时，异步数据到达也不自动展开", async () => {
    wrapper = mountTree([], false);
    await nextTick();
    await wrapper.setProps({ data: TREE });
    await nextTick();
    expect(wrapper.vm.getExpandedKeys()).toEqual([]);
  });

  test("负对照：用户手动折叠后刷新数据，不会被强行重新展开", async () => {
    wrapper = mountTree(TREE, true);
    await nextTick();
    expect(wrapper.vm.getExpandedKeys().sort()).toEqual(["1", "1-2"]);

    wrapper.vm.collapseAll();
    await nextTick();
    expect(wrapper.vm.getExpandedKeys()).toEqual([]);

    await wrapper.setProps({ data: structuredClone(TREE) });
    await nextTick();
    expect(wrapper.vm.getExpandedKeys()).toEqual([]);
  });
});

describe("YdTree — 展开集的 key 口径", () => {
  test("defaultExpandAll 只收非叶子节点（叶子 key 不得混入）", () => {
    wrapper = mountTree(TREE, true);
    const keys = wrapper.vm.getExpandedKeys();
    expect(keys.sort()).toEqual(["1", "1-2"]);
    expect(keys).not.toContain("1-1");
    expect(keys).not.toContain("1-2-1");
    expect(keys).not.toContain("2");
  });

  test("expandAll() 与 defaultExpandAll 同源，同样只收非叶子", () => {
    wrapper = mountTree(TREE, false);
    wrapper.vm.expandAll();
    expect(wrapper.vm.getExpandedKeys().sort()).toEqual(["1", "1-2"]);
  });

  test("全叶子数据：defaultExpandAll 不产生展开集", () => {
    wrapper = mountTree(
      [
        { key: "a", title: "A" },
        { key: "b", title: "B" },
      ],
      true,
    );
    expect(wrapper.vm.getExpandedKeys()).toEqual([]);
  });
});
