/**
 * 勾选级联一致性：`setCheckedKeys` / `defaultCheckedKeys` 与点击路径必须产出同一套状态。
 *
 * 三个缺陷都在「点击路径正确、程序化设置错误」这条缝里：
 * ① `tree-select` 的受控回写 watch 缺 `immediate`，初始 `modelValue` 完全失效；
 * ② `tree-select` 归一算法只下探一层，「显式勾父」在三级树上漏掉孙辈；
 * ③ `use-tree-check` 的半选只推一层，勾一个叶子时祖父节点无任何标记。
 */
import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdTreeSelect from "../src/components/base/tree-select/tree-select.vue";
import YdTree from "../src/components/data-display/tree/tree.vue";
import { useTreeCheck } from "../src/components/data-display/tree/use-tree-check";
import { buildNodeMap, buildParentMap } from "../src/utils/tree-utils";

const deepTree = [
  {
    key: "1",
    title: "L1",
    children: [
      {
        key: "1-1",
        title: "L2",
        children: [
          { key: "1-1-1", title: "L3a" },
          { key: "1-1-2", title: "L3b" },
        ],
      },
    ],
  },
];

/** 按标题读勾选框状态，形如 { L1: "-I", L3a: "C-" } */
function readCheckboxStatesByTitle(): Record<string, string> {
  const result: Record<string, string> = {};
  for (const node of Array.from(document.body.querySelectorAll("[data-node-key]"))) {
    const title = node.querySelector(".yd-tree-select__node-title")?.textContent?.trim() ?? "?";
    const input = node.querySelector("input") as HTMLInputElement | null;
    result[title] = input ? `${input.checked ? "C" : "-"}${input.indeterminate ? "I" : "-"}` : "?";
  }
  return result;
}

function makeCheck() {
  const nodeMap = buildNodeMap(deepTree);
  const parentMap = buildParentMap(deepTree);
  return useTreeCheck({
    nodeMap: () => nodeMap,
    parentMap: () => parentMap,
    checkStrictly: () => false,
    onCheckChange: () => {},
  });
}

afterEach(() => {
  document.body.innerHTML = "";
});

describe("useTreeCheck — 程序化设置与点击路径自洽", () => {
  test("点击路径对照：勾一个叶子 → 父与祖父都半选", () => {
    const api = makeCheck();
    api.handleCheck("1-1-1", true);
    expect(api.checkedKeys.value).toEqual(["1-1-1"]);
    expect(new Set(api.indeterminateKeys.value)).toEqual(new Set(["1-1", "1"]));
  });

  test("setCheckedKeys 勾一个叶子 → 祖父节点也必须半选（缺陷 ③）", () => {
    const api = makeCheck();
    api.setCheckedKeys(["1-1-1"]);
    expect(api.checkedKeys.value).toEqual(["1-1-1"]);
    // 修复前这里只有 ["1-1"]，最上层 "1" 完全没有标记
    expect(new Set(api.indeterminateKeys.value)).toEqual(new Set(["1-1", "1"]));
  });

  test("setCheckedKeys 勾中间层 → 自身与后代勾选、祖先补勾（与点击路径一致）", () => {
    const clicked = makeCheck();
    clicked.handleCheck("1-1", true);

    const programmatic = makeCheck();
    programmatic.setCheckedKeys(["1-1"]);

    // 子树全勾 ⇒ 祖先 "1" 也补进 checkedKeys（点击路径正是这样）
    const expected = new Set(["1", "1-1", "1-1-1", "1-1-2"]);
    expect(new Set(programmatic.checkedKeys.value)).toEqual(expected);
    expect(new Set(programmatic.checkedKeys.value)).toEqual(new Set(clicked.checkedKeys.value));
    expect(new Set(programmatic.indeterminateKeys.value)).toEqual(
      new Set(clicked.indeterminateKeys.value),
    );
  });

  test("setCheckedKeys 勾根节点 → 全部勾选且无半选", () => {
    const api = makeCheck();
    api.setCheckedKeys(["1"]);
    expect(new Set(api.checkedKeys.value)).toEqual(new Set(["1", "1-1", "1-1-1", "1-1-2"]));
    expect(api.indeterminateKeys.value).toEqual([]);
  });

  test("defaultCheckedKeys 走同一条归一（缺陷 ③ 的组件入口）", () => {
    const api = makeCheck();
    api.setCheckedKeysFromOutside(["1-1-1"]);
    expect(api.checkedKeys.value).toEqual(["1-1-1"]);
    expect(new Set(api.indeterminateKeys.value)).toEqual(new Set(["1-1", "1"]));
  });

  test("严格模式下不做任何级联", () => {
    const nodeMap = buildNodeMap(deepTree);
    const parentMap = buildParentMap(deepTree);
    const api = useTreeCheck({
      nodeMap: () => nodeMap,
      parentMap: () => parentMap,
      checkStrictly: () => true,
      onCheckChange: () => {},
    });
    api.setCheckedKeys(["1-1-1"]);
    expect(api.checkedKeys.value).toEqual(["1-1-1"]);
    expect(api.indeterminateKeys.value).toEqual([]);
  });

  test("数据中不存在的 key 原样保留（异步 / 动态树）", () => {
    const api = makeCheck();
    api.setCheckedKeys(["ghost-key"]);
    expect(api.checkedKeys.value).toContain("ghost-key");
  });
});

describe("YdTree — setCheckedKeys 组件入口", () => {
  test("勾父节点后整棵子树在 DOM 上也勾选", async () => {
    const wrapper = mount(YdTree, {
      props: {
        data: deepTree,
        checkConfig: { showCheckbox: true },
        expandConfig: { defaultExpandedKeys: ["1", "1-1"] },
      },
      attachTo: document.body,
    });
    await nextTick();
    (wrapper.vm as unknown as { setCheckedKeys: (k: string[]) => void }).setCheckedKeys(["1-1"]);
    await nextTick();

    // DOM 顺序即数据顺序：1, 1-1, 1-1-1, 1-1-2
    const inputs = wrapper.findAll('input[type="checkbox"]');
    expect(inputs.length).toBe(4);
    expect(inputs.map((i) => (i.element as HTMLInputElement).checked)).toEqual([
      true,
      true,
      true,
      true,
    ]);
    wrapper.unmount();
  });

  test("勾一个叶子后父与祖父在 DOM 上都是半选", async () => {
    const wrapper = mount(YdTree, {
      props: {
        data: deepTree,
        checkConfig: { showCheckbox: true },
        expandConfig: { defaultExpandedKeys: ["1", "1-1"] },
      },
      attachTo: document.body,
    });
    await nextTick();
    (wrapper.vm as unknown as { setCheckedKeys: (k: string[]) => void }).setCheckedKeys(["1-1-1"]);
    await nextTick();

    const inputs = wrapper.findAll('input[type="checkbox"]');
    expect(inputs.map((i) => (i.element as HTMLInputElement).indeterminate)).toEqual([
      true,
      true,
      false,
      false,
    ]);
    wrapper.unmount();
  });

  test("defaultCheckedKeys 初始即生效且级联正确", async () => {
    const wrapper = mount(YdTree, {
      props: {
        data: deepTree,
        checkConfig: { showCheckbox: true, defaultCheckedKeys: ["1-1-1"] },
        expandConfig: { defaultExpandedKeys: ["1", "1-1"] },
      },
      attachTo: document.body,
    });
    await nextTick();

    const inputs = wrapper.findAll('input[type="checkbox"]');
    expect(inputs.map((i) => (i.element as HTMLInputElement).indeterminate)).toEqual([
      true,
      true,
      false,
      false,
    ]);
    wrapper.unmount();
  });
});

describe("YdTreeSelect — 受控回写", () => {
  async function mountAndOpen(modelValue: unknown, defaultCheckedKeys?: string[]) {
    document.body.innerHTML = "";
    const wrapper = mount(YdTreeSelect, {
      props: {
        treeData: deepTree,
        checkable: true,
        multiple: true,
        modelValue,
        ...(defaultCheckedKeys ? { defaultCheckedKeys } : {}),
        defaultExpandedKeys: ["1", "1-1"],
      } as Record<string, unknown>,
      attachTo: document.body,
    });
    await nextTick();
    await wrapper.find(".yd-tree-select__display").trigger("click");
    await nextTick();
    return wrapper;
  }

  test("初始 modelValue 生效：勾选框跟随，且不显示占位符（缺陷 ①）", async () => {
    const wrapper = await mountAndOpen(["1-1-1"]);
    // 修复前：显示区是占位符、四个勾选框全空
    expect(wrapper.find(".yd-tree-select__display").classes()).not.toContain(
      "yd-tree-select__display--placeholder",
    );
    expect(readCheckboxStatesByTitle()).toEqual({
      L1: "-I",
      L2: "-I",
      L3a: "C-",
      L3b: "--",
    });
    wrapper.unmount();
  });

  test("初始 modelValue 勾父节点 → 整棵子树勾选（缺陷 ②）", async () => {
    const wrapper = await mountAndOpen(["1"]);
    expect(readCheckboxStatesByTitle()).toEqual({
      L1: "C-",
      L2: "C-",
      L3a: "C-",
      L3b: "C-",
    });
    wrapper.unmount();
  });

  test("初始 modelValue 勾中间层 → 自身与后代勾选、祖先半选", async () => {
    const wrapper = await mountAndOpen(["1-1"]);
    expect(readCheckboxStatesByTitle()).toEqual({
      L1: "-I",
      L2: "C-",
      L3a: "C-",
      L3b: "C-",
    });
    wrapper.unmount();
  });

  test("初始 modelValue 为空时让位给 defaultCheckedKeys（不互相覆盖）", async () => {
    const wrapper = await mountAndOpen("", ["1-1-1"]);
    expect(readCheckboxStatesByTitle()).toEqual({
      L1: "-I",
      L2: "-I",
      L3a: "C-",
      L3b: "--",
    });
    wrapper.unmount();
  });

  test("modelValue 接管后，清空照常生效", async () => {
    const wrapper = await mountAndOpen(["1-1-1"]);
    await wrapper.setProps({ modelValue: [] } as Record<string, unknown>);
    await nextTick();
    expect(readCheckboxStatesByTitle()).toEqual({
      L1: "--",
      L2: "--",
      L3a: "--",
      L3b: "--",
    });
    wrapper.unmount();
  });

  test("非 checkable 模式不触碰勾选状态", async () => {
    document.body.innerHTML = "";
    const wrapper = mount(YdTreeSelect, {
      props: { treeData: deepTree, checkable: false, modelValue: ["1-1-1"] },
      attachTo: document.body,
    });
    await nextTick();
    expect(wrapper.findAll('input[type="checkbox"]').length).toBe(0);
    wrapper.unmount();
  });
});
