<script setup>
import { ref } from 'vue'
import YdSelect from '../../src/components/base/select/select.vue'

const selectValue = ref('')
const options = [
  { label: '选项一', value: '1' },
  { label: '选项二', value: '2' },
  { label: '选项三', value: '3' },
]
const multiValue = ref([])
const filterValue = ref('')
const sizeValue = ref('')
</script>

# Select 选择器

选择器组件用于从多个选项中选择。

## 基本用法

:::demo

<div style="width: 200px;">
  <YdSelect v-model="selectValue" :options="options" placeholder="请选择" />
</div>
:::

## 多选

:::demo

<div style="width: 300px;">
  <YdSelect v-model="multiValue" :options="options" placeholder="请选择多个" multiple clearable />
</div>
:::

## 可搜索

:::demo

<div style="width: 200px;">
  <YdSelect v-model="filterValue" :options="options" placeholder="搜索选项" filterable clearable />
</div>
:::

## 不同尺寸

:::demo

<div style="display: flex; gap: 12px; align-items: start;">
  <YdSelect v-model="sizeValue" :options="options" size="small" style="width: 160px;" />
  <YdSelect v-model="sizeValue" :options="options" size="medium" style="width: 200px;" />
  <YdSelect v-model="sizeValue" :options="options" size="large" style="width: 240px;" />
</div>
:::

## 属性

| 属性名                 | 类型                                       | 默认值      | 说明                       |
| ---------------------- | ------------------------------------------ | ----------- | -------------------------- |
| v-model                | `string \| number \| (string \| number)[]` | -           | 绑定值（单选/多选）        |
| options                | `(Option \| Group)[]`                      | `[]`        | 选项列表                   |
| placeholder            | `string`                                   | `''`        | 占位符                     |
| disabled               | `boolean`                                  | `false`     | 是否禁用                   |
| multiple               | `boolean`                                  | `false`     | 是否多选                   |
| size                   | `'small' \| 'medium' \| 'large'`           | `'medium'`  | 尺寸                       |
| variant                | `'default' \| 'bordered' \| 'filled'`      | `'default'` | 外观变体                   |
| label                  | `string`                                   | `''`        | 标签文本                   |
| required               | `boolean`                                  | `false`     | 是否必填                   |
| error                  | `string`                                   | `''`        | 错误提示信息               |
| hint                   | `string`                                   | `''`        | 辅助提示信息               |
| filterable             | `boolean`                                  | `false`     | 启用本地搜索               |
| remote                 | `boolean`                                  | `false`     | 启用远程搜索               |
| remoteMethod           | `(query: string) => void`                  | -           | 远程搜索方法               |
| clearable              | `boolean`                                  | `false`     | 是否可清空                 |
| dropdownHeight         | `number`                                   | `240`       | 下拉框高度（px）           |
| virtualScroll          | `boolean \| null`                          | `null`      | 强制启用虚拟滚动           |
| virtualScrollThreshold | `number`                                   | `100`       | 超过此数量自动启用虚拟滚动 |
| optionHeight           | `number`                                   | `36`        | 选项行高（px）             |

### Option 类型

| 属性名   | 类型               | 说明           |
| -------- | ------------------ | -------------- |
| label    | `string`           | 选项显示文本   |
| value    | `string \| number` | 选项值         |
| disabled | `boolean`          | 是否禁用该选项 |

### Group 类型

| 属性名  | 类型       | 说明         |
| ------- | ---------- | ------------ |
| label   | `string`   | 分组标题     |
| options | `Option[]` | 分组下的选项 |

## 事件

| 事件名            | 参数                                                             | 说明     |
| ----------------- | ---------------------------------------------------------------- | -------- |
| update:modelValue | `(value: string \| number \| (string \| number)[] \| undefined)` | 值更新   |
| change            | `(value: string \| number \| (string \| number)[] \| undefined)` | 变化事件 |
| focus             | `(event: FocusEvent)`                                            | 获得焦点 |
| blur              | `(event: FocusEvent)`                                            | 失去焦点 |
| search            | `(query: string)`                                                | 搜索输入 |

## 插槽

| 插槽名  | 说明           |
| ------- | -------------- |
| default | 自定义选项内容 |
| empty   | 选项为空时     |
