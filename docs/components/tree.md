<script setup>
import { ref } from 'vue'
import YdTree from '../../src/components/data-display/tree/tree.vue'
const treeData = ref([
  {
    key: '1',
    title: '节点 1',
    children: [{ key: '1-1', title: '子节点' }],
  },
  { key: '2', title: '节点 2' },
])
</script>

# Tree 树形控件

树形组件。节点数据必须提供 `key` 与 `title`（`title` 才是显示文本，**不是** `label`）。

## 基本用法

:::demo
<YdTree :data="treeData" />
:::

## 勾选与选中

勾选能力由 `checkConfig.showCheckbox` 打开（不是顶层 `checkable`），
选中能力由 `selectConfig.selectable` 控制（默认 `true`）。

:::demo
<YdTree
  :data="treeData"
  :check-config="{ showCheckbox: true, defaultCheckedKeys: ['1-1'] }"
  :expand-config="{ defaultExpandedKeys: ['1'] }"
/>
:::

## 懒加载

通过 `loadConfig.loadMethod` 实现节点懒加载。当节点有 `isLeaf: false` 属性时，展开时会调用 `loadMethod` 加载子节点。

```vue
<template>
  <YdTree :data="treeData" :load-config="{ loadMethod: loadNode }" />
</template>

<script setup>
const treeData = ref([{ key: "root", title: "父节点", isLeaf: false }]);

async function loadNode(node) {
  // 模拟异步加载子节点
  const response = await fetch(`/api/children?parentId=${node.key}`);
  const children = await response.json();
  return children.map((item) => ({
    key: item.id,
    title: item.name,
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

| 属性名           | 类型                | 默认值      | 说明                                      |
| ---------------- | ------------------- | ----------- | ----------------------------------------- |
| data             | `TreeNodeType[]`    | `[]`        | 树数据                                    |
| treeConfig       | `YdTreeConfig`      | `undefined` | 树级配置（展开 / 连线 / 图标 / 渲染模式） |
| selectConfig     | `SelectConfig`      | `undefined` | 选中配置                                  |
| checkConfig      | `CheckConfig`       | `undefined` | 勾选配置                                  |
| dragConfig       | `DragConfig`        | `undefined` | 拖拽配置                                  |
| expandConfig     | `ExpandConfig`      | `undefined` | 展开配置                                  |
| loadConfig       | `LoadConfig`        | `undefined` | 懒加载配置                                |
| virtualConfig    | `VirtualConfig`     | `undefined` | 虚拟滚动配置                              |
| size             | `ComponentSize`     | `'medium'`  | 尺寸                                      |
| striped          | `boolean`           | `false`     | 是否斑马纹                                |
| bordered         | `boolean`           | `false`     | 是否显示边框                              |
| indent           | `number`            | `20`        | 每层缩进（`px`）                          |
| contextMenuItems | `ContextMenuItem[]` | `[]`        | 节点右键菜单项                            |
| emptyText        | `string`            | `''`        | 空数据文案                                |
| skeleton         | `boolean`           | `false`     | 是否显示骨架屏                            |
| skeletonRows     | `number`            | `5`         | 骨架屏行数                                |
| searchValue      | `string`            | `''`        | 搜索关键字，命中部分会高亮                |
| ariaLabel        | `string`            | —           | 树的名称，缺省取 i18n `tree.ariaLabel`    |

## 插槽

全部为作用域插槽，`v-bind` 透传节点的渲染上下文（`node` / `data` / `level` / `expanded` / `checked` 等，由内层节点组件提供）。

| 插槽名       | 说明                                             |
| ------------ | ------------------------------------------------ |
| default      | 节点整行内容（替换默认的图标 + 文本 + 后缀结构） |
| node-content | 仅节点文本区；保留图标、勾选框与展开箭头         |
| prefix       | 节点文本前的内容                                 |
| suffix       | 节点文本后的内容                                 |
| icon         | 节点图标                                         |
| checkbox     | 勾选框                                           |
| expand-icon  | 展开/收起箭头                                    |
| empty        | 空数据状态；不传时渲染 `emptyText`               |

## 配置对象

### `YdTreeConfig`

> ⚠️ 树形组件的配置接口名是 `YdTreeConfig` —— table 的树形表格已占用 `TreeConfig` 这个名字，同名会让两者在根入口上互相遮蔽。

| 字段             | 类型                        | 默认值         | 说明                                                         |
| ---------------- | --------------------------- | -------------- | ------------------------------------------------------------ |
| defaultExpandAll | `boolean`                   | `false`        | 初始展开全部节点                                             |
| accordion        | `boolean`                   | `false`        | 手风琴模式（同级只保留一个展开）                             |
| showLine         | `boolean`                   | `false`        | 是否显示层级连线                                             |
| showIcon         | `boolean`                   | `false`        | 是否显示节点图标                                             |
| renderMode       | `'flat' &#124; 'recursive'` | 按虚拟滚动决定 | 渲染模式；不传时 `virtualConfig.enabled` 为 `true` 则 `flat` |
| rowField         | `string`                    | `'key'`        | 节点**主键**取自哪个字段（数据里没有 `key` 时用）            |
| childrenField    | `string`                    | `'children'`   | **子节点**取自哪个字段                                       |

> ⚠️ 配了 `rowField` / `childrenField` 时，组件会先把数据**归一化**成标准的
> `key` / `title` / `children` 形状再渲染：原有字段全部保留，但事件（`select` 等）
> 回传的是归一化后的对象，与原数据**不是同一个引用**。不配置时直接用原数组，无任何拷贝。

### `SelectConfig`

| 字段                | 类型                         | 默认值     | 说明                                         |
| ------------------- | ---------------------------- | ---------- | -------------------------------------------- |
| selectable          | `boolean`                    | `true`     | 是否可选中                                   |
| selectMode          | `'single' &#124; 'multiple'` | `'single'` | 单选覆盖；多选时点击切换该节点（再点即取消） |
| defaultSelectedKeys | `string[]`                   | `[]`       | 初始选中 key                                 |

### `CheckConfig`

| 字段               | 类型       | 默认值  | 说明                                                        |
| ------------------ | ---------- | ------- | ----------------------------------------------------------- |
| showCheckbox       | `boolean`  | `false` | 是否显示复选框                                              |
| checkStrictly      | `boolean`  | `false` | 是否父子不联动                                              |
| defaultCheckedKeys | `string[]` | `[]`    | 初始勾选 key                                                |
| showIndeterminate  | `boolean`  | `true`  | 是否渲染半选态；只影响渲染，不影响 `checkedKeys` 的级联计算 |

### `DragConfig` / `ExpandConfig`

| 所属           | 字段                | 类型       | 默认值  | 说明            |
| -------------- | ------------------- | ---------- | ------- | --------------- |
| `DragConfig`   | draggable           | `boolean`  | `false` | 是否可拖拽      |
| `ExpandConfig` | defaultExpandedKeys | `string[]` | `[]`    | 初始展开 key    |
| `ExpandConfig` | animate             | `boolean`  | `true`  | 展开 / 折叠动画 |

### `LoadConfig`

| 字段        | 类型                                              | 默认值 | 说明                                   |
| ----------- | ------------------------------------------------- | ------ | -------------------------------------- |
| loadMethod  | `(node: TreeNodeType) => Promise<TreeNodeType[]>` | —      | 展开懒加载节点时调用                   |
| loadingText | `string`                                          | `''`   | 加载中显示的文案；为空则只显示 spinner |

### `VirtualConfig`

| 字段      | 类型                   | 默认值  | 说明                                                                             |
| --------- | ---------------------- | ------- | -------------------------------------------------------------------------------- |
| enabled   | `boolean`              | `false` | 是否启用虚拟滚动                                                                 |
| height    | `string &#124; number` | `400`   | 滚动容器高度（`px`）；非有限数或 `<= 0` 回落 `400`（与容器实际高度不同则不回落） |
| rowHeight | `number`               | `32`    | 单行高度（`px`）；非有限数或 `<= 0` 回落 `32`                                    |
| overscan  | `number`               | `5`     | 上下额外渲染的行数；`0` 为合法值（关闭预渲染），负数 / 非有限数回落 `5`          |
| chunkSize | `number`               | `80`    | 分块渲染的每批节点数（首屏分批补齐，减少卡顿）；`<= 0` 或非有限数回落 `80`       |

## 事件

| 事件名              | 参数                                  | 说明                                                    |
| ------------------- | ------------------------------------- | ------------------------------------------------------- |
| select              | `(node, selectedKeys: string[])`      | 节点被选中                                              |
| select-change       | `(selectedKeys: string[])`            | 选中集合变化                                            |
| check               | `(node, checkedKeys: string[])`       | 节点勾选状态变化                                        |
| check-change        | `(checkedKeys: string[])`             | 勾选集合变化                                            |
| expand              | `(node, expandedKeys: string[])`      | 节点展开 / 折叠                                         |
| expand-change       | `(expandedKeys: string[])`            | 展开集合变化                                            |
| node-drag-start     | `(node)`                              | 开始拖拽节点                                            |
| node-drag-over      | `(node)`                              | 拖拽经过节点                                            |
| node-drag-end       | `(node)`                              | 拖拽结束                                                |
| node-drop           | `(dragNode, dropNode, type: string)`  | 放置节点，`type` 为放置位置                             |
| node-contextmenu    | `(event: MouseEvent, node)`           | 节点上触发右键                                          |
| context-menu-select | `(item: ContextMenuItem, node)`       | 右键菜单项被点击（`item` 为 `contextMenuItems` 中的项） |
| load-error          | `(key: string, error: unknown, node)` | `loadMethod` 抛错 / reject；不向外冒泡，加载态自动复位  |

## 节点数据结构

`TreeNodeType` 必填 `key` 与 `title`，其余为可选项：

| 字段          | 类型             | 说明                                        |
| ------------- | ---------------- | ------------------------------------------- |
| key           | `string`         | **必填**，节点唯一标识                      |
| title         | `string`         | **必填**，显示文本                          |
| children      | `TreeNodeType[]` | 子节点                                      |
| disabled      | `boolean`        | 是否禁用                                    |
| isLeaf        | `boolean`        | 是否叶子节点（懒加载时置 `false` 触发加载） |
| loading       | `boolean`        | 是否处于加载中                              |
| icon          | `string`         | 节点图标名                                  |
| expandedIcon  | `string`         | 展开态图标（覆盖 `icon`）                   |
| collapsedIcon | `string`         | 折叠态图标（覆盖 `icon`）                   |
| leafIcon      | `string`         | 叶子节点图标                                |
| prefixIcon    | `string`         | 前缀图标                                    |
| suffixIcon    | `string`         | 后缀图标                                    |
| prefixText    | `string`         | 前缀文本                                    |
| suffixText    | `string`         | 后缀文本                                    |

## Composables

组件内部拆出 3 个独立 composable。**注意：它们是内部实现件，未纳入公开导出** —— `yd-admin` 的任何子路径（含 `yd-admin/data-display`）都导入不到它们，这里列出只为阅读源码时理解内部结构。需要同类能力时请复用组件自带的 `virtualScroll` / `checkable` / `checkStrictly` props（见上文属性表），或参考源码自行实现。

### useTreeVirtual

虚拟滚动 + 分块渲染，适用于大数据量树形结构。

```ts
// 仅供阅读源码，公开面不可导入
import { useTreeVirtual } from "./use-tree-virtual";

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
// 仅供阅读源码，公开面不可导入
import { useTreeCheck } from "./use-tree-check";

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
// 仅供阅读源码，公开面不可导入
import { useTreeDrag } from "./use-tree-drag";

const { dragNode, handleDragStart, handleDragOver, handleDrop, cleanup } = useTreeDrag({
  virtualEnabled: () => true,
  onDragStart: (node) => {},
  onDragOver: (node) => {},
  onDragEnd: (node) => {},
  onDrop: (drag, target, position) => {},
  scrollContainer: scrollContainerRef,
});
```
