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

| 属性名             | 类型                                                                | 默认值       | 说明                                            |
| ------------------ | ------------------------------------------------------------------- | ------------ | ----------------------------------------------- |
| modelValue         | `string \| number`                                                  | `''`         | 绑定值（`v-model`）                             |
| type               | `'text' \| 'password' \| 'number' \| 'email' \| 'tel' \| 'url'`     | `'text'`     | 输入类型                                        |
| placeholder        | `string`                                                            | `''`         | 占位符                                          |
| disabled           | `boolean`                                                           | `false`      | 是否禁用                                        |
| readonly           | `boolean`                                                           | `false`      | 是否只读                                        |
| clearable          | `boolean`                                                           | `false`      | 是否可清空（有值且未禁用时出现清除按钮）        |
| showPasswordToggle | `boolean`                                                           | `false`      | 是否显示密码切换按钮（仅 `type="password"`）    |
| maxlength          | `number \| string`                                                  | -            | 最大长度                                        |
| showWordLimit      | `boolean`                                                           | `false`      | 是否显示 `已输入/上限` 计数（需配合 maxlength） |
| autocomplete       | `string`                                                            | -            | 原生 `autocomplete`，透传给 `<input>`           |
| prefixIcon         | `object`                                                            | -            | 前置图标组件（`prefix` 插槽优先）               |
| suffixIcon         | `object`                                                            | -            | 后置图标组件（`suffix` 插槽优先）               |
| error              | `string`                                                            | `''`         | 错误提示（显示时描红）                          |
| hint               | `string`                                                            | `''`         | 辅助提示；`error` 存在时被覆盖                  |
| variant            | `'outlined' \| 'default' \| 'bordered' \| 'filled' \| 'underlined'` | `'outlined'` | 视觉变体                                        |
| size               | `ComponentSize`                                                     | `medium`     | 尺寸；未传时回落 Form 上下文 / ConfigProvider   |

> ⚠️ 名称是 **`showPasswordToggle`**（不是 `showPassword`）；本组件**没有** `textarea` 类型
> （多行请用 `YdTextarea`），也**没有** `minlength` 属性 —— 历史版本文档在这几处都写错了。

## 事件

| 事件名            | 参数                        | 说明                |
| ----------------- | --------------------------- | ------------------- |
| input             | (value: string)             | 输入时触发          |
| change            | (value: string)             | 值变化时触发        |
| focus             | (event: FocusEvent)         | 获得焦点时触发      |
| blur              | (event: FocusEvent)         | 失去焦点时触发      |
| clear             | -                           | 清空时触发          |
| update:modelValue | `(value: string \| number)` | 值更新（`v-model`） |
| keydown           | `(event: KeyboardEvent)`    | 键盘按下时触发      |

## 方法

| 方法名 | 参数 | 说明             |
| ------ | ---- | ---------------- |
| focus  | -    | 使输入框获得焦点 |
| blur   | -    | 使输入框失去焦点 |
| select | -    | 选中所有文本     |

## 插槽

| 插槽名 | 说明           |
| ------ | -------------- |
| prefix | 输入框前置内容 |
| suffix | 输入框后置内容 |
