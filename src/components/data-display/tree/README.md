# YdTree 树形组件

支持虚拟滚动、勾选传播、拖拽排序的树形控件。

## 功能

| 功能       | 描述                         |
| ---------- | ---------------------------- |
| 展开/折叠  | 点击箭头或编程式控制         |
| 勾选       | 父子联动传播 + 半选状态      |
| 虚拟滚动   | 大数据量只渲染可见行         |
| 拖拽排序   | 支持 before/after/inner 放置 |
| 自定义节点 | 插槽自定义渲染               |
| 键盘导航   | 方向键 + Enter/Space         |

## 基础用法

```vue
<template>
  <YdTree
    :data="treeData"
    :expand-config="{ defaultExpandedKeys: ['1'] }"
    :check-config="{ checkStrictly: false }"
    show-checkbox
  />
</template>

<script setup lang="ts">
import { ref } from "vue";
import { YdTree } from "yd-admin";

const treeData = ref([
  {
    key: "1",
    title: "Parent",
    children: [
      { key: "1-1", title: "Child 1" },
      { key: "1-2", title: "Child 2" },
    ],
  },
]);
</script>
```

## Composables

组件内部使用 3 个 composable：

```ts
import { useTreeVirtual } from "yd-admin/data-display/tree/use-tree-virtual";
import { useTreeCheck } from "yd-admin/data-display/tree/use-tree-check";
import { useTreeDrag } from "yd-admin/data-display/tree/use-tree-drag";
```

### useTreeVirtual

虚拟滚动 + 分块渲染。

```ts
const { flatNodes, visibleNodes, totalHeight, handleScroll, cleanup } = useTreeVirtual({
  data: () => treeData.value,
  expandedKeySet: () => expandedKeys,
  virtualConfig: () => ({ enabled: true, height: 400, rowHeight: 32, overscan: 5 }),
  nodeMap: () => nodeMap,
  scrollContainer: scrollContainerRef,
});
```

### useTreeCheck

勾选逻辑 + 父子传播。

```ts
const { checkedKeys, indeterminateKeys, handleCheck, setCheckedKeys } = useTreeCheck({
  nodeMap: () => nodeMap,
  parentMap: () => parentMap,
  checkStrictly: () => false,
  onCheckChange: (keys) => console.log("checked:", keys),
});
```

### useTreeDrag

拖拽排序 + 自动滚动。

```ts
const { dragNode, handleDragStart, handleDragOver, handleDrop, cleanup } = useTreeDrag({
  virtualEnabled: () => true,
  onDragStart: (node) => {},
  onDragOver: (node) => {},
  onDragEnd: (node) => {},
  onDrop: (drag, target, position) => {},
  scrollContainer: scrollContainerRef,
});
```

## Props

| Prop          | Type             | Default     | 描述         |
| ------------- | ---------------- | ----------- | ------------ |
| data          | `TreeNodeType[]` | `[]`        | 树形数据     |
| showCheckbox  | `boolean`        | `false`     | 显示勾选框   |
| expandConfig  | `object`         | `{}`        | 展开配置     |
| checkConfig   | `object`         | `{}`        | 勾选配置     |
| virtualConfig | `object`         | `undefined` | 虚拟滚动配置 |
| dragConfig    | `object`         | `undefined` | 拖拽配置     |

## TreeNodeType

```ts
interface TreeNodeType {
  key: string;
  title: string;
  children?: TreeNodeType[];
  disabled?: boolean;
  icon?: string;
  [key: string]: unknown;
}
```
