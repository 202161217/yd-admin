# Pagination 分页

分页组件用于数据分页。

## 基本用法

:::demo
<YdPagination v-model="page" :total="100" />
:::

<script setup>
import { ref } from 'vue'
import YdPagination from '../../src/components/navigation/pagination/pagination.vue'
const page = ref(1)
</script>

## 属性

| 属性名   | 类型     | 默认值 | 说明     |
| -------- | -------- | ------ | -------- |
| v-model  | `number` | -      | 当前页码 |
| total    | `number` | -      | 总数据量 |
| pageSize | `number` | `10`   | 每页条数 |
