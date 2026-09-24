# Timeline 时间线

以时间顺序展示事件。

## 基本用法

:::demo
<YdTimeline :items="timelineItems" />
:::

<script setup>
import YdTimeline from '../../src/components/data-display/timeline/timeline.vue'

const timelineItems = [
  { time: '2024-01-01', title: '事件 1', description: '这是事件 1 的描述' },
  { time: '2024-01-02', title: '事件 2', description: '这是事件 2 的描述' },
  { time: '2024-01-03', title: '事件 3', description: '这是事件 3 的描述' },
]
</script>

## 属性

| 属性名 | 类型                    | 默认值   | 说明                                                                         |
| ------ | ----------------------- | -------- | ---------------------------------------------------------------------------- |
| items  | `TimelineItem[]`        | `[]`     | 时间线数据                                                                   |
| mode   | `'left' \| 'alternate'` | `'left'` | 排列模式；旧 `type` 属性已废弃（`type="alternate"` 等价 `mode="alternate"`） |

## TimelineItem 属性

| 属性名      | 类型     | 默认值 | 说明 |
| ----------- | -------- | ------ | ---- |
| time        | `string` | -      | 时间 |
| title       | `string` | -      | 标题 |
| description | `string` | -      | 描述 |
