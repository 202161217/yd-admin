<script setup>
import { ref } from 'vue'
import YdForm from '../../src/components/form/form/form.vue'
import YdFormItem from '../../src/components/form/form-item/form-item.vue'
import YdInput from '../../src/components/base/input/input.vue'
const formData = ref({ username: '', password: '' })
</script>

# Form 表单

表单组件用于数据收集和校验。

## 基本用法

:::demo
<YdForm :model-value="formData" label-width="80px">
<YdFormItem label="用户名">
<YdInput v-model="formData.username" />
</YdFormItem>
<YdFormItem label="密码">
<YdInput v-model="formData.password" type="password" />
</YdFormItem>
</YdForm>
:::

## 标签位置

通过 `label-position` 属性可以设置标签的位置。

:::demo
<YdForm :model-value="formData" label-position="left" label-width="80px">
<YdFormItem label="用户名">
<YdInput v-model="formData.username" />
</YdFormItem>
<YdFormItem label="密码">
<YdInput v-model="formData.password" type="password" />
</YdFormItem>
</YdForm>
:::

## 标签对齐

通过 `label-align` 属性可以设置标签的对齐方式。

:::demo
<YdForm :model-value="formData" label-position="left" label-width="80px" label-align="center">
<YdFormItem label="用户名">
<YdInput v-model="formData.username" />
</YdFormItem>
<YdFormItem label="密码">
<YdInput v-model="formData.password" type="password" />
</YdFormItem>
</YdForm>
:::

## 标签冒号

通过 `label-colon` 属性可以显示标签冒号。

:::demo
<YdForm :model-value="formData" label-position="left" label-width="80px" label-colon>
<YdFormItem label="用户名">
<YdInput v-model="formData.username" />
</YdFormItem>
<YdFormItem label="密码">
<YdInput v-model="formData.password" type="password" />
</YdFormItem>
</YdForm>
:::

## 尺寸

通过 `size` 属性可以设置表单尺寸。表单尺寸会自动向下传递给所有子组件（如 Input、Select、Checkbox 等），子组件无需单独设置 `size`。

:::demo
<YdForm :model-value="formData" label-position="left" label-width="80px" size="large">
<YdFormItem label="用户名">
<YdInput v-model="formData.username" />
</YdFormItem>
<YdFormItem label="密码">
<YdInput v-model="formData.password" type="password" />
</YdFormItem>
</YdForm>
:::

## 尺寸传递机制

Form 组件通过 Vue 的 `provide/inject` 机制自动将 `size` 传递给所有支持尺寸的子组件。优先级规则：

1. **子组件自身的 `size` prop** — 最高优先级，可覆盖 Form 级尺寸
2. **Form 的 `size` prop** — 中间优先级
3. **ConfigProvider 的 `size` 配置** — 最低优先级（全局默认值）

支持自动尺寸传递的组件包括：Input、InputNumber、Textarea、Select、Checkbox、CheckboxGroup、Radio、RadioGroup、Switch、DatePicker、DateRangePicker、TimePicker、Cascader、TreeSelect、ColorPicker、Transfer、Slider、Rate、Button、ButtonGroup、PinInput、Suggestion、Tag、PromptInput、ModelSelector。

## 属性

| 属性名                 | 类型                | 默认值     | 说明                                                                                         |
| ---------------------- | ------------------- | ---------- | -------------------------------------------------------------------------------------------- |
| modelValue             | `object`            | -          | 表单数据（`v-model`）                                                                        |
| rules                  | `object`            | -          | 校验规则                                                                                     |
| layout                 | `string`            | `vertical` | 布局方式：horizontal / vertical / inline                                                     |
| label-width            | `string`            | `100px`    | 标签宽度，传 `'auto'` 自适应最长 label                                                       |
| label-position         | `string`            | `top`      | 标签位置：left / right / top                                                                 |
| label-align            | `string`            | `right`    | 标签对齐：left / center / right                                                              |
| label-colon            | `boolean`           | `false`    | 是否显示标签冒号                                                                             |
| label-overflow         | `string`            | -          | Form 级标签溢出策略：ellipsis / clip / wrap                                                  |
| label-wrap             | `boolean`           | -          | Form 级标签换行快捷开关（等价 `label-overflow="wrap"`）                                      |
| required-mark-position | `string`            | `left`     | 必填星号位置：left（标签前）/ right（标签后）                                                |
| required-mark          | `string \| false`   | `asterisk` | 必填/选填标记策略：asterisk（必填星号）/ optional（非必填显示"可选"）/ false（隐藏所有标记） |
| show-required-mark     | `boolean`           | -          | 是否显示必填星号（兼容旧用法：`false` 等价 `required-mark=false`）                           |
| reset-type             | `string`            | `initial`  | `resetFields()` 默认行为：initial（恢复初始值）/ empty（清空字段）                           |
| disabled               | `boolean`           | `false`    | 是否禁用（全局禁用所有子输入组件）                                                           |
| size                   | `string`            | `medium`   | 尺寸：mini / small / medium / large                                                          |
| gap                    | `string \| number`  | -          | 表单项之间的间距（覆盖默认值）；数字非有限值时不写该声明，交给 CSS 默认行间距                |
| scroll-to-first-error  | `boolean \| string` | `false`    | 校验失败时滚动到第一个错误：true/false 或 `'smooth'` / `'auto'`                              |

## 无障碍

`YdFormItem` 的 `<label>` 通过 `for` 关联到控件：可标记元素（`input` / `textarea` /
`button` 等）由控件自己接收下发的 `id`，点标签即聚焦控件。容器型角色
（`YdRate` / `YdSlider` / `YdCheckboxGroup` / `YdRadioGroup` 的 `role="group"` /
`radiogroup` / `slider`）无法被 `for` 关联，改用 `aria-labelledby` 指向标签本身。
两种方式下表单标签都是控件的可访问名，优先级高于控件自身的 `aria-label`。

校验失败时控件同时获得 `aria-invalid="true"` 与 `aria-describedby`（指向错误文本）。

必填字段（`required` prop）会给控件下发 `aria-required="true"`，读屏据此播报必填态。
它与 `required-mark` 无关：后者只控制星号（视觉），`required-mark=false` 时字段仍必填、
`aria-required` 照常下发。

## 全局禁用

`<YdForm disabled>` 会禁用以下控件（它们都注入表单上下文并合并自身 `disabled`）：

`YdInput` / `YdTextarea` / `YdInputNumber` / `YdSelect` / `YdTreeSelect` / `YdCascader` /
`YdDatePicker` / `YdDateRangePicker` / `YdTimePicker` / `YdColorPicker` / `YdCheckbox` /
`YdCheckboxGroup` / `YdRadio` / `YdRadioGroup` / `YdSwitch` / `YdSlider` / `YdRate` /
`YdPinInput` / `YdTransfer` / `YdInputTag` / `YdSegmented` / `YdUpload` / `YdVoiceInput` /
`YdModelSelector` / `YdPromptInput`。

`YdButton` 等纯展示/触发型组件不受影响，需要时自行传 `disabled`。

## 事件

| 事件     | 参数                                              | 说明                     |
| -------- | ------------------------------------------------- | ------------------------ |
| submit   | `(values: Record<string, unknown>)`               | 表单提交且校验通过       |
| validate | `(result: { valid: boolean; errors: unknown[] })` | 校验完成（无论通过与否） |
