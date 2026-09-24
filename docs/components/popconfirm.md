# PopConfirm 气泡确认框

气泡确认框组件。

## 基本用法

:::demo
<YdPopConfirm title="确定要删除吗？">
<YdButton>删除</YdButton>
</YdPopConfirm>
:::

<script setup>
import YdPopConfirm from '../../src/components/feedback/popconfirm/popconfirm.vue'
import YdButton from '../../src/components/base/button/button.vue'
</script>

## 属性

| 属性名              | 类型     | 默认值 | 说明         |
| ------------------- | -------- | ------ | ------------ |
| title               | `string` | -      | 确认标题     |
| confirm-button-text | `string` | -      | 确认按钮文字 |
