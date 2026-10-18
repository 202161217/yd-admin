<script setup>
import YdDivider from '../../src/components/layout/divider/divider.vue'
</script>

# Divider 分割线

分割线组件。

## 基本用法

:::demo

<div>内容一</div>
<YdDivider />
<div>内容二</div>
:::

## 属性

| 属性名    | 类型                                                           | 默认值         | 说明                           |
| --------- | -------------------------------------------------------------- | -------------- | ------------------------------ |
| direction | `'horizontal' &#124; 'vertical'`                               | `'horizontal'` | 分割线方向                     |
| type      | `'default' &#124; 'dashed' &#124; 'dotted'`                    | `'default'`    | 线型                           |
| align     | `'left' &#124; 'center' &#124; 'right'`                        | `'center'`     | 文本内容对齐位置               |
| variant   | `'default' &#124; 'primary' &#124; 'success' &#124; 'warning'` | `'default'`    | 语义色                         |
| dashed    | `boolean`                                                      | `false`        | 已废弃，等价于 `type="dashed"` |
