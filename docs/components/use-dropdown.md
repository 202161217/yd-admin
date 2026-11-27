# useDropdown 下拉

`useDropdown` 是下拉状态管理的核心组合式函数：持有可见性 `ref`、提供 `open` / `close` / `toggle`，并在可见时监听外部点击自动关闭。

> 它**不含定位与键盘导航**。浮层位置由 [`useDropdownPosition`](#usedropdownposition) 负责。

## 类型定义

```typescript
function useDropdown(options: UseDropdownOptions): UseDropdownReturn;

interface UseDropdownOptions {
  /** 主元素 ref（点击外部检测的目标） */
  targetRef: Ref<HTMLElement | null | undefined>;
  /** 可选第二元素 ref（trigger + menu 分离时，menu 也算「内部」） */
  menuRef?: Ref<HTMLElement | null | undefined>;
  /** 禁用切换 */
  disabled?: Ref<boolean>;
}

interface UseDropdownReturn {
  visible: Ref<boolean>;
  toggle: () => void;
  open: () => void;
  close: () => void;
}
```

`targetRef` 是**必填**：没有它就无法判断「点击是否发生在外部」。

## 基本用法

```vue
<script setup lang="ts">
import { ref, computed } from "vue";
import { useDropdown } from "yd-admin";

const triggerRef = ref<HTMLElement>();
const menuRef = ref<HTMLElement>();

const { visible, open, close, toggle } = useDropdown({
  targetRef: triggerRef,
  menuRef,
  disabled: computed(() => false),
});
</script>

<template>
  <button ref="triggerRef" @click="toggle">菜单</button>
  <div v-if="visible" ref="menuRef" class="dropdown-menu">
    <div @click="close">选项 1</div>
    <div @click="close">选项 2</div>
  </div>
</template>
```

## 选项

| 选项        | 类型                                    | 默认值 | 说明                                                          |
| ----------- | --------------------------------------- | ------ | ------------------------------------------------------------- |
| `targetRef` | `Ref<HTMLElement \| null \| undefined>` | —      | 必填。主元素；点击其外部时关闭                                |
| `menuRef`   | `Ref<HTMLElement \| null \| undefined>` | —      | 可选。浮层元素；提供后点击浮层内不会关闭                      |
| `disabled`  | `Ref<boolean>`                          | —      | 可选。为 `true` 时 `toggle()` 不响应（`open`/`close` 不受限） |

`disabled` 只拦 `toggle`：程序化 `open()` / `close()` 仍然生效。

## 返回值

| 返回      | 类型           | 说明       |
| --------- | -------------- | ---------- |
| `visible` | `Ref<boolean>` | 可见状态   |
| `toggle`  | `() => void`   | 切换可见性 |
| `open`    | `() => void`   | 打开       |
| `close`   | `() => void`   | 关闭       |

## useDropdownPosition

浮层定位：监听 `scroll` / `resize` 实时更新浮层相对触发元素的位置，下方空间不足时自动翻转到上方。

```typescript
function useDropdownPosition(options: UseDropdownPositionOptions): UseDropdownPositionReturn;

interface UseDropdownPositionOptions {
  /** 触发元素 ref（用于定位） */
  targetRef: Ref<HTMLElement | null | undefined>;
  /** 浮层可见性 ref；仅在可见时计算 */
  visibleRef: Ref<boolean>;
  /** 浮层与触发元素的垂直间距（px） */
  offset?: number;
  /** 浮层 z-index */
  zIndex?: string | number;
  /** 浮层最大高度（px），用于翻转判断 */
  maxHeight?: number;
  /** 是否把浮层宽度锁死为触发元素宽度，默认 true */
  fitWidth?: boolean;
  /** 浮层元素 ref，用于横向钳位（有固有宽度的面板必须传） */
  panelRef?: Ref<HTMLElement | null | undefined>;
  /** 浮层与视口左右边缘的最小间距（px），默认 8 */
  viewportPadding?: number;
}

interface UseDropdownPositionReturn {
  /** 浮层样式对象，绑到浮层的 :style */
  style: Ref<Record<string, string>>;
  /** 手动触发一次位置更新 */
  updatePosition: () => void;
}
```

`useDropdown` 与 `useDropdownPosition` 常配对使用：

```typescript
const { visible, toggle } = useDropdown({ targetRef });
const { style, updatePosition } = useDropdownPosition({
  targetRef,
  visibleRef: visible,
  offset: 4,
});

// 必须在打开时自己调一次：composable 只在 scroll / resize 时重算
watch(visible, (v) => {
  if (v) updatePosition();
});
```

### 两个容易踩的点

**打开时不会自动定位。** 只在 `scroll` / `resize` 时重算，`visible` 变真的那一刻**没有初始调用** —— 不自己补一次，绑到 `:style` 的会是空对象，`Teleport` 到 `body` 的浮层就按文档流排布（`position: static`），既不贴触发器、也逃出视口。

**横向会自动钳位。** `left: rect.left` 是硬写值，触发器贴右缘时浮层会整片伸出视口（实测双日历溢出 267px），而 `position: fixed` 的浮层横向没有滚动条能把它拉回来。传 `panelRef` 让 composable 量到**浮层真实宽度**再做钳位 —— 不传时只能按触发器宽度估算，对有固有宽度的面板会算出偏右的 `left`。

**有固有宽度的面板要传 `fitWidth: false`。** 默认会把浮层宽度锁成触发器宽度，这对下拉列表（`select` / `tree-select`）是正确语义；但日历（280px）、级联（180px/列）、时间选择器（56px×3）有自己的宽度，锁定后 flex 会把内容压扁 —— 真机实测 `time-picker` 三列从 56px 被压到 38px。

## 相关组件

- [Dropdown 下拉菜单](./dropdown)
- [Select 选择器](./select)
