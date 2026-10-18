# Skeleton 骨架屏

<script setup>
import YdSkeleton from '../../src/components/feedback/skeleton/skeleton.vue'
</script>

骨架屏加载占位。

## 基本用法

:::demo
<YdSkeleton :rows="4" />
:::

## 属性

| 属性名       | 类型                                  | 默认值   | 说明                                        |
| ------------ | ------------------------------------- | -------- | ------------------------------------------- |
| loading      | `boolean`                             | `true`   | 是否显示骨架（`false` 时渲染默认插槽）      |
| avatar       | `boolean &#124; number &#124; string` | `false`  | 是否显示头像占位；传数字 / 字符串可指定尺寸 |
| title        | `boolean`                             | `true`   | 是否显示标题占位                            |
| titleWidth   | `string`                              | `'40%'`  | 标题宽度                                    |
| titleHeight  | `string`                              | `'20px'` | 标题高度                                    |
| rows         | `number`                              | `3`      | 段落行数                                    |
| lastRowWidth | `string`                              | `'60%'`  | 最后一行的宽度                              |
| animated     | `boolean`                             | `true`   | 是否启用呼吸动画                            |
