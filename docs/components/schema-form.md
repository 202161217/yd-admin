# SchemaForm 动态表单

基于 Schema 配置的动态表单组件。

## 基本用法

:::demo

<div style="width: 400px;">
  <YdSchemaForm :schema="formSchema" v-model="formData" />
</div>
:::

<script setup>
import { ref } from 'vue'
import YdSchemaForm from '../../src/components/form/schema-form/schema-form.vue'

const formData = ref({})

const formSchema = ref([
  {
    field: 'username',
    label: '用户名',
    type: 'input',
    rules: [{ required: true, message: '请输入用户名' }],
  },
  {
    field: 'email',
    label: '邮箱',
    type: 'input',
    props: { type: 'email' },
  },
  {
    field: 'gender',
    label: '性别',
    type: 'select',
    options: [
      { label: '男', value: 'male' },
      { label: '女', value: 'female' },
    ],
  },
])
</script>

## 属性

| 属性名  | 类型                  | 默认值 | 说明     |
| ------- | --------------------- | ------ | -------- |
| v-model | `Record<string, any>` | -      | 表单数据 |
| schema  | `FormSchema[]`        | `[]`   | 表单配置 |

## Schema 配置项

| 属性  | 类型                                  | 说明     |
| ----- | ------------------------------------- | -------- |
| field | `string`                              | 字段名   |
| label | `string`                              | 标签     |
| type  | `'input' \| 'select' \| 'datePicker'` | 类型     |
| rules | `ValidationRule[]`                    | 校验规则 |
| props | `Record<string, any>`                 | 组件属性 |
