# Skeleton 骨架屏

<script setup>
import YdSkeleton from '../../src/components/feedback/skeleton/skeleton.vue'
</script>

骨架屏加载占位。

## 基本用法

:::demo
<YdSkeleton :rows="4" />
:::

## 属性

| 属性名  | 类型      | 默认值 | 说明         |
| ------- | --------- | ------ | ------------ |
| rows    | `number`  | `3`    | 骨架行数     |
| loading | `boolean` | `true` | 是否显示骨架 |
