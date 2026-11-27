/**
 * useTreeCheck — Checkbox logic with parent/child propagation for YdTree.
 *
 * Handles: check/uncheck, indeterminate state, strict mode.
 */
import { shallowRef } from "vue";
import type { TreeNodeType } from "./tree-node";

export interface TreeCheckOptions {
  nodeMap: () => Map<string, TreeNodeType>;
  parentMap: () => Map<string, string | null>;
  checkStrictly: () => boolean;
  onCheckChange: (checkedKeys: string[]) => void;
}

export function useTreeCheck(options: TreeCheckOptions) {
  const { nodeMap, parentMap, checkStrictly, onCheckChange } = options;

  const checkedKeys = shallowRef<string[]>([]);
  const indeterminateKeys = shallowRef<string[]>([]);

  /**
   * Mutate checked + indeterminate Sets in-place for all descendants.
   */
  function mutateDescendants(
    node: TreeNodeType,
    newChecked: Set<string>,
    newIndeterminate: Set<string>,
    add: boolean,
  ): void {
    const stack: TreeNodeType[] = node.children ? [...node.children] : [];
    while (stack.length > 0) {
      const current = stack.pop()!;
      if (add) {
        newChecked.add(current.key);
        newIndeterminate.delete(current.key);
      } else {
        newChecked.delete(current.key);
        newIndeterminate.delete(current.key);
      }
      if (current.children && current.children.length > 0) {
        for (let i = current.children.length - 1; i >= 0; i--) {
          stack.push(current.children[i]!);
        }
      }
    }
  }

  /**
   * Walk up parent chain and update check states on the same Sets.
   */
  function updateParentCheckMutated(
    key: string,
    newChecked: Set<string>,
    newIndeterminate: Set<string>,
  ): void {
    const map = parentMap();
    let currentKey: string | null = key;
    // `""` 是合法 key（buildParentMap 用 `node.key ?? null` 保留它），真值判据
    // `while (currentKey)` / `if (!parentKey)` 会在空串祖先处静默中断，
    // 导致其上的勾选与半选状态永远补不上。
    while (currentKey !== null) {
      const parentKey = map.get(currentKey);
      if (parentKey == null) break;
      const parent = nodeMap().get(parentKey);
      if (!parent?.children) break;

      const allChecked = parent.children.every((c) => newChecked.has(c.key));
      const someChecked = parent.children.some(
        (c) => newChecked.has(c.key) || newIndeterminate.has(c.key),
      );

      if (allChecked) {
        newChecked.add(parentKey);
        newIndeterminate.delete(parentKey);
      } else if (someChecked) {
        newChecked.delete(parentKey);
        newIndeterminate.add(parentKey);
      } else {
        newChecked.delete(parentKey);
        newIndeterminate.delete(parentKey);
      }
      currentKey = parentKey;
    }
  }

  function handleCheck(key: string, checked: boolean) {
    const node = nodeMap().get(key);
    if (!node) return;

    const strict = checkStrictly();
    const newChecked = new Set(checkedKeys.value);
    const newIndeterminate = new Set(indeterminateKeys.value);

    if (checked) {
      newChecked.add(key);
      newIndeterminate.delete(key);
      if (!strict) {
        mutateDescendants(node, newChecked, newIndeterminate, true);
      }
    } else {
      newChecked.delete(key);
      if (!strict) {
        mutateDescendants(node, newChecked, newIndeterminate, false);
      }
    }

    if (!strict) {
      updateParentCheckMutated(key, newChecked, newIndeterminate);
    }

    checkedKeys.value = Array.from(newChecked);
    indeterminateKeys.value = Array.from(newIndeterminate);
    onCheckChange(checkedKeys.value);
  }

  /**
   * 规范化一组 key 为自洽的勾选 / 半选状态。
   *
   * - 父节点的 key 被传入时 → **整棵子树勾选**（与点击路径一致：点父节点会勾选全部后代）；
   * - 祖先未被整枝勾选、但有后代勾选 → 半选，且**沿祖先链逐级传播**。
   *
   * ⚠️ 不能只看直接子节点：三级树里勾一个叶子时父与祖父都应是半选，只推一层会让
   * 最上层没有任何标记。也不能按 `nodeMap()` 的遍历顺序一边算一边累积 —— 父节点
   * 可能先于子节点被访问，此时子节点的半选尚未算出，父节点会被误判成「无勾选后代」。
   */
  function normalizeCheckState(keys: string[]): {
    checked: Set<string>;
    indeterminate: Set<string>;
  } {
    const nm = nodeMap();
    const checked = new Set<string>();
    const indeterminate = new Set<string>();

    const checkSubtree = (key: string): void => {
      if (checked.has(key)) return;
      checked.add(key);
      const node = nm.get(key);
      if (node?.children?.length) {
        for (const child of node.children) checkSubtree(child.key);
      }
    };

    // 第一轮：叶子按 key 精确勾选；父节点 key 下探整棵子树。
    // 数据里没有的键（异步 / 动态树）原样勾选，不丢。
    for (const key of keys) {
      const node = nm.get(key);
      if (node?.children?.length) checkSubtree(key);
      else if (!checked.has(key)) checked.add(key);
    }

    // 第二轮：判定「有后代勾选但未全勾」→ 半选。
    //
    // ⚠️ 必须**自底向上**（后序）：父节点的判定要读子节点的半选态，若先算父节点，
    // 子节点此时还没被标记，父节点会被误判成「没有勾选后代」——实测三级树里勾一个
    // 叶子时祖父节点就这样整个丢失标记。后序保证父节点判定时子节点状态已就绪，
    // 半选便沿祖先链逐级传递。
    //
    // `ancestorsChecked` 仍然透传：父节点已被整枝勾选时，其子树无需再判半选。
    const state = new Map<string, "checked" | "partial" | "none">();
    const visit = (key: string, ancestorsChecked: boolean): "checked" | "partial" | "none" => {
      const cached = state.get(key);
      if (cached) return cached;
      const node = nm.get(key);
      const children = node?.children;
      if (!children || children.length === 0) {
        const leafState = checked.has(key) || ancestorsChecked ? "checked" : "none";
        state.set(key, leafState);
        return leafState;
      }
      const selfChecked = checked.has(key) || ancestorsChecked;
      const childStates = children.map((c) => visit(c.key, selfChecked));
      let result: "checked" | "partial" | "none";
      if (selfChecked || childStates.every((s) => s === "checked")) {
        result = "checked";
        // 子节点全勾 ⇒ 父节点也进 checkedKeys：点击路径正是这个产物
        // （`handleCheck` 的 `updateParentCheckMutated` 在 allChecked 时会补上父 key）。
        // 不补的话 `getCheckedKeys()` 会漏掉「事实上已全选」的父节点。
        if (childStates.every((s) => s === "checked")) checked.add(key);
      } else if (childStates.some((s) => s !== "none")) {
        result = "partial";
        indeterminate.add(key);
      } else {
        result = "none";
      }
      state.set(key, result);
      return result;
    };
    for (const key of nm.keys()) visit(key, false);

    for (const key of indeterminate) {
      if (checked.has(key)) indeterminate.delete(key);
    }
    return { checked, indeterminate };
  }

  function setCheckedKeys(keys: string[]) {
    if (checkStrictly()) {
      checkedKeys.value = [...keys];
      indeterminateKeys.value = [];
    } else {
      const normalized = normalizeCheckState(keys);
      checkedKeys.value = Array.from(normalized.checked);
      indeterminateKeys.value = Array.from(normalized.indeterminate);
    }
    onCheckChange(checkedKeys.value);
  }

  /**
   * 外部（`defaultCheckedKeys` / 受控回写）设置勾选集合。
   *
   * ⚠️ 必须与 `setCheckedKeys` 走同一套归一：只写 `checkedKeys` 会让「勾了两个子节点」
   * 的父节点既非勾选也非半选 —— 点击路径永远产生不了这个状态，父框渲染成空框。
   * 唯一差别是不派发 `onCheckChange`（外部设置不算用户操作）。
   */
  function setCheckedKeysFromOutside(keys: string[]) {
    if (checkStrictly()) {
      checkedKeys.value = [...keys];
      indeterminateKeys.value = [];
      return;
    }
    const normalized = normalizeCheckState(keys);
    checkedKeys.value = Array.from(normalized.checked);
    indeterminateKeys.value = Array.from(normalized.indeterminate);
  }

  function setIndeterminateKeysFromOutside(keys: string[]) {
    indeterminateKeys.value = [...keys];
  }

  return {
    checkedKeys,
    indeterminateKeys,
    handleCheck,
    setCheckedKeys,
    setCheckedKeysFromOutside,
    setIndeterminateKeysFromOutside,
  };
}
