# InputNumber 数字输入框

<script setup>
import { ref } from 'vue'
import YdInputNumber from '../../src/components/base/input-number/input-number.vue'
const num = ref(1)
</script>

数字输入框组件。

:::demo
<YdInputNumber v-model="num" :min="0" :max="100" />
:::

## 属性

| 属性名    | 类型            | 默认值      | 说明                                           |
| --------- | --------------- | ----------- | ---------------------------------------------- |
| v-model   | `number`        | `0`         | 绑定值                                         |
| min       | `number`        | `-Infinity` | 最小值                                         |
| max       | `number`        | `Infinity`  | 最大值                                         |
| step      | `number`        | `1`         | 每次增减步长                                   |
| precision | `number`        | `0`         | 小数位数                                       |
| disabled  | `boolean`       | `false`     | 是否禁用                                       |
| size      | `ComponentSize` | config      | 尺寸                                           |
| prefix    | `string`        | `''`        | 前缀文本                                       |
| suffix    | `string`        | `''`        | 后缀文本                                       |
| ariaLabel | `string`        | `''`        | 输入框与加减按钮组的可访问名（见下「无障碍」） |

## 事件

| 事件名            | 参数              | 说明                    |
| ----------------- | ----------------- | ----------------------- |
| update:modelValue | `(value: number)` | 值变化                  |
| change            | `(value: number)` | 值提交（失焦 / 点按钮） |
| input             | `(value: string)` | 输入过程中的原始文本    |

## 无障碍

本组件没有可视 label，读屏默认只会念出「文本 编辑框」，表单里若有多个数字输入就完全无法区分。传 `ariaLabel` 后：

- 它同时挂到内层 `<input>` 与 `role="group"` 的控件容器上（容器复用同一个名字，读屏念「增加数值」时才知道加的是哪个字段）；
- 加减按钮的可访问名来自语言包（`inputNumber.increase` / `inputNumber.decrease`），不再是硬编码英文；
- 两个图标都带 `aria-hidden="true"`，不参与可访问名。

```vue
<YdInputNumber v-model="temperature" :min="0" :max="2" :step="0.1" aria-label="温度" />
```

## 方法（通过 ref 调用）

| 方法名 | 参数 | 说明         |
| ------ | ---- | ------------ |
| focus  | `—`  | 聚焦输入框   |
| blur   | `—`  | 使输入框失焦 |
