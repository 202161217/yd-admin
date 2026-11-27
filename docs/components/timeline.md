# Timeline 时间线

以时间顺序展示事件。

## 基本用法

:::demo
<YdTimeline :items="timelineItems" />
:::

<script setup>
import YdTimeline from '../../src/components/data-display/timeline/timeline.vue'

const timelineItems = [
  { label: '2024-01-01', description: '这是事件 1 的描述' },
  { label: '2024-01-02', description: '这是事件 2 的描述' },
  { label: '2024-01-03', description: '这是事件 3 的描述' },
]
</script>

## 属性

| 属性名    | 类型                    | 默认值      | 说明                                          |
| --------- | ----------------------- | ----------- | --------------------------------------------- |
| items     | `TimelineItem[]`        | `[]`        | 时间线数据（见下方 `TimelineItem`）           |
| mode      | `'left' \| 'alternate'` | `'left'`    | 排列模式（`alternate` = 左右交替）            |
| color     | `string`                | `'primary'` | 节点默认颜色；`item.color` 优先               |
| showEmpty | `boolean`               | `true`      | 无 `items` 时是否显示空状态                   |
| emptyText | `string`                | -           | 空状态文案；不传时用 i18n `empty.description` |

## TimelineItem

| 字段        | 类型     | 说明                                   |
| ----------- | -------- | -------------------------------------- |
| label       | `string` | 主文案（时间/标题）                    |
| description | `string` | 次要说明                               |
| content     | `string` | 自定义内容；`content-{index}` 插槽优先 |
| dot         | `string` | 节点内文字；`dot-{index}` 插槽优先     |
| color       | `string` | 该节点颜色，覆盖 `color` prop          |

> ⚠️ TimelineItem 的字段是 **`label` / `description`**，不是 `time` / `title`（历史版本文档误记，
> 按旧写法传会让标题与描述都渲染为空）。

## 插槽

按索引命名的动态插槽，用于替换单个节点的默认内容。

| 插槽名            | 参数 | 说明                                                   |
| ----------------- | ---- | ------------------------------------------------------ |
| `dot-{index}`     | `—`  | 替换第 `index` 个节点的圆点内容（优先于 `item.dot`）   |
| `content-{index}` | `—`  | 替换第 `index` 个节点的正文区（优先于 `item.content`） |

```vue
<YdTimeline :items="items">
  <template #dot-1>
    <YdIcon name="check" />
  </template>
  <template #content-1>
    <YdTag variant="success">已完成</YdTag>
  </template>
</YdTimeline>
```

`index` 从 `0` 开始，与 `items` 的数组下标一致。
