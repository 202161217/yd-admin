# TreeNode 树节点

`YdTreeNode` 是 `YdTree` 的**低层渲染单元**：负责单个节点的缩进、图标、复选框、标题、前后缀、拖拽与右键菜单，并把交互以事件形式上抛。

> **通常不需要直接使用它。** 绝大多数场景用 [`YdTree`](/components/tree) 即可 —— `YdTree` 内部会为每个可见节点渲染一个 `YdTreeNode`，并自动注入 `treeContext` 与各类 key 集合（`Set<string>`）。
> 只有在自建树容器（虚拟滚动、自定义扁平化策略、把树节点嵌进别的布局）时才需要手动渲染它。

## 与 YdTree 的关系

```vue
<template>
  <!-- 推荐：交给 YdTree 管理全部状态 -->
  <YdTree :data="data" :check-config="{ showCheckbox: true }" />

  <!-- 低层用法：自己算好可见节点、展开/选中/勾选集合，再逐个渲染 -->
  <YdTreeNode
    v-for="item in flatVisibleNodes"
    :key="item.node.key"
    :node="item.node"
    :level="item.level"
    :tree-context="treeContext"
    :expanded-keys="expandedKeys"
    :selected-keys="selectedKeys"
    :checked-keys="checkedKeys"
    :indeterminate-keys="indeterminateKeys"
    :is-last-child="item.isLast"
    @select="onSelect"
    @toggle="onToggle"
    @check="onCheck"
  />
</template>
```

`treeContext` 是一个**树级配置包**，在整棵树的生命周期内不变（内部会 `markRaw`，避免被 Vue 追踪）：

```ts
interface TreeContext {
  indent: number; // 每级缩进 px
  showCheckbox: boolean;
  checkStrictly: boolean;
  showIcon: boolean;
  showLine: boolean;
  animate: boolean;
  loadFunction?: (node: TreeNodeType) => Promise<TreeNodeType[]>;
  draggable: boolean;
  contextMenuItems: ContextMenuItem[];
  searchValue: string;
  /** 'flat'：父级已扁平化，节点不再递归渲染子级；'recursive'：节点自己递归渲染 */
  renderMode: "flat" | "recursive";
}
```

## 属性

| 属性名              | 类型           | 默认值      | 说明                                                                      |
| ------------------- | -------------- | ----------- | ------------------------------------------------------------------------- |
| node                | `TreeNodeType` | —（必填）   | 节点数据，至少含 `key` / `title`                                          |
| treeContext         | `TreeContext`  | —（必填）   | 树级配置包（见上）                                                        |
| level               | `number`       | `0`         | 层级，决定左内边距（`level * indent`）与 `yd-tree-node--level-N` 类名     |
| expandedKeys        | `string[]`     | `[]`        | 展开的 key 列表（未提供 `expandedKeySet` 时使用）                         |
| selectedKeys        | `string[]`     | `[]`        | 选中的 key 列表（未提供 `selectedKeySet` 时使用）                         |
| checkedKeys         | `string[]`     | `[]`        | 勾选的 key 列表（未提供 `checkedKeySet` 时使用）                          |
| indeterminateKeys   | `string[]`     | `[]`        | 半选的 key 列表（未提供 `indeterminateKeySet` 时使用）                    |
| expandedKeySet      | `Set<string>`  | `undefined` | 展开集合；**优先于** `expandedKeys`（大列表用它避免 O(n) 查找）           |
| selectedKeySet      | `Set<string>`  | `undefined` | 选中集合；优先于 `selectedKeys`                                           |
| checkedKeySet       | `Set<string>`  | `undefined` | 勾选集合；优先于 `checkedKeys`                                            |
| indeterminateKeySet | `Set<string>`  | `undefined` | 半选集合；优先于 `indeterminateKeys`                                      |
| showIndeterminate   | `boolean`      | `true`      | 是否**渲染**半选态；关掉只影响 DOM 与 `checkbox` 插槽字段，不影响勾选计算 |
| isLastChild         | `boolean`      | `false`     | 是否同级最后一个（供连接线样式使用）                                      |
| searchMatchKeys     | `Set<string>`  | `undefined` | 命中搜索的 key 集合，用于标题内 `<mark>` 高亮                             |

### TreeNodeType

| 字段          | 类型             | 说明                                     |
| ------------- | ---------------- | ---------------------------------------- |
| key           | `string`         | 唯一标识（必填）                         |
| title         | `string`         | 标题文本（必填）                         |
| children      | `TreeNodeType[]` | 子节点                                   |
| disabled      | `boolean`        | 禁用：不可选中、复选框不可点             |
| isLeaf        | `boolean`        | 是否叶子；配合 `loadFunction` 决定懒加载 |
| loading       | `boolean`        | 加载中（渲染 spinner）                   |
| icon          | `string`         | 节点图标名                               |
| expandedIcon  | `string`         | 展开态图标（覆盖 `icon`）                |
| collapsedIcon | `string`         | 收起态图标（覆盖 `icon`）                |
| leafIcon      | `string`         | 叶子节点图标                             |
| prefixIcon    | `string`         | 标题前置图标                             |
| prefixText    | `string`         | 标题前置文本                             |
| suffixIcon    | `string`         | 标题后置图标                             |
| suffixText    | `string`         | 标题后置文本                             |

## 事件

| 事件名           | 回调参数                                            | 说明                                             |
| ---------------- | --------------------------------------------------- | ------------------------------------------------ |
| select           | `(node: TreeNodeType)`                              | 点击节点内容                                     |
| toggle           | `(node: TreeNodeType)`                              | 点击展开/收起箭头                                |
| check            | `(key: string, checked: boolean)`                   | 点击复选框                                       |
| load-complete    | `(key: string, children: TreeNodeType[])`           | 懒加载完成                                       |
| load-error       | `(key: string, error: unknown, node: TreeNodeType)` | `loadFunction` 抛错 / reject；不向外冒泡         |
| drag-start       | `(node: TreeNodeType)`                              | 开始拖拽                                         |
| drag-over        | `(node: TreeNodeType)`                              | 拖拽经过                                         |
| drag-end         | `()`                                                | 拖拽结束                                         |
| drop             | `(node: TreeNodeType, position: DropPosition)`      | 放下；`position` 为 `before` / `after` / `inner` |
| node-contextmenu | `(event: MouseEvent, node: TreeNodeType)`           | 右键（需 `treeContext.contextMenuItems` 非空）   |

## 插槽

| 插槽名      | 作用域参数                                | 说明                  |
| ----------- | ----------------------------------------- | --------------------- |
| default     | `{ node, level }`                         | 替换整个标题区        |
| prefix      | `{ node, level }`                         | 标题前置区            |
| suffix      | `{ node, level }`                         | 标题后置区            |
| icon        | `{ node, isExpanded, isLeaf, isLoading }` | 自定义展开/叶子图标   |
| expand-icon | `{ node, isExpanded, isLeaf, isLoading }` | 同 `icon`，语义更明确 |
| checkbox    | `{ node, checked, indeterminate }`        | 自定义复选框          |
