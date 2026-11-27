# useOverlay 浮层

`useOverlay` 是 Modal / Drawer 共用的浮层行为组合式函数，封装 v-model 双向同步、焦点捕获与恢复、Esc / 遮罩点击关闭、body 滚动锁定。

> 它是**受控**组合式函数：可见性由外部 `v-model` 持有，本函数只负责把它同步到内部状态并驱动副作用。若要一个自带 `open()` / `close()` 的独立开关，请直接使用 `ref(false)`。

## 类型定义

```typescript
function useOverlay(
  modelValue: Ref<boolean>,
  emitUpdate: (val: boolean) => void,
  emitClose: () => void,
  emitOpen?: () => void,
  options?: MaybeRefOrGetter<UseOverlayOptions>,
): UseOverlayReturn;

interface UseOverlayOptions {
  /** 是否点击遮罩可关闭（默认 true） */
  maskClosable?: boolean;
  /** 是否按 Esc 可关闭（默认跟随 maskClosable） */
  escapeClosable?: boolean;
}

interface UseOverlayReturn {
  visibleValue: Ref<boolean>;
  previousFocus: Ref<HTMLElement | null>;
  containerRef: Ref<HTMLElement | undefined>;
  setVisible: (on: boolean) => void;
  handleClose: () => void;
  handleOverlayClick: () => void;
  handleEscape: () => void;
  onAfterEnter: () => void;
  onAfterLeave: () => void;
}
```

## 基本用法

在组件内把它与 `<Transition>` 的钩子、遮罩点击、Esc 按键接线：

```vue
<script setup lang="ts">
import { ref } from "vue";
import { useOverlay } from "yd-admin";

const props = defineProps<{ modelValue: boolean; maskClosable?: boolean }>();
const emit = defineEmits<{
  "update:modelValue": [value: boolean];
  close: [];
  open: [];
}>();

const {
  visibleValue,
  containerRef,
  setVisible,
  handleClose,
  handleOverlayClick,
  handleEscape,
  onAfterEnter,
  onAfterLeave,
} = useOverlay(
  computed(() => props.modelValue),
  (val) => emit("update:modelValue", val),
  () => emit("close"),
  () => emit("open"),
  () => ({ maskClosable: props.maskClosable }),
);

// 供 ref 调用
defineExpose({ open: () => setVisible(true), close: () => setVisible(false) });
</script>

<template>
  <Transition :css="false" @after-enter="onAfterEnter" @after-leave="onAfterLeave">
    <div
      v-if="visibleValue"
      ref="containerRef"
      class="overlay"
      @click.self="handleOverlayClick"
      @keydown.esc="handleEscape"
    >
      <slot />
    </div>
  </Transition>
</template>
```

## 选项

| 选项             | 类型      | 默认值              | 说明             |
| ---------------- | --------- | ------------------- | ---------------- |
| `maskClosable`   | `boolean` | `true`              | 点击遮罩是否关闭 |
| `escapeClosable` | `boolean` | 跟随 `maskClosable` | 按 Esc 是否关闭  |

选项可传对象或 getter（`MaybeRefOrGetter`）。**传 getter 才能响应运行时变化** —— 直接传对象字面量时后续修改不会生效。

## 返回值

| 返回                 | 类型                            | 说明                                        |
| -------------------- | ------------------------------- | ------------------------------------------- |
| `visibleValue`       | `Ref<boolean>`                  | 内部可见性状态（与 `modelValue` 同步）      |
| `previousFocus`      | `Ref<HTMLElement \| null>`      | 打开前的焦点元素，供关闭后归还              |
| `containerRef`       | `Ref<HTMLElement \| undefined>` | 容器 DOM 引用，焦点搜索的根                 |
| `setVisible`         | `(on: boolean) => void`         | 内部请求改变可见性（同步 v-model 与滚动锁） |
| `handleClose`        | `() => void`                    | 关闭并 emit `close`                         |
| `handleOverlayClick` | `() => void`                    | 遮罩点击处理器（受 `maskClosable` 控制）    |
| `handleEscape`       | `() => void`                    | Esc 处理器（受 `escapeClosable` 控制）      |
| `onAfterEnter`       | `() => void`                    | 进入动画结束：捕获焦点                      |
| `onAfterLeave`       | `() => void`                    | 离开动画结束：恢复焦点并解锁滚动            |

## 多层叠加

Esc 走 `useEscapeLayer` 的层级栈，多层 Modal / Drawer 同时打开时只有**最上层**响应。
滚动锁走 `use-body-scroll-lock` 的引用计数，避免「先关的那个把后关的解锁」。

## 相关组件

- [Modal 对话框](./modal)
- [Drawer 抽屉](./drawer)
