<script setup>
import { ref } from 'vue'
import YdDatePicker from '../../src/components/base/date-picker/date-picker.vue'
const date = ref('')
const month = ref('')
const year = ref('')
</script>

# DatePicker 日期选择器

日期选择器组件。面板通过 `Teleport` 挂到 `body`，支持键盘操作与年 / 月 / 日三级视图。

## 基本用法

:::demo
<YdDatePicker v-model="date" />
:::

## 选择类型

`type` 决定选择粒度，也决定面板初始视图：

:::demo

<div style="display: flex; gap: 12px; flex-wrap: wrap;">
  <YdDatePicker v-model="date" type="date" placeholder="选择日期" />
  <YdDatePicker v-model="month" type="month" placeholder="选择月份" />
  <YdDatePicker v-model="year" type="year" placeholder="选择年份" />
</div>
:::

## 禁用

:::demo
<YdDatePicker v-model="date" disabled placeholder="禁用状态" />
:::

## 属性

| 属性名      | 类型                                  | 默认值      | 说明                                                                                                                     |
| ----------- | ------------------------------------- | ----------- | ------------------------------------------------------------------------------------------------------------------------ |
| modelValue  | `string`                              | `''`        | 绑定值（`v-model`）；格式为 `YYYY-MM-DD` / `YYYY-MM` / `YYYY`                                                            |
| placeholder | `string`                              | `''`        | 占位文本；为空时回落到 i18n 文案                                                                                         |
| disabled    | `boolean`                             | `false`     | 是否禁用                                                                                                                 |
| type        | `'date' &#124; 'month' &#124; 'year'` | `'date'`    | 选择类型                                                                                                                 |
| locale      | `string`                              | `undefined` | 星期标签的 `Intl` 区域（如 `'zh-CN'` / `'en-US'`），缺省跟随当前 i18n 语言；非法标签（如 `'en_US'`）回落到缺省值而非抛错 |
| size        | `ComponentSize`                       | `undefined` | 尺寸；不传时依次取 Form 上下文与全局配置                                                                                 |

## 事件

| 事件名            | 参数              | 说明               |
| ----------------- | ----------------- | ------------------ |
| update:modelValue | `(value: string)` | 选中日期变化时触发 |
| change            | `(value: string)` | 选中日期变化时触发 |

## 键盘操作

触发器（`role="combobox"`）聚焦后，`Enter` / `Space` / `ArrowDown` 打开面板：

| 按键                       | 行为                                                              |
| -------------------------- | ----------------------------------------------------------------- |
| `ArrowLeft` / `ArrowRight` | 日期视图移动 1 天；月视图切换上 / 下月；年视图切换上 / 下十年区间 |
| `ArrowUp` / `ArrowDown`    | 日期视图移动 7 天                                                 |
| `Enter`                    | 确认当前聚焦项（日期 / 月份 / 年份）并关闭面板                    |
| `Escape` / `Tab`           | 关闭面板                                                          |

`disabled` 时所有键盘交互直接返回。

## 方法（通过 ref 调用）

| 方法名 | 参数 | 说明             |
| ------ | ---- | ---------------- |
| open   | `—`  | 展开日期面板     |
| close  | `—`  | 收起日期面板     |
| focus  | `—`  | 聚焦触发器输入框 |
