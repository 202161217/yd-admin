# Space 间距

<script setup>
import YdSpace from '../../src/components/layout/space/space.vue'
import YdButton from '../../src/components/base/button/button.vue'
</script>

间距组件用于控制元素间距。

## 基本用法

:::demo
<YdSpace :size="20">
<YdButton>按钮1</YdButton>
<YdButton>按钮2</YdButton>
</YdSpace>
:::

## 属性

| 属性名    | 类型                         | 默认值         | 说明     |
| --------- | ---------------------------- | -------------- | -------- |
| size      | `number \| string`           | `'10px'`       | 间距大小 |
| direction | `'horizontal' \| 'vertical'` | `'horizontal'` | 方向     |
