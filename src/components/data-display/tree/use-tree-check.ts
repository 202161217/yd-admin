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
    while (currentKey) {
      const parentKey = map.get(currentKey);
      if (!parentKey) break;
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

  function setCheckedKeys(keys: string[]) {
    const keySet = new Set(keys);
    checkedKeys.value = [...keys];
    const strict = checkStrictly();
    if (strict) {
      indeterminateKeys.value = [];
    } else {
      const newIndeterminate = new Set<string>();
      for (const [, node] of nodeMap()) {
        if (node.children && node.children.length > 0) {
          const allChecked = node.children.every((c) => keySet.has(c.key));
          const someChecked = node.children.some((c) => keySet.has(c.key));
          if (!allChecked && someChecked) {
            newIndeterminate.add(node.key);
          }
        }
      }
      indeterminateKeys.value = [...newIndeterminate];
    }
    onCheckChange(checkedKeys.value);
  }

  function setCheckedKeysFromOutside(keys: string[]) {
    checkedKeys.value = [...keys];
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
