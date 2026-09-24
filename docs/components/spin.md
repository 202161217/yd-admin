# Spin 加载

加载组件用于显示加载中状态。

## 基本用法

:::demo
<YdSpin :loading="true">

  <div style="width: 100px; height: 100px; border: 1px solid #ddd;">内容区域</div>
</YdSpin>
:::

<script setup>
import YdSpin from '../../src/components/feedback/spin/spin.vue'
</script>

## 属性

| 属性名  | 类型      | 默认值 | 说明     |
| ------- | --------- | ------ | -------- |
| loading | `boolean` | `true` | 加载状态 |
| tip     | `string`  | -      | 提示文字 |
