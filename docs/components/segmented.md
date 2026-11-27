<script setup>
import { ref } from 'vue'
import YdSegmented from '../../src/components/base/segmented/segmented.vue'
const view = ref('week')
</script>

# Segmented 分段控制器

在一组互斥选项间切换视图，对标 Element Plus `el-segmented` / antd Segmented。

## 基本用法

:::demo

<div>
  <YdSegmented v-model="view" :options="['day', 'week', 'month']" />
  <p style="margin-top: 8px">当前值：{{ view }}</p>
</div>

:::

## 对象选项与禁用

:::demo

<YdSegmented
  :model-value="'card'"
  :options="[
    { label: '列表', value: 'list' },
    { label: '卡片', value: 'card' },
    { label: '表格', value: 'table', disabled: true },
  ]"
/>

:::

## 块级与尺寸

:::demo

<div style="display: flex; flex-direction: column; gap: 12px">
  <YdSegmented block :options="['small', 'medium', 'large']" size="small" />
  <YdSegmented block :options="['small', 'medium', 'large']" />
  <YdSegmented block :options="['small', 'medium', 'large']" size="large" />
</div>

:::

## 属性

| 属性名     | 类型                                                  | 默认值     | 说明                               |
| ---------- | ----------------------------------------------------- | ---------- | ---------------------------------- |
| modelValue | `string \| number`                                    | `''`       | 选中值（v-model 双向绑定）         |
| options    | `(string \| number \| { label, value, disabled? })[]` | `[]`       | 选项列表                           |
| block      | `boolean`                                             | `false`    | 占满父容器宽度                     |
| size       | `'small' \| 'medium' \| 'large'`                      | `'medium'` | 尺寸                               |
| disabled   | `boolean`                                             | `false`    | 整体禁用                           |
| ariaLabel  | `string`                                              | `''`       | 容器可访问名（不在表单项内时生效） |

## 事件

| 事件名            | 说明             | 参数      |
| ----------------- | ---------------- | --------- |
| update:modelValue | 选中值变化       | `(value)` |
| change            | 选中值提交式变化 | `(value)` |

## 插槽

| 插槽名 | 说明                                                                     |
| ------ | ------------------------------------------------------------------------ |
| item   | 自定义每个选项的内容；作用域参数 `{ option, index }`，不传则显示标签文字 |

## 可访问性

- 根元素为 `role="radiogroup"`，选项为 `role="radio"` + `aria-checked`
- 支持 ← / → 方向键在选项间移动并自动跳过禁用项
- 整组只有**一个** Tab 停靠点（roving tabindex）：落在选中项上；未选中或选中项被禁用时回落到首个可用项，因此键盘一定能进入这组控件
