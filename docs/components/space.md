# Space 间距

<script setup>
import YdSpace from '../../src/components/layout/space/space.vue'
import YdButton from '../../src/components/base/button/button.vue'
</script>

间距组件用于控制元素间距。

## 基本用法

:::demo
<YdSpace :size="20">
<YdButton>按钮1</YdButton>
<YdButton>按钮2</YdButton>
</YdSpace>
:::

## 属性

| 属性名    | 类型                                                                                         | 默认值         | 说明                                                                           |
| --------- | -------------------------------------------------------------------------------------------- | -------------- | ------------------------------------------------------------------------------ |
| size      | `'mini' \| 'small' \| 'medium' \| 'large' \| number \| [number \| string, number \| string]` | `'medium'`     | 间距；数字按 px，数组为 `[水平, 垂直]`；数字非有限值 / 负数回落 `medium` token |
| direction | `'horizontal' \| 'vertical'`                                                                 | `'horizontal'` | 排列方向                                                                       |
| wrap      | `boolean`                                                                                    | `true`         | 是否换行                                                                       |
| align     | `'start' \| 'end' \| 'center' \| 'baseline'`                                                 | -              | 交叉轴对齐；不传时不输出对齐类                                                 |

> ⚠️ `size` 的默认值是 **`'medium'`**（历史版本文档误记为 `'10px'`），
> 预设值分别对应 `--yd-spacing-xs / -sm / -md / -base`。
