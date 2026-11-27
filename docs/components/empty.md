<script setup>
import YdEmpty from '../../src/components/data-display/empty/empty.vue'
</script>

# Empty 空状态

空状态组件用于展示无数据时的占位信息，支持多种类型预设和尺寸控制。

## 基本用法

:::demo
<YdEmpty />
:::

## 类型预设

通过 `type` 属性设置不同的空状态类型，每种类型有对应的图标和描述文本。

:::demo

<div style="display: flex; gap: 24px; flex-wrap: wrap;">
  <YdEmpty type="default" />
  <YdEmpty type="search" />
  <YdEmpty type="network" />
  <YdEmpty type="success" />
  <YdEmpty type="warning" />
  <YdEmpty type="error" />
</div>
:::

## 尺寸

通过 `size` 属性设置不同的尺寸。

:::demo

<div style="display: flex; gap: 24px; align-items: flex-start;">
  <YdEmpty size="small" />
  <YdEmpty size="medium" />
  <YdEmpty size="large" />
</div>
:::

## 自定义图片

通过 `imageUrl` 属性设置自定义图片。

:::demo
<YdEmpty imageUrl="https://via.placeholder.com/200x150?text=Empty" />
:::

## 自定义图标

通过 `icon` 属性设置自定义图标名。

:::demo
<YdEmpty icon="lightbulb" description="暂无想法" />
:::

## 标题

通过 `title` 属性或 `#title` 插槽设置标题。

:::demo
<YdEmpty title="暂无数据" description="请先创建一些数据" />
:::

## 操作按钮

通过 `#action` 插槽设置操作按钮。

:::demo
<YdEmpty type="search">
<template #action>
<button style="padding: 8px 16px; background: #3b82f6; color: white; border: none; border-radius: 6px; cursor: pointer;">
新建数据
</button>
</template>
</YdEmpty>
:::

## 不显示图标

通过 `type="none"` 隐藏图标区域。

:::demo
<YdEmpty type="none" description="仅显示文本" />
:::

## 自定义图片样式

通过 `imageStyle` 属性自定义图片样式。

:::demo
<YdEmpty 
  imageUrl="https://via.placeholder.com/200x150?text=Empty" 
  :imageStyle="{ borderRadius: '12px', opacity: 0.8 }"
/>
:::

## 属性

| 属性名      | 类型            | 默认值      | 说明                                                |
| ----------- | --------------- | ----------- | --------------------------------------------------- |
| title       | `string`        | `''`        | 标题文本                                            |
| description | `string`        | `''`        | 描述文本                                            |
| type        | `EmptyType`     | `'default'` | 类型预设                                            |
| size        | `EmptySize`     | `'medium'`  | 尺寸                                                |
| imageUrl    | `string`        | `''`        | 自定义图片 URL                                      |
| imageAlt    | `string`        | `''`        | 自定义图片的替代文本；空串 = 装饰性图片（读屏跳过） |
| icon        | `string`        | `''`        | 自定义图标名                                        |
| imageStyle  | `CSSProperties` | `{}`        | 图片样式                                            |

### EmptyType

| 值      | 说明   | 图标           | 默认描述         |
| ------- | ------ | -------------- | ---------------- |
| default | 默认   | info-circle    | 暂无数据         |
| search  | 搜索   | search         | 没有找到相关结果 |
| network | 网络   | wifi-off       | 网络连接异常     |
| success | 成功   | success-circle | 操作成功         |
| warning | 警告   | warning-circle | 请注意           |
| error   | 错误   | error-circle   | 出错了           |
| none    | 无图标 | -              | 暂无数据         |

### EmptySize

| 值     | 说明 | 图标大小 |
| ------ | ---- | -------- |
| small  | 小   | 40px     |
| medium | 中   | 64px     |
| large  | 大   | 96px     |

## 插槽

| 插槽名  | 说明                |
| ------- | ------------------- |
| image   | 自定义图标/图片区域 |
| title   | 自定义标题          |
| default | 自定义描述文本      |
| action  | 操作按钮区域        |
