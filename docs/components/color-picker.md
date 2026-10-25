# ColorPicker 颜色选择器

<script setup>
import { ref } from 'vue'
import YdColorPicker from '../../src/components/base/color-picker/color-picker.vue'
const color = ref('#409EFF')
</script>

颜色选择器组件。

## 基本用法

:::demo
<YdColorPicker v-model="color" />
:::

## 属性

| 属性名       | 类型                                                            | 默认值       | 说明                              |
| ------------ | --------------------------------------------------------------- | ------------ | --------------------------------- |
| modelValue   | `string`                                                        | `''`         | 绑定值（`v-model`），十六进制色值 |
| placeholder  | `string`                                                        | `'#ffffff'`  | 输入框占位文案                    |
| disabled     | `boolean`                                                       | `false`      | 是否禁用                          |
| size         | `ComponentSize`                                                 | `'medium'`   | 尺寸                              |
| variant      | `'outlined' &#124; 'default' &#124; 'bordered' &#124; 'filled'` | `'outlined'` | 输入框外观变体                    |
| label        | `string`                                                        | `''`         | 标签文案                          |
| required     | `boolean`                                                       | `false`      | 是否显示必填标记                  |
| error        | `string`                                                        | `''`         | 错误提示文案                      |
| hint         | `string`                                                        | `''`         | 辅助提示文案                      |
| showAlpha    | `boolean`                                                       | `false`      | 是否显示透明度滑条                |
| showPreset   | `boolean`                                                       | `true`       | 是否显示预设色块                  |
| showPreview  | `boolean`                                                       | `true`       | 是否显示当前颜色预览              |
| editable     | `boolean`                                                       | `true`       | 是否允许手动输入色值              |
| clearable    | `boolean`                                                       | `true`       | 是否可清空                        |
| presetColors | `string[]`                                                      | 内置色板     | 自定义预设色块                    |

## 事件

| 事件              | 参数                  | 说明                       |
| ----------------- | --------------------- | -------------------------- |
| update:modelValue | `(value: string)`     | 颜色值变化（v-model 通道） |
| change            | `(value: string)`     | 颜色值变化                 |
| focus             | `(event: FocusEvent)` | 获得焦点                   |
| blur              | `(event: FocusEvent)` | 失去焦点                   |
