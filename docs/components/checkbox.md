<script setup>
import { ref } from 'vue'
import YdCheckbox from '../../src/components/base/checkbox/checkbox.vue'
import YdCheckboxGroup from '../../src/components/base/checkbox/checkbox-group.vue'
const checked = ref(false)
const groupValue = ref(['apple'])
const groupValue2 = ref(['option1'])
</script>

# Checkbox 复选框

复选框组件，用于在多个选项中进行多选。

## 基本用法

:::demo
<YdCheckbox v-model="checked">我已阅读并同意</YdCheckbox>
:::

## 复选框组

通过 `YdCheckboxGroup` 配合 `options` 属性快速生成一组复选框。

:::demo

<div style="max-width: 400px;">
  <YdCheckboxGroup v-model="groupValue" :options="[
    { label: '苹果', value: 'apple' },
    { label: '香蕉', value: 'banana' },
    { label: '橙子', value: 'orange' },
    { label: '葡萄', value: 'grape', disabled: true }
  ]" />
  <div style="margin-top: 12px; font-size: 14px; color: #666;">选中值: {{ groupValue }}</div>
</div>
:::

## 复选框组禁用

:::demo

<div style="max-width: 400px;">
  <YdCheckboxGroup v-model="groupValue2" disabled :options="[
    { label: '选项一', value: 'option1' },
    { label: '选项二', value: 'option2' },
    { label: '选项三', value: 'option3' }
  ]" />
</div>
:::

## Checkbox 属性

| 属性名        | 类型                          | 默认值   | 说明                                          |
| ------------- | ----------------------------- | -------- | --------------------------------------------- |
| modelValue    | `boolean`                     | `false`  | 绑定值（`v-model`）                           |
| label         | `string`                      | -        | 显示文本（默认插槽优先）                      |
| value         | `string \| number \| boolean` | -        | 原生 checkbox 的 `value`                      |
| disabled      | `boolean`                     | `false`  | 是否禁用                                      |
| indeterminate | `boolean`                     | `false`  | 半选态（`aria-checked="mixed"`）              |
| size          | `ComponentSize`               | `medium` | 尺寸；未传时回落 Form 上下文 / ConfigProvider |
| hideIcon      | `boolean`                     | `false`  | 隐藏方框内的对勾图标                          |
| hideBox       | `boolean`                     | `false`  | 连方框一起隐藏，只保留原生控件                |

## Checkbox 事件

| 事件名 | 参数               | 说明   |
| ------ | ------------------ | ------ |
| change | `(value: boolean)` | 值变化 |

## CheckboxGroup 属性

| 属性名   | 类型                              | 默认值  | 说明         |
| -------- | --------------------------------- | ------- | ------------ |
| v-model  | `(string \| number \| boolean)[]` | `[]`    | 绑定值       |
| options  | `CheckboxOption[]`                | `[]`    | 选项列表     |
| disabled | `boolean`                         | `false` | 是否禁用全部 |

## CheckboxGroup 事件

| 事件名 | 参数                                       | 说明   |
| ------ | ------------------------------------------ | ------ |
| change | `(value: (string \| number \| boolean)[])` | 值变化 |
