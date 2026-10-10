<script setup>
import { ref } from 'vue'
import YdTree from '../../src/components/data-display/tree/tree.vue'
const treeData = ref([
  { label: '节点1', children: [{ label: '子节点' }] }
])
</script>

# Tree 树形控件

树形组件。

## v0.1.46 修复说明

::: tip v0.1.46 更新
Tree 组件进行了全面审计，修复了 13 项问题：

- 修复展开状态错乱问题
- 修复勾选传播逻辑异常
- 修复 DFS 遍历顺序错误
- 修复缓存失效问题
- 修复 RAF（requestAnimationFrame）泄漏
  :::

## 基本用法

:::demo
<YdTree :data="treeData" />
:::

## 懒加载

通过 `loadConfig.loadMethod` 实现节点懒加载。当节点有 `isLeaf: false` 属性时，展开时会调用 `loadMethod` 加载子节点。

```vue
<template>
  <YdTree :data="treeData" :load-config="{ loadMethod: loadNode }" />
</template>

<script setup>
const treeData = ref([{ label: "父节点", isLeaf: false }]);

async function loadNode(node) {
  // 模拟异步加载子节点
  const response = await fetch(`/api/children?parentId=${node.key}`);
  const children = await response.json();
  return children.map((item) => ({
    key: item.id,
    label: item.name,
    isLeaf: !item.hasChildren,
  }));
}
</script>
```

## 虚拟滚动

大数据量场景下启用虚拟滚动，提升渲染性能。

```vue
<YdTree
  :data="largeTreeData"
  :virtual-config="{
    enabled: true,
    height: 400,
    rowHeight: 32,
    overscan: 5,
  }"
/>
```

## 方法

通过 `ref` 获取组件实例后，可调用以下方法：

| 方法名                 | 类型                                          | 说明                                                     |
| ---------------------- | --------------------------------------------- | -------------------------------------------------------- |
| `scrollToNode`         | `(key: string) => Promise<void>`              | 滚动到指定节点。若节点不在展开路径上，会自动展开父节点   |
| `setCheckedKeys`       | `(keys: string[]) => void`                    | 设置勾选的节点 key 数组                                  |
| `setSelectedKeys`      | `(keys: string[], options?) => Promise<void>` | 设置选中的节点 key 数组（可 `expandParents` / `scroll`） |
| `setExpandedKeys`      | `(keys: string[]) => void`                    | 设置展开的节点 key 数组                                  |
| `getCheckedKeys`       | `() => string[]`                              | 获取当前勾选的节点 key 数组                              |
| `getSelectedKeys`      | `() => string[]`                              | 获取当前选中的节点 key 数组                              |
| `getExpandedKeys`      | `() => string[]`                              | 获取当前展开的节点 key 数组                              |
| `getIndeterminateKeys` | `() => string[]`                              | 获取当前半选（indeterminate）的节点 key 数组             |
| `expandAll`            | `() => void`                                  | 展开所有节点                                             |
| `collapseAll`          | `() => void`                                  | 折叠所有节点                                             |

> ⚠️ 0.4.11 起，`selectedKeys` / `checkedKeys` / `expandedKeys` / `indeterminateKeys`
> 这 4 个**数据成员已从实例类型中删除** —— 它们从未被 `defineExpose` 暴露过
> （声明里有、运行时取到 `undefined`）。请改用上表的 `get*Keys()` 方法。
> `setSelectedKeys` 的 `options` 为 `{ expandParents?: boolean; scroll?: boolean }`。

### 使用示例

```vue
<template>
  <YdTree ref="treeRef" :data="treeData" />
  <button @click="scrollToTarget">定位到节点</button>
  <button @click="setChecked">设置勾选</button>
</template>

<script setup>
const treeRef = ref();

function scrollToTarget() {
  // 滚动到指定节点（虚拟滚动下也能正确定位）
  treeRef.value.scrollToNode("node-100");
}

function setChecked() {
  // 批量设置勾选状态
  treeRef.value.setCheckedKeys(["node-1", "node-2", "node-3"]);
}
</script>
```

## 属性

| 属性名        | 类型      | 默认值  | 说明               |
| ------------- | --------- | ------- | ------------------ |
| data          | `array`   | -       | 树数据             |
| rowKey        | `string`  | `'key'` | 节点唯一标识字段名 |
| checkable     | `boolean` | `false` | 是否显示复选框     |
| selectable    | `boolean` | `true`  | 是否可选中         |
| virtualConfig | `object`  | -       | 虚拟滚动配置       |
| loadConfig    | `object`  | -       | 懒加载配置         |

## 事件

| 事件名 | 参数                   | 说明                   |
| ------ | ---------------------- | ---------------------- |
| check  | `(node, checkedKeys)`  | 节点勾选状态变化时触发 |
| select | `(node, selectedKeys)` | 节点选中状态变化时触发 |
| expand | `(node, expandedKeys)` | 节点展开/折叠时触发    |

## Composables

组件内部使用 3 个独立 composable：

### useTreeVirtual

虚拟滚动 + 分块渲染，适用于大数据量树形结构。

```ts
import { useTreeVirtual } from "yd-admin/data-display/tree/use-tree-virtual";

const { flatNodes, visibleNodes, totalHeight, handleScroll, cleanup } = useTreeVirtual({
  data: () => treeData.value,
  expandedKeySet: () => expandedKeys,
  virtualConfig: () => ({ enabled: true, height: 400, rowHeight: 32, overscan: 5 }),
  nodeMap: () => nodeMap,
  scrollContainer: scrollContainerRef,
});
```

### useTreeCheck

勾选逻辑 + 父子联动传播 + 半选状态计算。

```ts
import { useTreeCheck } from "yd-admin/data-display/tree/use-tree-check";

const { checkedKeys, indeterminateKeys, handleCheck, setCheckedKeys } = useTreeCheck({
  nodeMap: () => nodeMap,
  parentMap: () => parentMap,
  checkStrictly: () => false,
  onCheckChange: (keys) => console.log("checked:", keys),
});
```

### useTreeDrag

拖拽排序 + 支持 before/after/inner 放置 + 自动滚动。

```ts
import { useTreeDrag } from "yd-admin/data-display/tree/use-tree-drag";

const { dragNode, handleDragStart, handleDragOver, handleDrop, cleanup } = useTreeDrag({
  virtualEnabled: () => true,
  onDragStart: (node) => {},
  onDragOver: (node) => {},
  onDragEnd: (node) => {},
  onDrop: (drag, target, position) => {},
  scrollContainer: scrollContainerRef,
});
```
