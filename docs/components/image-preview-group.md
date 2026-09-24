# ImagePreviewGroup 图片预览组

用于预览多张图片的组件。

## 基本用法

:::demo

<div style="width: 300px;">
  <YdImagePreviewGroup :src-list="imageList" />
</div>
:::

<script setup>
import { ref } from 'vue'
import YdImagePreviewGroup from '../../src/components/data-display/image/image-preview-group.vue'

const imageList = ref([
  'https://picsum.photos/200?random=1',
  'https://picsum.photos/200?random=2',
  'https://picsum.photos/200?random=3',
])
</script>

## 属性

| 属性名  | 类型       | 默认值 | 说明       |
| ------- | ---------- | ------ | ---------- |
| srcList | `string[]` | `[]`   | 图片列表   |
| preview | `boolean`  | `true` | 是否可预览 |
