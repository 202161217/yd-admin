# Result 结果

结果展示组件。

## 基本用法

:::demo
<YdResult type="success" title="操作成功" description="您的操作已成功完成" />
:::

<script setup>
import YdResult from '../../src/components/feedback/result/result.vue'
</script>

## 属性

| 属性名      | 类型     | 默认值    | 说明                                |
| ----------- | -------- | --------- | ----------------------------------- |
| type        | `string` | `success` | 类型: success, warning, error, info |
| title       | `string` | -         | 标题                                |
| description | `string` | -         | 描述                                |
