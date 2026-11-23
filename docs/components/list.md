<script setup>
import { ref } from 'vue'
import YdList from '../../src/components/data-display/list/list.vue'

const listData = ref([
  { name: '项目一', description: '这是项目一的描述' },
  { name: '项目二', description: '这是项目二的描述' },
  { name: '项目三', description: '这是项目三的描述' }
])
const selectedItem = ref(1)
const virtualData = ref(
  Array.from({ length: 10000 }, (_, i) => ({
    id: i,
    name: `列表项 ${i + 1}`,
    description: `这是第 ${i + 1} 个列表项的描述`
  }))
)
</script>

# List 列表

列表组件，支持虚拟滚动、骨架屏、加载状态、禁用/选中状态等功能。

## v0.1.46 修复说明

::: tip v0.1.46 更新
List 虚拟滚动修复：虚拟模式使用固定 `height` 替代 `maxHeight`，修复虚拟滚动高度异常问题。
:::

## 基本用法

:::demo
<YdList :data-source="listData" header="基础列表">
<template #default="{ item }">{{ item.name }}</template>
</YdList>
:::

## 骨架屏

:::demo
<YdList :skeleton="true" :skeleton-rows="4" :skeleton-config="{ avatar: true, lines: 2 }" />
:::

## 加载状态

:::demo
<YdList :data-source="[]" :loading="true" loading-text="加载中..." />
:::

## 禁用和选中状态

:::demo
<YdList
:data-source="listData"
:disabled-keys="[2]"
:selected-key="selectedItem"
@update:selectedKey="selectedItem = $event"
/>
:::

## 虚拟滚动

:::demo
<YdList
  :data-source="virtualData"
  :virtual="true"
  :row-height="48"
  :overscan="5"
  :height="400"
  row-key="id"
/>
:::

## 属性

| 属性名          | 类型               | 默认值  | 说明                  |
| --------------- | ------------------ | ------- | --------------------- |
| data-source     | `array`            | `[]`    | 列表数据              |
| header          | `string`           | `''`    | 头部内容              |
| footer          | `string`           | `''`    | 尾部内容              |
| bordered        | `boolean`          | `false` | 是否显示边框          |
| split           | `boolean`          | `true`  | 是否显示分割线        |
| empty-text      | `string`           | `''`    | 空状态提示文字        |
| show-empty      | `boolean`          | `true`  | 是否显示空状态        |
| skeleton        | `boolean`          | `false` | 是否显示骨架屏        |
| skeleton-rows   | `number`           | `5`     | 骨架屏行数            |
| skeleton-config | `object`           | `{}`    | 骨架屏配置            |
| height          | `string \| number` | -       | 固定高度              |
| loading         | `boolean`          | `false` | 是否显示加载状态      |
| loading-text    | `string`           | `''`    | 加载提示文字          |
| virtual         | `boolean`          | `false` | 是否启用虚拟滚动      |
| row-height      | `number`           | `48`    | 虚拟滚动行高（px）    |
| overscan        | `number`           | `5`     | 虚拟滚动预渲染行数    |
| row-key         | `string`           | `''`    | 列表项唯一标识字段名  |
| disabled-keys   | `array`            | `[]`    | 禁用的列表项 key 集合 |
| selected-key    | `string \| number` | -       | 当前选中的列表项 key  |
| aria-label      | `string`           | `''`    | 无障碍标签            |

### SkeletonConfig

| 属性名      | 类型      | 默认值  | 说明               |
| ----------- | --------- | ------- | ------------------ |
| title       | `boolean` | `true`  | 是否显示标题骨架   |
| lines       | `number`  | `1`     | 每行内容骨架行数   |
| avatar      | `boolean` | `false` | 是否显示头像骨架   |
| title-width | `number`  | `30`    | 标题宽度百分比     |
| line-widths | `array`   | -       | 每行内容宽度百分比 |

## 事件

| 事件名             | 参数            | 说明                         |
| ------------------ | --------------- | ---------------------------- |
| click              | `(item, index)` | 列表项点击事件               |
| item-click         | `(item, index)` | 列表项点击事件（兼容旧版本） |
| scroll-end         | -               | 虚拟滚动触底事件             |
| update:selectedKey | `(key)`         | 选中状态变化事件             |

## 方法

| 方法名        | 参数                         | 说明                                    |
| ------------- | ---------------------------- | --------------------------------------- |
| scrollTo      | `(options: ScrollToOptions)` | 滚动到指定位置（top / left / behavior） |
| scrollToIndex | `(index: number)`            | 滚动到指定索引的列表项                  |

## 插槽

| 插槽名  | 说明                                       |
| ------- | ------------------------------------------ |
| header  | 自定义头部内容                             |
| footer  | 自定义尾部内容                             |
| default | 自定义列表项内容，参数为 `{ item, index }` |

## 虚拟滚动示例

```vue
<template>
  <YdList
    :data-source="listData"
    :virtual="true"
    :row-height="48"
    :overscan="5"
    :height="400"
    row-key="id"
    @scroll-end="loadMore"
  >
    <template #default="{ item }">
      <div class="custom-item">
        <span>{{ item.name }}</span>
        <span>{{ item.description }}</span>
      </div>
    </template>
  </YdList>
</template>

<script setup>
const loadMore = () => {
  // 加载更多数据
};
</script>
```

## 骨架屏配置示例

```vue
<template>
  <YdList
    :skeleton="true"
    :skeleton-rows="5"
    :skeleton-config="{
      avatar: true,
      lines: 2,
      titleWidth: 40,
      lineWidths: [100, 80],
    }"
  />
</template>
```
