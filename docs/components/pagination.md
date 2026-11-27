# Pagination 分页

分页组件用于数据分页。页码与每页条数均为受控 prop，通过 `v-model:current-page` / `v-model:page-size` 双向绑定。

## 基本用法

:::demo
<YdPagination v-model:current-page="page" :total="100" />
:::

<script setup>
import { ref } from 'vue'
import YdPagination from '../../src/components/navigation/pagination/pagination.vue'
const page = ref(1)
const page2 = ref(1)
const size2 = ref(20)
</script>

## 完整功能

开启每页条数选择器、快速跳页与总数显示：

:::demo
<YdPagination
  v-model:current-page="page2"
  v-model:page-size="size2"
  :total="200"
  :show-size-changer="true"
  :show-quick-jumper="true"
  :show-total="true"
/>
:::

## 属性

| 属性名          | 类型                             | 默认值              | 说明                                                                  |
| --------------- | -------------------------------- | ------------------- | --------------------------------------------------------------------- |
| currentPage     | `number`                         | `1`                 | 当前页码（`v-model:current-page`）；越界时按 `[1, 总页数]` 夹紧后渲染 |
| pageSize        | `number`                         | `10`                | 每页条数（`v-model:page-size`）                                       |
| total           | `number`                         | `0`                 | 总数据量                                                              |
| pageSizes       | `number[]`                       | `[10, 20, 50, 100]` | 每页条数可选项                                                        |
| showTotal       | `boolean`                        | `false`             | 是否显示总条数                                                        |
| showSizeChanger | `boolean`                        | `false`             | 是否显示每页条数选择器                                                |
| showQuickJumper | `boolean`                        | `false`             | 是否显示快速跳页                                                      |
| simple          | `boolean`                        | `false`             | 简洁模式（只显示当前页）                                              |
| size            | `"small" \| "medium" \| "large"` | `"medium"`          | 尺寸                                                                  |

## 事件

| 事件名             | 回调参数                           | 说明                                       |
| ------------------ | ---------------------------------- | ------------------------------------------ |
| update:currentPage | `(page: number)`                   | 页码变化（`v-model:current-page` 通道）    |
| update:pageSize    | `(pageSize: number)`               | 每页条数变化（`v-model:page-size` 通道）   |
| page-change        | `(page: number, pageSize: number)` | 用户翻页时触发                             |
| size-change        | `(pageSize: number, page: number)` | 用户改每页条数时触发（页码同时重置为 `1`） |

::: warning 语义通道与 v-model 通道二选一
`page-change` / `size-change` 与 `update:currentPage` / `update:pageSize` **会在同一次交互中同时触发**。
业务查询请只监听前者（语义通道），受控绑定交给 `v-model:*`；**同时监听两者会导致重复请求**。

改每页条数时会同时把页码重置为 `1`，因此 `size-change` 携带的 `page` 恒为 `1`。
:::
