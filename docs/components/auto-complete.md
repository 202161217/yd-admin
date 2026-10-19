<script setup>
import { ref } from 'vue'
import YdAutoComplete from '../../src/components/base/auto-complete/auto-complete.vue'
const value = ref('')
const suggestions = [
  { label: 'Apple', value: 'apple' },
  { label: 'Banana', value: 'banana' },
  { label: 'Orange', value: 'orange' },
]
</script>

# AutoComplete 自动补全

自动补全输入框。

## 基本用法

::::demo
<YdAutoComplete v-model="value" :options="suggestions" />
::::

## 属性

| 属性名      | 类型                      | 默认值   | 说明                                             |
| ----------- | ------------------------- | -------- | ------------------------------------------------ |
| modelValue  | `string`                  | `''`     | 绑定值（`v-model`）                              |
| options     | `Array<{ label, value }>` | `[]`     | 候选列表；按 `label` 做不区分大小写的包含匹配    |
| placeholder | `string`                  | -        | 占位符；不传时用 i18n `autoComplete.placeholder` |
| disabled    | `boolean`                 | `false`  | 是否禁用                                         |
| size        | `ComponentSize`           | `medium` | 尺寸，透传给内部 `YdInput`                       |

## 事件

| 事件名 | 参数                         | 说明       |
| ------ | ---------------------------- | ---------- |
| select | `(option: { label, value })` | 选中候选项 |

> ⚠️ 候选列表是 **`options`**（不是 `suggestions`），且元素必须是 **`{ label, value }` 对象**
> —— 传字符串数组会在匹配阶段读取 `label` 时出错。历史版本文档这两处都写错了。
