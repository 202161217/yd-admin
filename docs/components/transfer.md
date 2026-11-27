<script setup>
import { ref } from 'vue'
import YdTransfer from '../../src/components/base/transfer/transfer.vue'

const transferValue = ref([])
const transferValue2 = ref([2])
const transferData = [
  { label: '选项 1', value: 1 },
  { label: '选项 2', value: 2 },
  { label: '选项 3', value: 3 },
  { label: '选项 4', value: 4 },
  { label: '选项 5', value: 5 },
]
const transferValue3 = ref([])
const transferValue4 = ref([])
const transferValue5 = ref([])
const transferValue6 = ref([])
const transferValue7 = ref([])
</script>

# Transfer 穿梭框

用于在多个选项之间进行移动操作。

## 基本用法

:::demo

<div style="width: 400px;">
  <YdTransfer v-model="transferValue" :data="transferData" />
</div>
:::

## 自定义标题

:::demo

<div style="width: 400px;">
  <YdTransfer v-model="transferValue2" :data="transferData" :titles="['待选列表', '已选列表']" />
</div>
:::

## 不同尺寸

:::demo

<div style="display: flex; flex-direction: column; gap: 16px; width: 400px;">
  <YdTransfer v-model="transferValue3" :data="transferData" size="small" />
  <YdTransfer v-model="transferValue4" :data="transferData" size="large" />
</div>
:::

## 禁用和加载状态

:::demo

<div style="display: flex; flex-direction: column; gap: 16px; width: 400px;">
  <YdTransfer v-model="transferValue5" :data="transferData" disabled />
  <YdTransfer v-model="transferValue6" :data="transferData" loading />
</div>
:::

## 自定义选项渲染

:::demo

<div style="width: 400px;">
  <YdTransfer v-model="transferValue7" :data="transferData">
    <template #item="{ option, selected }">
      <span :style="{ fontWeight: selected ? 'bold' : 'normal' }">{{ option.label }}</span>
    </template>
  </YdTransfer>
</div>
:::

## 属性

| 属性名            | 类型                             | 默认值                   | 说明                     |
| ----------------- | -------------------------------- | ------------------------ | ------------------------ |
| v-model           | `(string \| number)[]`           | `[]`                     | 绑定值                   |
| data              | `TransferOption[]`               | `[]`                     | 数据源                   |
| titles            | `[string, string]`               | `['源列表', '目标列表']` | 标题                     |
| height            | `string \| number`               | `'240px'`                | 面板高度                 |
| panelWidth        | `number \| string`               | `200`                    | 面板宽度（px 或 CSS 值） |
| size              | `'small' \| 'medium' \| 'large'` | `'medium'`               | 尺寸                     |
| searchable        | `boolean`                        | `true`                   | 是否启用搜索             |
| searchPlaceholder | `string`                         | `''`                     | 搜索框占位符             |
| selectAllText     | `string`                         | `''`                     | 全选按钮文本             |
| noDataText        | `string`                         | `''`                     | 空数据提示文本           |
| filterMethod      | `(query, option) => boolean`     | -                        | 自定义筛选函数           |
| loading           | `boolean`                        | `false`                  | 加载状态                 |
| disabled          | `boolean`                        | `false`                  | 禁用状态                 |

### TransferOption

类型随组件从 `yd-admin` 导出：`import type { TransferOption } from "yd-admin"`（base 分类 barrel 转发）。

| 属性名   | 类型               | 说明           |
| -------- | ------------------ | -------------- |
| label    | `string`           | 选项显示文本   |
| value    | `string \| number` | 选项值         |
| disabled | `boolean`          | 是否禁用该选项 |

## 事件

| 事件名            | 参数                                                              | 说明             |
| ----------------- | ----------------------------------------------------------------- | ---------------- |
| update:modelValue | `(value: (string \| number)[])`                                   | 值更新           |
| change            | `(value: (string \| number)[])`                                   | 变化事件         |
| select-change     | `{ panel: 'source' \| 'target', selected: (string \| number)[] }` | 面板选中状态变化 |

## 插槽

| 插槽名 | 参数                                            | 说明               |
| ------ | ----------------------------------------------- | ------------------ |
| item   | `{ option: TransferOption, selected: boolean }` | 自定义选项渲染内容 |

## 键盘操作

两个列表容器均可聚焦（禁用态 `tabindex: -1`），在容器内按键操作当前面板：

| 按键                    | 行为                         |
| ----------------------- | ---------------------------- |
| `ArrowDown` / `ArrowUp` | 移动游标到下/上一项          |
| `Enter` / `Space`       | 切换游标所在项（禁用项跳过） |
| `Home` / `End`          | 跳到面板首项 / 末项          |

游标是各面板独立的索引：搜索或数据变化使列表重建后游标复位，下次方向键从首项开始；虚拟滚动下移动游标会自动滚入视野。

## 无障碍

面板为 `role="listbox"` + `aria-multiselectable="true"`，选项为 `role="option"` 并带 `aria-selected` / `aria-disabled`；标题栏、搜索框、移动按钮均有 `aria-label`。
