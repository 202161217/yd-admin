<script setup>
import { ref } from 'vue'
import YdRadio from '../../src/components/base/radio/radio.vue'
import YdRadioGroup from '../../src/components/base/radio/radio-group.vue'
const radio = ref('1')
const groupValue = ref('apple')
const groupValue2 = ref('option1')
const buttonValue = ref('beijing')
const solidValue = ref('hangzhou')
const borderValue = ref('shanghai')
</script>

# Radio 单选框

单选按钮组件，用于在多个选项中选择一个。

## 基本用法

:::demo
<YdRadio v-model="radio" label="1">选项一</YdRadio>
<YdRadio v-model="radio" label="2">选项二</YdRadio>
:::

## 单选框组

通过 `YdRadioGroup` 配合 `options` 属性快速生成一组单选按钮。

:::demo

<div style="max-width: 400px;">
  <YdRadioGroup v-model="groupValue" :options="[
    { label: '苹果', value: 'apple' },
    { label: '香蕉', value: 'banana' },
    { label: '橙子', value: 'orange' },
    { label: '葡萄', value: 'grape', disabled: true }
  ]" />
  <div style="margin-top: 12px; font-size: 14px; color: #666;">选中值: {{ groupValue }}</div>
</div>
:::

## 单选框组禁用

:::demo

<div style="max-width: 400px;">
  <YdRadioGroup v-model="groupValue2" disabled :options="[
    { label: '选项一', value: 'option1' },
    { label: '选项二', value: 'option2' },
    { label: '选项三', value: 'option3' }
  ]" />
</div>
:::

## 按钮样式

设置 `type="button"` 可将单选框渲染为按钮样式。配合 `buttonStyle` 支持 `default`（描边）和 `solid`（实心）两种风格。

:::demo

<div style="max-width: 500px;">
  <div style="margin-bottom: 16px;">
    <div style="font-size: 13px; color: #999; margin-bottom: 8px;">描边按钮</div>
    <YdRadioGroup v-model="buttonValue" type="button" :options="[
      { label: '北京', value: 'beijing' },
      { label: '上海', value: 'shanghai' },
      { label: '深圳', value: 'shenzhen' },
      { label: '杭州', value: 'hangzhou' }
    ]" />
  </div>
  <div>
    <div style="font-size: 13px; color: #999; margin-bottom: 8px;">实心按钮</div>
    <YdRadioGroup v-model="solidValue" type="button" button-style="solid" :options="[
      { label: '北京', value: 'beijing' },
      { label: '上海', value: 'shanghai' },
      { label: '深圳', value: 'shenzhen' },
      { label: '杭州', value: 'hangzhou' }
    ]" />
  </div>
</div>
:::

## 带边框样式

设置 `bordered` 属性可为单选框添加边框样式。

:::demo

<div style="max-width: 400px;">
  <YdRadioGroup v-model="borderValue" bordered :options="[
    { label: '北京', value: 'beijing' },
    { label: '上海', value: 'shanghai' },
    { label: '深圳', value: 'shenzhen' },
    { label: '杭州', value: 'hangzhou' }
  ]" />
</div>
:::

## 纵向排列

设置 `vertical` 属性可使选项纵向排列。

:::demo

<div style="max-width: 200px;">
  <YdRadioGroup v-model="groupValue" vertical :options="[
    { label: '苹果', value: 'apple' },
    { label: '香蕉', value: 'banana' },
    { label: '橙子', value: 'orange' }
  ]" />
</div>
:::

## Radio 属性

| 属性名   | 类型                                       | 默认值     | 说明                                              |
| -------- | ------------------------------------------ | ---------- | ------------------------------------------------- |
| v-model  | `string \| number \| boolean`              | -          | 绑定值                                            |
| value    | `string \| number \| boolean`              | -          | 值                                                |
| label    | `string`                                   | -          | 显示文本                                          |
| disabled | `boolean`                                  | `false`    | 是否禁用                                          |
| name     | `string`                                   | -          | 原生 name 属性；缺省不写，多个独立 Radio 互不影响 |
| size     | `'mini' \| 'small' \| 'medium' \| 'large'` | `'medium'` | 尺寸                                              |
| bordered | `boolean`                                  | `false`    | 是否显示边框                                      |

## Radio 事件

| 事件名 | 参数                                   | 说明   |
| ------ | -------------------------------------- | ------ |
| change | `(value: string \| number \| boolean)` | 值变化 |

## RadioGroup 属性

| 属性名      | 类型                                       | 默认值      | 说明                                     |
| ----------- | ------------------------------------------ | ----------- | ---------------------------------------- |
| v-model     | `string \| number \| boolean`              | `''`        | 绑定值                                   |
| options     | `RadioOption[]`                            | `[]`        | 选项列表                                 |
| disabled    | `boolean`                                  | `false`     | 是否禁用全部                             |
| name        | `string`                                   | -           | 分组名称；缺省不写，多组之间不会原生互斥 |
| size        | `'mini' \| 'small' \| 'medium' \| 'large'` | -           | 尺寸，向下传递                           |
| type        | `'default' \| 'button'`                    | `'default'` | 展示类型                                 |
| buttonStyle | `'default' \| 'solid'`                     | `'default'` | 按钮风格（type=button 时生效）           |
| vertical    | `boolean`                                  | `false`     | 是否纵向排列                             |
| bordered    | `boolean`                                  | `false`     | 是否显示边框，向下传递                   |

## RadioGroup 事件

| 事件名 | 参数                                   | 说明   |
| ------ | -------------------------------------- | ------ |
| change | `(value: string \| number \| boolean)` | 值变化 |

## RadioOption 类型

```ts
interface RadioOption {
  label: string;
  value: string | number | boolean;
  disabled?: boolean;
  bordered?: boolean;
}
```
