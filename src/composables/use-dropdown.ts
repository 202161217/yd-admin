/**
 * Dropdown Composable
 * 下拉打开/关闭 + document 点击关闭模式
 * 抽取自 select, cascader, tree-select, date-picker, dropdown, popover 等组件
 */

import { onUnmounted, ref, type Ref } from "vue";
import { isClickOutside } from "../utils/click-outside";
import { onEvent } from "../utils/event-registry";

export interface UseDropdownOptions {
  /** 主要元素 ref（用于点击外部检测的目标） */
  targetRef: Ref<HTMLElement | null | undefined>;
  /** 可选第二元素 ref（用于 trigger + menu 分离模式） */
  menuRef?: Ref<HTMLElement | null | undefined>;
  /** 禁用切换 */
  disabled?: Ref<boolean>;
}

export interface UseDropdownReturn {
  /** 可见状态 */
  visible: Ref<boolean>;
  /** 切换可见状态 */
  toggle: () => void;
  /** 打开 */
  open: () => void;
  /** 关闭 */
  close: () => void;
}

/**
 * 创建下拉状态管理
 *
 * @example
 * ```ts
 * const dropdown = useDropdown({
 *   targetRef: selectRef,
 *   disabled: computed(() => props.disabled),
 * });
 *
 * function toggleDropdown() {
 *   dropdown.toggle();
 *   if (dropdown.visible.value) {
 *     // 额外逻辑
 *   }
 * }
 * ```
 */
export function useDropdown(options: UseDropdownOptions): UseDropdownReturn {
  const visible = ref(false);

  function toggle() {
    if (options.disabled?.value) return;
    visible.value = !visible.value;
  }

  function open() {
    visible.value = true;
  }

  function close() {
    visible.value = false;
  }

  function handleClickOutside(event: MouseEvent) {
    if (!visible.value) return;

    const target = options.targetRef.value;
    if (!target) return;

    if (isClickOutside(event, target, options.menuRef ? [options.menuRef.value] : undefined)) {
      visible.value = false;
    }
  }

  // 使用共享事件注册表，避免每个实例独立绑定 document listener
  const unsubscribeClick = onEvent(
    "click",
    (event) => {
      handleClickOutside(event as MouseEvent);
    },
    false,
  );

  // 组件卸载时自动取消注册
  onUnmounted(unsubscribeClick);

  return { visible, toggle, open, close };
}
