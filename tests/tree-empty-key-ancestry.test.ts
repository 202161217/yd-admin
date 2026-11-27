/**
 * 空串 key 的祖先链：`""` 是合法的树节点 key（`buildNodeMap` 用 `key != null`、
 * `buildParentMap` 用 `node.key ?? null` 都刻意保留它），因此所有沿 `parentMap`
 * 上溯的循环**不能**用真值判据 `while (current)` / `if (!parentKey) break` ——
 * 空串祖先会让循环当场停住，级联与自动展开静默失效。
 *
 * 覆盖四处：useTreeCheck 的点击上溯与 `setCheckedKeys` 归一、tree.vue 的搜索
 * 自动展开、tree-select 的 `applyCheckedKeys` 半选上溯与点击上溯。
 */
import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdTreeSelect from "../src/components/base/tree-select/tree-select.vue";
import YdTree from "../src/components/data-display/tree/tree.vue";
import { useTreeCheck } from "../src/components/data-display/tree/use-tree-check";
import { buildNodeMap, buildParentMap, findNodePath } from "../src/utils/tree-utils";

// 「祖父 → "" → 中间层 → 叶子」：空串节点不是叶子的直接父节点，
// 覆盖「直接父节点由渲染/下探分支标记、祖先链由上溯循环补齐」的分工
const emptyKeyTree = [
  {
    key: "root",
    title: "Root",
    children: [
      {
        key: "",
        title: "EmptyMid",
        children: [
          {
            key: "mid",
            title: "Mid",
            children: [
              { key: "leaf-a", title: "LeafA" },
              { key: "leaf-b", title: "LeafB" },
            ],
          },
        ],
      },
    ],
  },
];

// 非空串键的对照树：同样的形状，只把空串那层换成普通 key
const normalKeyTree = [
  {
    key: "root",
    title: "Root",
    children: [
      {
        key: "blank",
        title: "BlankMid",
        children: [
          {
            key: "mid",
            title: "Mid",
            children: [
              { key: "leaf-a", title: "LeafA" },
              { key: "leaf-b", title: "LeafB" },
            ],
          },
        ],
      },
    ],
  },
];

function makeCheck(tree: typeof emptyKeyTree) {
  const nodeMap = buildNodeMap(tree as never);
  const parentMap = buildParentMap(tree as never);
  return useTreeCheck({
    nodeMap: () => nodeMap as never,
    parentMap: () => parentMap,
    checkStrictly: () => false,
    onCheckChange: () => {},
  });
}

afterEach(() => {
  document.body.innerHTML = "";
});

describe("树族：空串 key 的祖先链不得被真值判据截断", () => {
  test("点击：勾选空串祖先之下的叶子，整条祖先链都应是半选（对照组：普通 key 正常）", () => {
    const check = makeCheck(emptyKeyTree);
    check.handleCheck("leaf-a", true);

    expect(check.indeterminateKeys.value).toContain("mid");
    expect(check.indeterminateKeys.value).toContain("");
    expect(check.indeterminateKeys.value).toContain("root");
    expect(check.checkedKeys.value).toContain("leaf-a");

    const control = makeCheck(normalKeyTree);
    control.handleCheck("leaf-a", true);
    expect(control.indeterminateKeys.value).toContain("mid");
    expect(control.indeterminateKeys.value).toContain("blank");
    expect(control.indeterminateKeys.value).toContain("root");
  });

  test("程序化：setCheckedKeys 传入叶子，整条祖先链都应是半选", () => {
    const check = makeCheck(emptyKeyTree);
    check.setCheckedKeys(["leaf-a"]);

    expect(check.indeterminateKeys.value).toContain("mid");
    expect(check.indeterminateKeys.value).toContain("");
    expect(check.indeterminateKeys.value).toContain("root");

    const control = makeCheck(normalKeyTree);
    control.setCheckedKeys(["leaf-a"]);
    expect(control.indeterminateKeys.value).toContain("mid");
    expect(control.indeterminateKeys.value).toContain("blank");
    expect(control.indeterminateKeys.value).toContain("root");
  });

  test("取消勾选：叶子全部取消后，空串祖先链上的标记应被清理", () => {
    const check = makeCheck(emptyKeyTree);
    check.handleCheck("leaf-a", true);
    // 先制造旧状态：确认祖先链确实被标记过，否则下面的「清理」断言是空验证
    expect(check.indeterminateKeys.value).toContain("");

    check.handleCheck("leaf-a", false);

    expect(check.indeterminateKeys.value).not.toContain("");
    expect(check.indeterminateKeys.value).not.toContain("mid");
    expect(check.indeterminateKeys.value).not.toContain("root");
    expect(check.checkedKeys.value).not.toContain("");
    expect(check.checkedKeys.value).not.toContain("root");
  });

  test("tree.vue：搜索命中空串祖先下的节点时应自动展开该祖先", async () => {
    const wrapper = mount(YdTree, {
      props: {
        data: emptyKeyTree as never,
        searchValue: "LeafA",
      },
    });
    await nextTick();
    await nextTick();

    const expanded = (
      wrapper.vm as unknown as { getExpandedKeys: () => string[] }
    ).getExpandedKeys();
    expect(expanded).toContain("");

    const control = mount(YdTree, {
      props: { data: normalKeyTree as never, searchValue: "LeafA" },
    });
    await nextTick();
    await nextTick();
    const controlExpanded = (
      control.vm as unknown as { getExpandedKeys: () => string[] }
    ).getExpandedKeys();
    expect(controlExpanded).toContain("mid");
  });

  async function mountAndOpenSelect(tree: typeof emptyKeyTree, expanded: string[]) {
    document.body.innerHTML = "";
    const wrapper = mount(YdTreeSelect, {
      props: {
        treeData: tree as never,
        checkable: true,
        multiple: true,
        defaultCheckedKeys: ["leaf-a"],
        defaultExpandedKeys: expanded,
      } as Record<string, unknown>,
      attachTo: document.body,
    });
    await nextTick();
    await wrapper.find(".yd-tree-select__display").trigger("click");
    await nextTick();
    return wrapper;
  }

  function readCheckboxStates(): Record<string, string> {
    const states: Record<string, string> = {};
    for (const node of Array.from(document.body.querySelectorAll<HTMLElement>("[data-node-key]"))) {
      const title = node.querySelector(".yd-tree-select__node-title")?.textContent?.trim() ?? "?";
      const input = node.querySelector<HTMLInputElement>("input[type=checkbox]");
      states[title] = input
        ? `${input.checked ? "C" : "-"}${input.indeterminate ? "I" : "-"}`
        : "?";
    }
    return states;
  }

  test("findNodePath：路径不得在空串祖先处被截断", () => {
    expect(findNodePath(emptyKeyTree as never, "leaf-a").map((n) => n.key)).toEqual([
      "root",
      "",
      "mid",
      "leaf-a",
    ]);

    expect(findNodePath(normalKeyTree as never, "leaf-a").map((n) => n.key)).toEqual([
      "root",
      "blank",
      "mid",
      "leaf-a",
    ]);
  });

  test("accordion：父节点为空串时收起的是兄弟而非根节点", async () => {
    // root → 「」→ mid-a / mid-b：手风琴展开 mid-b 时，只应收起同一父节点（空串）
    // 下的 mid-a，root 必须保持展开（缺陷版会把空串父节点误判为根，去收 root）。
    const data = [
      {
        key: "root",
        title: "Root",
        children: [
          {
            key: "",
            title: "EmptyBranch",
            children: [
              { key: "mid-a", title: "MidA", children: [{ key: "a1", title: "A1" }] },
              { key: "mid-b", title: "MidB", children: [{ key: "b1", title: "B1" }] },
            ],
          },
        ],
      },
    ];
    const wrapper = mount(YdTree, {
      props: {
        data: data as never,
        treeConfig: { accordion: true },
        expandConfig: { defaultExpandedKeys: ["root", "", "mid-a"] },
      },
    });
    await nextTick();

    const vm = wrapper.vm as unknown as { getExpandedKeys: () => string[] };
    // 正对照：root / "" 都展开了、mid-b 已渲染，否则下面的断言是空验证
    expect(vm.getExpandedKeys()).toEqual(expect.arrayContaining(["root", "", "mid-a"]));

    const nodeEls = Array.from(wrapper.element.querySelectorAll<HTMLElement>("[data-node-key]"));
    const nodeB = nodeEls.find((el) => el.getAttribute("data-node-key") === "mid-b");
    expect(nodeB).toBeTruthy();
    const toggle = nodeB!.querySelector<HTMLElement>(".yd-tree-node__icon--toggle");
    expect(toggle).toBeTruthy();
    toggle!.click();
    await nextTick();

    const expanded = vm.getExpandedKeys();
    expect(expanded).not.toContain("mid-a");
    expect(expanded).toContain("mid-b");
    expect(expanded).toContain("root");
    expect(expanded).toContain("");
  });

  test("tree-select 点击：勾选叶子后空串祖先应是半选", async () => {
    // 与上一条走的是不同代码路径：defaultCheckedKeys 走 applyCheckedKeys，
    // 点击走 handleCheck → _updateParentCheckMutated。
    document.body.innerHTML = "";
    const wrapper = mount(YdTreeSelect, {
      props: {
        treeData: emptyKeyTree as never,
        checkable: true,
        multiple: true,
        defaultExpandedKeys: ["root", "", "mid"],
      } as Record<string, unknown>,
      attachTo: document.body,
    });
    await nextTick();
    await wrapper.find(".yd-tree-select__display").trigger("click");
    await nextTick();

    // 正对照：四层都渲染出来，且初始未勾选
    const before = readCheckboxStates();
    expect(before.Root).toBe("--");
    expect(before.EmptyMid).toBe("--");
    expect(before.LeafA).toBe("--");

    const leaf = Array.from(document.body.querySelectorAll<HTMLElement>("[data-node-key]")).find(
      (el) => el.getAttribute("data-node-key") === "leaf-a",
    );
    expect(leaf).toBeTruthy();
    leaf!.querySelector<HTMLElement>(".yd-tree-select__node-checkbox")!.click();
    await nextTick();

    expect(readCheckboxStates()).toEqual({
      Root: "-I",
      EmptyMid: "-I",
      Mid: "-I",
      LeafA: "C-",
      LeafB: "--",
    });
    wrapper.unmount();
  });

  test("tree-select：defaultCheckedKeys 传入叶子时空串祖先应是半选", async () => {
    const wrapper = await mountAndOpenSelect(emptyKeyTree, ["root", "", "mid"]);
    // 正对照：节点真的渲染出来了（否则下面每条断言都会静默通过）
    expect(readCheckboxStates()).toEqual({
      Root: "-I",
      EmptyMid: "-I",
      Mid: "-I",
      LeafA: "C-",
      LeafB: "--",
    });
    wrapper.unmount();

    const control = await mountAndOpenSelect(normalKeyTree, ["root", "blank", "mid"]);
    expect(readCheckboxStates()).toEqual({
      Root: "-I",
      BlankMid: "-I",
      Mid: "-I",
      LeafA: "C-",
      LeafB: "--",
    });
    control.unmount();
  });
});
