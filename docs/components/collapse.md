<script setup>
import { ref } from 'vue'
import YdCollapse from '../../src/components/data-display/collapse/collapse.vue'
const activeNames = ref(['1'])
const activeName = ref('1')
</script>

# Collapse 折叠面板

可以折叠/展开的内容区域。

## 基本用法

:::demo
<YdCollapse v-model="activeNames">
<YdCollapseItem title="标题 1" name="1">
这是内容区域 1，可以放置任意内容。
</YdCollapseItem>
<YdCollapseItem title="标题 2" name="2">
这是内容区域 2，可以放置任意内容。
</YdCollapseItem>
<YdCollapseItem title="标题 3" name="3">
这是内容区域 3，可以放置任意内容。
</YdCollapseItem>
</YdCollapse>
:::

## 手风琴效果

:::demo
<YdCollapse v-model="activeName" accordion>
<YdCollapseItem title="标题 1" name="1">
同时只允许展开一个面板
</YdCollapseItem>
<YdCollapseItem title="标题 2" name="2">
展开这个会关闭其他
</YdCollapseItem>
</YdCollapse>
:::

## 属性

| 属性名    | 类型                 | 默认值  | 说明           |
| --------- | -------------------- | ------- | -------------- |
| v-model   | `string \| string[]` | -       | 绑定值         |
| accordion | `boolean`            | `false` | 是否手风琴模式 |

## CollapseItem 属性

| 属性名   | 类型      | 默认值  | 说明     |
| -------- | --------- | ------- | -------- |
| title    | `string`  | -       | 标题     |
| name     | `string`  | -       | 唯一标识 |
| disabled | `boolean` | `false` | 是否禁用 |
