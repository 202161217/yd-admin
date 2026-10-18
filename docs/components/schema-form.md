# SchemaForm 动态表单

基于 Schema 配置的动态表单组件。内部复用 `YdForm` + `YdFormItem`，
通过 `schema` 数组声明字段、组件与校验规则。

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
    name: 'username',
    label: '用户名',
    component: 'Input',
    rules: [{ required: true, message: '请输入用户名' }],
  },
  {
    name: 'email',
    label: '邮箱',
    component: 'Input',
    componentProps: { type: 'email' },
  },
  {
    name: 'gender',
    label: '性别',
    component: 'Select',
    options: [
      { label: '男', value: 'male' },
      { label: '女', value: 'female' },
    ],
  },
])
</script>

## 分组与行容器

`schema` 里除字段外还支持三种容器节点，可任意嵌套：

- `{ type: 'group', title, description, collapsible, children }` —— 渲染为 `fieldset`
- `{ type: 'row', gutter, children }` —— 把多个字段排在同一行
- `{ type: 'slot', name }` —— 占位，由调用方通过同名插槽填充

```vue
<YdSchemaForm :schema="schema" v-model="model" />

<script setup>
const schema = [
  {
    type: "row",
    gutter: 16,
    children: [
      { name: "firstName", label: "名", component: "Input" },
      { name: "lastName", label: "姓", component: "Input" },
    ],
  },
  {
    type: "group",
    title: "联系方式",
    description: "选填",
    children: [{ name: "phone", label: "手机号", component: "Input" }],
  },
];
</script>
```

## 条件显示

字段支持 `if`（字符串表达式或谓词函数）与 `dependencies`：

```vue
{ name: 'reason', label: '原因', component: 'Textarea', if: 'type === "other"', dependencies:
['type'] }
```

## 自定义字段插槽

字段名与插槽名同名，命中插槽时不再渲染 `component`：

```vue
<YdSchemaForm :schema="schema" v-model="model">
  <template #avatar>
    <YdAvatar text="上传" />
  </template>
</YdSchemaForm>
```

## 属性

| 属性名        | 类型                                             | 默认值       | 说明                               |
| ------------- | ------------------------------------------------ | ------------ | ---------------------------------- |
| schema        | `FormSchema[]`                                   | **必填**     | 表单配置（无默认值，必须显式传入） |
| modelValue    | `Record<string, unknown>`                        | `{}`         | 表单数据（`v-model`）              |
| labelWidth    | `string`                                         | `'100px'`    | 标签宽度，透传给 `YdForm`          |
| layout        | `'horizontal' &#124; 'vertical' &#124; 'inline'` | `'vertical'` | 表单布局                           |
| labelPosition | `'left' &#124; 'right' &#124; 'top'`             | `'top'`      | 标签位置                           |
| disabled      | `boolean`                                        | `false`      | 是否禁用整张表单                   |

## 事件

| 事件名            | 参数                                | 说明                     |
| ----------------- | ----------------------------------- | ------------------------ |
| update:modelValue | `(value: Record<string, unknown>)`  | 表单数据变化时触发       |
| change            | `(name: string, value: unknown)`    | 单个字段值变化时触发     |
| submit            | `(values: Record<string, unknown>)` | 表单提交且校验通过时触发 |
| reset             | `()`                                | 表单重置时触发           |

## 方法

| 方法名        | 类型                                     | 说明           |
| ------------- | ---------------------------------------- | -------------- |
| validate      | `() => Promise<{ valid: boolean; ... }>` | 校验整张表单   |
| resetFields   | `() => void`                             | 重置所有字段   |
| scrollToField | `(name: string) => void`                 | 滚动到指定字段 |

## Schema 配置项

### 字段节点（`FieldSchema`）

| 属性             | 类型                                                          | 说明                                                         |
| ---------------- | ------------------------------------------------------------- | ------------------------------------------------------------ |
| name             | `string`                                                      | 字段名（**必填**，同时作为 `YdFormItem` 的 `prop` 与插槽名） |
| label            | `string`                                                      | 标签文本                                                     |
| component        | `FieldComponent`                                              | 组件类型；不传时回落为 `Input`                               |
| componentProps   | `Record<string, unknown>`                                     | 透传给字段组件的 props                                       |
| options          | `SelectOption[] &#124; RadioOption[] &#124; CheckboxOption[]` | 选择类组件的选项                                             |
| rules            | `FormRule[]`                                                  | 校验规则                                                     |
| defaultValue     | `unknown`                                                     | 默认值（初始化时写入 `modelValue`）                          |
| placeholder      | `string`                                                      | 占位文本                                                     |
| span             | `number`                                                      | 栅格占位数（24 列栅格，传给 `YdFormItem`）                   |
| if               | `string &#124; ((values) => boolean)`                         | 条件显示                                                     |
| dependencies     | `string[]`                                                    | 条件显示依赖的字段                                           |
| disabled         | `boolean`                                                     | 是否禁用                                                     |
| hidden           | `boolean`                                                     | 是否隐藏（保留值但不渲染）                                   |
| labelWidth       | `string`                                                      | 标签宽度（覆盖表单级）                                       |
| labelAlign       | `'left' &#124; 'center' &#124; 'right'`                       | 标签对齐                                                     |
| labelColon       | `boolean`                                                     | 是否显示标签冒号                                             |
| labelBackground  | `boolean`                                                     | 标签背景                                                     |
| labelBold        | `boolean`                                                     | 标签加粗                                                     |
| labelOverflow    | `'ellipsis' &#124; 'clip' &#124; 'wrap'`                      | 标签溢出处理                                                 |
| labelPrefix      | `{ icon?: string; content?: string }`                         | 标签前缀                                                     |
| labelSuffix      | `{ icon?: string; content?: string }`                         | 标签后缀                                                     |
| contentAlign     | `'left' &#124; 'center' &#124; 'right'`                       | 内容对齐                                                     |
| contentClassName | `string`                                                      | 内容区自定义类名                                             |
| contentStyle     | `Record<string, string>`                                      | 内容区自定义样式                                             |
| titleClassName   | `string`                                                      | 标签区自定义类名                                             |
| titleStyle       | `Record<string, string>`                                      | 标签区自定义样式                                             |
| showTitle        | `boolean`                                                     | 是否显示标签                                                 |
| vertical         | `boolean`                                                     | 是否使用垂直布局                                             |
| padding          | `boolean`                                                     | 是否有内边距                                                 |

### 容器节点

| 类型    | 判别字段        | 关键属性                                             | 说明                 |
| ------- | --------------- | ---------------------------------------------------- | -------------------- |
| `group` | `type: 'group'` | `title` / `description` / `collapsible` / `children` | 渲染为 `fieldset`    |
| `row`   | `type: 'row'`   | `gutter` / `children`                                | 同一行内并排字段     |
| `slot`  | `type: 'slot'`  | `name`                                               | 占位，由同名插槽填充 |

> ⚠️ 容器内**只渲染字段节点**（`FieldSchema`），不支持在 `group` / `row` 里再嵌套容器。

`collapsible: true` 时分组标题前会多一个折叠开关（默认展开）。收起用 `v-show` 实现，
字段保持挂载，**不会丢校验态与已输入的值**。

```vue
{ type: "group", title: "高级选项", collapsible: true, children: [...] }
```

## `component` 可用值

`Input` / `InputNumber` / `Textarea` / `Select` / `RadioGroup` / `CheckboxGroup` /
`Switch` / `DatePicker` / `DateRangePicker` / `TimePicker` / `Cascader` /
`AutoComplete` / `Rate` / `Slider`

> ⚠️ 取值**首字母大写**。写成 `'input'` / `'select'` 不会报错，但会静默回落到 `Input`
> （开发环境仅在控制台 `console.warn`），是这份配置最容易踩的坑。
