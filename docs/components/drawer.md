<script setup>
import { ref } from 'vue'
import YdDrawer from '../../src/components/feedback/drawer/drawer.vue'
import YdButton from '../../src/components/base/button/button.vue'
const visible = ref(false)
</script>

# Drawer 抽屉

抽屉组件。

:::demo
<YdButton @click="visible = true">打开抽屉</YdButton>
<YdDrawer v-model="visible" title="标题">内容区域</YdDrawer>
:::

## 属性

| 属性名  | 类型      | 默认值 | 说明 |
| ------- | --------- | ------ | ---- |
| v-model | `boolean` | -      | 显示 |
| title   | `string`  | -      | 标题 |
