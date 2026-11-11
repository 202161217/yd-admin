# useDropdown 下拉

`useDropdown` 是下拉菜单/下拉选择的核心组合式函数，管理展开/收起、键盘导航和位置。

## 类型定义

```typescript
function useDropdown(options?: UseDropdownOptions): UseDropdownReturn;

interface UseDropdownOptions {
  trigger?: "click" | "hover" | "context-menu";
  closeOnSelect?: boolean;
  closeOnEsc?: boolean;
  placement?: "bottom" | "bottom-start" | "bottom-end" | "top" | "top-start" | "top-end";
  disabled?: boolean;
}

interface UseDropdownReturn {
  visible: Ref<boolean>;
  open: () => void;
  close: () => void;
  toggle: () => void;
  triggerRef: Ref<HTMLElement | null>;
  overlayRef: Ref<HTMLElement | null>;
}
```

## 基本用法

```vue
<script setup lang="ts">
import { useDropdown } from "yd-admin";

const { visible, open, close, triggerRef, overlayRef } = useDropdown({
  trigger: "click",
  placement: "bottom-start",
  closeOnSelect: true,
});
</script>

<template>
  <div>
    <button ref="triggerRef" @click="toggle">菜单</button>
    <div v-if="visible" ref="overlayRef" class="dropdown-menu">
      <div @click="close">选项 1</div>
      <div @click="close">选项 2</div>
    </div>
  </div>
</template>
```

## useDropdownPosition

辅助定位的组合式函数，计算浮层相对触发元素的位置：

```typescript
function useDropdownPosition(
  options: UseDropdownPositionOptions
): UseDropdownPositionReturn;
```

适用于需要精确定位的自定义下拉场景。

## 相关组件

- [Dropdown 下拉菜单](./dropdown)
- [Select 选择器](./select)
