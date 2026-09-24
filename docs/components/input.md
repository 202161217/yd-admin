<script setup>
import { ref } from 'vue'
import YdInput from '../../src/components/base/input/input.vue'

const inputValue = ref('')
</script>

# Input 输入框

输入框组件用于接收用户文本输入。

## 基本用法

:::demo

<div style="display: flex; flex-direction: column; gap: 12px;">
  <YdInput v-model="inputValue" placeholder="请输入内容" />
</div>
:::

## 属性

| 属性名        | 类型                                 | 默认值   | 说明             |
| ------------- | ------------------------------------ | -------- | ---------------- |
| v-model       | `string`                             | -        | 绑定值           |
| type          | `'text' \| 'password' \| 'textarea'` | `'text'` | 输入框类型       |
| placeholder   | `string`                             | -        | 占位符           |
| disabled      | `boolean`                            | `false`  | 是否禁用         |
| clearable     | `boolean`                            | `false`  | 是否可清空       |
| showPassword  | `boolean`                            | `false`  | 是否显示密码切换 |
| readonly      | `boolean`                            | `false`  | 是否只读         |
| maxlength     | `number`                             | -        | 最大长度         |
| minlength     | `number`                             | -        | 最小长度         |
| showWordLimit | `boolean`                            | `false`  | 是否显示字数限制 |

## 事件

| 事件名 | 参数                | 说明           |
| ------ | ------------------- | -------------- |
| input  | (value: string)     | 输入时触发     |
| change | (value: string)     | 值变化时触发   |
| focus  | (event: FocusEvent) | 获得焦点时触发 |
| blur   | (event: FocusEvent) | 失去焦点时触发 |
| clear  | -                   | 清空时触发     |

## 方法

| 方法名 | 参数 | 说明             |
| ------ | ---- | ---------------- |
| focus  | -    | 使输入框获得焦点 |
| blur   | -    | 使输入框失去焦点 |
| select | -    | 选中所有文本     |

## 插槽

| 插槽名  | 说明               |
| ------- | ------------------ |
| prefix  | 输入框前置内容     |
| suffix  | 输入框后置内容     |
| prepend | 输入框前置额外内容 |
| append  | 输入框后置额外内容 |
