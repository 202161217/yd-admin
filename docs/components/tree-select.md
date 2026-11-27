# TreeSelect 树选择

树形结构的选择组件。

## v0.1.56 更新说明

::: tip v0.1.56 更新
TreeSelect 多项修复与优化：

- 修复虚拟滚动模式下节点定位重叠的 bug
- 修复搜索结果未正确扁平化导致 `level` 属性缺失的问题
- 搜索时自动展开包含匹配节点的父级
- 单选模式首次打开只展开根节点，提升大数据量性能
- 搜索防抖延迟从 300ms 优化至 150ms
:::

## 基本用法

<script setup>
import { ref } from 'vue'
import YdTreeSelect from '../../src/components/base/tree-select/tree-select.vue'

const treeValue = ref('')
const multiValue = ref([])
const checkableValue = ref([])
const filterValue = ref('')
const virtualValue = ref('')

const treeData = [
  { key: '1', title: 'Node 1', children: [
    { key: '1-1', title: 'Node 1-1' },
    { key: '1-2', title: 'Node 1-2' }
  ]},
  { key: '2', title: 'Node 2', children: [
    { key: '2-1', title: 'Node 2-1' }
  ]},
  { key: '3', title: 'Node 3' }
]

const filterTreeData = [
  { key: '1', title: '部门A', children: [
    { key: '1-1', title: '团队A1-前端组' },
    { key: '1-2', title: '团队A2-后端组' }
  ]},
  { key: '2', title: '部门B', children: [
    { key: '2-1', title: '团队B1-测试组' }
  ]},
  { key: '3', title: '部门C' }
]

// 生成 1000 个节点的大树
function generateLargeTree(count) {
  const nodes = []
  for (let i = 0; i < count; i++) {
    nodes.push({
      key: `node-${i}`,
      title: `节点 ${i + 1}`,
    })
  }
  return nodes
}

const largeTreeData = generateLargeTree(1000)
</script>

:::demo

<div style="width: 300px;">
  <YdTreeSelect v-model="treeValue" :tree-data="treeData" placeholder="请选择" />
</div>
:::

## 多选模式

:::demo

<div style="width: 300px;">
  <YdTreeSelect v-model="multiValue" :tree-data="treeData" multiple placeholder="请选择" />
</div>
:::

## 可勾选模式

:::demo

<div style="width: 300px;">
  <YdTreeSelect v-model="checkableValue" :tree-data="treeData" checkable placeholder="请选择" />
</div>
:::

### 勾选状态如何回写到勾选框

`checkable` 下有两个状态源：显示区文字读 `modelValue`，勾选框读内部归一结果。两者
在**挂载时**与**每次 `modelValue` 变化时**都会同步，初始值不会丢失。

按树结构归一的规则（与 `YdTree` 的 `setCheckedKeys` 一致）：

- 传入的 key 是**父节点** → 整棵子树勾选（点击父节点就是这个效果）；
- 后代全部勾选 → 祖先也视为勾选；
- 部分勾选 → 祖先逐级标为半选（不只直接父节点）。

> `modelValue` 的默认空值与「父组件主动清空」无法区分，因此**首次**同步遇到空值时
> 会让位给 `defaultCheckedKeys`；一旦 `modelValue` 给过非空值就完全接管，之后清空照常生效。

## 搜索过滤

设置 `filterable` 属性启用搜索功能。输入关键词时会自动过滤匹配的节点，并展开包含匹配节点的父级。

:::demo

<div style="width: 300px;">
  <YdTreeSelect v-model="filterValue" :tree-data="filterTreeData" filterable placeholder="搜索节点..." />
</div>
:::

## 虚拟滚动

大数据量场景下，设置 `virtual-scroll` 属性启用虚拟滚动，仅渲染可见区域的节点。

:::demo

<div style="width: 300px;">
  <YdTreeSelect
    v-model="virtualValue"
    :tree-data="largeTreeData"
    :virtual-scroll="true"
    placeholder="请选择（1000个节点）"
  />
</div>
:::

## 属性

| 属性名              | 类型                        | 默认值     | 说明                                                                              |
| ------------------- | --------------------------- | ---------- | --------------------------------------------------------------------------------- |
| v-model             | `string \| number \| array` | -          | 绑定值                                                                            |
| treeData            | `TreeNodeType[]`            | -          | 树形数据                                                                          |
| placeholder         | `string`                    | -          | 占位符                                                                            |
| multiple            | `boolean`                   | `false`    | 是否多选                                                                          |
| checkable           | `boolean`                   | `false`    | 是否显示复选框                                                                    |
| disabled            | `boolean`                   | `false`    | 是否禁用                                                                          |
| clearable           | `boolean`                   | `false`    | 是否可清空                                                                        |
| filterable          | `boolean`                   | `false`    | 是否可搜索                                                                        |
| virtualScroll       | `boolean`                   | `false`    | 是否启用虚拟滚动                                                                  |
| rowHeight           | `number`                    | `32`       | 虚拟滚动每行高度（px）                                                            |
| overscan            | `number`                    | `5`        | 虚拟滚动预渲染节点数                                                              |
| defaultExpandedKeys | `string[]`                  | `[]`       | 默认展开的节点                                                                    |
| dropdownHeight      | `number`                    | `240`      | 下拉面板高度（px），虚拟滚动按此计算视口                                          |
| defaultCheckedKeys  | `string[]`                  | `[]`       | 默认勾选的节点；`modelValue` 为空时作为初始值（走与 `modelValue` 相同的级联归一） |
| size                | `string`                    | `medium`   | 尺寸：mini / small / medium / large                                               |
| variant             | `string`                    | `outlined` | 样式变体：outlined / bordered / filled                                            |
| label               | `string`                    | -          | 标签文本                                                                          |
| required            | `boolean`                   | `false`    | 是否必填                                                                          |
| error               | `string`                    | -          | 错误提示信息                                                                      |
| hint                | `string`                    | -          | 辅助提示信息                                                                      |

## 事件

| 事件名            | 参数      | 说明         |
| ----------------- | --------- | ------------ |
| update:modelValue | `(value)` | 值更新       |
| change            | `(value)` | 变化事件     |
| focus             | `(event)` | 聚焦事件     |
| blur              | `(event)` | 失焦事件     |
| check             | `(keys)`  | 勾选变化事件 |

## 方法（通过 ref 调用）

| 方法名   | 参数 | 说明                                                 |
| -------- | ---- | ---------------------------------------------------- |
| focus    | `—`  | 聚焦内部输入 / 触发器                                |
| blur     | `—`  | 使内部输入失焦（不关闭下拉，需要收起请用 `close()`） |
| getValue | `—`  | 返回当前 `modelValue`                                |
| getLabel | `—`  | 返回当前选中节点标题（多选时按 `", "` 拼接）         |
| open     | `—`  | 展开下拉                                             |
| close    | `—`  | 收起下拉                                             |
