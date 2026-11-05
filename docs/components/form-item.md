# FormItem 表单项

表单中的一个字段项目。

## 基本用法

<script setup>
import YdFormItem from '../../src/components/form/form-item/form-item.vue'
import YdInput from '../../src/components/base/input/input.vue'
</script>

:::demo

<div style="width: 300px;">
  <YdFormItem label="用户名" required>
    <YdInput placeholder="请输入用户名" />
  </YdFormItem>
</div>
:::

## 错误状态

`YdFormItem` **没有** `error` 属性：它的错误行由**校验结果**驱动 —— 在 `YdForm` 内通过
`rules` 校验失败时自动显示，字段级 `rules` 优先于 Form 级 `rules`。

若只是要展示一个「已出错」的输入框，用输入控件自身的 `error` / `hint`：

:::demo

<div style="width: 300px;">
  <YdFormItem label="邮箱">
    <YdInput model-value="invalid" error hint="请输入正确的邮箱格式" />
  </YdFormItem>
</div>
:::

## 标签对齐

通过 `label-align` 属性可以设置标签的对齐方式（覆盖 Form 级设置）。

:::demo

<div style="width: 300px;">
  <YdFormItem label="用户名" label-align="center">
    <YdInput placeholder="请输入用户名" />
  </YdFormItem>
</div>
:::

## 标签冒号

通过 `label-colon` 属性可以显示标签冒号（覆盖 Form 级设置）。

:::demo

<div style="width: 300px;">
  <YdFormItem label="用户名" label-colon>
    <YdInput placeholder="请输入用户名" />
  </YdFormItem>
</div>
:::

## 标签背景

通过 `label-background` 属性可以给标签添加背景色。

:::demo

<div style="width: 300px;">
  <YdFormItem label="用户名" label-background>
    <YdInput placeholder="请输入用户名" />
  </YdFormItem>
</div>
:::

## 标签加粗

通过 `label-bold` 属性可以加粗标签文本。

:::demo

<div style="width: 300px;">
  <YdFormItem label="用户名" label-bold>
    <YdInput placeholder="请输入用户名" />
  </YdFormItem>
</div>
:::

## 标签溢出

通过 `label-overflow` 属性可以设置标签溢出处理方式。

:::demo

<div style="width: 300px;">
  <YdFormItem label="这是一个很长的标签文本" label-overflow="ellipsis">
    <YdInput placeholder="请输入用户名" />
  </YdFormItem>
</div>
:::

## 栅格布局

通过 `span` 属性可以设置栅格占位数（24列栅格）。

:::demo

<div style="display: flex; flex-wrap: wrap;">
  <YdFormItem label="用户名" :span="12">
    <YdInput placeholder="请输入用户名" />
  </YdFormItem>
  <YdFormItem label="密码" :span="12">
    <YdInput placeholder="请输入密码" type="password" />
  </YdFormItem>
</div>
:::

## 属性

| 属性名                 | 类型              | 默认值  | 说明                                                           |
| ---------------------- | ----------------- | ------- | -------------------------------------------------------------- |
| label                  | `string`          | -       | 标签文本                                                       |
| prop                   | `string`          | -       | 字段名                                                         |
| required               | `boolean`         | `false` | 是否必填                                                       |
| required-mark-position | `string`          | -       | 必填星号位置（覆盖 Form 级）：left / right                     |
| required-mark          | `string \| false` | -       | 必填/选填标记策略（覆盖 Form 级）：asterisk / optional / false |
| show-required-mark     | `boolean`         | -       | 是否显示必填星号（兼容旧用法）                                 |
| extra                  | `string`          | -       | 提示信息                                                       |
| rules                  | `object`          | -       | 字段级校验规则                                                 |
| label-width            | `string`          | -       | 标签宽度（覆盖 Form 级）                                       |
| label-align            | `string`          | -       | 标签对齐：left / center / right                                |
| label-colon            | `boolean`         | -       | 是否显示标签冒号                                               |
| label-background       | `boolean`         | `false` | 标签背景                                                       |
| label-bold             | `boolean`         | `false` | 标签加粗                                                       |
| label-wrap             | `boolean`         | -       | 标签是否允许换行                                               |
| label-overflow         | `string`          | -       | 标签溢出：ellipsis / clip / wrap                               |
| label-prefix           | `object`          | -       | 标签前缀 { icon, content }                                     |
| label-suffix           | `object`          | -       | 标签后缀 { icon, content }                                     |
| content-align          | `string`          | -       | 内容对齐：left / center / right                                |
| content-class-name     | `string`          | -       | 内容区域自定义类名                                             |
| content-style          | `object`          | -       | 内容区域自定义样式                                             |
| title-class-name       | `string`          | -       | 标签区域自定义类名                                             |
| title-style            | `object`          | -       | 标签区域自定义样式                                             |
| span                   | `number`          | -       | 栅格占位数（24列）                                             |
| show-title             | `boolean`         | `true`  | 是否显示标签                                                   |
| vertical               | `boolean`         | -       | 是否使用垂直布局                                               |
| padding                | `boolean`         | -       | 是否有内边距                                                   |
