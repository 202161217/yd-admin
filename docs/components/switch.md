<script setup>
import { ref } from 'vue'
import YdSwitch from '../../src/components/base/switch/switch.vue'
const switchValue = ref(true)
</script>

# Switch 开关

切换组件。

## 基本用法

:::demo
<YdSwitch v-model="switchValue" />
:::

## 属性

| 属性名     | 类型            | 默认值   | 说明                                                    |
| ---------- | --------------- | -------- | ------------------------------------------------------- |
| modelValue | `boolean`       | `false`  | 绑定值（`v-model`）                                     |
| disabled   | `boolean`       | `false`  | 是否禁用                                                |
| size       | `ComponentSize` | `medium` | 尺寸；未传时依次回落 Form 上下文 / ConfigProvider       |
| ariaLabel  | `string`        | —        | 无障碍标签；不传时不输出 `aria-label`（用可见文案代替） |
