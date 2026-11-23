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

| 属性名                 | 类型                                                | 默认值       | 说明                                                            |
| ---------------------- | --------------------------------------------------- | ------------ | --------------------------------------------------------------- |
| v-model                | `string \| number \| (string \| number)[]`          | -            | 绑定值（单选/多选）                                             |
| options                | `(SelectOption \| SelectGroup)[]`                   | `[]`         | 选项列表                                                        |
| placeholder            | `string`                                            | `''`         | 占位符                                                          |
| disabled               | `boolean`                                           | `false`      | 是否禁用                                                        |
| multiple               | `boolean`                                           | `false`      | 是否多选                                                        |
| size                   | `'mini' \| 'small' \| 'medium' \| 'large'`          | `'medium'`   | 尺寸                                                            |
| variant                | `'outlined' \| 'default' \| 'bordered' \| 'filled'` | `'outlined'` | 外观变体                                                        |
| label                  | `string`                                            | `''`         | 标签文本                                                        |
| required               | `boolean`                                           | `false`      | 是否必填                                                        |
| error                  | `string`                                            | `''`         | 错误提示信息                                                    |
| hint                   | `string`                                            | `''`         | 辅助提示信息                                                    |
| filterable             | `boolean`                                           | `false`      | 启用本地搜索                                                    |
| allowCreate            | `boolean`                                           | `false`      | 允许创建临时选项：`filterable` 开启且搜索词无精确匹配时回车创建 |
| remote                 | `boolean`                                           | `false`      | 启用远程搜索                                                    |
| remoteMethod           | `(query: string) => void \| Promise`                | -            | 远程搜索方法；返回 Promise 时自动显示/清除加载态                |
| clearable              | `boolean`                                           | `false`      | 是否可清空                                                      |
| dropdownHeight         | `number`                                            | `240`        | 下拉框高度（px）                                                |
| virtualScroll          | `boolean \| null`                                   | `null`       | 强制启用虚拟滚动                                                |
| virtualScrollThreshold | `number`                                            | `100`        | 超过此数量自动启用虚拟滚动                                      |
| optionHeight           | `number`                                            | `36`         | 选项行高（px）                                                  |
| ariaLabel              | `string`                                            | `''`         | 控件的可访问名（见下「无障碍」）                                |

### SelectOption 类型

| 属性名   | 类型               | 说明           |
| -------- | ------------------ | -------------- |
| label    | `string`           | 选项显示文本   |
| value    | `string \| number` | 选项值         |
| disabled | `boolean`          | 是否禁用该选项 |

### SelectGroup 类型

| 属性名  | 类型             | 说明         |
| ------- | ---------------- | ------------ |
| label   | `string`         | 分组标题     |
| options | `SelectOption[]` | 分组下的选项 |

## 事件

| 事件名            | 参数                                                             | 说明                 |
| ----------------- | ---------------------------------------------------------------- | -------------------- |
| update:modelValue | `(value: string \| number \| (string \| number)[] \| undefined)` | 值更新               |
| change            | `(value: string \| number \| (string \| number)[] \| undefined)` | 变化事件             |
| focus             | `(event: FocusEvent)`                                            | 获得焦点             |
| blur              | `(event: FocusEvent)`                                            | 失去焦点             |
| search            | `(query: string)`                                                | 搜索输入             |
| create            | `(query: string)`                                                | 允许创建时提交新选项 |

## 插槽

| 插槽名  | 作用域参数             | 说明                                       |
| ------- | ---------------------- | ------------------------------------------ |
| default | `{ option, selected }` | 自定义选项内容；不传时回落 `option.label`  |
| empty   | —                      | 选项为空时的内容；不传时回落内置 `YdEmpty` |
| prefix  | —                      | 触发器前缀内容                             |

## 无障碍

控件（`role="combobox"`）的可访问名按以下优先级解析：

1. **外层 `YdFormItem` 的标签**（在表单内时，通过 `aria-labelledby` 关联，下面的兜底名一律让位）
2. `ariaLabel`（显式指定）
3. `label`（可视标签，同时通过 `label[for]` ↔ 控件 `id` 建立关联，点标签可聚焦控件）
4. `placeholder`
5. 语言包的通用兜底文案

```vue
<!-- 表单里有多个选择器时，必须显式给名字，否则读屏只会念「组合框」 -->
<YdSelect v-model="city" :options="cities" aria-label="所在城市" />
```

其他无障碍细节：

- **键盘操作**：非过滤模式下，`Enter` / `Space` 开合下拉，`ArrowUp` / `ArrowDown` 在选项间移动高亮，`Enter` 选中高亮项，`Escape` 关闭；过滤模式由搜索输入框处理同样的按键。
- 清空按钮是 `role="button"` + `tabindex="0"`，可 Tab 到达，`Enter` / `Space` 均可触发，可访问名来自语言包 `select.clear`。
- 下拉箭头图标带 `aria-hidden="true"`。
- 下拉列表是 `role="listbox"`，选项是 `role="option"` + `aria-selected`；搜索框通过 `aria-activedescendant` 指向当前高亮项。

⚠️ 不要用「把通用词填进 `placeholder` 的 `{label}` 占位符」来兜底 —— `select.placeholder` 是 `请选择{label}`，传空串只会得到「请选择」，读屏念出来的和视觉提示一模一样，却完全没说「选什么」。

## 方法（通过 ref 调用）

| 方法名   | 参数 | 说明                                                 |
| -------- | ---- | ---------------------------------------------------- |
| focus    | `—`  | 聚焦内部输入 / 触发器                                |
| blur     | `—`  | 使内部输入失焦（不关闭下拉，需要收起请用 `close()`） |
| getValue | `—`  | 返回当前 `modelValue`                                |
| getLabel | `—`  | 返回当前选中项的显示文案（多选时按分隔符拼接）       |
| open     | `—`  | 展开下拉                                             |
| close    | `—`  | 收起下拉                                             |
