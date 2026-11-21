# useOverlay 浮层

`useOverlay` 是浮层控制组合式函数，用于管理弹窗、抽屉、下拉菜单等浮层组件的显示/隐藏与状态。

## 类型定义

```typescript
function useOverlay(options?: UseOverlayOptions): UseOverlayReturn;

interface UseOverlayOptions {
  visible?: boolean;
  closeOnEsc?: boolean;
  closeOnClickOutside?: boolean;
  lockScroll?: boolean;
  onOpen?: () => void;
  onClose?: () => void;
}

interface UseOverlayReturn {
  visible: Ref<boolean>;
  open: () => void;
  close: () => void;
  toggle: () => void;
  isOpening: Ref<boolean>;
}
```

## 基本用法

```vue
<script setup lang="ts">
import { useOverlay } from "yd-admin";

const { visible, open, close, toggle } = useOverlay({
  closeOnEsc: true,
  closeOnClickOutside: true,
  lockScroll: true,
  onOpen: () => console.log("opened"),
  onClose: () => console.log("closed"),
});
</script>

<template>
  <YdButton @click="open">打开浮层</YdButton>
  <div v-if="visible" class="overlay-content">
    <YdButton @click="close">关闭</YdButton>
  </div>
</template>
```

## 选项

| 选项                  | 类型         | 默认值  | 说明                     |
| --------------------- | ------------ | ------- | ------------------------ |
| `visible`             | `boolean`    | `false` | 初始可见状态             |
| `closeOnEsc`          | `boolean`    | `true`  | 是否允许按 Esc 关闭      |
| `closeOnClickOutside` | `boolean`    | `true`  | 是否允许点击外部关闭     |
| `lockScroll`          | `boolean`    | `false` | 打开时是否锁定 body 滚动 |
| `onOpen`              | `() => void` | —       | 打开回调                 |
| `onClose`             | `() => void` | —       | 关闭回调                 |

## 相关组件

- [Modal 对话框](./modal)
- [Drawer 抽屉](./drawer)
- [Popover 弹出框](./popover)
