<script setup>
import { ref } from 'vue'
import YdCascader from '../../src/components/base/cascader/cascader.vue'
const value = ref([])
const options = ref([
  { label: '浙江', value: 'zj', children: [{ label: '杭州', value: 'hz' }] }
])
</script>

# Cascader 级联选择

级联选择器。

## 基本用法

:::demo
<YdCascader v-model="value" :options="options" placeholder="请选择" />
:::

## 属性

| 属性名      | 类型                                                            | 默认值       | 说明                                        |
| ----------- | --------------------------------------------------------------- | ------------ | ------------------------------------------- |
| modelValue  | `(string &#124; number)[] &#124; (string &#124; number)[][]`    | `[]`         | 选中值（`v-model`）；多选时为路径数组的数组 |
| options     | `CascaderOption[]`                                              | `[]`         | 选项数据（树形）                            |
| placeholder | `string`                                                        | `''`         | 占位文案                                    |
| disabled    | `boolean`                                                       | `false`      | 是否禁用                                    |
| filterable  | `boolean`                                                       | `false`      | 是否可搜索                                  |
| multiple    | `boolean`                                                       | `false`      | 是否多选                                    |
| size        | `ComponentSize`                                                 | `'medium'`   | 尺寸                                        |
| variant     | `'outlined' &#124; 'default' &#124; 'bordered' &#124; 'filled'` | `'outlined'` | 外观变体                                    |
| clearable   | `boolean`                                                       | `false`      | 是否可清空                                  |

> `options[].value` 支持 `string | number`，`v-model` 会**原样回写该类型**（数字选项不会变成字符串）。
> 组件内部按字符串比对，因此选项 `value: 33` 与绑定 `"33"` 视为同一条路径。

## 事件

| 事件              | 参数                                                      | 说明                                         |
| ----------------- | --------------------------------------------------------- | -------------------------------------------- |
| update:modelValue | `(value: (string \| number)[] \| (string \| number)[][])` | 选中值变化（v-model 通道；多选时为路径数组） |
| change            | `(value: 同上)`                                           | 选中值变化                                   |
| clear             | `()`                                                      | 点击清空按钮（需 `clearable`）               |
