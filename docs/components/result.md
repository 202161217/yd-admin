# Result 结果

结果展示组件。

## 基本用法

:::demo
<YdResult status="success" title="操作成功" sub-title="您的操作已成功完成" />
:::

<script setup>
import YdResult from '../../src/components/feedback/result/result.vue'
</script>

## 属性

| 属性名   | 类型                                                                     | 默认值   | 说明                     |
| -------- | ------------------------------------------------------------------------ | -------- | ------------------------ |
| status   | `'success' \| 'error' \| 'warning' \| 'info' \| '404' \| '403' \| '500'` | `'info'` | 结果类型，决定图标与颜色 |
| title    | `string`                                                                 | `''`     | 标题                     |
| subTitle | `string`                                                                 | `''`     | 描述                     |

## 插槽

| 插槽名  | 说明                                             |
| ------- | ------------------------------------------------ |
| default | 描述与底部操作区之间的自定义内容                 |
| icon    | 替换默认状态图标（按 `status` 渲染 48px 图标）   |
| extra   | 底部操作区；仅在该插槽有内容时渲染（可放按钮等） |
