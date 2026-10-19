<script setup>
import YdCard from '../../src/components/data-display/card/card.vue'
</script>

# Card 卡片

卡片组件。

:::demo
<YdCard title="卡片标题">这是卡片内容</YdCard>
:::

## 属性

| 属性名   | 类型                                                 | 默认值     | 说明                          |
| -------- | ---------------------------------------------------- | ---------- | ----------------------------- |
| title    | `string`                                             | `''`       | 卡片标题（`header` 插槽优先） |
| bordered | `boolean`                                            | `true`     | 是否显示边框                  |
| shadow   | `'always' \| 'hover' \| 'never'`                     | `'never'`  | 阴影策略                      |
| padding  | `'mini' \| 'small' \| 'medium' \| 'large' \| 'none'` | `'medium'` | 内容区内边距预设              |

## 插槽

| 插槽名 | 说明                       |
| ------ | -------------------------- |
| -      | 卡片主体内容               |
| header | 头部（存在时覆盖 `title`） |
| footer | 底部                       |
