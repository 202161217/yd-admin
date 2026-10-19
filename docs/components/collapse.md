<script setup>
import { ref } from 'vue'
import YdCollapse from '../../src/components/data-display/collapse/collapse.vue'
const activeNames = ref(['1'])
const accordionNames = ref(['1'])
const collapseItems = [
  { key: '1', title: '标题 1', content: '这是内容区域 1，可以放置任意内容。' },
  { key: '2', title: '标题 2', content: '这是内容区域 2，可以放置任意内容。' },
  { key: '3', title: '标题 3', content: '这是内容区域 3，可以放置任意内容。' },
]
</script>

# Collapse 折叠面板

可以折叠/展开的内容区域。

## 基本用法

::::demo
<YdCollapse v-model="activeNames" :items="collapseItems" />
::::

## 手风琴效果

::::demo
<YdCollapse v-model="accordionNames" :items="collapseItems" accordion />
::::

## 用插槽承载内容

`items[].content` 之外，也可以用**与 `key` 同名的具名插槽**，插槽优先于 `content`。

::::demo
<YdCollapse v-model="activeNames" :items="collapseItems">
  <template #2>这段来自插槽，覆盖了「标题 2」的 content</template>
</YdCollapse>
::::

## 属性

| 属性名     | 类型             | 默认值  | 说明                                                       |
| ---------- | ---------------- | ------- | ---------------------------------------------------------- |
| modelValue | `string[]`       | `[]`    | 展开项的 key 集合（`v-model`）；手风琴模式下**同样传数组** |
| items      | `CollapseItem[]` | `[]`    | 面板数据（见下方 `CollapseItem`）                          |
| accordion  | `boolean`        | `false` | 是否手风琴模式（同时只展开一个面板）                       |
| showEmpty  | `boolean`        | `true`  | 无 `items` 时是否显示空状态                                |
| emptyText  | `string`         | -       | 空状态文案；不传时用 i18n `empty.description`              |

### CollapseItem

| 字段     | 类型      | 说明                                  |
| -------- | --------- | ------------------------------------- |
| key      | `string`  | 唯一标识，即 `modelValue` 里的元素    |
| title    | `string`  | 标题                                  |
| content  | `string`  | 内容；同名具名插槽优先级更高          |
| disabled | `boolean` | 是否禁用（禁用后点击不切换、不 emit） |

## 事件

| 事件名            | 参数               | 说明                  |
| ----------------- | ------------------ | --------------------- |
| update:modelValue | `(keys: string[])` | 展开项变化（v-model） |
| change            | `(keys: string[])` | 展开项变化            |

> ⚠️ 本组件**没有** `YdCollapseItem` 子组件，面板一律由 `items` 描述（历史版本文档误记）。
> 面板内容可以走 `items[].content`，也可以走与 `key` 同名的具名插槽。
