# DateRangePicker 日期范围选择器

<script setup>
import { ref } from 'vue'
import YdDateRangePicker from '../../src/components/base/date-picker/date-range-picker.vue'

const rangeValue = ref([])
const rangeValue2 = ref([])
</script>

选择日期范围的组件。

## 基本用法

:::demo

<div style="width: 300px;">
  <YdDateRangePicker v-model="rangeValue" />
</div>
:::

## 快捷选项

:::demo

<div style="width: 300px;">
  <YdDateRangePicker v-model="rangeValue2" />
</div>
:::

## 属性

| 属性名      | 类型                 | 默认值    | 说明                                                     |
| ----------- | -------------------- | --------- | -------------------------------------------------------- |
| modelValue  | `[string, string]`   | `['','']` | 绑定值（`v-model`）                                      |
| placeholder | `string \| string[]` | 内置文案  | 占位符（数组时分别用于起止）                             |
| disabled    | `boolean`            | `false`   | 是否禁用                                                 |
| locale      | `string`             | -         | 语言环境；非法 BCP-47 标签回落到当前 i18n 语言（不抛错） |
| minDate     | `string`             | -         | 可选最小日期                                             |
| maxDate     | `string`             | -         | 可选最大日期                                             |
| size        | `ComponentSize`      | -         | 尺寸                                                     |

> ⚠️ 本组件**没有** `format` 属性（历史版本文档误记）：输出格式固定为 `YYYY-MM-DD`。

## 事件

| 事件名            | 参数                | 说明     |
| ----------------- | ------------------- | -------- |
| update:modelValue | `(value: string[])` | 值更新   |
| change            | `(value: string[])` | 变化事件 |

## 键盘操作

触发器（`role="combobox"`）聚焦后：

| 按键                            | 说明     |
| ------------------------------- | -------- |
| `Enter` / `Space` / `ArrowDown` | 打开面板 |
| `Esc`                           | 关闭面板 |

`disabled` 时所有键盘交互直接返回。

面板内的日期格是原生 `<button>`，可用 `Tab` 逐个遍历、`Enter` 选中。

> 面板内的方向键网格导航（`ArrowLeft/Right/Up/Down` 移动聚焦日）**尚未实现** —— `date-picker` 支持，
> 本组件目前不支持。需要键盘高效选择日期时请使用 `YdDatePicker` 两次。
