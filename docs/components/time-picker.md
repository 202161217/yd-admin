<script setup>
import { ref } from 'vue'
import YdTimePicker from '../../src/components/base/time-picker/time-picker.vue'
const time = ref('')
const shortTime = ref('09:30')
</script>

# TimePicker 时间选择器

时间选择器组件。面板通过 `Teleport` 挂到 `body`，按时 / 分 / 秒三列滚动选择。

## 基本用法

:::demo
<YdTimePicker v-model="time" />
:::

## 输出格式

`format` 支持 `HH` / `H` / `mm` / `m` / `ss` / `s` 六种令牌，
`HH` / `mm` / `ss` 会补零，单字母不补零。

:::demo

<div style="display: flex; gap: 12px; flex-wrap: wrap;">
  <YdTimePicker v-model="time" format="HH:mm:ss" />
  <YdTimePicker v-model="shortTime" format="HH:mm" />
</div>
:::

## 隐藏秒

`showSeconds` 是「是否显示秒」的总开关，优先级高于 `format`：
设为 `false` 时面板只渲染两列，且即便 `format` 里写了 `ss` 也不会输出秒。

:::demo
<YdTimePicker v-model="shortTime" :show-seconds="false" format="HH:mm:ss" />
:::

## 禁用

:::demo
<YdTimePicker v-model="time" disabled />
:::

## 属性

| 属性名      | 类型            | 默认值       | 说明                                                    |
| ----------- | --------------- | ------------ | ------------------------------------------------------- |
| modelValue  | `string`        | `''`         | 绑定值（`v-model`）；打开面板时会反解出时分秒用于高亮   |
| placeholder | `string`        | `''`         | 占位文本；为空时回落到 i18n 文案                        |
| disabled    | `boolean`       | `false`      | 是否禁用                                                |
| showSeconds | `boolean`       | `true`       | 是否显示秒列；同时决定输出是否含秒，优先级高于 `format` |
| format      | `string`        | `'HH:mm:ss'` | 输出格式，支持 `HH` / `H` / `mm` / `m` / `ss` / `s`     |
| size        | `ComponentSize` | `undefined`  | 尺寸；不传时依次取 Form 上下文与全局配置                |

## 事件

| 事件名            | 参数              | 说明               |
| ----------------- | ----------------- | ------------------ |
| update:modelValue | `(value: string)` | 选中时间变化时触发 |
| change            | `(value: string)` | 选中时间变化时触发 |

## 键盘操作

触发器（`role="combobox"`）聚焦后，`Enter` / `Space` / `ArrowDown` 打开面板：

| 按键                       | 行为                                                      |
| -------------------------- | --------------------------------------------------------- |
| `ArrowLeft` / `ArrowRight` | 在时 / 分 / 秒三列之间切换当前列（受 `showSeconds` 限制） |
| `ArrowUp` / `ArrowDown`    | 当前列数值减 / 加 1，到边界循环（24 / 60 进制）           |
| `Escape` / `Tab`           | 关闭面板                                                  |

`disabled` 时所有键盘交互直接返回。

当前列带 `.yd-time-picker__column--active` 高亮边框，触发器上的 `aria-activedescendant` 同步指向该列选中的 `role="option"`，读屏会播报被改动的列与数值。用鼠标点击某一列的任一项后，键盘游标会一并移到那一列。

`showSeconds` 在面板打开期间由 `true` 改为 `false` 时，游标会自动回落到分钟列；面板关闭时 `aria-activedescendant` 一并撤销，不留悬空引用。
