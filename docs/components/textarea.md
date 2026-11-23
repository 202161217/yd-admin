<script setup>
import { ref } from 'vue'
import YdTextarea from '../../src/components/base/textarea/textarea.vue'
const text = ref('')
</script>

# Textarea 文本域

多行文本输入。

:::demo
<YdTextarea v-model="text" placeholder="请输入内容" />
:::

## 属性

| 属性名        | 类型                                                            | 默认值       | 说明                                    |
| ------------- | --------------------------------------------------------------- | ------------ | --------------------------------------- |
| modelValue    | `string`                                                        | `''`         | 绑定值（`v-model`）                     |
| placeholder   | `string`                                                        | `''`         | 占位文案                                |
| disabled      | `boolean`                                                       | `false`      | 是否禁用                                |
| readonly      | `boolean`                                                       | `false`      | 是否只读                                |
| rows          | `number`                                                        | `3`          | 行数                                    |
| autosize      | `boolean &#124; { minRows?: number; maxRows?: number }`         | `false`      | 自适应高度；传对象可限制最小 / 最大行数 |
| size          | `ComponentSize`                                                 | `'medium'`   | 尺寸                                    |
| variant       | `'outlined' &#124; 'default' &#124; 'bordered' &#124; 'filled'` | `'outlined'` | 外观变体                                |
| maxlength     | `number`                                                        | —            | 最大输入长度                            |
| showWordLimit | `boolean`                                                       | `false`      | 是否显示字数统计（需配合 `maxlength`）  |
| error         | `string`                                                        | `''`         | 错误提示文案                            |
| hint          | `string`                                                        | `''`         | 辅助提示文案                            |

## 事件

| 事件              | 参数                  | 说明                         |
| ----------------- | --------------------- | ---------------------------- |
| update:modelValue | `(value: string)`     | 输入内容变化（v-model 通道） |
| input             | `(value: string)`     | 输入时触发（每次击键）       |
| change            | `(value: string)`     | 失焦且内容变化时触发         |
| focus             | `(event: FocusEvent)` | 获得焦点                     |
| blur              | `(event: FocusEvent)` | 失去焦点                     |

## 方法（通过 ref 调用）

| 方法名 | 参数 | 说明         |
| ------ | ---- | ------------ |
| focus  | `—`  | 聚焦输入框   |
| blur   | `—`  | 使输入框失焦 |
