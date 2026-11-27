# Affix 固钉

将页面元素固定在可视范围内，常用于返回顶部按钮、侧栏操作条。

## 基本用法

:::demo

<YdAffix :offset-top="20">
  <YdButton variant="primary">固定在顶部 20px</YdButton>
</YdAffix>

:::

## 属性

| 属性名       | 类型                | 默认值  | 说明                                                              |
| ------------ | ------------------- | ------- | ----------------------------------------------------------------- |
| offsetTop    | `number`            | `0`     | 距离容器顶部的固定偏移；非有限值回落 `0`                          |
| offsetBottom | `number`            | —       | 距离容器底部的固定偏移（position=bottom）；非有限值回落 `0`       |
| target       | `string`            | —       | 目标滚动容器的 CSS 选择器（缺省为 window）；非法选择器回落 window |
| position     | `'top' \| 'bottom'` | `'top'` | 固定位置                                                          |

## 事件

| 事件名 | 说明         | 参数      |
| ------ | ------------ | --------- |
| change | 固定状态变化 | `(fixed)` |
| scroll | 滚动事件透传 | `(event)` |
